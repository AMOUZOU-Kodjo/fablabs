import { ok, noContent, withRequestMeta } from '../../shared/utils/http.js';
import { notificationsService } from './notifications.service.js';

export const notificationsController = {
  async list(req, res) { return ok(res, await notificationsService.list(req.user, req.query), withRequestMeta(req)); },
  async unreadCount(req, res) { return ok(res, await notificationsService.unreadCount(req.user), withRequestMeta(req)); },
  async markRead(req, res) { return ok(res, { updated: await notificationsService.markRead(req.user, req.body || {}) }, withRequestMeta(req)); },
  async readAll(req, res) { return ok(res, { updated: await notificationsService.markRead(req.user, { notificationIds: [] }) }, withRequestMeta(req)); },
  async markOneRead(req, res) {
    const notification = await notificationsService.markRead(req.user, { notificationIds: [req.params.id], returnOne: req.params.id });
    return ok(res, notification, withRequestMeta(req));
  },
};
