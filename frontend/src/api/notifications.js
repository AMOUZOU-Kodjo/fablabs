import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listNotifications(filters = {}, options) {
  return requestEnvelope(`/notifications${buildQueryString(filters)}`, options);
}

export function markNotificationsRead(notificationIds) {
  return api.post('/notifications/mark-read', {
    notificationIds: notificationIds.length ? notificationIds : undefined,
  });
}

export function markNotificationRead(id) {
  return api.post(`/notifications/${encodeURIComponent(id)}/read`);
}
