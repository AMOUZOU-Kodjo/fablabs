import { afterEach, describe, expect, it, vi } from 'vitest';
import { listNotifications, markNotificationRead, markNotificationsRead } from './notifications.js';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

function emptyResponse() {
  return { ok: true, status: 204, text: async () => '' };
}

describe('notifications api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists unread notifications with the implemented filters', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: [{ id: 'notification-1' }], meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await listNotifications({ limit: 50, unreadOnly: true });

    expect(result.data[0].id).toBe('notification-1');
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/notifications');
    expect(url.searchParams.get('unreadOnly')).toBe('true');
    expect(url.searchParams.get('limit')).toBe('50');
  });

  it('marks all or one notification as read', async () => {
    const fetchMock = vi.fn().mockResolvedValue(emptyResponse());
    vi.stubGlobal('fetch', fetchMock);

    await markNotificationsRead([]);
    await markNotificationRead('notification-1');

    expect(fetchMock.mock.calls[0][1].body).toBe('{}');
    expect(new URL(fetchMock.mock.calls[1][0]).pathname).toBe(
      '/api/v1/notifications/notification-1/read',
    );
  });
});
