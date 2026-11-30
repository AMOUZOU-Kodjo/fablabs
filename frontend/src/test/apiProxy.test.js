import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

let onRequest;

beforeAll(async () => {
  ({ onRequest } = await import('../../functions/api/[[path]].js'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Pages API proxy', () => {
  it('maps /api/v1 to the Render API and forwards cookies', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { authenticated: false } }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': 'csrf=token; Path=/; HttpOnly',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const request = new Request('https://fablabs.pages.dev/api/v1/auth/session', {
      headers: { Cookie: 'session=abc' },
    });
    const response = await onRequest({
      request,
      env: { BACKEND_ORIGIN: 'https://backend.onrender.com' },
    });

    const [target, init] = fetchMock.mock.calls[0];
    expect(target.origin).toBe('https://backend.onrender.com');
    expect(target.pathname).toBe('/api/v1/auth/session');
    expect(init.headers.get('cookie')).toBe('session=abc');
    expect(init.body).toBeUndefined();
    expect(response.headers.get('set-cookie')).toContain('csrf=token');
  });

  it('forwards POST bodies to the Render API', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const request = new Request('https://fablabs.pages.dev/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.test' }),
    });
    await onRequest({
      request,
      env: { BACKEND_ORIGIN: 'https://backend.onrender.com/' },
    });

    const [target, init] = fetchMock.mock.calls[0];
    expect(target.pathname).toBe('/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(new TextDecoder().decode(init.body)).toBe('{"email":"a@b.test"}');
  });

  it('uses the default backend origin when the environment omits it', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const request = new Request('https://fablabs.pages.dev/api/v1/stats/public');
    await onRequest({ request, env: {} });

    const [target] = fetchMock.mock.calls[0];
    expect(target.origin).toBe('https://fablabs-backend.onrender.com');
    expect(target.pathname).toBe('/api/v1/stats/public');
  });
});
