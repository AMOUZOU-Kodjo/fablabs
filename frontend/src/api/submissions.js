import { api, requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listSubmissions(filters = {}, options) {
  return requestEnvelope(`/submissions${buildQueryString(filters)}`, options);
}

export function getSubmissionStats(filters = {}, options) {
  return requestEnvelope(`/submissions/stats${buildQueryString(filters)}`, options);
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

export function createSubmission(payload) {
  return api.post('/submissions', payload);
}

export function submitCorrection(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/corrections`, payload);
}

export function decideSubmission(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/decisions`, payload);
}

export function publishSubmission(id, payload = {}) {
  return api.post(`/submissions/${encodeURIComponent(id)}/publish`, payload);
}

export function withdrawSubmission(id, payload = {}) {
  return api.post(`/submissions/${encodeURIComponent(id)}/withdraw`, payload);
}

export function deleteSubmission(id) {
  return api.delete(`/submissions/${encodeURIComponent(id)}`);
}

export function suspendSubmission(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/suspend`, payload);
}

export function restoreSubmission(id, payload = {}) {
  return api.post(`/submissions/${encodeURIComponent(id)}/restore`, payload);
}

export function archiveSubmission(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/archive`, payload);
}

export function listSubmissionAssignments(id, options) {
  return requestEnvelope(`/submissions/${encodeURIComponent(id)}/assignments`, options);
}

export function createSubmissionAssignment(id, payload) {
  return api.post(`/submissions/${encodeURIComponent(id)}/assignments`, payload);
}

export function deleteSubmissionAssignment(id, assignmentId, payload) {
  return api.delete(`/submissions/${encodeURIComponent(id)}/assignments/${encodeURIComponent(assignmentId)}`, payload);
}

export function listSubmissionRecommendations(id, options) {
  return requestEnvelope(`/submissions/${encodeURIComponent(id)}/assignments/recommendations`, options);
}

export function generateSubmissionRecommendations(id, payload = {}) {
  return api.post(`/submissions/${encodeURIComponent(id)}/assignments/recommendations`, payload);
}
