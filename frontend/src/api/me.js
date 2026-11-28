import { api, requestEnvelope } from './client.js';

export function getMe(options) {
  return requestEnvelope('/me', options);
}

export function patchMeProfile(payload) {
  return api.patch('/me/profile', payload);
}

export function patchMeLang(lang) {
  return api.patch('/me/lang', { lang });
}

export function patchMePassword(payload) {
  return api.patch('/me/password', payload);
}

export function listSessions(options) {
  return requestEnvelope('/me/sessions', options);
}

export function revokeSession(sessionId) {
  return api.delete(`/me/sessions/${encodeURIComponent(sessionId)}`);
}

export function getNotificationPreferences(options) {
  return requestEnvelope('/me/notification-preferences', options);
}

export function patchNotificationPreferences(payload) {
  return api.patch('/me/notification-preferences', payload);
}

export function getMyOrganizations(options) {
  return requestEnvelope('/me/organizations', options);
}
