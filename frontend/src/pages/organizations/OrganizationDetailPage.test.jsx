import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { OrganizationDetailPage } from './OrganizationDetailPage.jsx';

const ORGANIZATION_ID = '88888888-8888-4888-8888-888888888888';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('OrganizationDetailPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the public organization profile and contact links', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.includes(`/organizations/${ORGANIZATION_ID}`)) {
        return jsonResponse({
          data: {
            id: ORGANIZATION_ID,
            name: 'FabLab Lomé',
            description: 'Fablab public',
            orgType: 'fablab',
            verificationStatus: 'verified',
            website: 'https://example.org',
            emailPublic: 'contact@example.org',
            phonePublic: '+228 00 00 00 00',
            region: { name: 'Maritime' },
            location: {
              addressLine: 'Rue du FabLab',
              city: 'Lomé',
              latitude: 6.13,
              longitude: 1.22,
            },
            translations: [{ lang: 'fr', name: 'FabLab Lomé', description: 'Fablab public' }],
          },
          meta: { resolvedLang: 'fr' },
        });
      }
      return jsonResponse({ data: {}, meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <Routes>
        <Route path="/organisations/:id" element={<OrganizationDetailPage />} />
      </Routes>,
      { route: `/organisations/${ORGANIZATION_ID}` },
    );

    expect(await screen.findByRole('heading', { name: /fablab lomé/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'contact@example.org' })).toHaveAttribute(
      'href',
      'mailto:contact@example.org',
    );
    expect(screen.getByRole('link', { name: /recherche/i })).toHaveAttribute(
      'href',
      `/recherche?organization=${ORGANIZATION_ID}`,
    );
  });
});
