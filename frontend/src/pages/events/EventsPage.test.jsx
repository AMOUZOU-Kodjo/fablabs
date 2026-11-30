import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { EventsPage } from './EventsPage.jsx';

const ARCHIVE_ID = '66666666-6666-4666-8666-666666666666';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('EventsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders upcoming public events with their archive link', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/events')) {
        expect(url.searchParams.get('period')).toBe('upcoming');
        return jsonResponse({
          data: [
            {
              archiveItemId: ARCHIVE_ID,
              title: 'Atelier impression 3D',
              summary: 'Initiation',
              eventFormat: 'onsite',
              startsAt: '2026-12-10T09:00:00Z',
              endsAt: '2026-12-10T12:00:00Z',
              region: { name: 'Maritime' },
            },
          ],
          meta: { total: 1 },
        });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<EventsPage />, { route: '/evenements' });

    expect(await screen.findByRole('link', { name: /atelier impression 3d/i })).toHaveAttribute(
      'href',
      `/archives/${ARCHIVE_ID}`,
    );
  });
});
