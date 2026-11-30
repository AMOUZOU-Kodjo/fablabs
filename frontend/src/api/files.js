import { api, requestEnvelope } from './client.js';

export function createUploadIntent(payload) {
  return api.post('/files/upload-intents', payload);
}

export function uploadFile(fileId, file, mimeType) {
  return api.put(`/files/${encodeURIComponent(fileId)}/upload`, file, { headers: { 'Content-Type': mimeType || file.type || 'application/octet-stream' } });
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
  return `/api/v1/files/${encodeURIComponent(fileId)}/download`;
}
