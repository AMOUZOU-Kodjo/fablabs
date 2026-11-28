import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { publicApi } from '../../api/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Field } from '../../components/common/Field.jsx';
import { Input } from '../../components/common/Input.jsx';
import { Pagination } from '../../components/common/Pagination.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { archivePath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { currentLang, formatDate } from '../../utils/date.js';
import { withoutEmptyValues } from '../../utils/query.js';

const PERIODS = ['upcoming', 'past'];

function TranslationNotice({ meta, lang, label }) {
  if (!meta?.translationFallback && (!meta?.resolvedLang || meta.resolvedLang === lang))
    return null;
  return <Alert tone="info">{label}</Alert>;
}

function PageQueryState({ query, children, emptyText, skeletonCount = 3 }) {
  const { t } = useTranslation();

  if (query.isPending) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label={t('common.loading')}>
        {Array.from({ length: skeletonCount }, (_, index) => (
          <Skeleton key={index} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  if (query.error) {
    const error = query.error;
    const isNetwork = error.code === 'NETWORK_ERROR';
    return (
      <Alert
        tone="danger"
        title={isNetwork ? t('common.networkError') : error.message || t('common.error')}
      >
        {isNetwork && <p>{t('common.unstableConnection')}</p>}
        {error.requestId && (
          <p className="mt-1 text-xs opacity-80">
            {t('common.requestId')}: {error.requestId}
          </p>
        )}
        <div className="mt-3">
          <Button variant="secondary" onClick={() => query.refetch()} disabled={query.isFetching}>
            {t('common.retry')}
          </Button>
        </div>
      </Alert>
    );
  }

  const data = query.data?.data;
  const isEmpty = Array.isArray(data) ? data.length === 0 : !data;
  if (isEmpty) return <EmptyState title={emptyText || t('common.empty')} />;
  return children(data, query.data?.meta || {});
}

export function EventsPage() {
  const { t } = useTranslation();
  const lang = currentLang();
  const { filters, updateFilters, setPage, resetFilters, page, pageSize } = useUrlFilters(
    ['period', 'region', 'organization', 'page', 'pageSize'],
    { period: 'upcoming' },
  );
  const period = filters.period === 'past' ? 'past' : 'upcoming';
  const query = usePublicQuery(['events'], publicApi.listEvents, {
    ...withoutEmptyValues({ ...filters, period }),
    lang,
  });

  useDocumentMeta(t('events.title'), t('events.description'));

  const formattedDate = (value) =>
    formatDate(value, lang, { dateStyle: 'medium', timeStyle: 'short' }) || '—';

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
          {t('events.title')}
        </h1>
        <p className="mt-2 text-slate-600">{t('events.description')}</p>
      </header>

      <div
        className="flex gap-2 border-b border-slate-200"
        role="tablist"
        aria-label={t('filters.period')}
      >
        {PERIODS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={period === value}
            onClick={() => updateFilters({ period: value })}
            className={`px-4 py-2 text-sm font-medium ${
              period === value
                ? 'border-b-2 border-blue-600 text-blue-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(`filters.${value}`)}
          </button>
        ))}
      </div>

      <form
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
        aria-label={t('common.filters')}
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('filters.region')} htmlFor="events-region">
            <Input
              id="events-region"
              value={filters.region || ''}
              onChange={(event) => updateFilters({ region: event.target.value })}
            />
          </Field>
          <Field label={t('filters.organization')} htmlFor="events-organization">
            <Input
              id="events-organization"
              value={filters.organization || ''}
              onChange={(event) => updateFilters({ organization: event.target.value })}
            />
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <Button variant="secondary" onClick={resetFilters}>
            {t('common.resetFilters')}
          </Button>
        </div>
      </form>

      <TranslationNotice
        meta={query.data?.meta}
        lang={lang}
        label={t('common.translationFallback')}
      />

      <PageQueryState query={query} emptyText={t('common.empty')} skeletonCount={6}>
        {(events, meta) => (
          <div className="space-y-4">
            <p className="text-sm text-slate-600" aria-live="polite">
              {meta.total ?? 0} {t('common.results')}
            </p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {events.map((event) => (
                <article
                  key={event.archiveItemId}
                  className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="info">
                      {t(`events.${event.eventFormat}`, { defaultValue: event.eventFormat })}
                    </Badge>
                    {event.region?.name && <Badge tone="neutral">{event.region.name}</Badge>}
                  </div>
                  <h2 className="truncate font-semibold text-slate-950">
                    <Link to={archivePath(event.archiveItemId)} className="hover:underline">
                      {event.title || t('common.empty')}
                    </Link>
                  </h2>
                  {event.summary && (
                    <p className="line-clamp-3 text-sm text-slate-600">{event.summary}</p>
                  )}
                  <div className="space-y-1 text-xs text-slate-600">
                    <p>
                      {t('events.startsAt')}: {formattedDate(event.startsAt)}
                    </p>
                    <p>
                      {t('events.endsAt')}: {formattedDate(event.endsAt)}
                    </p>
                    {event.capacity != null && (
                      <p>
                        {t('events.capacity')}: {event.capacity}
                      </p>
                    )}
                  </div>
                  {event.registrationUrl && (
                    <a
                      href={event.registrationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-auto text-sm font-medium text-blue-700 hover:underline"
                    >
                      {t('events.registration')}
                    </a>
                  )}
                </article>
              ))}
            </div>
            <Pagination
              page={page}
              pageSize={pageSize}
              total={meta.total ?? 0}
              onPageChange={setPage}
            />
          </div>
        )}
      </PageQueryState>
    </section>
  );
}
