import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher.jsx';
import { Button } from '../components/common/Button.jsx';
import { ROUTES } from '../constants/routes.js';
import { useAuth } from '../hooks/useSession.js';
import { usePermission } from '../hooks/usePermission.js';

export function AppLayout() {
  const { t } = useTranslation();
  const { session, logout } = useAuth();
  const navigate = useNavigate();
  const canModerate = usePermission('submission.decide');
  const canAdmin = usePermission('user.read:any_private');

  const onLogout = async () => {
    await logout();
    navigate(ROUTES.home, { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-slate-200 bg-white p-4 lg:min-h-screen lg:border-b-0 lg:border-r">
        <Link to={ROUTES.home} className="block px-2 py-3 font-semibold">
          Archives FabLab Togo
        </Link>
        <nav
          className="mt-4 flex flex-wrap gap-2 text-sm lg:flex-col"
          aria-label="Navigation membre"
        >
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.dashboard}>
            {t('nav.dashboard')}
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.profile}>
            {t('nav.profile')}
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.contributions}>
            {t('nav.contributions')}
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.submit}>
            {t('nav.submit')}
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.notifications}>
            {t('nav.notifications')}
          </Link>
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.myOrganizations}>
            {t('nav.myOrganizations')}
          </Link>
          {canModerate && (
            <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.moderation}>
              {t('common.moderation')}
            </Link>
          )}
          {canAdmin && (
            <Link className="rounded-md px-3 py-2 hover:bg-slate-100" to={ROUTES.admin}>
              {t('common.administration')}
            </Link>
          )}
        </nav>
        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="px-2 text-sm font-medium">{session?.user?.displayName || 'Membre'}</p>
          <p className="px-2 text-xs text-slate-500">{session?.user?.email}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <LanguageSwitcher />
            <Button variant="secondary" onClick={onLogout}>
              {t('nav.logout')}
            </Button>
          </div>
        </div>
      </aside>
      <main className="p-6">
        <Outlet />
      </main>
    </div>
  );
}
