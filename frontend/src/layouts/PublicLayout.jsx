import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, MapPin, Menu, X } from 'lucide-react';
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
  const year = new Date().getFullYear();

  function handleSearch(event) {
    event.preventDefault();
    const term = query.trim();
    setMenuOpen(false);
    navigate(term ? `${ROUTES.search}?q=${encodeURIComponent(term)}` : ROUTES.search);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function scrollToTop() {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function handleFooterClick(event) {
    if (event.target.closest?.('a[href^="/"]')) scrollToTop();
  }

  const navLinkClass = 'rounded-md px-2 py-1.5 hover:bg-slate-100';
  const footerLinkClass = 'text-slate-300 hover:text-white transition';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link
              to={ROUTES.home}
              className="flex items-center gap-2 font-semibold text-slate-950"
              onClick={closeMenu}
            >
              <img
                src="/fablabs-logo.png"
                alt={APP_NAME}
                className="h-9 w-auto max-w-[150px] object-contain"
              />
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

      <footer className="border-t border-slate-800 bg-slate-950 text-slate-300" onClick={handleFooterClick}>
        <div className="mx-auto max-w-6xl px-4 py-10 sm:py-12">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
            <div className="col-span-2 lg:col-span-1">
              <Link to={ROUTES.home} className="inline-flex items-center" aria-label={APP_NAME}>
                <img
                  src="/fablabs-logo.png"
                  alt={APP_NAME}
                  className="h-10 w-auto max-w-[180px] object-contain"
                />
              </Link>
              <p className="mt-3 max-w-sm text-sm leading-6 text-slate-400">{t('footer.tagline')}</p>
              <div className="mt-4 flex items-center gap-3">
                <a href="mailto:contact@fablabs.tg" className="inline-flex rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label={t('footer.email')}>
                  <Mail size={18} />
                </a>
                <a href="https://github.com/AMOUZOU-Kodjo/fablabs" target="_blank" rel="noreferrer" className="inline-flex rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="GitHub">
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 .5a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.83 1.24 1.83 1.24 1.08 1.84 2.82 1.31 3.5 1 .11-.78.42-1.31.76-1.61-2.67-.31-5.47-1.34-5.47-5.95 0-1.31.47-2.39 1.24-3.23-.12-.31-.54-1.55.12-3.22 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.02 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.67.24 2.91.12 3.22.77.84 1.24 1.92 1.24 3.23 0 4.62-2.81 5.64-5.49 5.94.43.37.81 1.1.81 2.22v3.29c0 .32.22.7.82.58A12 12 0 0 0 12 .5Z"/></svg>
                </a>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-white">{t('footer.explore')}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link className={footerLinkClass} to={ROUTES.archives}>{t('footer.archives')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.organizations}>{t('footer.organizations')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.search}>{t('footer.search')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.map}>{t('footer.map')}</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-white">{t('footer.platform')}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                <li><Link className={footerLinkClass} to={ROUTES.submit}>{t('footer.contribute')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.login}>{t('footer.login')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.events}>{t('nav.events')}</Link></li>
                <li><Link className={footerLinkClass} to={ROUTES.equipment}>{t('nav.equipment')}</Link></li>
              </ul>
            </div>

            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-white">{t('footer.contact')}</h2>
              <ul className="mt-3 space-y-3 text-sm text-slate-400">
                <li className="flex items-start gap-2"><MapPin size={16} className="mt-0.5 shrink-0" /><span>{t('footer.address')}</span></li>
                <li className="flex items-start gap-2"><Mail size={16} className="mt-0.5 shrink-0" /><a className={footerLinkClass} href="mailto:contact@fablabs.tg">contact@fablabs.tg</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-3 border-t border-slate-800 pt-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {year} {APP_NAME}. {t('footer.rights')}</p>
            <div className="flex flex-wrap gap-4">
              <Link className={footerLinkClass} to={ROUTES.search}>{t('footer.search')}</Link>
              <Link className={footerLinkClass} to={ROUTES.map}>{t('footer.map')}</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
