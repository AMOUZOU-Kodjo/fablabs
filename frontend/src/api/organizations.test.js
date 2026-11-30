import { afterEach, describe, expect, it, vi } from 'vitest';
import { createOrganization, getManagedOrganization, updateOrganization } from './organizations.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('organizations api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates an organization with public fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: { id: 'org-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await createOrganization({ orgType: 'fablab', translations: [{ lang: 'fr', name: 'FabLab' }], logoFileId: null });

    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/organizations');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body).orgType).toBe('fablab');
  });

  it('loads managed drafts and updates organizations with encoded ids', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: {} }));
    vi.stubGlobal('fetch', fetchMock);

    await getManagedOrganization('org/1');
    await updateOrganization('org/1', { website: 'https://example.test' });

    expect(fetchMock.mock.calls.map(([input]) => new URL(input, 'http://localhost').pathname)).toEqual([
      '/api/v1/organizations/org%2F1/manage',
      '/api/v1/organizations/org%2F1',
    ]);
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
  });
});
