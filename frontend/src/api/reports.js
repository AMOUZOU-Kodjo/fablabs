import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function createReport(payload) {
  return api.post('/content-reports', payload);
}

export function listReports(filters = {}, options) {
  return requestEnvelope(`/content-reports${buildQueryString(filters)}`, options);
}

export function getReport(id, options) {
  return requestEnvelope(`/content-reports/${encodeURIComponent(id)}`, options);
}

export function updateReport(id, payload) {
  return api.patch(`/content-reports/${encodeURIComponent(id)}`, payload);
}
