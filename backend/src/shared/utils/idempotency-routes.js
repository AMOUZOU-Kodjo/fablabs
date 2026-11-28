const IDEMPOTENT_ROUTES = [
  { method: 'POST', pattern: /^\/submissions\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/decisions\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/assignments\/?$/ },
  { method: 'POST', pattern: /^\/submissions\/[^/]+\/publish\/?$/ },
  { method: 'POST', pattern: /^\/verification-cases\/[^/]+\/decision\/?$/ },
  { method: 'POST', pattern: /^\/files\/upload-intents\/?$/ },
  { method: 'POST', pattern: /^\/content-reports\/?$/ },
];

export function requiresIdempotency(method, path) {
  const withoutQuery = String(path || '').split('?')[0];
  const normalizedPath = withoutQuery.replace(/^\/api\/v1(?=\/|$)/, '');
  return IDEMPOTENT_ROUTES.some(
    (route) => route.method === String(method || '').toUpperCase() && route.pattern.test(normalizedPath),
  );
}
