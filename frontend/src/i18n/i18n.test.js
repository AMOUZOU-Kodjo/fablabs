import { describe, expect, it } from 'vitest';
import i18n from './index.js';

describe('i18n', () => {
  it('loads French and English translations', () => {
    expect(i18n.getResourceBundle('fr', 'translation').home.title).toBe(
      'Archives des FabLabs au Togo',
    );
    expect(i18n.getResourceBundle('en', 'translation').home.title).toBe(
      'Archives of FabLabs in Togo',
    );
  });
});
