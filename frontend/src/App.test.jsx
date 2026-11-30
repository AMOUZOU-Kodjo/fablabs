import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { clearCsrfToken } from './api/auth.js';
import { AuthProvider } from './app/AuthProvider.jsx';
import { RequireAuth } from './app/RequireAuth.jsx';
import i18n from './i18n/index.js';
import { LoginPage } from './pages/auth/LoginPage.jsx';

function jsonResponse(payload) {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify(payload),
  };
}

function defaultFetch(input) {
  const url = new URL(input, 'http://localhost');
  if (url.pathname.endsWith('/stats/public')) {
    return Promise.resolve(jsonResponse({
      data: {
        archiveCount: 12,
        organizationCount: 4,
        fablabCount: 2,
        eventCount: 3,
        lastPublishedAt: null,
      },
      meta: {},
    }));
  }
  if (url.pathname.endsWith('/archives')) {
    return Promise.resolve(jsonResponse({ data: [], meta: { total: 0 } }));
  }
  return Promise.resolve(jsonResponse({
    data: { authenticated: false, user: null, permissions: [] },
    meta: {},
  }));
}

const fetchMock = vi.fn(defaultFetch);

vi.stubGlobal('fetch', fetchMock);

describe('App', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
    vi.unstubAllGlobals();
    fetchMock.mockReset();
    fetchMock.mockImplementation(defaultFetch);
    vi.stubGlobal('fetch', fetchMock);
    clearCsrfToken();
  });

  it('renders the application logo', async () => {
    render(<App />);

    expect(
      (await screen.findAllByRole('img', { name: /archives des fablabs au togo/i })).length,
    ).toBeGreaterThan(0);
  });

  it('scrolls back to the top when a footer link navigates', async () => {
    const user = userEvent.setup();
    render(<App />);

    await screen.findAllByRole('img', { name: /archives des fablabs au togo/i });
    document.documentElement.scrollTop = 600;

    await user.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Archives' }));

    await waitFor(() => expect(document.documentElement.scrollTop).toBe(0));
  });

  it('keeps the new session when the initial session request resolves after login', async () => {
    const user = userEvent.setup();
    let resolveInitialSession;
    const initialSession = new Promise((resolve) => {
      resolveInitialSession = resolve;
    });
    const authenticatedSession = {
      authenticated: true,
      csrfToken: 'csrf-race',
      user: { id: 'user-1', displayName: 'Membre' },
      permissions: [],
    };
    const raceFetch = vi.fn((input) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname.endsWith('/auth/session')) {
        return initialSession.then(() => jsonResponse({ data: { authenticated: false, user: null, permissions: [] }, meta: {} }));
      }
      if (url.pathname.endsWith('/auth/login')) {
        return Promise.resolve(jsonResponse({ data: authenticatedSession, meta: {} }));
      }
      return Promise.resolve(jsonResponse({ data: [], meta: {} }));
    });
    vi.stubGlobal('fetch', raceFetch);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <I18nextProvider i18n={i18n}>
            <MemoryRouter initialEntries={['/connexion']}>
              <Routes>
                <Route path="/connexion" element={<LoginPage />} />
                <Route path="/espace" element={<RequireAuth><p>Tableau de bord privé</p></RequireAuth>} />
              </Routes>
            </MemoryRouter>
          </I18nextProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );

    await user.type(screen.getByLabelText('Adresse e-mail'), 'user@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByText(/tableau de bord privé/i)).toBeInTheDocument();
    await waitFor(() => expect(queryClient.getQueryData(['auth', 'session'])).toMatchObject({ authenticated: true }));

    resolveInitialSession();

    await waitFor(() => expect(queryClient.getQueryData(['auth', 'session'])).toMatchObject({ authenticated: true }));
    expect(screen.getByText(/tableau de bord privé/i)).toBeInTheDocument();
  });
});
