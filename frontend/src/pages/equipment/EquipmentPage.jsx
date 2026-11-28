import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Field } from '../../components/common/Field.jsx';
import { Input } from '../../components/common/Input.jsx';
import { Pagination } from '../../components/common/Pagination.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { Table } from '../../components/common/Table.jsx';
import { archivePath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { currentLang, formatDate } from '../../utils/date.js';
import { withoutEmptyValues } from '../../utils/query.js';

const TABS = ['models', 'units'];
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

function Specs({ value }) {
  if (value == null) return <span className="text-slate-400">—</span>;
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return (
    <pre className="max-w-xs whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-xs text-slate-700">
      {text}
    </pre>
  );
}

export function EquipmentPage() {
  const { t } = useTranslation();
  const lang = currentLang();
  const [tab, setTab] = useState('models');
  const { filters, updateFilters, setPage, resetFilters, page, pageSize } = useUrlFilters(
    ['category', 'organization', 'lang', 'page', 'pageSize'],
    { lang },
  );

  const modelsQuery = usePublicQuery(
    ['equipment', 'models'],
    publicApi.listEquipmentModels,
    withoutEmptyValues(filters),
    { enabled: tab === 'models' },
  );
  const unitsQuery = usePublicQuery(
    ['equipment', 'units'],
    publicApi.listEquipmentUnits,
    withoutEmptyValues({
      organization: filters.organization,
      category: filters.category,
      page,
      pageSize,
    }),
    { enabled: tab === 'units' },
  );
  const query = tab === 'models' ? modelsQuery : unitsQuery;

  useDocumentMeta(t('equipment.title'), t('equipment.description'));

  const modelColumns = [
    {
      key: 'title',
      header: t('filters.title'),
      cell: (model) => (
        <div className="max-w-xs">
          <Link
            to={archivePath(model.archiveItemId)}
            className="font-medium text-blue-700 hover:underline"
          >
            {model.title || [model.manufacturer, model.modelName].filter(Boolean).join(' ')}
          </Link>
          {model.summary && (
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{model.summary}</p>
          )}
        </div>
      ),
    },
    {
      key: 'manufacturer',
      header: t('equipment.manufacturer'),
      cell: (model) => model.manufacturer || '—',
    },
    { key: 'model', header: t('equipment.model'), cell: (model) => model.modelName || '—' },
    { key: 'category', header: t('equipment.category'), cell: (model) => model.category || '—' },
    {
      key: 'technicalSpecs',
      header: t('equipment.technicalSpecs'),
      cell: (model) => <Specs value={model.technicalSpecs} />,
    },
  ];

  const unitColumns = [
    {
      key: 'inventoryCode',
      header: t('equipment.inventoryCode'),
      cell: (unit) => unit.inventoryCode || '—',
    },
    {
      key: 'conditionStatus',
      header: t('equipment.conditionStatus'),
      cell: (unit) => unit.conditionStatus || '—',
    },
    {
      key: 'acquiredOn',
      header: t('equipment.acquiredOn'),
      cell: (unit) => formatDate(unit.acquiredOn, lang) || '—',
    },
    {
      key: 'organization',
      header: t('equipment.organization'),
      cell: (unit) => <span className="break-all text-xs">{unit.organizationId}</span>,
    },
    {
      key: 'model',
      header: t('equipment.model'),
      cell: (unit) => (
        <Link
          to={archivePath(unit.modelId)}
          className="break-all text-xs text-blue-700 hover:underline"
        >
          {unit.modelId}
        </Link>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
          {t('equipment.title')}
        </h1>
        <p className="mt-2 text-slate-600">{t('equipment.description')}</p>
      </header>

      <div
        className="flex gap-2 border-b border-slate-200"
        role="tablist"
        aria-label={t('equipment.title')}
      >
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`px-4 py-2 text-sm font-medium ${
              tab === value
                ? 'border-b-2 border-blue-600 text-blue-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(`equipment.${value}`)}
          </button>
        ))}
      </div>

      <form
        className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
        aria-label={t('common.filters')}
        onSubmit={(event) => event.preventDefault()}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t('equipment.category')} htmlFor="equipment-category">
            <Input
              id="equipment-category"
              value={filters.category || ''}
              onChange={(event) => updateFilters({ category: event.target.value })}
            />
          </Field>
          <Field label={t('filters.organization')} htmlFor="equipment-organization">
            <Input
              id="equipment-organization"
              value={filters.organization || ''}
              onChange={(event) => updateFilters({ organization: event.target.value })}
            />
          </Field>
          {tab === 'models' && (
            <Field label={t('filters.lang')} htmlFor="equipment-lang">
              <select
                id="equipment-lang"
                className={SELECT_CLASS}
                value={filters.lang || lang}
                onChange={(event) => updateFilters({ lang: event.target.value })}
              >
                <option value="fr">fr</option>
                <option value="en">en</option>
              </select>
            </Field>
          )}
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

      <PageQueryState query={query} emptyText={t('common.empty')} skeletonCount={5}>
        {(items, meta) => (
          <div className="space-y-4">
            <p className="text-sm text-slate-600" aria-live="polite">
              {meta.total ?? 0} {t('common.results')}
            </p>
            <Table
              columns={tab === 'models' ? modelColumns : unitColumns}
              rows={items.map((item) => ({ id: item.archiveItemId || item.id, ...item }))}
              empty={t('common.empty')}
            />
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
