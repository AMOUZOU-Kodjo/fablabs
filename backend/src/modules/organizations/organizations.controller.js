import { ok, created, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { parsePagination, pageMeta } from '../../shared/utils/pagination.js';
import { organizationsService } from './organizations.service.js';

export const organizationsController = {
  async list(req, res) { const pg = parsePagination(req.query); const out = await organizationsService.list({ ...pg, query: req.query, lang: req.query.lang, acceptLanguage: req.get('accept-language') }); return ok(res, out.rows, { ...pageMeta(req, { ...pg, total: out.total }), ...out.meta }); },
  async getById(req, res) { const data = await organizationsService.getById(req.params.id, req.query.lang, req.get('accept-language')); return ok(res, data, withRequestMeta(req, { resolvedLang: data.resolvedLang, translationFallback: data.translationFallback })); },
  async getForEdit(req, res) { const data = await organizationsService.getForEdit(req.user, req.params.id, req.query.lang, req.get('accept-language')); return ok(res, data, withRequestMeta(req, { resolvedLang: data.resolvedLang, translationFallback: data.translationFallback })); },
  async create(req, res) { const data = await organizationsService.create(req.user, req.body); return created(res, data, withRequestMeta(req), `/api/v1/organizations/${data.id}`); },
  async update(req, res) { return ok(res, await organizationsService.update(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async listMembers(req, res) { const pg = parsePagination(req.query); const out = await organizationsService.listMembers(req.user, req.params.id, pg); return ok(res, out.rows, pageMeta(req, { ...pg, total: out.total })); },
  async addMember(req, res) { return created(res, await organizationsService.addMember(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async updateMember(req, res) { return ok(res, await organizationsService.updateMember(req.user, req.params.id, req.params.membershipId, req.body), withRequestMeta(req)); },
  async removeMember(req, res) { await organizationsService.removeMember(req.user, req.params.id, req.params.membershipId); return noContent(res); },
  async listVerificationCases(req, res) { const pg = parsePagination(req.query); const out = await organizationsService.listVerificationCases(req.user, req.params.id, { ...pg, status: req.query.status }); return ok(res, out.rows, pageMeta(req, { ...pg, total: out.total })); },
  async createVerificationCase(req, res) { return created(res, await organizationsService.createVerificationCase(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async addTranslation(req, res) { return created(res, await organizationsService.addTranslation(req.user, req.params.id, req.body), withRequestMeta(req)); },
  async updateTranslation(req, res) { return ok(res, await organizationsService.updateTranslation(req.user, req.params.id, req.params.lang, req.body), withRequestMeta(req)); },
  async deleteTranslation(req, res) { await organizationsService.deleteTranslation(req.user, req.params.id, req.params.lang); return noContent(res); },
};
