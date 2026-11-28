import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { writableQuery } from '../../../shared/utils/pagination.js';
import { pool } from '../../../db/pool.js';

const r = Router();
r.get('/points', writableQuery, validate({ query: z.object({
  region: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  type: z.enum(['organization','archive']).optional(),
}).strict() }), asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `WITH points AS (
       SELECT o.id, 'organization'::text AS type, ot.name, o.org_type,
              r.id AS region_id, r.code AS region_code, r.name_fr, r.name_en,
              l.latitude, l.longitude
       FROM organizations o
       JOIN locations l ON l.id=o.location_id
       LEFT JOIN regions r ON r.id=l.region_id
       LEFT JOIN LATERAL (
         SELECT t.name FROM organization_translations t WHERE t.organization_id=o.id
         ORDER BY (t.lang='fr') DESC, t.lang ASC LIMIT 1
       ) ot ON true
       WHERE o.deleted_at IS NULL AND o.is_published=true
         AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
       UNION ALL
       SELECT a.id, 'archive'::text AS type, t.title, NULL::varchar AS org_type,
              r.id AS region_id, r.code AS region_code, r.name_fr, r.name_en,
              l.latitude, l.longitude
       FROM archive_items a
       JOIN locations l ON l.id=a.location_id
       LEFT JOIN regions r ON r.id=l.region_id
       LEFT JOIN LATERAL (
         SELECT tr.title FROM archive_item_translations tr WHERE tr.archive_item_id=a.id
         ORDER BY (tr.lang='fr') DESC, tr.lang ASC LIMIT 1
       ) t ON true
       WHERE a.deleted_at IS NULL AND a.editorial_status='published'
         AND a.visibility='public' AND a.sensitivity='public'
         AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
     )
     SELECT * FROM points
     WHERE ($1::text IS NULL OR region_code=$1 OR region_id::text=$1)
       AND ($2::text IS NULL OR type=$2)
     ORDER BY type ASC, name ASC, id ASC`,
    [req.query.region ?? null, req.query.type ?? null]
  );
  return ok(res, rows.map((x) => ({
    id: x.id,
    type: x.type,
    name: x.name,
    ...(x.org_type ? { orgType: x.org_type } : {}),
    region: x.region_id ? { id: x.region_id, code: x.region_code, name: x.name_en || x.name_fr } : null,
    latitude: Number(x.latitude),
    longitude: Number(x.longitude),
  })), withRequestMeta(req));
}));

export default r;
