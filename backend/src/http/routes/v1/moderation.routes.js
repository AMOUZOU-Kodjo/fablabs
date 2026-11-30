import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { ok, created, noContent, withRequestMeta } from '../../../shared/utils/http.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { pool } from '../../../db/pool.js';
import { generateRecommendations } from '../../../modules/submissions/submissions.service.js';
import { parsePagination, pageMeta } from '../../../shared/utils/pagination.js';
import { authorizationService } from '../../../modules/permissions/authorization.service.js';
import { audit } from '../../../shared/utils/audit.js';

const r = Router();

r.get('/queue', requireAuth, validate({ query: z.object({
  assignment: z.enum(['assigned', 'unassigned', 'all']).optional(),
  status: z.enum(['submitted','in_review','corrections_requested','approved']).optional(),
  type: z.string().optional(),
  region: z.string().optional(),
  slaState: z.enum(['on_track', 'at_risk', 'overdue', 'suspended']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const assignment = req.query.assignment || 'assigned';
  const permission = assignment === 'unassigned' ? 'moderation.assign.confirm' : 'moderation.read';
  await authorizationService.assert(req.user.id, permission, { context: req });
  const pg = parsePagination(req.query);
  const args = [];
  const where = [`s.editorial_status IN ('submitted','in_review','corrections_requested','approved')`];
  if (assignment === 'assigned') {
    args.push(req.user.id);
    where.push(`EXISTS (SELECT 1 FROM review_assignments ra WHERE ra.submission_id=s.id AND ra.moderator_id=$${args.length} AND ra.status='active')`);
  } else if (assignment === 'unassigned') {
    where.push(`NOT EXISTS (SELECT 1 FROM review_assignments ra WHERE ra.submission_id=s.id AND ra.status='active')`);
  }
  if (req.query.status) { args.push(req.query.status); where.push(`s.editorial_status=$${args.length}`); }
  if (req.query.type) { args.push(req.query.type); where.push(`a.item_type=$${args.length}`); }
  if (req.query.region) { args.push(req.query.region); where.push(`r.code=$${args.length}`); }
  const whereSql = `WHERE ${where.join(' AND ')}`;
  const base = `FROM submissions s JOIN archive_items a ON a.id=s.archive_item_id
    LEFT JOIN locations l ON l.id=a.location_id LEFT JOIN regions r ON r.id=l.region_id ${whereSql}`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total ${base}`, args);
  const pageArgs = [...args, pg.limit, pg.offset];
  const { rows } = await pool.query(
    `SELECT s.*, a.item_type, a.sensitivity, r.code AS region_code,
       (SELECT title FROM archive_item_translations t WHERE t.archive_item_id=a.id ORDER BY (t.lang='fr') DESC LIMIT 1) AS title
     ${base} ORDER BY s.sla_due_at ASC NULLS LAST, s.submitted_at ASC LIMIT $${pageArgs.length-1} OFFSET $${pageArgs.length}`,
    pageArgs
  );
  const now = Date.now();
  const data = rows.map((s) => {
    const due = s.sla_due_at ? new Date(s.sla_due_at).getTime() : null;
    const state = s.sla_suspended_at ? 'suspended' : due == null ? null : now > due ? 'overdue' : now > due - 6 * 3600 * 1000 ? 'at_risk' : 'on_track';
    return {
      id: s.id, archiveItemId: s.archive_item_id, archiveTitle: s.title,
      itemType: s.item_type, editorialStatus: s.editorial_status, sensitivity: s.sensitivity,
      regionCode: s.region_code || null, assignedModeratorId: s.assigned_moderator_id,
      submittedAt: s.submitted_at, slaDueAt: s.sla_due_at,
      slaRemainingSeconds: due ? Math.max(0, Math.round((due - now) / 1000)) : null, slaStatus: state,
      archive: { id: s.archive_item_id, title: s.title, itemType: s.item_type, sensitivity: s.sensitivity },
      assignmentStatus: s.assigned_moderator_id ? 'assigned' : 'unassigned',
    };
  });
  const filtered = req.query.slaState ? data.filter((d) => d.slaStatus === req.query.slaState) : data;
  return ok(res, filtered, pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

r.get('/workload', requireAuth, authorize('moderation.read'), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`SELECT ra.moderator_id, COUNT(*)::int AS activeCount FROM review_assignments ra WHERE ra.status='active' GROUP BY ra.moderator_id ORDER BY activeCount DESC`);
  return ok(res, rows, withRequestMeta(req));
}));

const availabilityShape = (a) => ({
  id: a.id, userId: a.user_id, kind: a.kind, startsAt: a.starts_at, endsAt: a.ends_at,
  reason: a.reason, createdAt: a.created_at, updatedAt: a.updated_at,
});
const availabilitySchema = z.object({
  kind: z.enum(['available', 'unavailable', 'vacation', 'sick_leave', 'other']),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  reason: z.string().max(2000).optional(),
}).strict().refine((v) => new Date(v.endsAt) > new Date(v.startsAt), { message: 'endsAt must be after startsAt', path: ['endsAt'] });
const availabilityPatchSchema = z.object({
  kind: z.enum(['available', 'unavailable', 'vacation', 'sick_leave', 'other']).optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
  reason: z.string().max(2000).nullable().optional(),
}).strict();

r.get('/availability', requireAuth, validate({ query: z.object({
  userId: z.string().uuid().optional(), from: z.string().datetime().optional(), to: z.string().datetime().optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const target = req.query.userId || req.user.id;
  if (target !== req.user.id) await authorizationService.assert(req.user.id, 'moderation.assign.confirm');
  const args = [target];
  const where = ['user_id=$1'];
  if (req.query.from) { args.push(req.query.from); where.push(`ends_at >= $${args.length}`); }
  if (req.query.to) { args.push(req.query.to); where.push(`starts_at <= $${args.length}`); }
  const { rows } = await pool.query(`SELECT * FROM moderator_availability WHERE ${where.join(' AND ')} ORDER BY starts_at DESC`, args);
  return ok(res, rows.map(availabilityShape), withRequestMeta(req));
}));

r.post('/availability', requireAuth, authorize('moderation.availability.manage:own'), validate({ body: availabilitySchema }), asyncHandler(async (req, res) => {
  const b = req.body;
  const { rows } = await pool.query(
    `INSERT INTO moderator_availability (user_id,kind,starts_at,ends_at,reason) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [req.user.id, b.kind, b.startsAt, b.endsAt, b.reason || null]
  );
  await audit({ actorId: req.user.id, action: 'moderation.availability.create', entityType: 'moderator_availability', entityId: rows[0].id, requestId: req.requestId });
  return created(res, availabilityShape(rows[0]), withRequestMeta(req));
}));

r.patch('/availability/:id', requireAuth, validate({ params: z.object({ id: z.string().uuid() }), body: availabilityPatchSchema }), asyncHandler(async (req, res) => {
  const existing = (await pool.query(`SELECT * FROM moderator_availability WHERE id=$1`, [req.params.id])).rows[0];
  if (!existing) throw new AppError('NOT_FOUND');
  if (existing.user_id !== req.user.id) await authorizationService.assert(req.user.id, 'moderation.assign.confirm');
  const b = { ...existing, ...req.body };
  const { rows } = await pool.query(
    `UPDATE moderator_availability SET kind=$2, starts_at=$3, ends_at=$4, reason=$5, updated_at=now() WHERE id=$1 RETURNING *`,
    [req.params.id, b.kind, b.starts_at || b.startsAt, b.ends_at || b.endsAt, b.reason ?? null]
  );
  await audit({ actorId: req.user.id, action: 'moderation.availability.update', entityType: 'moderator_availability', entityId: req.params.id, requestId: req.requestId });
  return ok(res, availabilityShape(rows[0]), withRequestMeta(req));
}));

r.delete('/availability/:id', requireAuth, validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(async (req, res) => {
  const existing = (await pool.query(`SELECT user_id FROM moderator_availability WHERE id=$1`, [req.params.id])).rows[0];
  if (!existing) throw new AppError('NOT_FOUND');
  if (existing.user_id !== req.user.id) await authorizationService.assert(req.user.id, 'moderation.assign.confirm');
  await pool.query(`DELETE FROM moderator_availability WHERE id=$1`, [req.params.id]);
  await audit({ actorId: req.user.id, action: 'moderation.availability.delete', entityType: 'moderator_availability', entityId: req.params.id, requestId: req.requestId });
  return noContent(res);
}));

r.get('/availability/:id/replacement-proposals', requireAuth, validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(async (req, res) => {
  const availability = (await pool.query(`SELECT * FROM moderator_availability WHERE id=$1`, [req.params.id])).rows[0];
  if (!availability) throw new AppError('NOT_FOUND');
  if (availability.user_id !== req.user.id) await authorizationService.assert(req.user.id, 'moderation.availability.manage:team');
  const { rows } = await pool.query(
    `SELECT DISTINCT ra.submission_id FROM review_assignments ra
     WHERE ra.moderator_id=$1 AND ra.status='active' AND ra.assigned_at < $3 AND (ra.released_at IS NULL OR ra.released_at > $2)`,
    [availability.user_id, availability.starts_at, availability.ends_at]
  );
  const out = [];
  for (const row of rows) out.push(...await generateRecommendations(pool, row.submission_id, req.user.id, req.requestId, true));
  return ok(res, out, withRequestMeta(req));
}));

export default r;
