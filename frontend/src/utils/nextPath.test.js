import { describe, expect, it } from 'vitest';
import { safeNextPath } from './nextPath.js';

describe('safeNextPath', () => {
  it('keeps internal absolute paths', () => {
    expect(safeNextPath('/espace/profil?tab=1')).toBe('/espace/profil?tab=1');
  });

  it('rejects external, protocol-relative and malformed paths', () => {
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('javascript:alert(1)')).toBe('/');
    expect(safeNextPath('/bad\\path')).toBe('/');
  });
});
