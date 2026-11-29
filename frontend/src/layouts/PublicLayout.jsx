import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, X } from 'lucide-react';
import { Button } from '../components/common/Button.jsx';
import { Input } from '../components/common/Input.jsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.jsx';
import { APP_NAME } from '../constants/config.js';
import { ROUTES } from '../constants/routes.js';
import { useAuth } from '../hooks/useSession.js';

export function PublicLayout() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  function handleSearch(event) {
    event.preventDefault();
    const term = query.trim();
    setMenuOpen(false);
    navigate(term ? `${ROUTES.search}?q=${encodeURIComponent(term)}` : ROUTES.search);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  const navLinkClass = 'rounded-md px-2 py-1.5 hover:bg-slate-100';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link to={ROUTES.home} className="font-semibold text-slate-950" onClick={closeMenu}>
              {APP_NAME}
            </Link>
            <div className="flex items-center gap-2 lg:hidden">
              <LanguageSwitcher />
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-md border border-slate-300 p-2 text-slate-700"
                aria-expanded={menuOpen}
                aria-controls="public-mobile-nav"
                aria-label={menuOpen ? t('common.close') : t('nav.menu', 'Menu')}
                onClick={() => setMenuOpen((v) => !v)}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
            <nav className="hidden items-center gap-2 text-sm lg:flex" aria-label={t('nav.home')}>
              <Link className={navLinkClass} to={ROUTES.archives}>{t('nav.archives')}</Link>
              <Link className={navLinkClass} to={ROUTES.organizations}>{t('nav.organizations')}</Link>
              <Link className={navLinkClass} to={ROUTES.equipment}>{t('nav.equipment')}</Link>
              <Link className={navLinkClass} to={ROUTES.events}>{t('nav.events')}</Link>
              <Link className={navLinkClass} to={ROUTES.search}>{t('nav.search')}</Link>
              <Link className={navLinkClass} to={ROUTES.map}>{t('nav.map')}</Link>
              <LanguageSwitcher />
              <Link
                to={status === 'authenticated' ? ROUTES.dashboard : ROUTES.login}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-white"
              >
                {status === 'authenticated' ? t('nav.dashboard') : t('nav.login')}
              </Link>
            </nav>
          </div>

          <form className="mt-3 flex max-w-xl gap-2" role="search" onSubmit={handleSearch}>
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('nav.search')}
            />
            <Button type="submit" className="shrink-0">{t('common.search')}</Button>
          </form>

          {menuOpen && (
            <nav id="public-mobile-nav" className="mt-3 grid gap-1 border-t border-slate-200 pt-3 text-sm lg:hidden" aria-label={t('nav.home')}>
              <Link className={navLinkClass} to={ROUTES.archives} onClick={closeMenu}>{t('nav.archives')}</Link>
              <Link className={navLinkClass} to={ROUTES.organizations} onClick={closeMenu}>{t('nav.organizations')}</Link>
              <Link className={navLinkClass} to={ROUTES.equipment} onClick={closeMenu}>{t('nav.equipment')}</Link>
              <Link className={navLinkClass} to={ROUTES.events} onClick={closeMenu}>{t('nav.events')}</Link>
              <Link className={navLinkClass} to={ROUTES.search} onClick={closeMenu}>{t('nav.search')}</Link>
              <Link className={navLinkClass} to={ROUTES.map} onClick={closeMenu}>{t('nav.map')}</Link>
              <Link
                to={status === 'authenticated' ? ROUTES.dashboard : ROUTES.login}
                className="mt-1 rounded-md bg-slate-900 px-3 py-2 text-center text-white"
                onClick={closeMenu}
              >
                {status === 'authenticated' ? t('nav.dashboard') : t('nav.login')}
              </Link>
            </nav>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
        {APP_NAME}
      </footer>
    </div>
  );
}
