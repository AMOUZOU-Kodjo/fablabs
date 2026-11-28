import { requestEnvelope } from './client.js';

function buildQuery(params = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}

export const publicApi = {
  getStats: (options) => requestEnvelope('/stats/public', options),
  listArchives: (params = {}, options) =>
    requestEnvelope(`/archives${buildQuery(params)}`, options),
  getArchive: (id, params = {}, options) =>
    requestEnvelope(`/archives/${encodeURIComponent(id)}${buildQuery(params)}`, options),
  listOrganizations: (params = {}, options) =>
    requestEnvelope(`/organizations${buildQuery(params)}`, options),
  getOrganization: (id, params = {}, options) =>
    requestEnvelope(`/organizations/${encodeURIComponent(id)}${buildQuery(params)}`, options),
  search: (params = {}, options) => requestEnvelope(`/search${buildQuery(params)}`, options),
  suggest: (params = {}, options) =>
    requestEnvelope(`/search/suggest${buildQuery(params)}`, options),
  getMapPoints: (params = {}, options) =>
    requestEnvelope(`/map/points${buildQuery(params)}`, options),
  listEquipmentModels: (params = {}, options) =>
    requestEnvelope(`/equipment/models${buildQuery(params)}`, options),
  listEquipmentUnits: (params = {}, options) =>
    requestEnvelope(`/equipment/units${buildQuery(params)}`, options),
  listEvents: (params = {}, options) => requestEnvelope(`/events${buildQuery(params)}`, options),
};
