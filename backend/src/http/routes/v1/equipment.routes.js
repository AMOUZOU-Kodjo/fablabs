import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { parsePagination, pageMeta, writableQuery } from '../../../shared/utils/pagination.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { pickLang } from '../../../shared/utils/lang.js';
import { loadPublicArchive, mapSpecialized } from '../../../modules/archives/archives.service.js';

const r = Router();
const category = z.string().regex(/^[a-z0-9_-]{1,64}$/).optional();
const pagination = { page: z.coerce.number().int().min(1).optional(), pageSize: z.coerce.number().int().min(1).max(100).optional() };

r.get('/models', writableQuery, validate({ query: z.object({ category, organization: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional(), lang: z.enum(['fr','en']).optional(), ...pagination }).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const l = pickLang(req.query.lang, req.get('accept-language')).lang;
  const params = [l, req.query.category ?? null, req.query.organization ?? null];
  const where = `WHERE a.editorial_status='published' AND a.visibility='public' AND a.sensitivity='public'
    AND ($2::text IS NULL OR em.category=$2) AND ($3::uuid IS NULL OR a.organization_id=$3)`;
  const base = `FROM equipment_models em JOIN archive_items a ON a.id=em.archive_item_id
    LEFT JOIN LATERAL (
      SELECT tr.title,tr.summary,tr.lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
      ORDER BY (tr.lang=$1) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
    ) t ON true`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${where}`, params);
  const { rows } = await pool.query(
    `SELECT em.*, t.title,t.summary,t.lang as resolved_lang ${base} ${where}
     ORDER BY a.publication_date DESC NULLS LAST, a.id DESC LIMIT $4 OFFSET $5`,
    [...params, pg.limit, pg.offset]
  );
  return ok(res, rows.map((row) => {
    const resolvedLang = row.resolved_lang || l;
    return { ...mapSpecialized(row.archive_item_id, 'equipment', row), title: row.title, summary: row.summary || null, resolvedLang, translationFallback: resolvedLang !== l };
  }), { ...pageMeta(req, { ...pg, total: count.rows[0].total }), resolvedLang: l, translationFallback: rows.some((row) => (row.resolved_lang || l) !== l) });
}));

r.get('/models/:archiveItemId', writableQuery, validate({ params: z.object({ archiveItemId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }), query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(async (req, res) => {
  const { archive, lang, resolvedLang, translationFallback } = await loadPublicArchive(pool, req.params.archiveItemId, req.query.lang, req.get('accept-language'));
  if (archive.item_type !== 'equipment') throw new AppError('NOT_FOUND');
  const { rows } = await pool.query(`SELECT * FROM equipment_models WHERE archive_item_id=$1`, [archive.id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return ok(res, { ...mapSpecialized(archive.id, 'equipment', rows[0]), title: archive.title, summary: archive.summary || null, resolvedLang, translationFallback }, withRequestMeta(req, { resolvedLang, translationFallback }));
}));

r.get('/units', writableQuery, validate({ query: z.object({ organization: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional(), category, ...pagination }).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const params = [req.query.organization ?? null, req.query.category ?? null];
  const where = `WHERE eu.is_publicly_listed=true AND o.deleted_at IS NULL AND o.is_published=true
    AND a.editorial_status='published' AND a.visibility='public' AND a.sensitivity='public'
    AND ($1::uuid IS NULL OR eu.organization_id=$1) AND ($2::text IS NULL OR em.category=$2)`;
  const base = `FROM equipment_units eu
    JOIN organizations o ON o.id=eu.organization_id
    JOIN equipment_models em ON em.archive_item_id=eu.model_id
    JOIN archive_items a ON a.id=em.archive_item_id`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${where}`, params);
  const { rows } = await pool.query(
    `SELECT eu.* ${base} ${where} ORDER BY eu.created_at DESC, eu.id DESC LIMIT $3 OFFSET $4`,
    [...params, pg.limit, pg.offset]
  );
  return ok(res, rows.map((u) => ({
    id: u.id, modelId: u.model_id, organizationId: u.organization_id,
    inventoryCode: u.inventory_code || null, conditionStatus: u.condition_status,
    acquiredOn: u.acquired_on || null, isPubliclyListed: Boolean(u.is_publicly_listed),
    createdAt: u.created_at, updatedAt: u.updated_at,
  })), pageMeta(req, { ...pg, total: count.rows[0].total }));
}));

export default r;
