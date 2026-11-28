import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../api/index.js';
import { Alert } from '../components/common/Alert.jsx';
import { Button } from '../components/common/Button.jsx';
import { Field } from '../components/common/Field.jsx';
import { Input } from '../components/common/Input.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { ArchiveCard } from '../components/public/ArchiveCard.jsx';
import { ROUTES } from '../constants/routes.js';
import { useDocumentMeta } from '../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../hooks/usePublicQuery.js';
import { currentLang, formatDate } from '../utils/date.js';

export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const lang = currentLang();

  useDocumentMeta(t('home.title'), t('home.subtitle'));

  const statsQuery = usePublicQuery(
    ['public', 'stats'],
    (params, options) => publicApi.getStats(options),
    {},
  );
  const latestQuery = usePublicQuery(['public', 'archives', 'latest'], publicApi.listArchives, {
    page: 1,
    pageSize: 6,
    sort: 'publicationDate:desc',
    lang,
  });

  const stats = statsQuery.data?.data || {};
  const latest = Array.isArray(latestQuery.data?.data) ? latestQuery.data.data : [];
  const statItems = [
    { label: t('home.stats.archives'), value: stats.archiveCount },
    { label: t('home.stats.organizations'), value: stats.organizationCount },
    { label: t('home.stats.fablabs'), value: stats.fablabCount },
    { label: t('home.stats.events'), value: stats.eventCount },
    { label: t('home.stats.lastPublishedAt'), value: formatDate(stats.lastPublishedAt, lang) },
  ];

  function handleSearch(event) {
    event.preventDefault();
    const term = search.trim();
    navigate(term ? `${ROUTES.search}?q=${encodeURIComponent(term)}` : ROUTES.search);
  }

  return (
    <div className="space-y-10">
      <section className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{t('home.title')}</h1>
        <p className="mt-3 max-w-2xl text-slate-600">{t('home.subtitle')}</p>
        <form
          onSubmit={handleSearch}
          className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Field label={t('filters.q')} htmlFor="home-search">
              <Input
                id="home-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('home.searchPlaceholder')}
              />
            </Field>
          </div>
          <Button type="submit">{t('common.search')}</Button>
        </form>
        <div className="mt-6 flex flex-wrap gap-4 text-sm">
          <Link to={ROUTES.archives} className="text-blue-700 hover:underline">
            {t('home.exploreArchives')}
          </Link>
          <Link to={ROUTES.organizations} className="text-blue-700 hover:underline">
            {t('home.exploreOrganizations')}
          </Link>
          <Link to={ROUTES.map} className="text-blue-700 hover:underline">
            {t('home.viewMap')}
          </Link>
        </div>
      </section>

      <section aria-labelledby="home-stats">
        <h2 id="home-stats" className="text-xl font-semibold text-slate-950">
          {t('home.stats.title')}
        </h2>
        {statsQuery.isPending ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-busy="true">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </div>
        ) : statsQuery.error ? (
          <Alert
            tone="danger"
            className="mt-4"
            title={statsQuery.error.message || t('common.error')}
          >
            <Button
              variant="secondary"
              onClick={() => statsQuery.refetch()}
              disabled={statsQuery.isFetching}
            >
              {t('common.retry')}
            </Button>
          </Alert>
        ) : (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {statItems.map((item) => (
              <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-4">
                <dt className="text-xs uppercase tracking-wide text-slate-500">{item.label}</dt>
                <dd className="mt-2 text-2xl font-semibold text-slate-950">{item.value ?? '—'}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section aria-labelledby="home-latest">
        <h2 id="home-latest" className="text-xl font-semibold text-slate-950">
          {t('home.latestTitle')}
        </h2>
        {latestQuery.isPending ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-36 w-full" />
            ))}
          </div>
        ) : latestQuery.error ? (
          <Alert
            tone="danger"
            className="mt-4"
            title={latestQuery.error.message || t('common.error')}
          >
            <Button
              variant="secondary"
              onClick={() => latestQuery.refetch()}
              disabled={latestQuery.isFetching}
            >
              {t('common.retry')}
            </Button>
          </Alert>
        ) : latest.length === 0 ? (
          <p className="mt-4 rounded-lg border border-slate-200 bg-white p-6 text-slate-600">
            {t('common.empty')}
          </p>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((archive) => (
              <ArchiveCard key={archive.id} archive={archive} lang={lang} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
