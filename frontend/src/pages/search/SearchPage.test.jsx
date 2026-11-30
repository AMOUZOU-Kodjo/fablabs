import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { SearchPage } from './SearchPage.jsx';

const ARCHIVE_ID = '22222222-2222-4222-8222-222222222222';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

function searchResponse() {
  return jsonResponse({
    data: [
      {
        archiveItemId: ARCHIVE_ID,
        title: 'Imprimante 3D',
        summary: 'Machine partagée',
        itemType: 'equipment',
        tags: ['3d'],
      },
    ],
    meta: { total: 1, degraded: true, resolvedLang: 'fr' },
  });
}

describe('SearchPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders results and the degraded search notice', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/search')) return searchResponse();
      if (url.pathname.endsWith('/search/suggest')) {
        return jsonResponse({ data: { suggestions: ['imprimante 3D'] }, meta: {} });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<SearchPage />, { route: '/recherche?q=imp' });

    expect(await screen.findByRole('link', { name: /imprimante 3d/i })).toHaveAttribute(
      'href',
      `/archives/${ARCHIVE_ID}`,
    );
    expect(screen.getByText(/recherche simplifiée/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Mots-clés')).toHaveValue('imp');
    expect(screen.getByLabelText('Tri')).toHaveValue('relevance:desc');
  });

  it('shows keyboard-accessible suggestions and applies the selected one', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/search')) return searchResponse();
      if (url.pathname.endsWith('/search/suggest')) {
        return jsonResponse({ data: { suggestions: ['imprimante 3D'] }, meta: {} });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<SearchPage />, { route: '/recherche' });

    await user.type(screen.getByLabelText('Mots-clés'), 'imp');
    const option = await screen.findByRole('option', { name: /imprimante 3d/i }, { timeout: 2000 });
    await user.click(option);

    expect(screen.getByLabelText('Mots-clés')).toHaveValue('imprimante 3D');
    expect(await screen.findByRole('link', { name: /imprimante 3d/i })).toBeInTheDocument();
  });
});
