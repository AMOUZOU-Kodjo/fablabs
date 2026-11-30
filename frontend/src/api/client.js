import { API_BASE_URL } from '../constants/config.js';
import { currentLang } from '../utils/date.js';
import { newIdempotencyKey, requiresIdempotency } from '../utils/idempotency.js';

export class ApiError extends Error {
  constructor({ status, code, message, details, requestId }) {
    super(message || code || 'INTERNAL_ERROR');
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'INTERNAL_ERROR';
    this.details = details || null;
    this.requestId = requestId || null;
  }
}

let csrfToken = '';

export function setCsrfToken(token) {
  csrfToken = token || '';
}

export function getCsrfToken() {
  return csrfToken;
}

function newRequestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildUrl(path) {
  if (/^https?:\/\//.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

function bodyHeaders(body, headers) {
  if (body == null || body instanceof FormData) return headers;
  return { 'Content-Type': 'application/json', ...headers };
}

function bodyPayload(body) {
  if (body == null || body instanceof FormData || body instanceof Blob || typeof body === 'string') return body;
  return JSON.stringify(body);
}

export async function requestEnvelope(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const requestId = options.requestId || newRequestId();
  const headers = {
    Accept: 'application/json',
    'Accept-Language': currentLang(),
    'X-Request-Id': requestId,
    ...bodyHeaders(options.body, options.headers || {}),
  };

  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  if (requiresIdempotency(method, path)) {
    headers['Idempotency-Key'] = options.idempotencyKey || newIdempotencyKey();
  }

  let response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers,
      body: bodyPayload(options.body),
      credentials: 'include',
      signal: options.signal,
    });
  } catch (error) {
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: error.message });
  }

  const text = await response.text();
  let payload;
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const errorData = payload.error || {};
    const error = new ApiError({
      status: response.status,
      code: errorData.code || `HTTP_${response.status}`,
      message: errorData.message,
      details: errorData.details,
      requestId: errorData.requestId || payload.requestId || requestId,
    });
    if (response.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('api:unauthenticated', { detail: error }));
    }
    throw error;
  }

  return {
    data: payload.data !== undefined ? payload.data : payload,
    meta: payload.meta || {},
  };
}

export async function request(path, options = {}) {
  const response = await requestEnvelope(path, options);
  return response.data;
}

export const api = {
  request,
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
