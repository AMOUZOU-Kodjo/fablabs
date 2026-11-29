import { requestEnvelope } from './client.js';
import { buildQueryString } from '../utils/query.js';

export function listModerationQueue(filters = {}, options) {
  return requestEnvelope(`/moderation/queue${buildQueryString(filters)}`, options);
}

export function getModerationWorkload(options) {
  return requestEnvelope('/moderation/workload', options);
}

export function listEligibleModerators(params = {}, options) {
  return requestEnvelope(`/moderators/eligible${buildQueryString(params)}`, options);
}

export function listAvailability(params = {}, options) {
  return requestEnvelope(`/moderation/availability${buildQueryString(params)}`, options);
}
