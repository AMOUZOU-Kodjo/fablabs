import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';
process.env.R2_ENDPOINT = 'https://example.r2.cloudflarestorage.com';
process.env.R2_BUCKET = 'test-bucket';
process.env.R2_ACCESS_KEY_ID = 'test-key';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret';

globalThis.__poolQueue = [];
globalThis.__poolCalls = [];

const loader = `
export async function resolve(specifier, context, next) {
  const url = new URL(specifier, context.parentURL).href;
  if (url.endsWith('/src/db/pool.js')) {
    const stub = 'export const pool = { query: async (sql, params) => { const q = globalThis.__poolQueue?.shift(); if (!q) throw new Error("Unexpected query: " + sql); globalThis.__poolCalls.push({ sql, params }); return { rows: q.rows || [], rowCount: q.rowCount ?? (q.rows || []).length }; }, on: () => {} };';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  return next(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);

const { default: app } = await import('../src/app/app.js');
const server = app.listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}/api/v1`;

const ARCHIVE_ID = '11111111-1111-4111-8111-111111111111';
const ORG_ID = '22222222-2222-4222-8222-222222222222';
const REGION_ID = '33333333-3333-4333-8333-333333333333';
const FILE_ID = '44444444-4444-4444-8444-444444444444';
const VERSION_ID = '55555555-5555-4555-8555-555555555555';
const USER_ID = '66666666-6666-4666-8666-666666666666';

function queue(...responses) {
  globalThis.__poolQueue = responses;
  globalThis.__poolCalls = [];
}

async function get(path, headers = {}, options = {}) {
  const res = await fetch(`${base}${path}`, { headers: { Connection: 'close', ...headers }, redirect: options.redirect || 'follow' });
  return { status: res.status, headers: res.headers, body: res.status === 302 ? null : await res.json() };
}

function archiveRow(overrides = {}) {
  return {
    id: ARCHIVE_ID, item_type: 'equipment', sensitivity: 'public', visibility: 'public',
    editorial_status: 'published', official_status: 'none', publication_date: '2026-10-23T12:00:00Z',
    title: 'Imprimante 3D', summary: 'Résumé', resolved_lang: 'fr',
    thumbnail_url: 'https://cdn.example/thumb.jpg',
    org_id: ORG_ID, org_slug: 'fablab-lome', org_name: 'FabLab Lomé',
    region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: 'Maritime',
    created_by: USER_ID, current_version_id: VERSION_ID,
    created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-23T00:00:00Z',
    ...overrides,
  };
}

test.after(() => {
  server.closeAllConnections();
  server.close();
});

test('stats public expose les champs du contrat', async () => {
  queue({ rows: [{ c: 12 }] }, { rows: [{ c: 8 }] }, { rows: [{ c: 5 }] }, { rows: [{ c: 3 }] }, { rows: [{ c: '2026-10-23T12:00:00Z' }] });
  const res = await get('/stats/public');
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body.data).sort(), ['archiveCount', 'eventCount', 'fablabCount', 'lastPublishedAt', 'organizationCount']);
  assert.deepEqual(res.body.data, {
    archiveCount: 12, organizationCount: 8, fablabCount: 5, eventCount: 3, lastPublishedAt: '2026-10-23T12:00:00Z',
  });
  assert.ok(res.body.meta.requestId);
});

test('archives list retourne ArchiveSummary et meta de langue', async () => {
  queue({ rows: [{ total: 1 }] }, { rows: [archiveRow({ resolved_lang: 'en' })] });
  const res = await get('/archives?type=equipment&region=MAR&lang=fr&sort=publicationDate:desc&page=1&pageSize=25');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  const item = res.body.data[0];
  for (const field of ['id', 'itemType', 'title', 'summary', 'sensitivity', 'visibility', 'editorialStatus', 'officialStatus', 'publicationDate', 'organization', 'region', 'thumbnailUrl', 'resolvedLang', 'translationFallback']) {
    assert.ok(field in item, field);
  }
  assert.deepEqual(item.organization, { id: ORG_ID, name: 'FabLab Lomé', slug: 'fablab-lome' });
  assert.deepEqual(item.region, { id: REGION_ID, code: 'MAR', name: 'Maritime' });
  assert.equal(item.thumbnailUrl, 'https://cdn.example/thumb.jpg');
  assert.equal(res.body.meta.resolvedLang, 'fr');
  assert.equal(res.body.meta.translationFallback, true);
  assert.equal(res.body.meta.totalPages, 1);
});

