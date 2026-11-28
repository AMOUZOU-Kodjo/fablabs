import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePagination, pageMeta } from '../src/shared/utils/pagination.js';
import { normalizeLang, pickLang } from '../src/shared/utils/lang.js';
import { sha256 } from '../src/shared/utils/crypto.js';

test('pagination parse and meta', () => {
  const p = parsePagination({ page: '2', pageSize: '10' });
  assert.deepEqual({ page: p.page, pageSize: p.pageSize, offset: p.offset, limit: p.limit }, { page: 2, pageSize: 10, offset: 10, limit: 10 });
  const meta = pageMeta({ requestId: 'r1' }, { ...p, total: 21 });
  assert.equal(meta.totalPages, 3);
  assert.equal(meta.requestId, 'r1');
  assert.equal(pageMeta({ requestId: 'r1' }, { ...p, total: 0 }).totalPages, 0);
});

test('lang helper normalise la langue demandee', () => {
  assert.equal(normalizeLang('en-US'), 'en');
  assert.equal(normalizeLang('de,en;q=0.9'), 'en');
  assert.equal(normalizeLang('tg'), null);
  assert.deepEqual(pickLang(undefined, 'en-GB,en;q=0.9'), { lang: 'en', resolvedLang: 'en', translationFallback: false });
  assert.deepEqual(pickLang('fr', 'en'), { lang: 'fr', resolvedLang: 'fr', translationFallback: false });
});

test('sha256 deterministic', () => {
  assert.equal(sha256('abc'), sha256('abc'));
  assert.notEqual(sha256('abc'), sha256('abcd'));
});
