import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ||= 'postgres://test@localhost/test';
process.env.SESSION_COOKIE_SECRET ||= 'test-session-secret-long-enough';

const { resolveStorageProvider } = await import('../src/modules/files/storage.service.js');

const configured = (...providers) => (provider) => providers.includes(provider);

test('organization_logo uses cloudinary when it is configured', () => {
  assert.equal(resolveStorageProvider('organization_logo', configured('cloudinary')), 'cloudinary');
});

test('organization_logo falls back to r2 when cloudinary is unavailable', () => {
  assert.equal(resolveStorageProvider('organization_logo', configured('r2')), 'r2');
});

test('image purposes fall back to r2 when cloudinary is unavailable', () => {
  assert.equal(resolveStorageProvider('archive_image', configured('r2')), 'r2');
});

test('document purposes keep r2 when cloudinary is unavailable', () => {
  assert.equal(resolveStorageProvider('archive_document', configured('cloudinary')), 'r2');
});

test('a purpose with no configured provider keeps its preferred provider', () => {
  assert.equal(resolveStorageProvider('organization_logo', configured()), 'cloudinary');
});