test('archives list rejette les filtres et tri non contractuels', async () => {
  queue();
  for (const path of ['/archives?bogus=1', '/archives?type=secret', '/archives?sort=id:asc', '/archives?lang=tg', '/archives?dateFrom=2026-99-99', '/archives?pageSize=101']) {
    const res = await get(path);
    assert.equal(res.status, 400, path);
  }
  assert.equal(globalThis.__poolCalls.length, 0);
});

test('archives detail expose les champs complets et garde le 404 anti-oracle', async () => {
  queue(
    { rows: [archiveRow()] },
    { rows: [{ lang: 'fr', title: 'Imprimante 3D', summary: 'Résumé', body: 'Corps', tags: ['3d'] }] },
    { rows: [{ id: FILE_ID, role: 'main', original_filename: 'doc.pdf', mime_type: 'application/pdf', byte_size: '1234', scan_status: 'clean', public_url: 'https://cdn.example/doc.pdf' }] },
    { rows: [{ license_code: 'CC-BY', attribution_text: 'FabLab', reuse_allowed: true, valid_from: null, valid_to: null }] },
    { rows: [{ archive_item_id: ARCHIVE_ID, manufacturer: 'Marque', model_name: 'Modèle', category: '3d_printer', technical_specs: { layer: '0.2' } }] }
  );
  const res = await get(`/archives/${ARCHIVE_ID}?lang=fr`);
  assert.equal(res.status, 200);
  const data = res.body.data;
  for (const field of ['organization', 'region', 'thumbnailUrl', 'files', 'publicationAuthorization', 'specialized', 'currentVersionId', 'createdAt', 'updatedAt', 'translations']) {
    assert.ok(field in data, field);
  }
  assert.equal(data.files[0].downloadUrl, 'https://cdn.example/doc.pdf');
  assert.equal(data.publicationAuthorization.reuseAllowed, true);
  assert.equal(data.specialized.modelName, 'Modèle');
  assert.equal(data.currentVersionId, VERSION_ID);
  assert.deepEqual(res.body.meta, { ...res.body.meta, resolvedLang: 'fr', translationFallback: false });
  assert.ok(res.body.meta.requestId);

  queue();
  assert.equal((await get('/archives/not-a-uuid')).status, 400);
  queue({ rows: [archiveRow({ editorial_status: 'draft' })] });
  assert.equal((await get(`/archives/${ARCHIVE_ID}`)).status, 404);
  assert.equal(globalThis.__poolCalls.length, 1);
});

test('organizations list et detail appliquent lang, tri et publication', async () => {
  queue({ rows: [{ total: 1 }] }, { rows: [{
    id: ORG_ID, slug: 'fablab-lome', org_type: 'fablab', logo_url: null,
    verification_status: 'verified', is_published: true, name: 'FabLab Lomé',
    description: 'Description', resolved_lang: 'en',
    region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: 'Maritime',
  }] });
  const list = await get('/organizations?type=fablab&lang=fr&sort=name:asc&page=1&pageSize=25');
  assert.equal(list.status, 200);
  assert.equal(list.body.meta.translationFallback, true);
  assert.equal(list.body.data[0].orgType, 'fablab');

  queue({ rows: [{
    id: ORG_ID, slug: 'fablab-lome', org_type: 'fablab', logo_url: null,
    verification_status: 'verified', is_published: true, website: null, email_public: null, phone_public: null,
    verification_expires_at: null, location_id: REGION_ID, address_line: '1 rue', city: 'Lomé', postal_code: 'BP1',
    latitude: '6.1', longitude: '1.2',
    region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: 'Maritime',
  }] }, { rows: [{ lang: 'fr', name: 'FabLab Lomé', description: 'Description' }] });
  const detail = await get(`/organizations/${ORG_ID}?lang=fr`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.location.latitude, 6.1);
  assert.equal(detail.body.meta.translationFallback, false);

  queue();
  assert.equal((await get('/organizations?sort=created_at:asc')).status, 400);
  assert.equal((await get('/organizations/not-a-uuid')).status, 400);
  queue({ rows: [] });
  assert.equal((await get(`/organizations/${ORG_ID}`)).status, 404);
  assert.match(globalThis.__poolCalls[0].sql, /o\.is_published=true/);
});

