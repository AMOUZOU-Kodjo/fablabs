import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

function jsonResponse(payload) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(payload),
  };
}

const fetchMock = vi.fn(async (input) => {
  const url = new URL(input);
  if (url.pathname.endsWith('/stats/public')) {
    return jsonResponse({
      data: {
        archiveCount: 12,
        organizationCount: 4,
        fablabCount: 2,
        eventCount: 3,
        lastPublishedAt: null,
      },
      meta: {},
    });
  }
  if (url.pathname.endsWith('/archives')) {
    return jsonResponse({ data: [], meta: { total: 0 } });
  }
  return jsonResponse({
    data: { authenticated: false, user: null, permissions: [] },
    meta: {},
  });
});

vi.stubGlobal('fetch', fetchMock);

describe('App', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
    fetchMock.mockClear();
  });

  it('renders the application logo', async () => {
    render(<App />);

    expect(
      (await screen.findAllByRole('img', { name: /archives des fablabs au togo/i })).length,
    ).toBeGreaterThan(0);
  });
});
