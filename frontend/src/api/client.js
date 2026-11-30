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

async function readPayload(response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

function throwApiError(payload, response, requestId, { silent = false } = {}) {
  const errorData = payload?.error || {};
  const error = new ApiError({
    status: response.status,
    code: errorData.code || `HTTP_${response.status}`,
    message: errorData.message,
    details: errorData.details,
    requestId: errorData.requestId || payload?.requestId || requestId,
  });
  if (response.status === 401 && !silent && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('api:unauthenticated', { detail: error }));
  }
  throw error;
}

async function performRequest(path, options, idempotencyKey) {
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
    headers['Idempotency-Key'] = options.idempotencyKey || idempotencyKey;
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

  return { response, payload: await readPayload(response), requestId };
}

export async function requestEnvelope(path, options = {}) {
  const idempotencyKey = options.idempotencyKey || newIdempotencyKey();
  let attempt = await performRequest(path, options, idempotencyKey);

  if (
    attempt.response.status === 403 &&
    attempt.payload?.error?.code === 'CSRF_INVALID' &&
    !options._csrfRetried
  ) {
    const session = await performRequest('/auth/session', {
      method: 'GET',
      signal: options.signal,
    }, idempotencyKey);
    if (!session.response.ok) {
      throwApiError(session.payload, session.response, session.requestId, {
        silent: options._skipUnauthEvent,
      });
    }
    const refreshedToken = session.payload?.data?.csrfToken || session.payload?.csrfToken;
    if (refreshedToken) setCsrfToken(refreshedToken);
    attempt = await performRequest(
      path,
      { ...options, _csrfRetried: true, idempotencyKey, requestId: options.requestId },
      idempotencyKey,
    );
  }

  if (!attempt.response.ok) {
    throwApiError(attempt.payload, attempt.response, attempt.requestId, {
      silent: options._skipUnauthEvent,
    });
  }

  return {
    data: attempt.payload.data !== undefined ? attempt.payload.data : attempt.payload,
    meta: attempt.payload.meta || {},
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
