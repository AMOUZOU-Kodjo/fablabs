import { afterEach, describe, expect, it, vi } from 'vitest';
import { publicApi } from './public.js';

function jsonResponse(payload) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(payload),
  };
}

describe('publicApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends public query parameters and returns the response envelope', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        data: [{ id: 'archive-1', title: 'Imprimante 3D' }],
        meta: { total: 1, translationFallback: true },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await publicApi.listArchives({ q: 'imprimante', page: 2, empty: '' });

    expect(result.data).toEqual([{ id: 'archive-1', title: 'Imprimante 3D' }]);
    expect(result.meta).toEqual({ total: 1, translationFallback: true });
    const [input, init] = fetchMock.mock.calls[0];
    const url = new URL(input, 'http://localhost');
    expect(url.pathname).toBe('/api/v1/archives');
    expect(url.searchParams.get('q')).toBe('imprimante');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.has('empty')).toBe(false);
    expect(init.headers['Accept-Language']).toBe('fr');
    expect(init.credentials).toBe('include');
  });

  it('encodes detail identifiers in the URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {}, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    await publicApi.getArchive('id with space', { lang: 'en' });

    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').pathname).toBe('/api/v1/archives/id%20with%20space');
  });
});
