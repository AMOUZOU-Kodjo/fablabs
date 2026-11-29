import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { NotificationsPage } from './NotificationsPage.jsx';

describe('NotificationsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lists notifications and marks one as read', async () => {
    const fetchMock = vi.fn(async (_input, init) => {
      if (init?.method === 'POST') {
        return { ok: true, status: 204, text: async () => '' };
      }
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            data: [
              {
                id: 'notification-1',
                channel: 'in_app',
                type: 'submission',
                payload: { title: 'Nouvelle soumission' },
                readAt: null,
                createdAt: '2026-11-28T10:00:00Z',
              },
            ],
            meta: {},
          }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<NotificationsPage />, { route: '/espace/notifications' });

    expect(await screen.findByText('Nouvelle soumission')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Marquer comme lue' }));

    await waitFor(() => expect(fetchMock.mock.calls.length).toBeGreaterThan(1));
    const [input, init] = fetchMock.mock.calls[1];
    expect(new URL(input).pathname).toBe('/api/v1/notifications/notification-1/read');
    expect(init.method).toBe('PATCH');
  });
});
