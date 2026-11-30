import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { OrganizationsPage } from './OrganizationsPage.jsx';

const ORGANIZATION_ID = '44444444-4444-4444-8444-444444444444';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('OrganizationsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders public organizations from URL filters', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/organizations')) {
        expect(url.searchParams.get('q')).toBe('fab');
        return jsonResponse({
          data: [
            {
              id: ORGANIZATION_ID,
              name: 'FabLab Lomé',
              orgType: 'fablab',
              verificationStatus: 'verified',
              region: { name: 'Maritime' },
            },
          ],
          meta: { total: 1 },
        });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<OrganizationsPage />, { route: '/organisations?q=fab' });

    expect(await screen.findByRole('link', { name: /fablab lomé/i })).toHaveAttribute(
      'href',
      `/organisations/${ORGANIZATION_ID}`,
    );
    expect(screen.getAllByText(/fablab/i).length).toBeGreaterThan(0);
  });
});
