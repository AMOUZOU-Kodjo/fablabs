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
const isUuid = (value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

function periodClause(period) {
  if (period === 'upcoming') return 'AND e.starts_at >= now()';
  if (period === 'past') return 'AND e.starts_at < now()';
  return '';
}

r.get('/', writableQuery, validate({ query: z.object({
  period: z.enum(['upcoming','past']).optional(),
  region: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  organization: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional(),
  lang: z.enum(['fr','en']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const l = pickLang(req.query.lang, req.get('accept-language')).lang;
  const params = [l, req.query.region ?? null, req.query.organization ?? null];
  const where = `WHERE a.editorial_status='published' AND a.visibility='public' AND a.sensitivity='public'
    ${periodClause(req.query.period)}
    AND ($2::text IS NULL OR ${isUuid(req.query.region ?? '') ? 'r.id::text=$2' : 'r.code=$2'})
    AND ($3::uuid IS NULL OR a.organization_id=$3)`;
  const base = `FROM events e
    JOIN archive_items a ON a.id=e.archive_item_id
    LEFT JOIN locations loc ON loc.id=a.location_id
    LEFT JOIN regions r ON r.id=loc.region_id
    LEFT JOIN LATERAL (
      SELECT tr.title,tr.summary,tr.lang FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
      ORDER BY (tr.lang=$1) DESC, (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
    ) t ON true`;
  const count = await pool.query(`SELECT COUNT(*)::int AS total ${base} ${where}`, params);
  const { rows } = await pool.query(
    `SELECT e.*, t.title,t.summary,t.lang as resolved_lang,
            r.id as region_id, r.code as region_code, r.name_fr, r.name_en
     ${base} ${where}
     ORDER BY e.starts_at ${req.query.period === 'past' ? 'DESC' : 'ASC'}, a.id ASC
     LIMIT $4 OFFSET $5`,
    [...params, pg.limit, pg.offset]
  );
  return ok(res, rows.map((row) => {
    const resolvedLang = row.resolved_lang || l;
    return {
      ...mapSpecialized(row.archive_item_id, 'event', row),
      title: row.title, summary: row.summary || null,
      region: row.region_id ? { id: row.region_id, code: row.region_code, name: l === 'en' ? (row.name_en || row.name_fr) : row.name_fr } : null,
      resolvedLang, translationFallback: resolvedLang !== l,
    };
  }), { ...pageMeta(req, { ...pg, total: count.rows[0].total }), resolvedLang: l, translationFallback: rows.some((row) => (row.resolved_lang || l) !== l) });
}));

r.get('/:archiveItemId', writableQuery, validate({ params: z.object({ archiveItemId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }), query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(async (req, res) => {
  const { archive, lang, resolvedLang, translationFallback } = await loadPublicArchive(pool, req.params.archiveItemId, req.query.lang, req.get('accept-language'));
  if (archive.item_type !== 'event') throw new AppError('NOT_FOUND');
  const { rows } = await pool.query(`SELECT * FROM events WHERE archive_item_id=$1`, [archive.id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return ok(res, { ...mapSpecialized(archive.id, 'event', rows[0]), title: archive.title, summary: archive.summary || null, resolvedLang, translationFallback }, withRequestMeta(req, { resolvedLang, translationFallback }));
}));

export default r;
