import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function createReexamination(payload) {
  return api.post('/reexaminations', payload);
}

export function listReexaminations(filters = {}, options) {
  return requestEnvelope(`/reexaminations${buildQueryString(filters)}`, options);
}

export function getReexamination(id, options) {
  return requestEnvelope(`/reexaminations/${encodeURIComponent(id)}`, options);
}

export function decideReexamination(id, payload) {
  return api.patch(`/reexaminations/${encodeURIComponent(id)}`, payload);
}
