import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ArchivesPage } from './ArchivesPage.jsx';

const ARCHIVE_ID = '11111111-1111-4111-8111-111111111111';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('ArchivesPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads URL filters and renders public archives', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/archives')) {
        expect(url.searchParams.get('type')).toBe('equipment');
        expect(url.searchParams.get('page')).toBe('2');
        return jsonResponse({
          data: [
            {
              id: ARCHIVE_ID,
              itemType: 'equipment',
              title: 'Imprimante 3D',
              summary: 'Imprimante partagée',
              publicationDate: '2026-01-10T00:00:00Z',
              organization: { name: 'FabLab Lomé' },
              region: { name: 'Maritime' },
            },
          ],
          meta: { total: 40, page: 2, pageSize: 25 },
        });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ArchivesPage />, { route: '/archives?type=equipment&page=2' });

    expect(await screen.findByRole('link', { name: /imprimante 3d/i })).toHaveAttribute(
      'href',
      `/archives/${ARCHIVE_ID}`,
    );
    expect(screen.getByLabelText('Type')).toHaveValue('equipment');
    expect(screen.getByText(/40 résultats/i)).toBeInTheDocument();
  });
});
