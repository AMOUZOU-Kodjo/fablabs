import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '../../app/AuthContext.js';
import { LanguageSwitcher } from '../../components/LanguageSwitcher.jsx';
import i18n, { setAppLanguage } from '../../i18n/index.js';
import { ProfilePage } from './ProfilePage.jsx';

function jsonResponse(data) {
  const text = JSON.stringify(data);
  return { ok: true, status: 200, text: async () => text, json: async () => data };
}

function profileData(overrides = {}) {
  return {
    id: 'user-1',
    email: 'user@example.com',
    emailVerified: true,
    status: 'active',
    preferredLang: 'fr',
    profile: {
      displayName: 'Ancien nom',
      bio: '',
      avatarUrl: null,
      locale: 'fr',
      publicProfile: false,
    },
    ...overrides,
  };
}

function renderWithAuth(ui) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <AuthContext.Provider
            value={{
              status: 'authenticated',
              user: { id: 'user-1', preferredLang: 'fr' },
              setSession: vi.fn(),
              logout: vi.fn(),
              sessionExpired: false,
            }}
          >
            {ui}
          </AuthContext.Provider>
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

function makeFetch(me, updated = me) {
  return vi.fn((input, init) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname.endsWith('/me/sessions')) {
      return Promise.resolve(jsonResponse({ data: [], meta: {} }));
    }
    if (url.pathname.endsWith('/me/profile') && init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse({ data: updated, meta: {} }));
    }
    if (url.pathname.endsWith('/me/lang') && init?.method === 'PATCH') {
      return Promise.resolve(jsonResponse({ data: { preferredLang: 'en' }, meta: {} }));
    }
    if (url.pathname.endsWith('/me')) {
      return Promise.resolve(jsonResponse({ data: me, meta: {} }));
    }
    return Promise.resolve(jsonResponse({ data: null, meta: {} }));
  });
}

afterEach(async () => {
  vi.unstubAllGlobals();
  setAppLanguage('fr');
  await i18n.changeLanguage('fr');
});

describe('ProfilePage', () => {
  it('edits the biography and saves it through the profile API', async () => {
    const user = userEvent.setup();
    const me = profileData();
    const updated = profileData({
      profile: {
        ...me.profile,
        displayName: 'Nouveau nom',
        bio: 'Biographie mise à jour',
        publicProfile: true,
      },
    });
    const fetchMock = makeFetch(me, updated);
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<ProfilePage />);

    await user.clear(await screen.findByLabelText('Nom affiché'));
    await user.type(screen.getByLabelText('Nom affiché'), 'Nouveau nom');
    await user.type(screen.getByLabelText('Biographie'), 'Biographie mise à jour');
    await user.click(screen.getByRole('checkbox', { name: /Profil public/i }));
    await user.click(screen.getByRole('button', { name: 'Enregistrer les modifications' }));

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([input, init]) =>
          new URL(input, 'http://localhost').pathname.endsWith('/me/profile') && init?.method === 'PATCH',
      );
      expect(call).toBeTruthy();
      expect(JSON.parse(call[1].body)).toEqual({
        displayName: 'Nouveau nom',
        bio: 'Biographie mise à jour',
        publicProfile: true,
      });
    });
    expect(await screen.findByText('Profil mis à jour.')).toBeInTheDocument();
  });

  it('persists the preferred language from the profile page', async () => {
    const user = userEvent.setup();
    const fetchMock = makeFetch(profileData());
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<ProfilePage />);

    await user.selectOptions(await screen.findByLabelText('Langue préférée'), 'en');

    await waitFor(() => {
      const call = fetchMock.mock.calls.find(
        ([input, init]) =>
          new URL(input, 'http://localhost').pathname.endsWith('/me/lang') && init?.method === 'PATCH',
      );
      expect(call).toBeTruthy();
      expect(JSON.parse(call[1].body)).toEqual({ lang: 'en' });
    });
    expect(localStorage.getItem('lang')).toBe('en');
    expect(await screen.findByText('Language updated.')).toBeInTheDocument();
  });

  it('persists the preferred language from the header switcher', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { preferredLang: 'en' }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithAuth(<LanguageSwitcher />);

    await user.selectOptions(screen.getByLabelText('Langue'), 'en');

    await waitFor(() => {
      const [input, init] = fetchMock.mock.calls[0];
      expect(new URL(input, 'http://localhost').pathname).toBe('/api/v1/me/lang');
      expect(init.method).toBe('PATCH');
      expect(JSON.parse(init.body)).toEqual({ lang: 'en' });
    });
    expect(localStorage.getItem('lang')).toBe('en');
  });
});
