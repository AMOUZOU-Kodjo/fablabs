import { ok, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { notificationsService } from './notifications.service.js';

export const notificationsController = {
  async list(req, res) { return ok(res, await notificationsService.list(req.user, req.query), withRequestMeta(req)); },
  async markRead(req, res) { await notificationsService.markRead(req.user, req.body || {}); return noContent(res); },
  async markOneRead(req, res) { await notificationsService.markRead(req.user, { notificationIds: [req.params.id] }); return noContent(res); },
};
