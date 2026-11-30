import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Field } from '../../components/common/Field.jsx';
import { Input } from '../../components/common/Input.jsx';
import { Pagination } from '../../components/common/Pagination.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { ArchiveCard } from '../../components/public/ArchiveCard.jsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { currentLang } from '../../utils/date.js';

const FILTER_KEYS = [
  'q',
  'type',
  'region',
  'organization',
  'category',
  'dateFrom',
  'dateTo',
  'sort',
  'page',
  'pageSize',
];

const TYPE_VALUES = ['project', 'document', 'equipment', 'event', 'resource'];

export function ArchivesPage() {
  const { t } = useTranslation();
  const lang = currentLang();
  const { filters, updateFilters, setPage, resetFilters, page, pageSize } = useUrlFilters(
    FILTER_KEYS,
    { sort: 'publicationDate:desc' },
  );

  useDocumentMeta(t('archives.title'), t('archives.description'));

  const query = usePublicQuery(['public', 'archives'], publicApi.listArchives, {
    q: filters.q,
    type: filters.type,
    region: filters.region,
    organization: filters.organization,
    category: filters.category,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    sort: filters.sort,
    page,
    pageSize,
    lang,
  });

  const archives = Array.isArray(query.data?.data) ? query.data.data : [];
  const total = query.data?.meta?.total ?? archives.length;
  const sortOptions = [
    {
      value: 'publicationDate:desc',
      label: `${t('filters.publicationDate')} (${t('filters.desc')})`,
    },
    {
      value: 'publicationDate:asc',
      label: `${t('filters.publicationDate')} (${t('filters.asc')})`,
    },
    { value: 'title:asc', label: `${t('filters.title')} (${t('filters.asc')})` },
    { value: 'title:desc', label: `${t('filters.title')} (${t('filters.desc')})` },
    { value: 'createdAt:desc', label: `${t('filters.createdAt')} (${t('filters.desc')})` },
    { value: 'updatedAt:desc', label: `${t('filters.updatedAt')} (${t('filters.desc')})` },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
          {t('archives.title')}
        </h1>
        <p className="mt-2 text-slate-600">{t('archives.description')}</p>
      </header>

      <section
        aria-labelledby="archives-filters"
        className="rounded-lg border border-slate-200 bg-white p-5"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="archives-filters" className="font-semibold text-slate-950">
            {t('common.filters')}
          </h2>
          <Button variant="secondary" onClick={resetFilters}>
            {t('common.resetFilters')}
          </Button>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('filters.q')} htmlFor="archives-q">
            <Input
              id="archives-q"
              type="search"
              value={filters.q || ''}
              onChange={(event) => updateFilters({ q: event.target.value })}
              placeholder={t('search.placeholder')}
            />
          </Field>
          <Field label={t('filters.type')} htmlFor="archives-type">
            <select
              id="archives-type"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.type || ''}
              onChange={(event) => updateFilters({ type: event.target.value })}
            >
              <option value="">{t('common.all')}</option>
              {TYPE_VALUES.map((value) => (
                <option key={value} value={value}>
                  {t(`types.${value}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('filters.region')} htmlFor="archives-region">
            <Input
              id="archives-region"
              value={filters.region || ''}
              onChange={(event) => updateFilters({ region: event.target.value })}
            />
          </Field>
          <Field label={t('filters.organization')} htmlFor="archives-organization">
            <Input
              id="archives-organization"
              value={filters.organization || ''}
              onChange={(event) => updateFilters({ organization: event.target.value })}
            />
          </Field>
          <Field label={t('filters.category')} htmlFor="archives-category">
            <Input
              id="archives-category"
              value={filters.category || ''}
              onChange={(event) => updateFilters({ category: event.target.value })}
            />
          </Field>
          <Field label={t('filters.dateFrom')} htmlFor="archives-date-from">
            <Input
              id="archives-date-from"
              type="date"
              value={filters.dateFrom || ''}
              onChange={(event) => updateFilters({ dateFrom: event.target.value })}
            />
          </Field>
          <Field label={t('filters.dateTo')} htmlFor="archives-date-to">
            <Input
              id="archives-date-to"
              type="date"
              value={filters.dateTo || ''}
              onChange={(event) => updateFilters({ dateTo: event.target.value })}
            />
          </Field>
          <Field label={t('filters.sort')} htmlFor="archives-sort">
            <select
              id="archives-sort"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.sort}
              onChange={(event) => updateFilters({ sort: event.target.value })}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </section>

      <p className="text-sm text-slate-600" aria-live="polite">
        {total} {t('common.results')}
      </p>

      {query.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-80 w-full" />
          ))}
        </div>
      ) : query.error ? (
        <Alert tone="danger" title={query.error.message || t('common.error')}>
          <Button variant="secondary" onClick={() => query.refetch()} disabled={query.isFetching}>
            {t('common.retry')}
          </Button>
        </Alert>
      ) : archives.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-600">
          {t('common.empty')}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {archives.map((archive) => (
            <ArchiveCard key={archive.id} archive={archive} lang={lang} />
          ))}
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
    </div>
  );
}
