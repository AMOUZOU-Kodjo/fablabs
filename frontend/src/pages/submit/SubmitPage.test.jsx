import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders.jsx';
import { SubmitPage } from './SubmitPage.jsx';

vi.mock('../../hooks/useSession.js', () => ({
  useAuth: () => ({ session: { user: { email: 'user@example.com', emailVerified: true } } }),
}));

vi.mock('../../hooks/useToast.js', () => ({
  useToast: () => ({ show: vi.fn() }),
}));

it('previews Markdown content while contributing', async () => {
  const user = userEvent.setup();
  renderWithProviders(<SubmitPage />, { route: '/espace/soumettre' });

  await user.type(screen.getByLabelText('Contenu'), '# Titre\n\n**Important**');
  await user.click(screen.getByRole('tab', { name: 'Aperçu' }));

  expect(screen.getByRole('heading', { level: 1, name: 'Titre' })).toBeInTheDocument();
  expect(screen.getByText('Important').tagName).toBe('STRONG');
});