test('search retourne SearchResultItem et meta postgres dégradée', async () => {
  queue({ rows: [{ total: 1 }] }, { rows: [{
    id: ARCHIVE_ID, item_type: 'equipment', publication_date: '2026-10-23T12:00:00Z',
    title: 'Imprimante 3D', summary: 'Résumé', tags: ['3d'], resolved_lang: 'fr',
    org_id: ORG_ID, org_name: 'FabLab Lomé',
    region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: 'Maritime',
  }] });
  const res = await get('/search?q=imprimante&type=equipment&lang=fr&sort=publicationDate:desc&page=1&pageSize=25');
  assert.equal(res.status, 200);
  const item = res.body.data[0];
  for (const field of ['archiveItemId', 'title', 'summary', 'itemType', 'region', 'organization', 'tags', 'publicationDate', 'resolvedLang', 'translationFallback']) {
    assert.ok(field in item, field);
  }
  assert.equal(item.archiveItemId, ARCHIVE_ID);
  assert.equal(res.body.meta.degraded, true);
  assert.equal(res.body.meta.searchMode, 'postgres');
  assert.equal(res.body.meta.resolvedLang, 'fr');

  queue();
  for (const path of ['/search?bogus=1', '/search?sort=id:asc', '/search?lang=tg', '/search/suggest', '/search/suggest?q=a&limit=21']) {
    assert.equal((await get(path)).status, 400, path);
  }
  assert.equal(globalThis.__poolCalls.length, 0);
});

test('search suggest limite les suggestions au contenu public publié', async () => {
  queue({ rows: [{ title: 'Imprimante 3D' }] });
  const res = await get('/search/suggest?q=imprimante&limit=20');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data, { suggestions: ['Imprimante 3D'] });
  assert.ok(res.body.meta.requestId);
  const sql = globalThis.__poolCalls[0].sql;
  assert.match(sql, /editorial_status='published'/);
  assert.match(sql, /visibility='public'/);
  assert.match(sql, /sensitivity='public'/);
});

test('map points exposent organisations et archives géolocalisées', async () => {
  queue({ rows: [
    { id: ORG_ID, type: 'organization', name: 'FabLab Lomé', org_type: 'fablab', region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: null, latitude: '6.1', longitude: '1.2' },
    { id: ARCHIVE_ID, type: 'archive', name: 'Atelier', org_type: null, region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: null, latitude: '6.2', longitude: '1.3' },
  ] });
  const res = await get('/map/points?region=MAR');
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body.data[0]).sort(), ['id', 'latitude', 'longitude', 'name', 'orgType', 'region', 'type']);
  assert.equal(res.body.data[0].orgType, 'fablab');
  assert.equal('orgType' in res.body.data[1], false);
  assert.equal(res.body.data[1].type, 'archive');
  assert.equal(res.body.data[0].latitude, 6.1);
  assert.ok(res.body.meta.requestId);
  assert.deepEqual(globalThis.__poolCalls[0].params, ['MAR', null]);

  queue();
  assert.equal((await get('/map/points?type=secret')).status, 400);
});

test('equipment models, detail et units retournent des DTO camelCase', async () => {
  queue({ rows: [{ total: 1 }] }, { rows: [{
    archive_item_id: ARCHIVE_ID, manufacturer: 'Marque', model_name: 'Modèle', category: '3d_printer',
    technical_specs: { layer: '0.2' }, title: 'Imprimante 3D', summary: 'Résumé', resolved_lang: 'en',
  }] });
  const models = await get('/equipment/models?category=3d_printer&organization=' + ORG_ID + '&lang=fr&page=1&pageSize=25');
  assert.equal(models.status, 200);
  assert.equal(models.body.data[0].modelName, 'Modèle');
  assert.equal(models.body.data[0].archiveItemId, ARCHIVE_ID);
  assert.equal(models.body.meta.translationFallback, true);

  queue({ rows: [archiveRow()] }, { rows: [{ archive_item_id: ARCHIVE_ID, manufacturer: 'Marque', model_name: 'Modèle', category: '3d_printer', technical_specs: null }] });
  const detail = await get(`/equipment/models/${ARCHIVE_ID}?lang=fr`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.technicalSpecs, null);
  assert.equal(detail.body.meta.resolvedLang, 'fr');

  queue({ rows: [{ total: 1 }] }, { rows: [{
    id: FILE_ID, model_id: ARCHIVE_ID, organization_id: ORG_ID, inventory_code: 'EQ-1',
    condition_status: 'good', acquired_on: '2026-01-01', is_publicly_listed: true,
    created_at: '2026-01-02T00:00:00Z', updated_at: '2026-01-03T00:00:00Z',
  }] });
  const units = await get(`/equipment/units?organization=${ORG_ID}&category=3d_printer&page=1&pageSize=25`);
  assert.equal(units.status, 200);
  assert.equal(units.body.data[0].conditionStatus, 'good');
  assert.equal(units.body.data[0].inventoryCode, 'EQ-1');

  queue();
  assert.equal((await get('/equipment/models?lang=tg')).status, 400);
  assert.equal((await get('/equipment/models/not-a-uuid')).status, 400);
});

