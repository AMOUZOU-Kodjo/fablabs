import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { requireAuth } from '../../middlewares/require-auth.js';
import { authorize } from '../../middlewares/authorize.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { pageMeta, parsePagination } from '../../../shared/utils/pagination.js';
import { audit } from '../../../shared/utils/audit.js';

const r = Router();
r.use(requireAuth);

const uuidParam = z.object({ id: z.string().uuid() });

const adminUserDto = (row) => ({
  id: row.id,
  email: row.email,
  displayName: row.display_name,
  status: row.status,
  createdAt: row.created_at,
  roles: row.roles || [],
});

r.get('/users', authorize('user.read:any_private'), validate({ query: z.object({
  q: z.string().max(200).optional(),
  status: z.enum(['active', 'suspended', 'pending_verification']).optional(),
  role: z.string().max(64).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const args = [];
  const where = [];
  if (req.query.q) { args.push(`%${req.query.q}%`); where.push(`(u.email ILIKE $${args.length} OR p.display_name ILIKE $${args.length})`); }
  if (req.query.status) { args.push(req.query.status); where.push(`u.status=$${args.length}`); }
  if (req.query.role) { args.push(req.query.role); where.push(`EXISTS (SELECT 1 FROM user_roles ur JOIN roles ro ON ro.id=ur.role_id WHERE ur.user_id=u.id AND ro.code=$${args.length})`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM users u LEFT JOIN profiles p ON p.user_id=u.id ${whereSql}`, args);
  const { rows } = await pool.query(
    `SELECT u.id,u.email,p.display_name,u.status,u.created_at,
      COALESCE(json_agg(DISTINCT jsonb_build_object('code',ro.code,'scopeType',ur.scope_type,'scopeId',ur.scope_id)) FILTER (WHERE ro.id IS NOT NULL),'[]'::json) AS roles
     FROM users u
     LEFT JOIN profiles p ON p.user_id=u.id
     LEFT JOIN user_roles ur ON ur.user_id=u.id
     LEFT JOIN roles ro ON ro.id=ur.role_id
     ${whereSql}
     GROUP BY u.id,u.email,p.display_name,u.status,u.created_at
     ORDER BY u.created_at DESC
     LIMIT $${args.length + 1} OFFSET $${args.length + 2}`,
    [...args, pg.limit, pg.offset],
  );
  return ok(res, rows.map(adminUserDto), pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

r.get('/users/:id', authorize('user.read:any_private'), validate({ params: uuidParam }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id,u.email,p.display_name,u.status,u.created_at,u.preferred_lang,u.updated_at,
      COALESCE(json_agg(DISTINCT jsonb_build_object('code',ro.code,'scopeType',ur.scope_type,'scopeId',ur.scope_id)) FILTER (WHERE ro.id IS NOT NULL),'[]'::json) AS roles
     FROM users u
     LEFT JOIN profiles p ON p.user_id=u.id
     LEFT JOIN user_roles ur ON ur.user_id=u.id
     LEFT JOIN roles ro ON ro.id=ur.role_id
     WHERE u.id=$1
     GROUP BY u.id,u.email,p.display_name,u.status,u.created_at,u.preferred_lang,u.updated_at`,
    [req.params.id],
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return ok(res, adminUserDto(rows[0]), withRequestMeta(req));
}));

r.get('/audit-logs', authorize('audit.read'), validate({ query: z.object({
  actor: z.string().uuid().optional(),
  action: z.string().max(120).optional(),
  entity: z.string().max(120).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const args = [];
  const where = [];
  if (req.query.actor) { args.push(req.query.actor); where.push(`actor_id=$${args.length}`); }
  if (req.query.action) { args.push(req.query.action); where.push(`action=$${args.length}`); }
  if (req.query.entity) { args.push(req.query.entity); where.push(`entity_type=$${args.length}`); }
  if (req.query.dateFrom) { args.push(req.query.dateFrom); where.push(`created_at>=$${args.length}`); }
  if (req.query.dateTo) { args.push(req.query.dateTo); where.push(`created_at<=$${args.length}`); }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const count = await pool.query(`SELECT COUNT(*)::int AS total FROM audit_logs ${whereSql}`, args);
  const { rows } = await pool.query(`SELECT * FROM audit_logs ${whereSql} ORDER BY created_at DESC LIMIT $${args.length + 1} OFFSET $${args.length + 2}`, [...args, pg.limit, pg.offset]);
  return ok(res, rows, pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

r.post('/retention/jobs', authorize('system.retention.run'), validate({ body: z.object({
  policyId: z.string().uuid().optional(),
  dryRun: z.boolean().optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO outbox_events (event_type,aggregate_type,payload,status,available_at)
     VALUES ('system.retention.run','system',$1::jsonb,'pending',now()) RETURNING id`,
    [JSON.stringify({ requestedBy: req.user.id, policyId: req.body.policyId || null, dryRun: req.body.dryRun ?? true })],
  );
  await audit({ actorId: req.user.id, action: 'system.retention.request', entityType: 'outbox_event', entityId: rows[0].id, requestId: req.requestId });
  res.status(202);
  return ok(res, { jobId: rows[0].id }, withRequestMeta(req));
}));

r.get('/outbox', authorize('audit.read'), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(`SELECT status,COUNT(*)::int AS count FROM outbox_events GROUP BY status ORDER BY status`);
  const health = Object.fromEntries(rows.map((row) => [row.status, row.count]));
  return ok(res, { health, oldestPendingAt: null }, withRequestMeta(req));
}));

r.post('/outbox/:id/retry', authorize('audit.read'), validate({ params: z.object({ id: z.string().uuid() }) }), asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query(`UPDATE outbox_events SET status='pending', attempts=attempts+1, available_at=now(), last_error=NULL WHERE id=$1 AND status='dead'`, [req.params.id]);
  if (!rowCount) throw new AppError('NOT_FOUND');
  return ok(res, { ok: true }, withRequestMeta(req));
}));

r.post('/search/reindex', authorize('system.search.reindex'), validate({ body: z.object({ full: z.boolean().optional() }).strict().optional() }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `INSERT INTO outbox_events (event_type,aggregate_type,payload,status,available_at)
     VALUES ('search.reindex','search',$1::jsonb,'pending',now()) RETURNING id`,
    [JSON.stringify({ requestedBy: req.user.id, full: req.body?.full ?? false })],
  );
  await audit({ actorId: req.user.id, action: 'search.reindex.request', entityType: 'outbox_event', entityId: rows[0].id, requestId: req.requestId });
  res.status(202);
  return ok(res, { jobId: rows[0].id }, withRequestMeta(req));
}));

r.get('/backups/status', authorize('system.backup.read'), asyncHandler(async (req, res) => ok(res, {
  status: 'unknown',
  lastBackupAt: null,
  checkedAt: new Date().toISOString(),
}, withRequestMeta(req))));

r.post('/users/:id/roles', authorize('system.role.grant'), validate({
  params: uuidParam,
  body: z.object({
    roleCode: z.string().min(1),
    scopeType: z.enum(['global','organization','region','category']).optional(),
    scopeId: z.string().uuid().nullable().optional(),
    reason: z.string().optional(),
  }).strict(),
}), asyncHandler(async (req, res) => {
  const { roleCode, reason = null } = req.body;
  let { scopeType = 'global', scopeId = null } = req.body;
  if (scopeType === 'global') { scopeType = null; scopeId = null; }
  if ((scopeType === null) !== (scopeId === null)) throw new AppError('VALIDATION_ERROR', [{ field: 'scopeId', issue: 'scopeType and scopeId must both be set or both be null' }]);
  const role = await pool.query(`SELECT id,code FROM roles WHERE code=$1`, [roleCode]);
  if (!role.rows[0]) throw new AppError('NOT_FOUND', null, 'Rôle introuvable.');
  const target = await pool.query(`SELECT id FROM users WHERE id=$1`, [req.params.id]);
  if (!target.rows[0]) throw new AppError('NOT_FOUND', null, 'Utilisateur introuvable.');
  const existing = await pool.query(
    `SELECT id FROM user_roles
     WHERE user_id=$1 AND role_id=$2
       AND COALESCE(scope_type,'')=COALESCE($3,'')
       AND COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid)=COALESCE($4,'00000000-0000-0000-0000-000000000000'::uuid)
       AND (valid_to IS NULL OR valid_to > now())`,
    [req.params.id, role.rows[0].id, scopeType, scopeId],
  );
  if (existing.rowCount) throw new AppError('CONFLICT', null, 'Ce rôle est déjà attribué à cet utilisateur.');
  const { rows } = await pool.query(
    `INSERT INTO user_roles (user_id,role_id,scope_type,scope_id,granted_by,reason)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.params.id, role.rows[0].id, scopeType, scopeId, req.user.id, reason],
  );
  await audit({ actorId: req.user.id, action: 'role.assign', entityType: 'user', entityId: req.params.id, requestId: req.requestId, details: { roleCode, scopeType: scopeType || 'global', scopeId } });
  res.status(201);
  return ok(res, rows[0], withRequestMeta(req));
}));

r.delete('/users/:id/roles/:userRoleId', authorize('system.role.grant'), validate({
  params: z.object({ id: z.string().uuid(), userRoleId: z.string().uuid() }),
  body: z.object({ reason: z.string().optional() }).strict().optional(),
}), asyncHandler(async (req, res) => {
  const { rowCount } = await pool.query(`UPDATE user_roles SET valid_to=now(), updated_at=now() WHERE id=$1 AND user_id=$2 AND (valid_to IS NULL OR valid_to > now())`, [req.params.userRoleId, req.params.id]);
  if (!rowCount) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'role.revoke', entityType: 'user', entityId: req.params.id, requestId: req.requestId, details: { userRoleId: req.params.userRoleId } });
  res.status(204).end();
}));

r.post('/users/:id/suspend', authorize('user.suspend'), validate({
  params: uuidParam,
  body: z.object({ reason: z.string().optional() }).strict(),
}), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE users u SET status='suspended', updated_at=now()
     FROM profiles p
     WHERE u.id=$1 AND p.user_id=u.id
     RETURNING u.id,u.email,p.display_name,u.status,u.created_at`,
    [req.params.id],
  );
  const row = rows[0] || (await pool.query(
    `UPDATE users SET status='suspended', updated_at=now() WHERE id=$1
     RETURNING id,email,NULL::text AS display_name,status,created_at`, [req.params.id]
  )).rows[0];
  if (!row) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'user.suspend', entityType: 'user', entityId: req.params.id, requestId: req.requestId, details: { reason: req.body.reason || null } });
  return ok(res, adminUserDto(row), withRequestMeta(req));
}));

r.post('/users/:id/unsuspend', authorize('user.suspend'), validate({
  params: uuidParam,
  body: z.object({ reason: z.string().optional() }).strict().optional(),
}), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE users u SET status='active', updated_at=now()
     FROM profiles p
     WHERE u.id=$1 AND p.user_id=u.id
     RETURNING u.id,u.email,p.display_name,u.status,u.created_at`,
    [req.params.id],
  );
  const row = rows[0] || (await pool.query(
    `UPDATE users SET status='active', updated_at=now() WHERE id=$1
     RETURNING id,email,NULL::text AS display_name,status,created_at`, [req.params.id]
  )).rows[0];
  if (!row) throw new AppError('NOT_FOUND');
  await audit({ actorId: req.user.id, action: 'user.unsuspend', entityType: 'user', entityId: req.params.id, requestId: req.requestId });
  return ok(res, adminUserDto(row), withRequestMeta(req));
}));

export default r;
