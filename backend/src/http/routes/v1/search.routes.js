import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../../shared/utils/async-handler.js';
import { validate } from '../../middlewares/validate.js';
import { ok, withRequestMeta } from '../../../shared/utils/http.js';
import { parsePagination, pageMeta, writableQuery } from '../../../shared/utils/pagination.js';
import { searchService } from '../../../modules/search/search.service.js';

const r = Router();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)));
const searchQuery = z.object({
  q: z.string().min(1).max(200).optional(),
  type: z.enum(['project','document','equipment','event','resource']).optional(),
  region: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  lang: z.enum(['fr','en']).optional(),
  organization: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i).optional(),
  category: z.string().regex(/^[a-z0-9_-]{1,64}$/).optional(),
  dateFrom: isoDate.optional(),
  dateTo: isoDate.optional(),
  sort: z.string().regex(/^(relevance|publicationDate|title):(asc|desc)$/).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
}).strict();

r.get('/', writableQuery, validate({ query: searchQuery }), asyncHandler(async (req, res) => {
  const pg = parsePagination(req.query);
  const out = await searchService.search({
    q: req.query.q, type: req.query.type, region: req.query.region, organization: req.query.organization,
    category: req.query.category, dateFrom: req.query.dateFrom, dateTo: req.query.dateTo, sort: req.query.sort,
    limit: pg.limit, offset: pg.offset, lang: req.query.lang, acceptLanguage: req.get('accept-language'),
  });
  return ok(res, out.rows, {
    ...pageMeta(req, { ...pg, total: out.total }),
    degraded: out.degraded,
    searchMode: out.searchMode,
    resolvedLang: out.resolvedLang,
    translationFallback: out.translationFallback,
  });
}));

r.get('/suggest', writableQuery, validate({ query: z.object({ q: z.string().min(1).max(200), limit: z.coerce.number().int().min(1).max(20).optional() }).strict() }), asyncHandler(async (req, res) => {
  const suggestions = await searchService.suggest(req.query.q, req.query.limit ?? 10);
  return ok(res, { suggestions }, withRequestMeta(req));
}));

export default r;
