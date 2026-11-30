import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

globalThis.__poolQueue = [];
globalThis.__poolCalls = [];
globalThis.__txClient = null;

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
  return next(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);

const { meService } = await import('../src/modules/users/me.service.js');

const USER_ID = '11111111-1111-4111-8111-111111111111';
const META = { requestId: 'req-1', ip: '127.0.0.1', userAgent: 'test' };

function queue(...responses) {
  globalThis.__poolQueue = responses;
  globalThis.__poolCalls = [];
}

test.beforeEach(() => {
  globalThis.__txClient = {
    query: async (sql, params) => {
      const q = globalThis.__poolQueue.shift();
      if (!q) throw new Error('Unexpected query: ' + sql);
      globalThis.__poolCalls.push({ sql, params });
      return { rows: q.rows || [], rowCount: q.rowCount ?? (q.rows || []).length };
    },
  };
});

test('patchMe updates the profile and writes an audit entry', async () => {
  queue(
    { rows: [] },
    {
      rows: [
        {
          id: USER_ID,
          email: 'user@example.com',
          email_verified_at: new Date().toISOString(),
          status: 'active',
          preferred_lang: 'fr',
          display_name: 'Nouveau nom',
          bio: 'Biographie mise à jour',
          locale: 'fr',
          public_profile: true,
        },
      ],
    },
    { rows: [] },
  );

  const updated = await meService.patchMe(
    { id: USER_ID },
    { displayName: 'Nouveau nom', bio: 'Biographie mise à jour', publicProfile: true },
    META,
  );

  assert.equal(updated.profile.displayName, 'Nouveau nom');
  assert.equal(updated.profile.bio, 'Biographie mise à jour');
  assert.equal(updated.profile.publicProfile, true);
  assert.match(globalThis.__poolCalls[0].sql, /UPDATE profiles/);
  assert.match(globalThis.__poolCalls[2].params[1], /profile\.update/);
});

test('patchLang updates both language columns in one transaction and writes an audit entry', async () => {
  queue({ rows: [] }, { rows: [] }, { rows: [] });

  const result = await meService.patchLang(USER_ID, 'en', META);

  assert.deepEqual(result, { preferredLang: 'en' });
  assert.match(globalThis.__poolCalls[0].sql, /UPDATE users SET preferred_lang/);
  assert.match(globalThis.__poolCalls[1].sql, /UPDATE profiles SET locale/);
  assert.match(globalThis.__poolCalls[2].params[1], /profile\.change_lang/);
  assert.match(globalThis.__poolCalls[2].params[8], /"lang":"en"/);
});
