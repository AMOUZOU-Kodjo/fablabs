import { api, requestEnvelope } from './client.js';

export function createUploadIntent(payload) {
  return api.post('/files/upload-intents', payload);
}

export function completeUpload(fileId, payload = {}) {
  return api.post(`/files/${encodeURIComponent(fileId)}/complete`, payload);
}

export function getFile(fileId, options) {
  return requestEnvelope(`/files/${encodeURIComponent(fileId)}`, options);
}

export function deleteFile(fileId) {
  return api.delete(`/files/${encodeURIComponent(fileId)}`);
}

export function getFileDownloadUrl(fileId) {
  return `/files/${encodeURIComponent(fileId)}/download`;
}
