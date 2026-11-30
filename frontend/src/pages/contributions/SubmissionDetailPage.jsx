import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getSubmission,
  getSubmissionDecisions,
  getSubmissionHistory,
} from '../../api/submissions.js';
import { Alert, Badge } from '../../components/common/index.js';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { WithdrawPublicationButton } from '../../components/contributions/WithdrawPublicationButton.jsx';
import { ROUTES, archivePath, submissionCorrectionPath } from '../../constants/routes.js';
import { statusLabel, statusTone } from '../../constants/statuses.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';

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
const DECISION_TONES = {
  approve: 'success',
  request_changes: 'warning',
  reject: 'danger',
};

function kindLabel(kind, t) {
  return KIND_KEYS[kind] ? t(`contributions.${KIND_KEYS[kind]}`) : kind || '—';
}

function decisionLabel(decision, t) {
  return t(`contributions.decisionStates.${decision}`, { defaultValue: decision || '—' });
}

function MetaTile({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-white/60">{label}</p>
      <p className="mt-2 text-sm font-semibold text-white">{value || '—'}</p>
      {hint && <p className="mt-1 text-xs text-white/60">{hint}</p>}
    </div>
  );
}

function SectionCard({ title, hint, children, action }) {
  return (
    <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">{title}</h2>
          {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

function ListState({ query, emptyText, children }) {
  const { t } = useTranslation();
  if (query.isPending) return <Skeleton className="h-20 w-full" />;
  if (query.error) {
    return (
      <Alert tone="danger" title={t('common.error')}>
        {query.error.message}
      </Alert>
    );
  }
  const items = query.data?.data || [];
  if (!items.length) return <p className="text-sm text-slate-500">{emptyText}</p>;
  return <ul className="divide-y divide-slate-100">{items.map(children)}</ul>;
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Chargement">
      <Skeleton className="h-52 rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

export function SubmissionDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const lang = currentLang();

  const detailQuery = useQuery({
    queryKey: ['submissions', id],
    queryFn: ({ signal }) => getSubmission(id, { signal }),
    enabled: Boolean(id),
    placeholderData: (previous) => previous,
  });
  const historyQuery = useQuery({
    queryKey: ['submissions', id, 'history'],
    queryFn: ({ signal }) => getSubmissionHistory(id, { signal }),
    enabled: Boolean(id),
  });
  const decisionsQuery = useQuery({
    queryKey: ['submissions', id, 'decisions'],
    queryFn: ({ signal }) => getSubmissionDecisions(id, { signal }),
    enabled: Boolean(id),
  });

  useDocumentMeta(t('contributions.detailTitle'), t('contributions.description'));

  return (
    <QueryState
      query={detailQuery}
      emptyText={t('contributions.empty')}
      skeleton={<DetailSkeleton />}
    >
      {(submission) => {
        const status = submission.editorialStatus;
        const tone = statusTone(status);
        const slaTone = SLA_TONES[submission.slaStatus] || 'neutral';
        const required = Number(submission.approvalProgress?.required || 0);
        const approved = Number(submission.approvalProgress?.approved || 0);
        const progress = required > 0 ? Math.min(100, Math.round((approved / required) * 100)) : 0;
        const approvers = submission.approvalProgress?.approvers || [];
        const archiveId = submission.archive?.id || submission.archiveItemId;
        const canCorrect = ['draft', 'submitted', 'in_review', 'corrections_requested'].includes(
          status,
        );
        const version = submission.currentVersion;

        return (
          <div className="space-y-6">
            <header className="relative overflow-hidden rounded-2xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-8">
              <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" aria-hidden="true" />
              <div className="absolute -bottom-24 right-32 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" aria-hidden="true" />
              <div className="relative flex flex-wrap items-start justify-between gap-5">
                <div className="max-w-3xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">
                    {t('contributions.detailEyebrow')}
                  </p>
                  <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
                    {submission.archiveTitle || t('contributions.archive')}
                  </h1>
                  <p className="mt-2 text-sm text-white/70">{t('contributions.detailHint')}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge tone={tone}>{statusLabel(status, lang)}</Badge>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-white/80">
                      {kindLabel(submission.submissionKind, t)}
                    </span>
                    {submission.slaStatus && (
                      <Badge tone={slaTone}>
                        {t(`contributions.slaStates.${submission.slaStatus}`, {
                          defaultValue: submission.slaStatus,
                        })}
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    className="rounded-md border border-white/20 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
                    to={ROUTES.contributions}
                  >
                    {t('contributions.back')}
                  </Link>
                  {canCorrect && (
                    <Link
                      className="rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-500"
                      to={submissionCorrectionPath(submission.id)}
                    >
                      {t('contributions.correct')}
                    </Link>
                  )}
                  {status === 'published' && (
                    <WithdrawPublicationButton submissionId={submission.id} />
                  )}
                </div>
              </div>
              <div className="relative mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <MetaTile
                  label={t('contributions.reference')}
                  value={`#${String(submission.id || '').slice(0, 8)}`}
                />
                <MetaTile label={t('contributions.submittedAt')} value={formatDateTime(submission.submittedAt, lang)} />
                <MetaTile label={t('contributions.dueOn')} value={formatDateTime(submission.slaDueAt, lang)} />
                <MetaTile
                  label={t('contributions.version')}
                  value={version?.versionNumber ? `v${version.versionNumber}` : '—'}
                  hint={version?.isMajorChange ? t('contributions.majorChange') : undefined}
                />
              </div>
            </header>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white pl-1 shadow-sm">
                  <div className={`absolute inset-y-0 left-0 w-1 ${RAIL_TONES[tone] || RAIL_TONES.neutral}`} aria-hidden="true" />
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-950">{t('contributions.detailTitle')}</h2>
                      <p className="mt-1 text-sm text-slate-500">{t('contributions.detailHint')}</p>
                    </div>
                    <Badge tone={tone}>{statusLabel(status, lang)}</Badge>
                  </div>
                  <dl className="grid gap-4 px-5 py-5 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.itemType')}</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900">{submission.itemType || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.kind')}</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900">{kindLabel(submission.submissionKind, t)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.versionCreatedAt')}</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900">
                        {formatDateTime(version?.createdAt, lang) || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-500">{t('contributions.approval')}</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900">
                        {approved} / {required}
                      </dd>
                    </div>
                  </dl>
                  {required > 0 && (
                    <div className="border-t border-slate-100 px-5 py-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">{t('contributions.approvalsProgress')}</span>
                        <span className="font-semibold text-slate-800">{progress}%</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-600" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  )}
                </section>

                <SectionCard
                  title={t('contributions.timeline')}
                  hint={t('contributions.activity')}
                >
                  <ListState query={historyQuery} emptyText={t('contributions.noHistory')}>
                    {(item) => (
                      <li key={item.id} className="relative py-3 pl-6">
                        <span className={`absolute left-0 top-4 h-2.5 w-2.5 rounded-full ${RAIL_TONES[statusTone(item.toStatus)] || RAIL_TONES.neutral}`} aria-hidden="true" />
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-slate-900">
                            {statusLabel(item.fromStatus, lang)} → {statusLabel(item.toStatus, lang)}
                          </p>
                          <Badge tone={statusTone(item.toStatus)}>{statusLabel(item.toStatus, lang)}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(item.createdAt, lang)}
                          {item.reason ? ` · ${item.reason}` : ''}
                        </p>
                      </li>
                    )}
                  </ListState>
                </SectionCard>

                <SectionCard
                  title={t('contributions.decisionLog')}
                  hint={t('contributions.decisionsHint')}
                >
                  <ListState query={decisionsQuery} emptyText={t('contributions.noDecisions')}>
                    {(item) => (
                      <li key={item.id} className="py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={DECISION_TONES[item.decision] || 'neutral'}>
                            {decisionLabel(item.decision, t)}
                          </Badge>
                          {item.invalidatedAt && (
                            <Badge tone="neutral">{t('contributions.invalidated')}</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(item.createdAt, lang)}
                          {item.comment ? ` · ${item.comment}` : ''}
                        </p>
                      </li>
                    )}
                  </ListState>
                </SectionCard>
              </div>

              <aside className="space-y-6 self-start xl:sticky xl:top-24">
                <SectionCard title={t('contributions.quickActions')} hint={t('contributions.quickActionsHint')}>
                  <div className="space-y-2">
                    {canCorrect && (
                      <Link
                        className="block rounded-lg bg-blue-600 px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-blue-500"
                        to={submissionCorrectionPath(submission.id)}
                      >
                        {t('contributions.correct')}
                      </Link>
                    )}
                    {archiveId && (
                      <Link
                        className="block rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-800 transition hover:bg-slate-50"
                        to={archivePath(archiveId)}
                      >
                        {t('contributions.openArchive')}
                      </Link>
                    )}
                    {status === 'published' && (
                      <WithdrawPublicationButton submissionId={submission.id} />
                    )}
                  </div>
                </SectionCard>

                <SectionCard title={t('contributions.approvals')} hint={t('contributions.approvalsProgress')}>
                  <p className="text-2xl font-semibold text-slate-950">
                    {approved} <span className="text-base font-normal text-slate-500">/ {required}</span>
                  </p>
                  {approvers.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {approvers.map((approver, index) => (
                        <li key={`${approver.moderatorId}-${index}`} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                          <span className="font-medium text-slate-700">
                            {t('contributions.approver', { index: index + 1 })}
                          </span>
                          <span className="text-slate-500">{formatDateTime(approver.decidedAt, lang)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500">{t('contributions.noApprovers')}</p>
                  )}
                </SectionCard>
              </aside>
            </div>
          </div>
        );
      }}
    </QueryState>
  );
}
