import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

test('sendEmail envoie via Brevo avec api-key et expediteur', async () => {
  const previous = {
    provider: process.env.EMAIL_PROVIDER,
    apiKey: process.env.EMAIL_API_KEY,
    from: process.env.EMAIL_FROM,
    fetch: globalThis.fetch,
  };
  process.env.EMAIL_PROVIDER = 'brevo';
  process.env.EMAIL_API_KEY = 'xkeysib-test';
  process.env.EMAIL_FROM = 'FabLabs <no-reply@example.com>';
  let call;
  globalThis.fetch = async (url, options) => {
    call = { url, options };
    return { ok: true, status: 201, json: async () => ({ messageId: 'brevo-1' }) };
  };
  try {
    const { sendEmail } = await import('../src/modules/email/email.adapter.js?brevo-test');
    const messageId = await sendEmail({ to: 'user@example.com', subject: 'Sujet', html: '<p>Bonjour</p>', text: 'Bonjour' });
    assert.equal(messageId, 'brevo-1');
    assert.equal(call.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(call.options.headers['api-key'], 'xkeysib-test');
    const body = JSON.parse(call.options.body);
    assert.deepEqual(body.sender, { name: 'FabLabs', email: 'no-reply@example.com' });
    assert.deepEqual(body.to, [{ email: 'user@example.com' }]);
    assert.equal(body.subject, 'Sujet');
    assert.equal(body.htmlContent, '<p>Bonjour</p>');
    assert.equal('textContent' in body, false);
  } finally {
    globalThis.fetch = previous.fetch;
    for (const [key, value] of Object.entries({ EMAIL_PROVIDER: previous.provider, EMAIL_API_KEY: previous.apiKey, EMAIL_FROM: previous.from })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('buildVerificationEmail conserve le destinataire', async () => {
  const { buildVerificationEmail } = await import('../src/modules/email/email.templates.js?brevo-recipient-test');
  const message = buildVerificationEmail({ to: 'user@example.com', lang: 'fr', token: 'token' });
  assert.equal(message.to, 'user@example.com');
});

test('audit logs castent entity_id en varchar', async () => {
  const auth = await readFile(new URL('../src/modules/auth/auth.service.js', import.meta.url), 'utf8');
  const me = await readFile(new URL('../src/modules/users/me.service.js', import.meta.url), 'utf8');
  for (const action of ['auth.verify_email', 'auth.login', 'auth.reset_password']) {
    const line = auth.split('\n').find((value) => value.includes(`'${action}'`));
    assert.match(line, /\$1::varchar/);
  }
  const line = me.split('\n').find((value) => value.includes("'auth.change_password'"));
  assert.match(line, /\$1::varchar/);
});
