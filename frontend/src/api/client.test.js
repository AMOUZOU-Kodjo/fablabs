import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getCsrfToken, request, setCsrfToken } from './client.js';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

afterEach(() => {
  fetchMock.mockReset();
  setCsrfToken('');
});

function jsonResponse(data, status = 200) {
  return { ok: status < 400, status, text: async () => JSON.stringify(data) };
}

describe('api client', () => {
  it('adds request id, CSRF token and idempotency key when required', async () => {
    setCsrfToken('csrf-token');
    fetchMock.mockResolvedValue(jsonResponse({ data: { id: 'sub-1' } }));

    await request('/submissions', { method: 'POST', body: { title: 'Test' } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers['X-CSRF-Token']).toBe('csrf-token');
    expect(options.headers['Idempotency-Key']).toBeTruthy();
    expect(options.headers['Accept-Language']).toBeTruthy();
    expect(options.body).toBe(JSON.stringify({ title: 'Test' }));
  });

  it('refreshes the CSRF token and retries once when it is invalid', async () => {
    setCsrfToken('old-token');
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: { code: 'CSRF_INVALID' } }, 403))
      .mockResolvedValueOnce(jsonResponse({ data: { authenticated: true, csrfToken: 'new-token' } }))
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'org-1' } }));

    await request('/organizations', { method: 'POST', body: { name: 'FabLab' } });

    expect(fetchMock.mock.calls.length).toBe(3);
    expect(new URL(fetchMock.mock.calls[1][0], 'http://localhost').pathname).toBe('/api/v1/auth/session');
    expect(fetchMock.mock.calls[2][1].headers['X-CSRF-Token']).toBe('new-token');
    expect(fetchMock.mock.calls[2][1].body).toBe(JSON.stringify({ name: 'FabLab' }));
    expect(getCsrfToken()).toBe('new-token');
  });

  it('does not add idempotency key to non-contract routes', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { ok: true } }));

    await request('/auth/login', { method: 'POST', body: {} });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers['Idempotency-Key']).toBeUndefined();
  });

  it('maps API errors to ApiError', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'Refusé' } }, 403),
    );

    await expect(request('/admin/users')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'PERMISSION_DENIED',
    });
    expect(ApiError).toBeTruthy();
  });
});
