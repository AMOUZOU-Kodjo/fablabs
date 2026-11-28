import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256 } from '../src/shared/utils/crypto.js';

test('idempotency hash stable for same payload', () => {
  const a = sha256(JSON.stringify({ method:'POST', path:'/x', body:{a:1} }));
  const b = sha256(JSON.stringify({ method:'POST', path:'/x', body:{a:1} }));
  assert.equal(a,b);
});
