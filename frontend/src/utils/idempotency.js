export const IDEMPOTENT_PATHS = [
  { method: 'POST', pattern: /^\/submissions\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/decisions\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/assignments\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/publish\/?$/ },
  { method: 'POST', pattern: /^\/verification-cases\/[^/]+\/decision\/?$/ },
  { method: 'POST', pattern: /^\/files\/upload-intents\/?$/ },
  { method: 'POST', pattern: /^\/content-reports\/?$/ },
];

export function requiresIdempotency(method, path) {
  const normalizedPath = String(path || '').split('?')[0];
  return IDEMPOTENT_PATHS.some(
    (route) =>
      route.method === String(method || '').toUpperCase() && route.pattern.test(normalizedPath),
  );
}

export function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
