import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { idempotent } from '../../middlewares/idempotency.js';
import { validate } from '../../middlewares/validate.js';
import { ok, created, withRequestMeta } from '../../../shared/utils/http.js';
import { pool } from '../../../db/pool.js';
import { withTransaction } from '../../../db/transaction.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { authorizationService } from '../../../modules/permissions/authorization.service.js';
import { audit } from '../../../shared/utils/audit.js';

const r = Router();
const id = { params: z.object({ id: z.string().uuid() }) };

const caseDto = (c) => ({
  id: c.id,
  organizationId: c.organization_id,
  submittedBy: c.submitted_by,
  status: c.status,
  assignedTo: c.assigned_to,
  decidedBy: c.decided_by,
  decisionReason: c.decision_reason,
  submittedAt: c.submitted_at,
  decidedAt: c.decided_at,
  expiresAt: c.expires_at,
  createdAt: c.created_at,
  updatedAt: c.updated_at,
});

const evidenceDto = (e) => ({
  id: e.id,
  caseId: e.case_id,
  fileId: e.file_id,
  evidenceType: e.evidence_type,
  note: e.note,
  addedBy: e.added_by,
  createdAt: e.created_at,
});

async function getCase(client, caseId) {
  const { rows } = await client.query(`SELECT * FROM organization_verification_cases WHERE id=$1`, [caseId]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0];
}

async function canReadCase(user, caseRow) {
  if (caseRow.submitted_by === user.id) return true;
  const { rows } = await pool.query(
    `SELECT 1 FROM organization_memberships
     WHERE organization_id=$1 AND user_id=$2 AND status='active' AND member_role IN ('owner','staff')`,
    [caseRow.organization_id, user.id]
  );
  if (rows.length) return true;
  return authorizationService.hasAny(user.id, ['org.verification.decide', 'org.verify.decide']);
}

async function canDecideCase(user, caseRow) {
  if (caseRow.submitted_by === user.id) throw new AppError('SELF_APPROVAL_FORBIDDEN');
  if (caseRow.assigned_to === user.id) return true;
  if (!(await authorizationService.hasAny(user.id, ['org.verification.decide', 'org.verify.decide']))) throw new AppError('PERMISSION_DENIED');
  return true;
}

r.get('/:id', requireAuth, validate(id), asyncHandler(async (req, res) => {
  const caseRow = await getCase(pool, req.params.id);
  if (!(await canReadCase(req.user, caseRow))) throw new AppError('PERMISSION_DENIED');
  return ok(res, caseDto(caseRow), withRequestMeta(req));
}));

r.get('/:id/evidence', requireAuth, validate(id), asyncHandler(async (req, res) => {
  const caseRow = await getCase(pool, req.params.id);
  if (!(await canReadCase(req.user, caseRow))) throw new AppError('PERMISSION_DENIED');
  const { rows } = await pool.query(`SELECT * FROM verification_evidence WHERE case_id=$1 ORDER BY created_at DESC`, [req.params.id]);
  return ok(res, rows.map(evidenceDto), withRequestMeta(req));
}));

