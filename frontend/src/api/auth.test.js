import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearCsrfToken, login, logout, rememberCsrfToken, registerUser } from './auth.js';
import { getCsrfToken } from './client.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('auth api', () => {
  afterEach(() => {
    clearCsrfToken();
    vi.unstubAllGlobals();
  });

  it('posts login credentials and returns the session envelope', async () => {
    const session = { authenticated: true, csrfToken: 'csrf-1', user: { id: 'user-1' } };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: session, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await login({ email: 'user@example.com', password: 'password123' });

    expect(result).toEqual(session);
    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(JSON.parse(init.body)).toEqual({
      email: 'user@example.com',
      password: 'password123',
    });
  });

  it('remembers the CSRF token and sends it on unsafe requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      text: async () => '',
    });
    vi.stubGlobal('fetch', fetchMock);

    rememberCsrfToken({ csrfToken: 'csrf-2' });
    expect(getCsrfToken()).toBe('csrf-2');

    await logout();

    expect(fetchMock.mock.calls[0][1].headers['X-CSRF-Token']).toBe('csrf-2');
  });

  it('posts registration payloads to the register endpoint', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: { user: { id: 'user-2' }, emailVerificationSent: true }, meta: {} }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await registerUser({ email: 'new@example.com', password: 'password123', lang: 'en' });

    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/auth/register');
    expect(JSON.parse(init.body)).toEqual({
      email: 'new@example.com',
      password: 'password123',
      lang: 'en',
    });
  });
});
