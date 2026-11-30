import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { CorrectionPage } from './CorrectionPage.jsx';

describe('CorrectionPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the change summary without an idempotency key', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ data: { id: 'version-2' } }),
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
    const [input, init] = fetchMock.mock.calls[0];
    expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/submissions/submission-1/corrections');
    expect(JSON.parse(init.body)).toEqual({
      changeSummary: 'Mise à jour de la description',
      isMajorChange: false,
    });
    expect(init.headers['Idempotency-Key']).toBeUndefined();
  });
});