r.post('/:id/evidence', requireAuth, validate({
  ...id,
  body: z.object({
    fileId: z.string().uuid(),
    evidenceType: z.enum(['statute', 'registration', 'letter', 'website_proof', 'photo', 'other']),
    note: z.string().max(2000).optional(),
  }).strict(),
}), asyncHandler(async (req, res) => {
  const caseRow = await getCase(pool, req.params.id);
  if (!(await canReadCase(req.user, caseRow))) throw new AppError('PERMISSION_DENIED');
  if (!['draft', 'under_review', 'needs_more_info'].includes(caseRow.status)) throw new AppError('INVALID_TRANSITION');
  const file = (await pool.query(`SELECT * FROM files WHERE id=$1 AND deleted_at IS NULL`, [req.body.fileId])).rows[0];
  if (!file || file.scan_status !== 'clean' || file.purpose !== 'verification_evidence') throw new AppError('FILE_NOT_VERIFIED');
  const { rows } = await pool.query(
    `INSERT INTO verification_evidence (case_id,file_id,evidence_type,note,added_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [caseRow.id, file.id, req.body.evidenceType, req.body.note || null, req.user.id]
  );
  await audit({ actorId: req.user.id, action: 'verification.evidence.add', entityType: 'verification_evidence', entityId: rows[0].id, requestId: req.requestId });
  return created(res, evidenceDto(rows[0]), withRequestMeta(req));
}));

r.post('/:id/submit', requireAuth, validate(id), asyncHandler(async (req, res) => {
  return withTransaction(async (client) => {
    const caseRow = await getCase(client, req.params.id);
    if (caseRow.submitted_by !== req.user.id) throw new AppError('PERMISSION_DENIED');
    if (!['draft', 'needs_more_info'].includes(caseRow.status)) throw new AppError('INVALID_TRANSITION');
    const evidence = await client.query(`SELECT 1 FROM verification_evidence WHERE case_id=$1 LIMIT 1`, [caseRow.id]);
    if (!evidence.rowCount) throw new AppError('VALIDATION_ERROR', [{ field: 'evidence', issue: 'required' }]);
    const { rows } = await client.query(
      `UPDATE organization_verification_cases SET status='under_review', submitted_at=now(), decision_reason=NULL, updated_at=now() WHERE id=$1 RETURNING *`,
      [caseRow.id]
    );
    await audit({ actorId: req.user.id, action: 'verification.submit', entityType: 'org_verification_case', entityId: caseRow.id, requestId: req.requestId });
    return ok(res, caseDto(rows[0]), withRequestMeta(req));
  });
}));

r.post('/:id/request-info', requireAuth, validate({
  ...id,
  body: z.object({ reason: z.string().min(1).max(2000) }).strict(),
}), asyncHandler(async (req, res) => {
  return withTransaction(async (client) => {
    let caseRow = await getCase(client, req.params.id);
    await canDecideCase(req.user, caseRow);
    if (!['under_review', 'needs_more_info'].includes(caseRow.status)) throw new AppError('INVALID_TRANSITION');
    const { rows } = await client.query(
      `UPDATE organization_verification_cases SET status='needs_more_info', assigned_to=COALESCE(assigned_to,$2), decision_reason=$3, updated_at=now() WHERE id=$1 RETURNING *`,
      [caseRow.id, req.user.id, req.body.reason]
    );
    caseRow = rows[0];
    await audit({ actorId: req.user.id, action: 'verification.request_info', entityType: 'org_verification_case', entityId: caseRow.id, requestId: req.requestId });
    return ok(res, caseDto(caseRow), withRequestMeta(req));
  });
}));

async function decideCase(req, res) {
  return withTransaction(async (client) => {
    let caseRow = await getCase(client, req.params.id);
    await canDecideCase(req.user, caseRow);
    if (!['under_review', 'needs_more_info'].includes(caseRow.status)) throw new AppError('INVALID_TRANSITION');
    const status = req.body.decision === 'verified' ? 'verified' : 'rejected';
    const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : status === 'verified' ? new Date(Date.now() + 365 * 24 * 3600 * 1000) : null;
    const { rows } = await client.query(
      `UPDATE organization_verification_cases
       SET status=$2, assigned_to=COALESCE(assigned_to,$3), decided_by=$3, decision_reason=$4,
           decided_at=now(), expires_at=$5, updated_at=now()
       WHERE id=$1 RETURNING *`,
      [caseRow.id, status, req.user.id, req.body.reason, expiresAt ? expiresAt.toISOString() : null]
    );
    caseRow = rows[0];
    await client.query(
      `UPDATE organizations SET verification_status=$2::varchar, verification_expires_at=$3, is_published=CASE WHEN $2::varchar='verified' THEN true ELSE is_published END, updated_at=now() WHERE id=$1`,
      [caseRow.organization_id, status, expiresAt ? expiresAt.toISOString() : null]
    );
    await audit({ actorId: req.user.id, action: 'verification.decide', entityType: 'org_verification_case', entityId: caseRow.id, requestId: req.requestId, details: { decision: status } });
    return ok(res, caseDto(caseRow), withRequestMeta(req));
  });
}

const decisionSchema = z.object({
  decision: z.enum(['verified', 'rejected']),
  reason: z.string().min(1).max(2000),
  expiresAt: z.string().datetime().optional(),
}).strict();

r.post('/:id/decision', requireAuth, idempotent((req) => `verification:decision:${req.params.id}`), validate({ ...id, body: decisionSchema }), asyncHandler(decideCase));
r.post('/:id/decisions', requireAuth, validate({ ...id, body: decisionSchema }), asyncHandler(decideCase));

export default r;
