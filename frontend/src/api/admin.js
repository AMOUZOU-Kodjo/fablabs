import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listAdminUsers(filters = {}, options) {
  return requestEnvelope(`/admin/users${buildQueryString(filters)}`, options);
}

export function getAdminUser(id, options) {
  return requestEnvelope(`/admin/users/${encodeURIComponent(id)}`, options);
}

export function suspendAdminUser(id, payload = {}) {
  return api.post(`/admin/users/${encodeURIComponent(id)}/suspend`, payload);
}

export function unsuspendAdminUser(id, payload = {}) {
  return api.post(`/admin/users/${encodeURIComponent(id)}/unsuspend`, payload);
}

export function grantUserRole(id, payload) {
  return api.post(`/admin/users/${encodeURIComponent(id)}/roles`, payload);
}

export function revokeUserRole(id, userRoleId, payload = {}) {
  return api.delete(`/admin/users/${encodeURIComponent(id)}/roles/${encodeURIComponent(userRoleId)}`, payload);
}

export function listAuditLogs(filters = {}, options) {
  return requestEnvelope(`/admin/audit-logs${buildQueryString(filters)}`, options);
}

export function getOutboxHealth(options) {
  return requestEnvelope('/admin/outbox', options);
}

export function retryOutboxEvent(id) {
  return api.post(`/admin/outbox/${encodeURIComponent(id)}/retry`, {});
}

export function runRetentionJob(payload = {}) {
  return api.post('/admin/retention/jobs', payload);
}

export function triggerSearchReindex(payload = {}) {
  return api.post('/admin/search/reindex', payload);
}

export function getBackupStatus(options) {
  return requestEnvelope('/admin/backups/status', options);
}
