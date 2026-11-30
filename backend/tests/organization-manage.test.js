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
  return next(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);

const { organizationsService } = await import('../src/modules/organizations/organizations.service.js');

const USER_ID = '11111111-1111-4111-8111-111111111111';
const ORG_ID = '22222222-2222-4222-8222-222222222222';
const FILE_ID = '33333333-3333-4333-8333-333333333333';

function queue(...responses) {
  globalThis.__poolQueue = responses;
  globalThis.__poolCalls = [];
}

test.beforeEach(() => {
  globalThis.__txClient = { query: async (sql, params) => {
    const q = globalThis.__poolQueue.shift();
    if (!q) throw new Error('Unexpected query: ' + sql);
    globalThis.__poolCalls.push({ sql, params });
    return { rows: q.rows || [], rowCount: q.rowCount ?? (q.rows || []).length };
  } };
});

test('create stores a verified logo and publishes the organization as a draft', async () => {
  queue(
    { rows: [{ id: FILE_ID, public_url: 'https://cdn.example/logo.png' }] },
    { rows: [{ id: ORG_ID }] },
    { rows: [] },
    { rows: [] },
    { rows: [{ id: ORG_ID, slug: 'fablab-lome', org_type: 'fablab', logo_url: 'https://cdn.example/logo.png', verification_status: 'draft', is_published: false }] },
    { rows: [{ lang: 'fr', name: 'FabLab Lomé', description: null }] },
  );

  const org = await organizationsService.create({ id: USER_ID }, {
    orgType: 'fablab',
    translations: [{ lang: 'fr', name: 'FabLab Lomé', description: null }],
    website: null,
    emailPublic: null,
    phonePublic: null,
    logoFileId: FILE_ID,
  });

  assert.equal(org.id, ORG_ID);
  assert.equal(org.logoUrl, 'https://cdn.example/logo.png');
  assert.equal(org.isPublished, false);
  assert.match(globalThis.__poolCalls[0].sql, /purpose='organization_logo'/);
  assert.match(globalThis.__poolCalls[1].sql, /is_published\)/);
  assert.match(globalThis.__poolCalls[3].sql, /'owner'/);
});

test('update keeps logo untouched when no logoFileId is supplied', async () => {
  queue(
    { rows: [{ id: ORG_ID }] },
    { rows: [{ one: 1 }] },
    { rows: [] },
    { rows: [] },
    { rows: [{ id: ORG_ID, slug: 'fablab-lome', org_type: 'fablab', logo_url: 'https://cdn.example/logo.png', verification_status: 'draft', is_published: false, website: 'https://example.test', email_public: null, phone_public: null }] },
    { rows: [{ lang: 'fr', name: 'FabLab Lomé', description: null }] },
  );

  const org = await organizationsService.update({ id: USER_ID }, ORG_ID, {
    translations: [{ lang: 'fr', name: 'FabLab Lomé', description: null }],
    website: 'https://example.test',
  });

  assert.equal(org.logoUrl, 'https://cdn.example/logo.png');
  assert.equal(org.website, 'https://example.test');
  assert.doesNotMatch(globalThis.__poolCalls[2].sql, /logo_url/);
});

test('getForEdit loads unpublished organizations for managers', async () => {
  queue(
    { rows: [{ one: 1 }] },
    { rows: [{ id: ORG_ID, slug: 'fablab-lome', org_type: 'fablab', logo_url: null, verification_status: 'draft', is_published: false, website: null, email_public: null, phone_public: null }] },
    { rows: [] },
  );

  const org = await organizationsService.getForEdit({ id: USER_ID }, ORG_ID, 'fr');

  assert.equal(org.isPublished, false);
  assert.doesNotMatch(globalThis.__poolCalls[1].sql, /is_published=true/);
});
