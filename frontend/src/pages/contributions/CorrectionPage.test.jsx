import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { CorrectionPage } from './CorrectionPage.jsx';

vi.mock('../../hooks/useToast.js', () => ({
  useToast: () => ({ show: vi.fn() }),
}));

describe('CorrectionPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the corrected content without an idempotency key', async () => {
    const fetchMock = vi.fn(async (input, init) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/submissions/submission-1') && (!init || init.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            data: {
              id: 'submission-1',
              currentVersion: {
                payload: {
                  translations: [{ lang: 'fr', title: 'Titre existant', summary: 'Résumé existant', body: 'Corps existant', tags: ['tag'] }],
                  fileIds: ['file-1'],
                },
              },
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: { id: 'version-2' } }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <Routes>
        <Route path={ROUTES.submissionCorrections} element={<CorrectionPage />} />
        <Route path={ROUTES.submissionDetail} element={<div />} />
      </Routes>,
      { route: '/espace/soumissions/submission-1/corrections' },
    );

    fireEvent.change(await screen.findByLabelText('Résumé des modifications'), {
      target: { value: 'Mise à jour de la description' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer la correction' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const correctionCall = fetchMock.mock.calls.find(([input, init]) => {
      const url = new URL(input, 'http://localhost');
      return url.pathname.endsWith('/corrections') && init?.method === 'POST';
    });
    expect(correctionCall).toBeTruthy();
    const [, init] = correctionCall;
    expect(new URL(correctionCall[0], 'http://localhost').pathname).toBe('/api/v1/submissions/submission-1/corrections');
    expect(JSON.parse(init.body)).toEqual({
      translations: [{ lang: 'fr', title: 'Titre existant', summary: 'Résumé existant', body: 'Corps existant', tags: ['tag'] }],
      fileIds: ['file-1'],
      changeSummary: 'Mise à jour de la description',
      isMajorChange: false,
    });
    expect(init.headers['Idempotency-Key']).toBeUndefined();
  });
});
