import { api, requestEnvelope } from './client.js';

export function createOrganization(payload) {
  return api.post('/organizations', payload);
}

export function updateOrganization(id, payload) {
  return api.patch(`/organizations/${encodeURIComponent(id)}`, payload);
}

export function getManagedOrganization(id, options) {
  return requestEnvelope(`/organizations/${encodeURIComponent(id)}/manage`, options);
}
