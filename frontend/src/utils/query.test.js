import { describe, expect, it } from 'vitest';
import {
  buildQueryString,
  filtersFromSearchParams,
  parseInteger,
  withoutEmptyValues,
} from './query.js';

describe('query utilities', () => {
  it('builds query strings and skips empty values', () => {
    expect(buildQueryString({ q: '3d', tags: ['fr', 'togo'], page: 2, empty: '' })).toBe(
      '?q=3d&tags=fr&tags=togo&page=2',
    );
  });

  it('parses positive integers with a fallback', () => {
    expect(parseInteger('3')).toBe(3);
    expect(parseInteger('0', 25)).toBe(25);
    expect(parseInteger('abc', 25)).toBe(25);
  });

  it('reads whitelisted filters and pagination from search params', () => {
    const params = new URLSearchParams('q=imp&page=2&pageSize=50&secret=1');
    expect(filtersFromSearchParams(params, ['q', 'secret', 'empty'])).toEqual({
      q: 'imp',
      secret: '1',
      page: 2,
      pageSize: 50,
    });
  });

  it('removes undefined, null and empty values', () => {
    expect(withoutEmptyValues({ q: 'imp', type: '', page: undefined, region: null })).toEqual({
      q: 'imp',
    });
  });
});
