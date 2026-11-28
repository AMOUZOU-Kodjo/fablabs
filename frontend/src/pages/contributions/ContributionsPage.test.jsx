import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ContributionsPage } from './ContributionsPage.jsx';

describe('ContributionsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the member submissions returned by the API', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          data: [
            {
              id: 'submission-1',
              archiveTitle: 'Imprimante 3D',
              submissionKind: 'new',
              editorialStatus: 'in_review',
              submittedAt: '2026-11-20T10:00:00Z',
              slaDueAt: '2026-11-30T10:00:00Z',
            },
          ],
          meta: { total: 1 },
        }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ContributionsPage />, { route: '/espace/contributions' });

    expect(await screen.findByText('Imprimante 3D')).toBeTruthy();
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.pathname).toBe('/api/v1/submissions');
    expect(url.searchParams.get('scope')).toBe('mine');
  });
});
