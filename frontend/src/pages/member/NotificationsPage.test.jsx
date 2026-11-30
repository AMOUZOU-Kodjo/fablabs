import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { NotificationsPage } from './NotificationsPage.jsx';

function jsonResponse(payload) {
  const text = JSON.stringify(payload);
  return { ok: true, status: 200, text: async () => text, json: async () => payload };
}

function makeFetch(notifications = []) {
  return vi.fn(async (input, init) => {
    if (init?.method === 'PATCH' || init?.method === 'POST') {
      return { ok: true, status: 204, text: async () => '' };
    }
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/notifications/unread-count')) {
      return jsonResponse({ data: { count: notifications.filter((item) => !item.readAt).length }, meta: {} });
    }
    if (url.pathname.endsWith('/notifications')) {
      return jsonResponse({ data: notifications, meta: {} });
    }
    return jsonResponse({ data: null, meta: {} });
  });
}

const notifications = [
  {
    id: 'notification-1',
    channel: 'in_app',
    type: 'submission',
    payload: { title: 'Nouvelle soumission' },
    readAt: null,
    createdAt: '2026-11-28T10:00:00Z',
  },
];

describe('NotificationsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists notifications and marks one as read', async () => {
    const fetchMock = makeFetch(notifications);
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<NotificationsPage />, { route: '/espace/notifications' });

    expect(await screen.findByText('Nouvelle soumission')).toBeTruthy();
    expect(screen.getByText('Non lue')).toBeTruthy();
    expect(screen.getAllByText('Soumission').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Marquer comme lue' }));

    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true),
    );
    const [input, init] = fetchMock.mock.calls.find(([, callInit]) => callInit?.method === 'PATCH');
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/notifications/notification-1/read');
    expect(init.method).toBe('PATCH');
  });

  it('sends the URL filters to the notifications API', async () => {
    const fetchMock = makeFetch(notifications);
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<NotificationsPage />, {
      route: '/espace/notifications?unread=true&type=moderation',
    });

    expect(await screen.findByText('Nouvelle soumission')).toBeTruthy();
    const listCall = fetchMock.mock.calls.find(([input]) => {
      const url = new URL(input, 'http://localhost');
      return url.pathname.endsWith('/notifications') && !url.pathname.endsWith('/unread-count');
    });
    const url = new URL(listCall[0], 'http://localhost');
    expect(url.searchParams.get('unread')).toBe('true');
    expect(url.searchParams.get('type')).toBe('moderation');
    expect(url.searchParams.get('limit')).toBe('50');
  });
});
