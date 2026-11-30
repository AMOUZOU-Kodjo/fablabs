import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { clearCsrfToken } from '../../api/auth.js';
import { getCsrfToken } from '../../api/client.js';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { ForgotPasswordPage } from './ForgotPasswordPage.jsx';
import { LoginPage } from './LoginPage.jsx';
import { RegisterPage } from './RegisterPage.jsx';
import { ResetPasswordPage } from './ResetPasswordPage.jsx';
import { VerifyEmailPage } from './VerifyEmailPage.jsx';

const { setSession } = vi.hoisted(() => ({ setSession: vi.fn() }));

vi.mock('../../hooks/useSession.js', () => ({ useAuth: () => ({ setSession }) }));

function jsonResponse(payload) {
  return { ok: true, status: 200, text: async () => JSON.stringify(payload) };
}

function errorResponse(code) {
  return {
    ok: false,
    status: 400,
    text: async () => JSON.stringify({ error: { code, message: code } }),
  };
}

describe('auth pages', () => {
  afterEach(() => {
    setSession.mockClear();
    clearCsrfToken();
    vi.unstubAllGlobals();
  });

  it('logs in, stores the session and redirects to the protected destination', async () => {
    const user = userEvent.setup();
    const session = { authenticated: true, csrfToken: 'csrf-flow', user: { id: 'user-1' } };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: session, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <Routes>
        <Route path="/connexion" element={<LoginPage />} />
        <Route path="/espace" element={<p>Tableau de bord privé</p>} />
      </Routes>,
      { route: '/connexion' },
    );

    await user.type(screen.getByLabelText('Adresse e-mail'), 'user@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(await screen.findByText(/tableau de bord privé/i)).toBeInTheDocument();
    expect(setSession).toHaveBeenCalledWith(session);
    expect(getCsrfToken()).toBe('csrf-flow');
    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').pathname).toBe('/api/v1/auth/login');
  });

  it('shows a translated error for invalid credentials', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(errorResponse('AUTH_INVALID_CREDENTIALS'));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<LoginPage />, { route: '/connexion' });

    await user.type(screen.getByLabelText('Adresse e-mail'), 'user@example.com');
    await user.type(screen.getByLabelText('Mot de passe'), 'wrongpassword');
    await user.click(screen.getByRole('button', { name: 'Se connecter' }));

    expect(
      await screen.findByText(/adresse e-mail ou mot de passe incorrect/i),
    ).toBeInTheDocument();
  });

  it('registers a member and shows the verification notice', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ data: { user: { id: 'user-2' }, emailVerificationSent: true }, meta: {} }),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<RegisterPage />, { route: '/inscription' });

    await user.type(screen.getByLabelText('Nom affiché'), 'Ada');
    await user.type(screen.getByLabelText('Adresse e-mail'), 'ada@example.com');
    await user.type(screen.getByLabelText('Mot de passe (12 caractères minimum)'), 'password1234');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'password1234');
    await user.click(screen.getByRole('button', { name: 'Créer le compte' }));

    expect(await screen.findByText(/un lien de vérification a été envoyé/i)).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      displayName: 'Ada',
      email: 'ada@example.com',
      lang: 'fr',
    });
  });

  it('verifies an email code from the URL', async () => {
    const code = '123456';
    const email = 'user@example.com';
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { verified: true }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<VerifyEmailPage />, { route: `/verification-email?code=${code}&email=${encodeURIComponent(email)}` });

    expect(await screen.findByText(/votre adresse e-mail est vérifiée/i)).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email, code });
  });

  it('requests a password reset link', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { message: 'Sent' }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ForgotPasswordPage />, { route: '/mot-de-passe-oublie' });

    await user.type(screen.getByLabelText('Adresse e-mail'), 'user@example.com');
    await user.click(screen.getByRole('button', { name: 'Envoyer le lien' }));

    expect(
      await screen.findByText(/un e-mail de réinitialisation a été envoyé/i),
    ).toBeInTheDocument();
    expect(new URL(fetchMock.mock.calls[0][0], 'http://localhost').pathname).toBe('/api/v1/auth/forgot-password');
  });

  it('resets a password with the token from the URL', async () => {
    const user = userEvent.setup();
    const token = '1234567890123456';
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ data: { message: 'Reset' }, meta: {} }));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<ResetPasswordPage />, { route: `/reinitialisation?token=${token}` });

    await user.type(screen.getByLabelText('Nouveau mot de passe'), 'newpassword123');
    await user.type(screen.getByLabelText('Confirmer le mot de passe'), 'newpassword123');
    await user.click(screen.getByRole('button', { name: 'Réinitialiser' }));

    expect(await screen.findByText(/vous pouvez maintenant vous connecter/i)).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      token,
      newPassword: 'newpassword123',
    });
  });
});
