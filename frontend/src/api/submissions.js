import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listSubmissions(filters = {}, options) {
  return requestEnvelope(`/submissions${buildQueryString(filters)}`, options);
}

export function getSubmission(id, options) {
  return requestEnvelope(`/submissions/${encodeURIComponent(id)}`, options);
}

export function getSubmissionHistory(id, options) {
  return requestEnvelope(`/submissions/${encodeURIComponent(id)}/history`, options);
}

export function getSubmissionDecisions(id, options) {
  return requestEnvelope(`/submissions/${encodeURIComponent(id)}/decisions`, options);
}

export function submitCorrection(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/corrections`, payload);
}
