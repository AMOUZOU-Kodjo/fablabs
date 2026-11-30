import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ROUTES } from '../../constants/routes.js';
import { SubmissionDetailPage } from './SubmissionDetailPage.jsx';

function jsonResponse(data) {
  return { ok: true, status: 200, text: async () => JSON.stringify(data), json: async () => data };
}

function makeFetch(detail) {
  return vi.fn((input) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/submissions/submission-1/history')) {
      return Promise.resolve(
        jsonResponse({
          data: [
            {
              id: 'history-1',
              fromStatus: 'submitted',
              toStatus: 'in_review',
              createdAt: '2026-11-21T10:00:00Z',
              reason: 'Revue demandée',
            },
          ],
          meta: {},
        }),
      );
    }
    if (url.pathname.endsWith('/submissions/submission-1/decisions')) {
      return Promise.resolve(
        jsonResponse({
          data: [
            {
              id: 'decision-1',
              decision: 'request_changes',
              comment: 'Ajouter les métadonnées',
              createdAt: '2026-11-22T10:00:00Z',
            },
          ],
          meta: {},
        }),
      );
    }
    if (url.pathname.endsWith('/submissions/submission-1')) {
      return Promise.resolve(jsonResponse({ data: detail, meta: {} }));
    }
    return Promise.resolve(jsonResponse({ data: null, meta: {} }));
  });
}

const detail = {
  id: 'submission-1',
  archiveItemId: 'archive-1',
  archiveTitle: 'Imprimante 3D',
  itemType: 'equipment_model',
  submissionKind: 'new',
  editorialStatus: 'in_review',
  submittedAt: '2026-11-20T10:00:00Z',
  slaDueAt: '2026-11-30T10:00:00Z',
  slaStatus: 'at_risk',
  currentVersion: {
    id: 'version-1',
    versionNumber: 2,
    isMajorChange: false,
    createdAt: '2026-11-20T11:00:00Z',
    payload: {},
  },
  approvalProgress: {
    required: 2,
    approved: 1,
    approvers: [{ moderatorId: 'moderator-1', approvalIndex: 1, decidedAt: '2026-11-21T12:00:00Z' }],
    canApprove: false,
    reasonCannotApprove: 'PERMISSION_DENIED',
  },
  archive: { id: 'archive-1', itemType: 'equipment_model', editorialStatus: 'draft' },
};

describe('SubmissionDetailPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the submission overview, timeline, and decisions', async () => {
    const fetchMock = makeFetch(detail);
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <Routes>
        <Route path={ROUTES.submissionDetail} element={<SubmissionDetailPage />} />
      </Routes>,
      { route: '/espace/soumissions/submission-1' },
    );

    expect(await screen.findByRole('heading', { name: 'Imprimante 3D' })).toBeTruthy();
    expect(screen.getAllByText('En cours de revue').length).toBeGreaterThan(0);
    expect(screen.getByText('Échéance proche')).toBeTruthy();
    expect(screen.getByText('Soumis → En cours de revue')).toBeTruthy();
    expect(screen.getByText(/Revue demandée/)).toBeTruthy();
    expect(screen.getByText('Corrections demandées')).toBeTruthy();
    expect(screen.getByText(/Ajouter les métadonnées/)).toBeTruthy();
    expect(screen.getAllByText('Soumettre une correction').length).toBeGreaterThan(0);

    const paths = fetchMock.mock.calls.map(([input]) => new URL(input, 'http://localhost').pathname);
    expect(paths).toContain('/api/v1/submissions/submission-1');
    expect(paths).toContain('/api/v1/submissions/submission-1/history');
    expect(paths).toContain('/api/v1/submissions/submission-1/decisions');
  });
});
