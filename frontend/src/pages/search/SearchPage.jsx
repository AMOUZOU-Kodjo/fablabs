import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/public.js';
import { Badge, Button, Field, Input, Pagination } from '../../components/common/index.js';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { SearchSuggestions } from '../../components/public/SearchSuggestions.jsx';
import { QueryState, TranslationFallbackNotice } from '../../components/public/QueryState.jsx';
import { archivePath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicQuery } from '../../hooks/usePublicQuery.js';
import { useUrlFilters } from '../../hooks/useUrlFilters.js';
import { currentLang, formatDate } from '../../utils/date.js';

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

const TYPE_OPTIONS = ['project', 'document', 'equipment', 'event', 'resource'];
const SORT_OPTIONS = ['relevance:desc', 'publicationDate:desc', 'title:asc', 'title:desc'];
const SELECT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500';

function sortLabel(t, value) {
  const [field, direction] = value.split(':');
  return `${t(`filters.${field}`)} · ${t(`filters.${direction}`)}`;
}

function SearchResult({ item, lang }) {
  const { t } = useTranslation();
  const organizationName =
    typeof item.organization === 'string' ? item.organization : item.organization?.name;
  const regionName = typeof item.region === 'string' ? item.region : item.region?.name;

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="info">{t(`types.${item.itemType}`)}</Badge>
        {regionName && <Badge>{regionName}</Badge>}
        {organizationName && <Badge>{organizationName}</Badge>}
        {item.publicationDate && <Badge>{formatDate(item.publicationDate, lang)}</Badge>}
      </div>
      <h3 className="mt-3 text-lg font-semibold text-slate-950">
        <Link to={archivePath(item.archiveItemId)} className="hover:underline">
          {item.title}
        </Link>
      </h3>
      {item.summary && <p className="mt-1 text-sm text-slate-600">{item.summary}</p>}
      {Array.isArray(item.tags) && item.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.tags.map((tag, index) => (
            <Badge key={`${tag}-${index}`}>{tag}</Badge>
          ))}
        </div>
      )}
      {(item.translationFallback || (item.resolvedLang && item.resolvedLang !== lang)) && (
        <p className="mt-2 text-xs text-blue-800">{t('common.translationFallback')}</p>
      )}
    </article>
  );
}

