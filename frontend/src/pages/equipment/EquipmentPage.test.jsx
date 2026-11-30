import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { EquipmentPage } from './EquipmentPage.jsx';

const ARCHIVE_ID = '55555555-5555-4555-8555-555555555555';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('EquipmentPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('switches between equipment models and units', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/equipment/models')) {
        return jsonResponse({
          data: [
            {
              archiveItemId: ARCHIVE_ID,
              title: 'Imprimante 3D',
              manufacturer: 'Prusa',
              modelName: 'MK4',
              category: '3d_printer',
              technicalSpecs: { material: 'PLA' },
            },
          ],
          meta: { total: 1 },
        });
      }
      if (url.pathname.endsWith('/equipment/units')) {
        return jsonResponse({
          data: [
            {
              id: 'unit-1',
              modelId: ARCHIVE_ID,
              organizationId: 'org-1',
              inventoryCode: 'INV-001',
              conditionStatus: 'good',
              acquiredOn: '2026-01-01',
            },
          ],
          meta: { total: 1 },
        });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<EquipmentPage />, { route: '/equipements' });

    expect(await screen.findByRole('link', { name: /imprimante 3d/i })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Unités' }));
    expect(await screen.findByText('INV-001')).toBeInTheDocument();
  });
});
