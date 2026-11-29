import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listNotifications(filters = {}, options) {
  return requestEnvelope(`/notifications${buildQueryString(filters)}`, options);
}

export function getUnreadCount(options) {
  return requestEnvelope('/notifications/unread-count', options);
}

export function markNotificationsRead() {
  return api.post('/notifications/read-all');
}

export function markNotificationRead(id) {
  return api.patch(`/notifications/${encodeURIComponent(id)}/read`);
}
