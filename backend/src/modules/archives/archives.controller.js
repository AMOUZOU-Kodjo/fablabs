import { ok, created, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { parsePagination, pageMeta } from '../../shared/utils/pagination.js';
import { archivesService } from './archives.service.js';

export const archivesController = {
  async list(req, res) { const pg = parsePagination(req.query); const out = await archivesService.list({ ...pg, query: req.query, lang: req.query.lang, acceptLanguage: req.get('accept-language') }); return ok(res, out.rows, { ...pageMeta(req, { ...pg, total: out.total }), ...out.meta }); },
  async getById(req, res) { const data = await archivesService.getById(req.params.id, req.query.lang, req.user, req.get('accept-language')); return ok(res, data, withRequestMeta(req, { resolvedLang: data.resolvedLang, translationFallback: data.translationFallback })); },
  async createDraft(req, res) { const data = await archivesService.createDraft(req.user, req.body); return created(res, data, withRequestMeta(req), `/api/v1/archives/${data.id}`); },
  async updateDraft(req, res) { return ok(res, await archivesService.updateDraft(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async addTranslation(req, res) { return created(res, await archivesService.addTranslation(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async updateTranslation(req, res) { return ok(res, await archivesService.updateTranslation(req.user, req.params.id, req.params.lang, req.body), withRequestMeta(req)); },
  async deleteTranslation(req, res) { await archivesService.deleteTranslation(req.user, req.params.id, req.params.lang); return noContent(res); },
};
