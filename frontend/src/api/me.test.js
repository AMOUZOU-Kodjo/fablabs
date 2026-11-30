import { afterEach, describe, expect, it, vi } from 'vitest';
import { getMe, listSessions, patchMeLang, patchMeProfile, revokeSession } from './me.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

function emptyResponse() {
  return { ok: true, status: 204, text: async () => '' };
}

describe('me api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the profile, sessions and updates the language', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'user-1', preferredLang: 'fr' } }))
      .mockResolvedValueOnce(jsonResponse({ data: [{ id: 'session-1' }] }))
      .mockResolvedValueOnce(jsonResponse({ data: { preferredLang: 'en' } }));
    vi.stubGlobal('fetch', fetchMock);

    expect((await getMe()).data.preferredLang).toBe('fr');
    expect((await listSessions()).data[0].id).toBe('session-1');
    expect((await patchMeLang('en')).preferredLang).toBe('en');

    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').pathname).toBe('/api/v1/me');
    expect(new URL(fetchMock.mock.calls[1][0], 'http://localhost').pathname).toBe('/api/v1/me/sessions');
    const [input, init] = fetchMock.mock.calls[2];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/me/lang');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ lang: 'en' });
  });

  it('updates the profile through /me/profile', async () => {
    const profile = {
      id: 'user-1',
      preferredLang: 'fr',
      profile: { displayName: 'Membre', bio: 'Biographie', locale: 'fr', publicProfile: true },
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: profile }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await patchMeProfile({ displayName: 'Membre', bio: 'Biographie', publicProfile: true });

    expect(result).toEqual(profile);
    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/me/profile');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body)).toEqual({ displayName: 'Membre', bio: 'Biographie', publicProfile: true });
  });

  it('revokes a session by its id', async () => {
    const fetchMock = vi.fn().mockResolvedValue(emptyResponse());
    vi.stubGlobal('fetch', fetchMock);

    await revokeSession('session-1');

    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/me/sessions/session-1');
    expect(init.method).toBe('DELETE');
  });
});
