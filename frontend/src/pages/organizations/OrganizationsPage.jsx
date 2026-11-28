import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Field } from '../../components/common/Field.jsx';
import { Input } from '../../components/common/Input.jsx';
import { Pagination } from '../../components/common/Pagination.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { OrganizationCard } from '../../components/public/OrganizationCard.jsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { currentLang } from '../../utils/date.js';
import { withoutEmptyValues } from '../../utils/query.js';

const FILTER_KEYS = ['q', 'type', 'region', 'verificationStatus', 'sort', 'page', 'pageSize'];
const ORGANIZATION_TYPES = [
  'fablab',
  'school',
  'training',
  'ngo',
  'company',
  'public_institution',
  'other',
];
const VERIFICATION_STATUSES = [
  'verified',
  'under_review',
  'needs_more_info',
  'draft',
  'rejected',
  'suspended',
  'expired',
];
const SORTS = [
  'name:asc',
  'name:desc',
  'createdAt:asc',
  'createdAt:desc',
  'verificationStatus:asc',
  'verificationStatus:desc',
];
const SELECT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500';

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
          <Skeleton key={index} className="h-20 w-full" />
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

function sortLabel(t, value) {
  const [field, direction] = value.split(':');
  const fieldLabel =
    field === 'name'
      ? t('filters.title')
      : field === 'createdAt'
        ? t('filters.createdAt')
        : t('filters.verificationStatus');
  return `${fieldLabel} · ${t(`filters.${direction}`)}`;
}

export function OrganizationsPage() {
  const { t } = useTranslation();
  const lang = currentLang();
  const { filters, updateFilters, setPage, resetFilters, page, pageSize } =
    useUrlFilters(FILTER_KEYS);
  const query = usePublicQuery(['organizations'], publicApi.listOrganizations, {
    lang,
    ...withoutEmptyValues(filters),
  });

  useDocumentMeta(t('organizations.title'), t('organizations.description'));

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
          {t('organizations.title')}
        </h1>
        <p className="mt-2 text-slate-600">{t('organizations.description')}</p>
      </header>

      <form
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
        aria-label={t('common.filters')}
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('filters.q')} htmlFor="organizations-q">
            <Input
              id="organizations-q"
              value={filters.q || ''}
              onChange={(event) => updateFilters({ q: event.target.value })}
            />
          </Field>
          <Field label={t('filters.type')} htmlFor="organizations-type">
            <select
              id="organizations-type"
              className={SELECT_CLASS}
              value={filters.type || ''}
              onChange={(event) => updateFilters({ type: event.target.value })}
            >
              <option value="">{t('common.all')}</option>
              {ORGANIZATION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('filters.region')} htmlFor="organizations-region">
            <Input
              id="organizations-region"
              value={filters.region || ''}
              onChange={(event) => updateFilters({ region: event.target.value })}
            />
          </Field>
          <Field label={t('filters.verificationStatus')} htmlFor="organizations-verification">
            <select
              id="organizations-verification"
              className={SELECT_CLASS}
              value={filters.verificationStatus || ''}
              onChange={(event) => updateFilters({ verificationStatus: event.target.value })}
            >
              <option value="">{t('common.all')}</option>
              {VERIFICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`organizations.${status}`, { defaultValue: status.replaceAll('_', ' ') })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('filters.sort')} htmlFor="organizations-sort">
            <select
              id="organizations-sort"
              className={SELECT_CLASS}
              value={filters.sort || ''}
              onChange={(event) => updateFilters({ sort: event.target.value })}
            >
              <option value="">{t('common.all')}</option>
              {SORTS.map((sort) => (
                <option key={sort} value={sort}>
                  {sortLabel(t, sort)}
                </option>
              ))}
            </select>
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
        {(organizations, meta) => (
          <div className="space-y-4">
            <p className="text-sm text-slate-600" aria-live="polite">
              {meta.total ?? 0} {t('common.results')}
            </p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {organizations.map((organization) => (
                <OrganizationCard key={organization.id} organization={organization} />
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
