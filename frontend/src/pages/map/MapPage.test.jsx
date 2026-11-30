import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { MapPage } from './MapPage.jsx';

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="map-container">{children}</div>,
  TileLayer: () => null,
  CircleMarker: ({ children }) => <div data-testid="circle-marker">{children}</div>,
  Tooltip: ({ children }) => <span>{children}</span>,
  Popup: ({ children }) => <div>{children}</div>,
}));

const ORGANIZATION_ID = '33333333-3333-4333-8333-333333333333';

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

describe('MapPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders located points and details from the list', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/map/points')) {
        expect(url.searchParams.get('type')).toBe('organization');
        return jsonResponse({
          data: [
            {
              id: ORGANIZATION_ID,
              type: 'organization',
              name: 'FabLab Lomé',
              latitude: 6.13,
              longitude: 1.22,
              orgType: 'fablab',
              region: { name: 'Maritime' },
            },
          ],
          meta: {},
        });
      }
      return jsonResponse({ data: [], meta: {} });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MapPage />, { route: '/carte?type=organization' });

    expect(await screen.findByTestId('map-container')).toBeInTheDocument();
    expect(screen.getByLabelText('Type')).toHaveValue('organization');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /fablab lomé/i }));

    const details = within(screen.getByRole('complementary'));
    expect(await details.findByRole('link', { name: /voir la structure/i })).toHaveAttribute(
      'href',
      `/organisations/${ORGANIZATION_ID}`,
    );
  });
});
