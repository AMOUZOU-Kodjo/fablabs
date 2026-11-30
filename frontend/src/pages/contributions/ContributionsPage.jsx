import { useDeferredValue } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getSubmissionStats, listSubmissions } from '../../api/submissions.js';
import { Badge, Button } from '../../components/common/index.js';
import { Pagination } from '../../components/common/Pagination.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { DeleteWithdrawnContributionButton } from '../../components/contributions/DeleteWithdrawnContributionButton.jsx';
import { WithdrawPublicationButton } from '../../components/contributions/WithdrawPublicationButton.jsx';
import { ROUTES, submissionCorrectionPath, submissionPath } from '../../constants/routes.js';
import { statusLabel, statusTone } from '../../constants/statuses.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';
import { parseInteger } from '../../utils/query.js';

const PAGE_SIZE = 12;
const FILTER_STATUSES = [
  'submitted',
  'in_review',
  'corrections_requested',
  'approved',
  'published',
  'suspended',
  'rejected',
];
const KIND_KEYS = {
  new: 'kindNew',
  update: 'kindUpdate',
  correction: 'kindCorrection',
  verification_related: 'kindVerificationRelated',
};
const RAIL_TONES = {
  neutral: 'bg-slate-300',
  info: 'bg-blue-500',
  warning: 'bg-amber-500',
  success: 'bg-emerald-500',
  danger: 'bg-rose-500',
};
const SLA_TONES = {
  on_track: 'success',
  at_risk: 'warning',
  overdue: 'danger',
  suspended: 'neutral',
};

function kindLabel(kind, t) {
  return KIND_KEYS[kind] ? t(`contributions.${KIND_KEYS[kind]}`) : kind || '—';
}

function StatCard({ label, value, gradient }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-white shadow-sm ${gradient}`}>
      <div className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/10" aria-hidden="true" />
      <p className="text-xs font-medium uppercase tracking-wide text-white/70">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function StatsSection({ statsQuery }) {
  const { t } = useTranslation();
  if (statsQuery.isPending) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-busy="true">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const stats = statsQuery.data?.data || {};
  const items = [
    { label: t('contributions.statsTotal'), value: stats.total || 0, gradient: 'from-slate-800 to-slate-950' },
    { label: t('contributions.statsNeedsAttention'), value: stats.needsAttention || 0, gradient: 'from-amber-500 to-orange-600' },
    { label: t('contributions.statsInReview'), value: stats.inReview || 0, gradient: 'from-blue-600 to-indigo-700' },
    { label: t('contributions.statsCorrections'), value: stats.correctionsRequested || 0, gradient: 'from-violet-600 to-purple-700' },
    { label: t('contributions.statsPublished'), value: stats.published || 0, gradient: 'from-emerald-600 to-teal-700' },
  ];

  return (
    <section aria-label={t('contributions.statsHint')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => (
        <StatCard key={item.label} {...item} />
      ))}
    </section>
  );
}

function ContributionCard({ submission, lang }) {
  const { t } = useTranslation();
  const status = submission.editorialStatus;
  const tone = statusTone(status);
  const sla = submission.slaStatus
    ? {
        label: t(`contributions.slaStates.${submission.slaStatus}`),
        tone: SLA_TONES[submission.slaStatus] || 'neutral',
      }
    : null;
  const required = Number(submission.requiredApprovals || 0);
  const approved = Number(submission.approvedCount || 0);
  const progress = required > 0 ? Math.min(100, Math.round((approved / required) * 100)) : 0;

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 pl-6 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg">
      <div className={`absolute inset-y-0 left-0 w-1 ${RAIL_TONES[tone] || RAIL_TONES.neutral}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone}>{statusLabel(status, lang)}</Badge>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {kindLabel(submission.submissionKind, t)}
          </span>
        </div>
        <span className="shrink-0 font-mono text-xs text-slate-400">
          #{String(submission.id || '').slice(0, 8)}
        </span>
      </div>

      <h3 className="mt-4 truncate text-lg font-semibold text-slate-950 transition group-hover:text-blue-700">
        {submission.archiveTitle || t('contributions.archive')}
      </h3>
      <p className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-400">
        {submission.itemType || '—'}
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.submittedAt')}</dt>
          <dd className="mt-1 text-slate-800">{formatDateTime(submission.submittedAt, lang) || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.dueOn')}</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2 text-slate-800">
            {formatDateTime(submission.slaDueAt, lang) || '—'}
            {sla && <Badge tone={sla.tone}>{sla.label}</Badge>}
          </dd>
        </div>
      </dl>

      {required > 0 && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600">{t('contributions.approvals')}</span>
            <span className="font-semibold text-slate-800">{approved}/{required}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span className="text-xs text-slate-500">
          {t('contributions.version')} {submission.currentVersionId ? String(submission.currentVersionId).slice(0, 6) : '—'}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {(status === 'corrections_requested' || status === 'published') && (
            <Link
              className="rounded-md px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50"
              to={submissionCorrectionPath(submission.id)}
            >
              {t('contributions.correct')}
            </Link>
          )}
          {status === 'published' && <WithdrawPublicationButton submissionId={submission.id} />}
          {status === 'suspended' && <DeleteWithdrawnContributionButton submissionId={submission.id} />}
          <Link
            className="inline-flex items-center rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
            to={submissionPath(submission.id)}
          >
            {t('contributions.view')}
          </Link>
        </div>
      </div>
    </article>
  );
}

