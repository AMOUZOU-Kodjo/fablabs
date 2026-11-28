import test from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { rateLimit } from '../src/http/middlewares/rate-limit.js';

function run(middleware) {
  return new Promise((resolve) => middleware({}, {}, (error) => resolve(error)));
}

test('rate limit falls back to local counters when the database store fails', async () => {
  const originalConnect = pool.connect;
  pool.connect = async () => {
    throw new Error('database unavailable');
  };

  const middleware = rateLimit({
    scope: 'test-fallback',
    keyFn: () => 'fallback-key',
    windowMs: 60000,
    max: 1,
  });

  try {
    assert.equal(await run(middleware), undefined);
    const error = await run(middleware);
    assert.equal(error?.code, 'RATE_LIMITED');
    assert.ok(error.details.retryAfter > 0);
  } finally {
    pool.connect = originalConnect;
  }
});
