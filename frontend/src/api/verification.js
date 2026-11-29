import { api, requestEnvelope } from './client.js';

export function getVerificationCase(id, options) {
  return requestEnvelope(`/verification-cases/${encodeURIComponent(id)}`, options);
}

export function listVerificationEvidence(id, options) {
  return requestEnvelope(`/verification-cases/${encodeURIComponent(id)}/evidence`, options);
}

export function addVerificationEvidence(id, payload) {
  return api.post(`/verification-cases/${encodeURIComponent(id)}/evidence`, payload);
}

export function submitVerificationCase(id) {
  return api.post(`/verification-cases/${encodeURIComponent(id)}/submit`, {});
}

export function requestVerificationInfo(id, payload) {
  return api.post(`/verification-cases/${encodeURIComponent(id)}/request-info`, payload);
}

export function decideVerificationCase(id, payload) {
  return api.post(`/verification-cases/${encodeURIComponent(id)}/decision`, payload);
}
