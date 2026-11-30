import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

globalThis.__poolQueue = [];
globalThis.__poolCalls = [];
globalThis.__auditCalls = [];
globalThis.__isContributor = true;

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
  if (url.endsWith('/src/shared/utils/audit.js')) {
    const stub = 'export async function audit(entry) { globalThis.__auditCalls.push(entry); }';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  if (url.endsWith('/src/modules/permissions/authorization.service.js')) {
    const stub = 'export const authorizationService = { isContributor: async () => globalThis.__isContributor, buildContext: async () => ({}), canDecideSubmission: async () => false, hasPermission: async () => true, assert: async () => {} };';
    return { url: 'data:text/javascript,' + encodeURIComponent(stub), shortCircuit: true };
  }
  return next(specifier, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loader)}`, import.meta.url);

const { submissionsService } = await import('../src/modules/submissions/submissions.service.js');

const SUB_ID = '11111111-1111-4111-8111-111111111111';
const ARCHIVE_ID = '22222222-2222-4222-8222-222222222222';
const VERSION_ID = '33333333-3333-4333-8333-333333333333';
const USER_ID = '44444444-4444-4444-8444-444444444444';

function submission(status) {
  return {
    id: SUB_ID, archive_item_id: ARCHIVE_ID, submitter_id: USER_ID, current_version_id: VERSION_ID,
    editorial_status: status, submission_kind: 'new', approval_mode: 'single', required_approvals: 1,
    assigned_moderator_id: null, sensitivity: 'public', sla_due_at: null,
    submitted_at: '2026-10-01T00:00:00Z', closed_at: null,
  };
}

function queue(...responses) {
  globalThis.__poolQueue = responses;
  globalThis.__poolCalls = [];
  globalThis.__auditCalls = [];
  globalThis.__isContributor = true;
}

test.beforeEach(() => {
  globalThis.__txClient = { query: async (sql, params) => {
    const q = globalThis.__poolQueue.shift();
    if (!q) throw new Error('Unexpected query: ' + sql);
    globalThis.__poolCalls.push({ sql, params });
    return { rows: q.rows || [], rowCount: q.rowCount ?? (q.rows || []).length };
  } };
});

test('withdraw unpublishes a contributor submission and logs the action', async () => {
  queue(
    { rows: [submission('published')] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [submission('suspended')] },
    { rows: [{ id: ARCHIVE_ID, item_type: 'project', sensitivity: 'public', editorial_status: 'suspended' }] },
    { rows: [{ title: 'Projet' }] },
    { rows: [] },
    { rows: [{ id: VERSION_ID, version_number: 1, is_major_change: false, created_at: '2026-10-01T00:00:00Z', payload: {} }] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
  );

  const result = await submissionsService.withdraw({ id: USER_ID }, SUB_ID, { reason: 'Retrait demandé' }, { requestId: 'req-1' });

  assert.equal(result.editorialStatus, 'suspended');
  assert.match(globalThis.__poolCalls[4].sql, /UPDATE archive_items SET editorial_status='suspended'/);
  assert.equal(globalThis.__auditCalls[0].action, 'submission.withdraw');
  assert.equal(globalThis.__poolCalls[2].params[4], 'Retrait demandé');
});

test('withdraw refuses a non-published submission', async () => {
  queue({ rows: [submission('in_review')] });

  await assert.rejects(
    submissionsService.withdraw({ id: USER_ID }, SUB_ID, {}, { requestId: 'req-2' }),
    (error) => error.code === 'INVALID_TRANSITION',
  );
  assert.equal(globalThis.__poolCalls.length, 1);
});
