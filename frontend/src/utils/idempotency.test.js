import { describe, expect, it } from 'vitest';
import { newIdempotencyKey, requiresIdempotency } from './idempotency.js';

describe('idempotency utils', () => {
  it('matches only the contract routes', () => {
    expect(requiresIdempotency('POST', '/submissions')).toBe(true);
    expect(
      requiresIdempotency('POST', '/submissions/11111111-1111-1111-1111-111111111111/publish'),
    ).toBe(true);
    expect(requiresIdempotency('POST', '/files/upload-intents')).toBe(true);
    expect(requiresIdempotency('POST', '/content-reports?x=1')).toBe(true);
    expect(requiresIdempotency('POST', '/auth/login')).toBe(false);
    expect(requiresIdempotency('GET', '/submissions')).toBe(false);
  });

  it('creates distinct keys', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey());
  });
});