const cardsSkeleton = (
  <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
    {Array.from({ length: 6 }, (_, index) => (
      <Skeleton key={index} className="h-64 rounded-2xl" />
    ))}
  </div>
);

export function ContributionsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const kind = searchParams.get('kind') || '';
  const q = searchParams.get('q') || '';
  const deferredQ = useDeferredValue(q);
  const page = parseInteger(searchParams.get('page'), 1);
  const lang = currentLang();

  const statsQuery = useQuery({
    queryKey: ['submissions', 'mine', 'stats'],
    queryFn: ({ signal }) => getSubmissionStats({ scope: 'mine' }, { signal }),
    staleTime: 30_000,
  });

  const query = useQuery({
    queryKey: ['submissions', 'mine', status, deferredQ, kind, page],
    queryFn: ({ signal }) =>
      listSubmissions(
        { scope: 'mine', status, q: deferredQ, kind, page, pageSize: PAGE_SIZE },
        { signal },
      ),
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });

  useDocumentMeta(t('contributions.title'), t('contributions.description'));

  function updateParams(updates, resetPage = true) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, String(value));
      else params.delete(key);
    }
    if (resetPage) params.delete('page');
    setSearchParams(params, { replace: true });
  }

  function clearFilters() {
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  const hasFilters = Boolean(status || kind || q);
  const pageSize = query.data?.meta?.pageSize || PAGE_SIZE;

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 right-32 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">
              {t('contributions.heroEyebrow')}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              {t('contributions.title')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">{t('contributions.description')}</p>
          </div>
          <Link
            to={ROUTES.submit}
            className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-sm transition hover:bg-blue-50"
          >
            {t('contributions.newContribution')}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </header>

      <StatsSection statsQuery={statsQuery} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{t('contributions.filtersTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('contributions.filtersHint')}</p>
          </div>
          {hasFilters && (
            <Button variant="secondary" onClick={clearFilters}>
              {t('contributions.clearFilters')}
            </Button>
          )}
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
          <label className="block text-sm">
            <span className="font-medium text-slate-800">{t('contributions.search')}</span>
            <input
              type="search"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder={t('contributions.searchPlaceholder')}
              value={q}
              onChange={(event) => updateParams({ q: event.target.value })}
            />
          </label>
          <label className="block text-sm">
            <span className="font-medium text-slate-800">{t('contributions.kind')}</span>
            <select
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              value={kind}
              onChange={(event) => updateParams({ kind: event.target.value })}
            >
              <option value="">{t('contributions.allKinds')}</option>
              {Object.keys(KIND_KEYS).map((value) => (
                <option key={value} value={value}>
                  {kindLabel(value, t)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div
          className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1"
          role="tablist"
          aria-label={t('contributions.status')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={status === ''}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${status === '' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            onClick={() => updateParams({ status: '' })}
          >
            {t('contributions.allStatuses')}
          </button>
          {FILTER_STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={status === value}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${status === value ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
              onClick={() => updateParams({ status: value })}
            >
              {statusLabel(value, lang)}
            </button>
          ))}
        </div>
      </section>

      <QueryState
        query={query}
        emptyText={hasFilters ? t('contributions.noResultsFiltered') : t('contributions.empty')}
        skeleton={cardsSkeleton}
      >
        {(submissions, meta) => (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-700">
                {t('contributions.results', { count: meta.total || submissions.length })}
              </h2>
              {hasFilters && (
                <span className="text-xs text-slate-500">{t('contributions.filtersHint')}</span>
              )}
            </div>
            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              {submissions.map((submission) => (
                <ContributionCard key={submission.id} submission={submission} lang={lang} />
              ))}
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white px-5">
              <Pagination
                page={page}
                pageSize={pageSize}
                total={meta.total || 0}
                onPageChange={(nextPage) => updateParams({ page: nextPage }, false)}
              />
            </div>
          </section>
        )}
      </QueryState>
    </div>
  );
}
