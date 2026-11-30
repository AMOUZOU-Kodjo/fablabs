import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

globalThis.__poolQueue = [];
globalThis.__poolCalls = [];

const loader = `
export async function resolve(specifier, context, next) {
  const url = new URL(specifier, context.parentURL).href;
  if (url.endsWith('/src/db/pool.js')) {
    const stub = 'export const pool = { query: async (sql, params) => { const q = globalThis.__poolQueue?.shift(); if (!q) throw new Error("Unexpected query: " + sql); globalThis.__poolCalls.push({ sql, params }); return { rows: q.rows || [], rowCount: q.rowCount ?? (q.rows || []).length }; } };';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  if (url.endsWith('/src/db/transaction.js')) {
    const stub = 'export async function withTransaction(fn) { return fn(globalThis.__txClient); }';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  if (url.endsWith('/src/modules/permissions/authorization.service.js')) {
    const stub = 'export const authorizationService = { assert: async () => {} };';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  return next(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);

const { submissionsService } = await import('../src/modules/submissions/submissions.service.js');

const USER_ID = '11111111-1111-4111-8111-111111111111';

function queue(...responses) {
  globalThis.__poolQueue = responses;
  globalThis.__poolCalls = [];
}

test('list applies the kind and title filters for own submissions', async () => {
  queue({ rows: [{ total: 0 }] }, { rows: [] });

  const result = await submissionsService.list({ id: USER_ID }, {
    scope: 'mine',
    kind: 'new',
    q: 'imprimante',
    status: 'published',
  });

  assert.equal(result.total, 0);
  assert.match(globalThis.__poolCalls[0].sql, /s\.submission_kind=\$3/);
  assert.match(globalThis.__poolCalls[0].sql, /t\.title ILIKE \$4/);
  assert.deepEqual(globalThis.__poolCalls[0].params.slice(0, 4), [USER_ID, 'published', 'new', '%imprimante%']);
});

test('stats aggregates the statuses of own submissions', async () => {
  queue({
    rows: [
      { status: 'submitted', count: 2 },
      { status: 'in_review', count: 3 },
      { status: 'corrections_requested', count: 1 },
      { status: 'published', count: 4 },
    ],
  });

  const stats = await submissionsService.stats({ id: USER_ID }, { scope: 'mine' });

  assert.equal(stats.total, 10);
  assert.equal(stats.needsAttention, 6);
  assert.equal(stats.inReview, 3);
  assert.equal(stats.correctionsRequested, 1);
  assert.equal(stats.published, 4);
  assert.equal(stats.byStatus.draft, 0);
  assert.match(globalThis.__poolCalls[0].sql, /GROUP BY s\.editorial_status/);
});
