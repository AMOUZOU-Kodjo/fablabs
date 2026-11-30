import { API_BASE_URL } from '../constants/config.js';

export function mediaUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//.test(value)) return value;
  if (value.startsWith('/api/v1/')) return `${API_BASE_URL}${value.slice('/api/v1'.length)}`;
  return value;
}
