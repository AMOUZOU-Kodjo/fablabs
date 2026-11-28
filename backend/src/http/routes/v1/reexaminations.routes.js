import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { validate } from '../../middlewares/validate.js';
import { authorize } from '../../middlewares/authorize.js';
import { ok, created, withRequestMeta } from '../../../shared/utils/http.js';
import { parsePagination, pageMeta } from '../../../shared/utils/pagination.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { authorizationService } from '../../../modules/permissions/authorization.service.js';
import { audit } from '../../../shared/utils/audit.js';

const r = Router();
const createSchema = z.object({ archiveItemId: z.string().uuid(), grounds: z.string().min(1).max(5000) }).strict();
const patchSchema = z.object({
  status: z.enum(['in_review', 'accepted', 'rejected']),
  decisionNote: z.string().min(1).max(5000),
}).strict();

const dto = (x) => ({
  id: x.id,
  archiveItemId: x.archive_item_id,
  requestedBy: x.requested_by,
  grounds: x.grounds,
  status: x.status,
  decidedBy: x.decided_by,
  decisionNote: x.decision_note,
  createdAt: x.created_at,
  updatedAt: x.updated_at,
});

r.post('/', requireAuth, authorize('reexamination.request'), validate({ body: createSchema }), asyncHandler(async (req, res) => {
  const archive = (await pool.query(`SELECT * FROM archive_items WHERE id=$1 AND deleted_at IS NULL`, [req.body.archiveItemId])).rows[0];
  if (!archive) throw new AppError('NOT_FOUND');
  if (!(await authorizationService.canAccessArchive(req.user, archive))) throw new AppError('FORBIDDEN_ARCHIVE');
  const { rows } = await pool.query(
    `INSERT INTO reexamination_requests (archive_item_id,requested_by,grounds,status) VALUES ($1,$2,$3,'open') RETURNING *`,
    [req.body.archiveItemId, req.user.id, req.body.grounds]
  );
  await audit({ actorId: req.user.id, action: 'reexamination.create', entityType: 'reexamination_request', entityId: rows[0].id, requestId: req.requestId });
  return created(res, dto(rows[0]), withRequestMeta(req));
}));

r.get('/', requireAuth, authorize('reexamination.decide'), validate({ query: z.object({
  status: z.enum(['open', 'in_review', 'accepted', 'rejected']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const args = [];
  const where = [];
  if (req.query.status) { args.push(req.query.status); where.push(`status=$${args.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM reexamination_requests ${whereSql}`, args);
  const { rows } = await pool.query(`SELECT * FROM reexamination_requests ${whereSql} ORDER BY created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, pg.limit, pg.offset]);
  return ok(res, rows.map(dto), pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

r.get('/:id', requireAuth, validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(async (req, res) => {
  const row = (await pool.query(`SELECT * FROM reexamination_requests WHERE id=$1`, [req.params.id])).rows[0];
  if (!row) throw new AppError('NOT_FOUND');
  if (row.requested_by !== req.user.id && !(await authorizationService.hasPermission(req.user.id, 'reexamination.decide'))) throw new AppError('PERMISSION_DENIED');
  return ok(res, dto(row), withRequestMeta(req));
}));

r.patch('/:id', requireAuth, authorize('reexamination.decide'), validate({ params: z.object({ id: z.string().uuid() }), body: patchSchema }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE reexamination_requests SET status=$2, decided_by=$3, decision_note=$4, updated_at=now() WHERE id=$1 RETURNING *`,
    [req.params.id, req.body.status, req.user.id, req.body.decisionNote]
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'reexamination.decide', entityType: 'reexamination_request', entityId: req.params.id, requestId: req.requestId, details: { status: req.body.status } });
  return ok(res, dto(rows[0]), withRequestMeta(req));
}));

export default r;