test('events list et detail exposent les DTO et meta de langue', async () => {
  queue({ rows: [{ total: 1 }] }, { rows: [{
    archive_item_id: ARCHIVE_ID, starts_at: '2026-12-01T10:00:00Z', ends_at: '2026-12-01T12:00:00Z',
    event_format: 'hybrid', registration_url: 'https://example.tg/inscription', capacity: '20',
    title: 'Atelier', summary: 'Résumé', resolved_lang: 'fr',
    region_id: REGION_ID, region_code: 'MAR', name_fr: 'Maritime', name_en: 'Maritime',
  }] });
  const list = await get('/events?period=upcoming&region=MAR&lang=fr&page=1&pageSize=25');
  assert.equal(list.status, 200);
  assert.equal(list.body.data[0].eventFormat, 'hybrid');
  assert.equal(list.body.data[0].capacity, 20);
  assert.equal(list.body.meta.translationFallback, false);
  assert.match(globalThis.__poolCalls[0].sql, /e\.starts_at >= now\(\)/);

  queue({ rows: [archiveRow({ item_type: 'event' })] }, { rows: [{ archive_item_id: ARCHIVE_ID, starts_at: '2026-12-01T10:00:00Z', ends_at: null, event_format: 'onsite', registration_url: null, capacity: null }] });
  const detail = await get(`/events/${ARCHIVE_ID}?lang=fr`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.startsAt, '2026-12-01T10:00:00Z');
  assert.equal(detail.body.meta.resolvedLang, 'fr');

  queue();
  assert.equal((await get('/events?period=invalid')).status, 400);
});

test('projects et documents detail exposent les DTO contractuels', async () => {
  queue({ rows: [archiveRow({ item_type: 'project' })] }, { rows: [{ archive_item_id: ARCHIVE_ID, started_on: '2026-01-01', ended_on: null, budget: '1500.00', currency: 'XOF', status: 'ongoing' }] }, { rows: [{ id: FILE_ID, user_id: USER_ID, external_name: null, role_label: 'Porteur', is_primary: true }] });
  const project = await get(`/projects/${ARCHIVE_ID}?lang=fr`);
  assert.equal(project.status, 200);
  assert.equal(project.body.data.budget, 1500);
  assert.equal(project.body.data.contributors[0].isPrimary, true);
  assert.equal(project.body.meta.translationFallback, false);

  queue({ rows: [archiveRow({ item_type: 'document' })] }, { rows: [{ archive_item_id: ARCHIVE_ID, doc_type: 'report', pages: 12, language_primary: 'fr' }] });
  const document = await get(`/documents/${ARCHIVE_ID}?lang=fr`);
  assert.equal(document.status, 200);
  assert.equal(document.body.data.docType, 'report');
  assert.equal(document.body.data.languagePrimary, 'fr');

  queue();
  assert.equal((await get(`/projects/${ARCHIVE_ID}?lang=tg`)).status, 400);
  assert.equal((await get('/documents/not-a-uuid')).status, 400);
});

test('download public autorise les fichiers publics clean et masque les autres', async () => {
  const file = {
    id: FILE_ID, storage_provider: 'r2', access_class: 'public', scan_status: 'clean',
    public_url: null, storage_key: 'archive_doc/test.pdf', deleted_at: null, uploaded_by: USER_ID,
  };
  queue({ rows: [file] }, { rows: [] });
  const publicDownload = await get(`/files/${FILE_ID}/download`, {}, { redirect: 'manual' });
  assert.equal(publicDownload.status, 302);
  assert.match(publicDownload.headers.get('location'), /X-Amz-Signature=/);
  assert.equal(publicDownload.headers.get('cross-origin-resource-policy'), 'cross-origin');

  const privateFile = { ...file, access_class: 'private' };
  queue({ rows: [privateFile] }, { rows: [] });
  const privateDownload = await get(`/files/${FILE_ID}/download`);
  assert.equal(privateDownload.status, 404);
  assert.equal(globalThis.__poolCalls.length, 2);

  queue({ rows: [privateFile] }, { rows: [{ id: ARCHIVE_ID }] }, { rows: [] });
  const attachedDownload = await get(`/files/${FILE_ID}/download`, {}, { redirect: 'manual' });
  assert.equal(attachedDownload.status, 302);
  assert.match(attachedDownload.headers.get('location'), /X-Amz-Signature=/);

  queue();
  assert.equal((await get(`/files/${FILE_ID}`)).status, 401);
});
