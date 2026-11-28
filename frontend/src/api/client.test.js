import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request, setCsrfToken } from './client.js';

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
