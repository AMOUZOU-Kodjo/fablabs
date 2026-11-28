import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { pool } from '../../../db/pool.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { loadPublicArchive, mapSpecialized } from '../../../modules/archives/archives.service.js';
import { writableQuery } from '../../../shared/utils/pagination.js';

const r = Router();
r.get('/:archiveItemId', writableQuery, validate({ params: z.object({ archiveItemId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i) }), query: z.object({ lang: z.enum(['fr','en']).optional() }).strict() }), asyncHandler(async (req, res) => {
  const { archive, resolvedLang, translationFallback } = await loadPublicArchive(pool, req.params.archiveItemId, req.query.lang, req.get('accept-language'));
  if (archive.item_type !== 'document') throw new AppError('NOT_FOUND');
  const { rows } = await pool.query(`SELECT * FROM documents WHERE archive_item_id=$1`, [archive.id]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return ok(res, {
    ...mapSpecialized(archive.id, 'document', rows[0]),
    title: archive.title, summary: archive.summary || null, resolvedLang, translationFallback,
  }, withRequestMeta(req, { resolvedLang, translationFallback }));
}));

export default r;
