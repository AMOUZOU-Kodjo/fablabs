import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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

  function handleSearch(event) {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `${ROUTES.search}?q=${encodeURIComponent(term)}` : ROUTES.search);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <Link to={ROUTES.home} className="font-semibold text-slate-950">
              {APP_NAME}
            </Link>
            <nav className="flex flex-wrap items-center gap-4 text-sm" aria-label={t('nav.home')}>
              <Link to={ROUTES.archives}>{t('nav.archives')}</Link>
              <Link to={ROUTES.organizations}>{t('nav.organizations')}</Link>
              <Link to={ROUTES.equipment}>{t('nav.equipment')}</Link>
              <Link to={ROUTES.events}>{t('nav.events')}</Link>
              <Link to={ROUTES.search}>{t('nav.search')}</Link>
              <Link to={ROUTES.map}>{t('nav.map')}</Link>
              <LanguageSwitcher />
              <Link
                to={status === 'authenticated' ? ROUTES.dashboard : ROUTES.login}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-white"
              >
                {status === 'authenticated' ? t('nav.dashboard') : t('nav.login')}
              </Link>
            </nav>
          </div>
          <form className="flex max-w-xl gap-2" role="search" onSubmit={handleSearch}>
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search.placeholder')}
              aria-label={t('nav.search')}
            />
            <Button type="submit">{t('common.search')}</Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
        {APP_NAME}
      </footer>
    </div>
  );
}
