import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { idempotent } from '../../middlewares/idempotency.js';
import { validate } from '../../middlewares/validate.js';
import { authorize } from '../../middlewares/authorize.js';
import { ok, created, withRequestMeta } from '../../../shared/utils/http.js';
import { parsePagination, pageMeta } from '../../../shared/utils/pagination.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { authorizationService } from '../../../modules/permissions/authorization.service.js';
import { audit } from '../../../shared/utils/audit.js';

const r = Router();
const createSchema = z.object({
  archiveItemId: z.string().uuid(),
  reasonCode: z.string().min(1).max(64),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']),
  description: z.string().max(5000).optional(),
}).strict();
const patchSchema = z.object({
  status: z.enum(['triaged', 'actioned', 'dismissed']),
  resolutionNote: z.string().min(1).max(5000),
}).strict();

const dto = (x) => ({
  id: x.id,
  archiveItemId: x.archive_item_id,
  reporterId: x.reporter_id,
  reasonCode: x.reason_code,
  riskLevel: x.risk_level,
  description: x.description,
  status: x.status,
  handledBy: x.handled_by,
  resolutionNote: x.resolution_note,
  createdAt: x.created_at,
  updatedAt: x.updated_at,
});

r.post('/', requireAuth, authorize('report.create'), idempotent((req) => `reports:create:${req.user.id}:${req.body.archiveItemId}`), validate({ body: createSchema }), asyncHandler(async (req, res) => {
  const { archiveItemId } = req.body;
  const archive = (await pool.query(`SELECT * FROM archive_items WHERE id=$1 AND deleted_at IS NULL`, [archiveItemId])).rows[0];
  if (!archive) throw new AppError('NOT_FOUND');
  if (!(await authorizationService.canAccessArchive(req.user, archive))) throw new AppError('FORBIDDEN_ARCHIVE');
  const { rows } = await pool.query(
    `INSERT INTO content_reports (archive_item_id,reporter_id,reason_code,risk_level,description,status)
     VALUES ($1,$2,$3,$4,$5,'open') RETURNING *`,
    [archiveItemId, req.user.id, req.body.reasonCode, req.body.riskLevel, req.body.description || null]
  );
  await audit({ actorId: req.user.id, action: 'report.create', entityType: 'content_report', entityId: rows[0].id, requestId: req.requestId });
  return created(res, dto(rows[0]), withRequestMeta(req));
}));

r.get('/', requireAuth, authorize('report.handle'), validate({ query: z.object({
  status: z.enum(['open', 'triaged', 'actioned', 'dismissed']).optional(),
  riskLevel: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const args = [];
  const where = [];
  if (req.query.status) { args.push(req.query.status); where.push(`status=$${args.length}`); }
  if (req.query.riskLevel) { args.push(req.query.riskLevel); where.push(`risk_level=$${args.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM content_reports ${whereSql}`, args);
  const { rows } = await pool.query(`SELECT * FROM content_reports ${whereSql} ORDER BY created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, pg.limit, pg.offset]);
  return ok(res, rows.map(dto), pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

r.get('/:id', requireAuth, validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(async (req, res) => {
  const row = (await pool.query(`SELECT * FROM content_reports WHERE id=$1`, [req.params.id])).rows[0];
  if (!row) throw new AppError('NOT_FOUND');
  if (row.reporter_id !== req.user.id && !(await authorizationService.hasPermission(req.user.id, 'report.handle'))) throw new AppError('PERMISSION_DENIED');
  return ok(res, dto(row), withRequestMeta(req));
}));

r.patch('/:id', requireAuth, authorize('report.handle'), validate({ params: z.object({ id: z.string().uuid() }), body: patchSchema }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE content_reports SET status=$2, resolution_note=$3, handled_by=$4, updated_at=now() WHERE id=$1 RETURNING *`,
    [req.params.id, req.body.status, req.body.resolutionNote, req.user.id]
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'report.decision', entityType: 'content_report', entityId: req.params.id, requestId: req.requestId, details: { status: req.body.status } });
  return ok(res, dto(rows[0]), withRequestMeta(req));
}));

export default r;
