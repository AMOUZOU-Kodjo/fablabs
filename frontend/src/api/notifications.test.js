import { afterEach, describe, expect, it, vi } from 'vitest';
import { listNotifications, markNotificationRead, markNotificationsRead } from './notifications.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('notifications api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists unread notifications with contract filters', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: [{ id: 'notification-1' }], meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await listNotifications({ limit: 50, unread: 'true' });

    expect(result.data[0].id).toBe('notification-1');
    const url = new URL(fetchMock.mock.calls[0][0], 'http://localhost');
    expect(url.pathname).toBe('/api/v1/notifications');
    expect(url.searchParams.get('unread')).toBe('true');
    expect(url.searchParams.get('limit')).toBe('50');
  });

  it('marks all or one notification as read', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { updated: 2 }, meta: {} }))
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'notification-1', readAt: '2026-01-01T00:00:00Z' }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    await markNotificationsRead();
    await markNotificationRead('notification-1');

    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').pathname).toBe('/api/v1/notifications/read-all');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(new URL(fetchMock.mock.calls[1][0], 'http://localhost').pathname).toBe('/api/v1/notifications/notification-1/read');
    expect(fetchMock.mock.calls[1][1].method).toBe('PATCH');
  });
});
