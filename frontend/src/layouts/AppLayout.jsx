import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, X } from 'lucide-react';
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
  const [menuOpen, setMenuOpen] = useState(false);

  const onLogout = async () => {
    try {
      await logout();
    } finally {
      navigate(ROUTES.home, { replace: true });
    }
  };

  const closeMenu = () => setMenuOpen(false);
  const navLinkClass = 'rounded-md px-3 py-2 hover:bg-slate-100';
  const displayName = session?.user?.profile?.displayName || session?.user?.displayName || 'Membre';

  const nav = (
    <>
      <Link className={navLinkClass} to={ROUTES.dashboard} onClick={closeMenu}>{t('nav.dashboard')}</Link>
      <Link className={navLinkClass} to={ROUTES.profile} onClick={closeMenu}>{t('nav.profile')}</Link>
      <Link className={navLinkClass} to={ROUTES.contributions} onClick={closeMenu}>{t('nav.contributions')}</Link>
      <Link className={navLinkClass} to={ROUTES.submit} onClick={closeMenu}>{t('nav.submit')}</Link>
      <Link className={navLinkClass} to={ROUTES.notifications} onClick={closeMenu}>{t('nav.notifications')}</Link>
      <Link className={navLinkClass} to={ROUTES.myOrganizations} onClick={closeMenu}>{t('nav.myOrganizations')}</Link>
      {canModerate && <Link className={navLinkClass} to={ROUTES.moderation} onClick={closeMenu}>{t('common.moderation')}</Link>}
      {canAdmin && <Link className={navLinkClass} to={ROUTES.admin} onClick={closeMenu}>{t('common.administration')}</Link>}
    </>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r lg:bg-white">
        <div className="flex items-center justify-between gap-3 p-4 lg:block lg:p-4">
          <Link to={ROUTES.home} className="block lg:px-2 lg:py-3" onClick={closeMenu}>
            <img
              src="/fablabs-logo.png"
              alt="Archives FabLab Togo"
              className="h-10 w-auto max-w-[190px] object-contain"
            />
          </Link>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md border border-slate-300 p-2 text-slate-700 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="member-mobile-nav"
            aria-label={menuOpen ? t('common.close') : t('nav.menu', 'Menu')}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="hidden px-4 pb-4 text-sm lg:flex lg:flex-col lg:gap-1" aria-label="Navigation membre">
          {nav}
          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="px-2 text-sm font-medium">{displayName}</p>
            <p className="px-2 text-xs text-slate-500 break-all">{session?.user?.email}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2 px-2">
              <LanguageSwitcher />
              <Button variant="secondary" onClick={onLogout}>{t('nav.logout')}</Button>
            </div>
          </div>
        </nav>

        {menuOpen && (
          <div id="member-mobile-nav" className="border-t border-slate-200 p-4 lg:hidden">
            <nav className="grid gap-1 text-sm" aria-label="Navigation membre">{nav}</nav>
            <div className="mt-4 border-t border-slate-200 pt-4">
              <p className="px-2 text-sm font-medium">{displayName}</p>
              <p className="px-2 text-xs text-slate-500 break-all">{session?.user?.email}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 px-2">
                <LanguageSwitcher />
                <Button variant="secondary" onClick={onLogout}>{t('nav.logout')}</Button>
              </div>
            </div>
          </div>
        )}
      </aside>
      <main className="min-w-0 p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
}
