import test from 'node:test';
import assert from 'node:assert/strict';
import { requiresIdempotency } from '../src/shared/utils/idempotency-routes.js';

const contractRoutes = [
  ['POST', '/submissions'],
  ['POST', '/submissions/11111111-1111-1111-1111-111111111111/decisions'],
  ['POST', '/submissions/11111111-1111-1111-1111-111111111111/assignments'],
  ['POST', '/submissions/11111111-1111-1111-1111-111111111111/publish'],
  ['POST', '/verification-cases/11111111-1111-1111-1111-111111111111/decision'],
  ['POST', '/files/upload-intents'],
  ['POST', '/content-reports'],
  ['POST', '/api/v1/submissions'],
  ['POST', '/api/v1/files/upload-intents'],
];

test('requiresIdempotency accepts the seven contract routes', () => {
  for (const [method, path] of contractRoutes) {
    assert.equal(requiresIdempotency(method, path), true, `${method} ${path}`);
  }
});

test('requiresIdempotency rejects non-contract routes and methods', () => {
  assert.equal(requiresIdempotency('GET', '/submissions'), false);
  assert.equal(requiresIdempotency('POST', '/submissions/11111111-1111-1111-1111-111111111111/corrections'), false);
  assert.equal(requiresIdempotency('POST', '/auth/login'), false);
  assert.equal(requiresIdempotency('POST', '/content-reports/11111111-1111-1111-1111-111111111111'), false);
});
