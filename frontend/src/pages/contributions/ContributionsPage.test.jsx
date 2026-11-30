import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ContributionsPage } from './ContributionsPage.jsx';

function jsonResponse(data) {
  const text = JSON.stringify(data);
  return { ok: true, status: 200, text: async () => text, json: async () => data };
}

function makeFetch({ submissions = [], total = 0 } = {}) {
  return vi.fn((input) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/submissions/stats')) {
      return Promise.resolve(
        jsonResponse({
          data: {
            total,
            byStatus: {},
            needsAttention: total,
            inReview: total,
            correctionsRequested: 0,
            published: 0,
          },
          meta: {},
        }),
      );
    }
    if (url.pathname.endsWith('/submissions')) {
      return Promise.resolve(jsonResponse({ data: submissions, meta: { total, pageSize: 12 } }));
    }
    return Promise.resolve(jsonResponse({ data: null, meta: {} }));
  });
}

describe('ContributionsPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the member submissions and an overview of their status', async () => {
    const fetchMock = makeFetch({
      total: 1,
      submissions: [
        {
          id: 'submission-1',
          archiveItemId: 'archive-1',
          archiveTitle: 'Imprimante 3D',
          itemType: 'equipment_model',
          submissionKind: 'new',
          editorialStatus: 'in_review',
          submittedAt: '2026-11-20T10:00:00Z',
          slaDueAt: '2026-11-30T10:00:00Z',
          slaStatus: 'on_track',
          requiredApprovals: 1,
          approvedCount: 0,
          currentVersionId: 'version-1',
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ContributionsPage />, { route: '/espace/contributions' });

    expect(await screen.findByText('Imprimante 3D')).toBeTruthy();
    expect(screen.getAllByText('En cours de revue').length).toBeGreaterThan(0);
    expect(screen.getByText('Dans les temps')).toBeTruthy();
    expect(screen.getByText('1 résultat')).toBeTruthy();

    const listCall = fetchMock.mock.calls.find(([input]) =>
      new URL(input, 'http://localhost').pathname.endsWith('/submissions'),
    );
    const url = new URL(listCall[0], 'http://localhost');
    expect(url.searchParams.get('scope')).toBe('mine');
    expect(url.searchParams.get('pageSize')).toBe('12');
  });

  it('sends the status, kind, and search filters from the URL to the API', async () => {
    const fetchMock = makeFetch({
      total: 1,
      submissions: [
        {
          id: 'submission-2',
          archiveTitle: 'Imprimante 3D',
          submissionKind: 'new',
          editorialStatus: 'corrections_requested',
          submittedAt: '2026-11-21T10:00:00Z',
          slaDueAt: '2026-12-01T10:00:00Z',
          slaStatus: 'at_risk',
          requiredApprovals: 2,
          approvedCount: 1,
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ContributionsPage />, {
      route: '/espace/contributions?status=corrections_requested&kind=new&q=imprimante',
    });

    expect(await screen.findByText('Imprimante 3D')).toBeTruthy();

    const listCall = fetchMock.mock.calls.find(([input]) =>
      new URL(input, 'http://localhost').pathname.endsWith('/submissions'),
    );
    const url = new URL(listCall[0], 'http://localhost');
    expect(url.searchParams.get('status')).toBe('corrections_requested');
    expect(url.searchParams.get('kind')).toBe('new');
    expect(url.searchParams.get('q')).toBe('imprimante');
  });
});
