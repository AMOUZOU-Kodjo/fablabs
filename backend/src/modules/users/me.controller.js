import { ok, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { AppError } from '../../shared/errors/app-error.js';
import { meService } from './me.service.js';

function requestMeta(req) {
  return { requestId: req.requestId, ip: req.ip, userAgent: req.get('user-agent') };
}

export const meController = {
  async getMe(req, res) { return ok(res, await meService.getMe(req.user.id), withRequestMeta(req)); },
  async patchMe(req, res) { return ok(res, await meService.patchMe(req.user.id, req.body, requestMeta(req)), withRequestMeta(req)); },
  async patchLang(req, res) { return ok(res, await meService.patchLang(req.user.id, req.body.lang, requestMeta(req)), withRequestMeta(req)); },
  async patchPassword(req, res) { await meService.patchPassword(req.user, req.body, requestMeta(req)); return ok(res, { message: 'Mot de passe mis à jour.' }, withRequestMeta(req)); },
  async listSessions(req, res) { return ok(res, await meService.listSessions(req.user.id, req.session.id), withRequestMeta(req)); },
  async revokeSession(req, res) {
    const okRevoked = await meService.revokeSession(req.user.id, req.params.sessionId);
    if (!okRevoked) throw new AppError('NOT_FOUND');
    return noContent(res);
  },
  async getNotificationPreferences(req, res) { return ok(res, await meService.getNotificationPreferences(req.user.id), withRequestMeta(req)); },
  async patchNotificationPreferences(req, res) { return ok(res, await meService.patchNotificationPreferences(req.user.id, req.body), withRequestMeta(req)); },
  async getOrganizations(req, res) { return ok(res, await meService.getOrganizations(req.user.id), withRequestMeta(req)); },
};