export function SearchPage() {
  const { t } = useTranslation();
  const lang = currentLang();
  useDocumentMeta(t('search.title'), t('search.description'));

  const { filters, updateFilters, resetFilters, setPage } = useUrlFilters(FILTER_KEYS, {
    sort: 'relevance:desc',
    pageSize: 25,
  });
  const urlQuery = filters.q || '';
  const [draft, setDraft] = useState({ value: urlQuery, source: urlQuery });
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dismissedFor, setDismissedFor] = useState(null);
  const [activeState, setActiveState] = useState({ value: '', index: -1 });
  const inputRef = useRef(null);
  const appliedQuery = useRef(urlQuery);

  const inputValue = draft.source === urlQuery ? draft.value : urlQuery;
  const value = inputValue.trim();
  const q = urlQuery.trim();
  const activeIndex = activeState.value === value ? activeState.index : -1;
  const suggestQuery =
    debouncedQuery === value && dismissedFor !== value && value.length >= 2 ? value : '';
  const suggestionsOpen = suggestQuery.length >= 2;

  function setInputValue(nextValue) {
    setDraft({ value: nextValue, source: urlQuery });
  }

  function setActiveIndex(index) {
    setActiveState({ value, index });
  }

  useEffect(() => {
    if (value.length < 2 || value === appliedQuery.current.trim()) return undefined;
    const timer = setTimeout(() => setDebouncedQuery(value), 300);
    return () => clearTimeout(timer);
  }, [value]);

  const suggestParams = useMemo(() => ({ q: suggestQuery, limit: 8 }), [suggestQuery]);
  const suggestionsQuery = usePublicQuery(
    ['public', 'suggest', suggestQuery],
    (params, options) => publicApi.suggest(params, options),
    suggestParams,
    { enabled: suggestQuery.length >= 2 },
  );
  const suggestions = useMemo(() => {
    const data = suggestionsQuery.data?.data;
    const values = Array.isArray(data) ? data : data?.suggestions;
    return Array.isArray(values) ? values.filter((value) => typeof value === 'string') : [];
  }, [suggestionsQuery.data]);

  const searchParams = useMemo(
    () => ({
      q,
      type: filters.type,
      region: filters.region,
      organization: filters.organization,
      category: filters.category,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      sort: filters.sort,
      page: filters.page,
      pageSize: filters.pageSize,
    }),
    [
      q,
      filters.type,
      filters.region,
      filters.organization,
      filters.category,
      filters.dateFrom,
      filters.dateTo,
      filters.sort,
      filters.page,
      filters.pageSize,
    ],
  );
  const searchQuery = usePublicQuery(
    ['public', 'search', searchParams],
    (params, options) => publicApi.search(params, options),
    searchParams,
    { enabled: Boolean(q) },
  );

  const queryForState = {
    ...searchQuery,
    error:
      searchQuery.error?.code === 'SEARCH_UNAVAILABLE'
        ? { ...searchQuery.error, message: t('search.unavailable') }
        : searchQuery.error,
  };

  function applyQuery(nextValue) {
    const next = (nextValue ?? value).trim();
    appliedQuery.current = next;
    setInputValue(next);
    setDismissedFor(next);
    setActiveIndex(-1);
    updateFilters({ q: next || undefined });
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      if (suggestionsOpen) {
        event.preventDefault();
        setDismissedFor(value);
        setActiveIndex(-1);
      }
      return;
    }
    if (suggestions.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!suggestionsOpen) {
        setDismissedFor(null);
        setActiveIndex(event.key === 'ArrowDown' ? 0 : suggestions.length - 1);
      } else if (event.key === 'ArrowDown') {
        setActiveIndex((activeIndex + 1) % suggestions.length);
      } else {
        setActiveIndex(activeIndex <= 0 ? suggestions.length - 1 : activeIndex - 1);
      }
    } else if (event.key === 'Enter' && suggestionsOpen && activeIndex >= 0) {
      event.preventDefault();
      applyQuery(suggestions[activeIndex]);
    }
  }

  function handleReset() {
    appliedQuery.current = '';
    setInputValue('');
    setDismissedFor('');
    setActiveIndex(-1);
    resetFilters();
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
          {t('search.title')}
        </h1>
        <p className="mt-2 text-slate-600">{t('search.description')}</p>
      </header>

      <form
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          applyQuery();
        }}
      >
        <Field label={t('filters.q')} htmlFor="search-q">
          <div
            className="relative"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                setDismissedFor(value);
                setActiveIndex(-1);
              }
            }}
          >
            <div className="flex gap-2">
              <Input
                id="search-q"
                ref={inputRef}
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen}
                aria-controls="search-suggestions"
                aria-activedescendant={
                  suggestionsOpen && activeIndex >= 0
                    ? `search-suggestions-option-${activeIndex}`
                    : undefined
                }
                autoComplete="off"
                placeholder={t('search.placeholder')}
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                onKeyDown={handleKeyDown}
              />
              <Button type="submit">{t('common.search')}</Button>
            </div>
            {suggestionsOpen && (
              <SearchSuggestions
                id="search-suggestions"
                suggestions={suggestions}
                activeIndex={activeIndex}
                onSelect={applyQuery}
                onActiveChange={setActiveIndex}
              />
            )}
          </div>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label={t('filters.type')} htmlFor="search-type">
            <select
              id="search-type"
              className={SELECT_CLASS}
              value={filters.type || ''}
              onChange={(event) => updateFilters({ type: event.target.value })}
            >
              <option value="">{t('common.all')}</option>
              {TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {t(`types.${type}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('filters.region')} htmlFor="search-region">
            <Input
              id="search-region"
              value={filters.region || ''}
              onChange={(event) => updateFilters({ region: event.target.value })}
            />
          </Field>
          <Field label={t('filters.organization')} htmlFor="search-organization">
            <Input
              id="search-organization"
              value={filters.organization || ''}
              onChange={(event) => updateFilters({ organization: event.target.value })}
            />
          </Field>
          <Field label={t('filters.category')} htmlFor="search-category">
            <Input
              id="search-category"
              value={filters.category || ''}
              onChange={(event) => updateFilters({ category: event.target.value })}
            />
          </Field>
          <Field label={t('filters.dateFrom')} htmlFor="search-date-from">
            <Input
              id="search-date-from"
              type="date"
              value={filters.dateFrom || ''}
              onChange={(event) => updateFilters({ dateFrom: event.target.value })}
            />
          </Field>
          <Field label={t('filters.dateTo')} htmlFor="search-date-to">
            <Input
              id="search-date-to"
              type="date"
              value={filters.dateTo || ''}
              onChange={(event) => updateFilters({ dateTo: event.target.value })}
            />
          </Field>
          <Field label={t('filters.sort')} htmlFor="search-sort">
            <select
              id="search-sort"
              className={SELECT_CLASS}
              value={filters.sort || 'relevance'}
              onChange={(event) => updateFilters({ sort: event.target.value })}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {sortLabel(t, option)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Button variant="secondary" onClick={handleReset}>
          {t('common.resetFilters')}
        </Button>
      </form>

      {!q ? (
        <EmptyState title={t('search.noQuery')} />
      ) : (
        <div className="space-y-4">
          <QueryState query={queryForState} emptyText={t('common.empty')} skeletonCount={4}>
            {(results, meta) => (
              <>
                {meta.degraded && (
                  <div
                    className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                    role="status"
                  >
                    {t('search.degraded')}
                  </div>
                )}
                <TranslationFallbackNotice meta={meta} lang={lang} />
                <h2 className="text-lg font-semibold text-slate-900">
                  {t('search.resultsTitle')}
                  {Number.isFinite(Number(meta.total)) && (
                    <span className="ml-2 text-sm font-normal text-slate-500">
                      {Number(meta.total)} {t('common.results')}
                    </span>
                  )}
                </h2>
                <div className="space-y-3">
                  {results.map((item) => (
                    <SearchResult key={item.archiveItemId} item={item} lang={lang} />
                  ))}
                </div>
                <Pagination
                  page={filters.page}
                  pageSize={filters.pageSize}
                  total={Number(meta.total) || 0}
                  onPageChange={setPage}
                />
              </>
            )}
          </QueryState>
        </div>
      )}
    </section>
  );
}
