import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getSubmission,
  getSubmissionDecisions,
  getSubmissionHistory,
} from '../../api/submissions.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { WithdrawPublicationButton } from '../../components/contributions/WithdrawPublicationButton.jsx';
import { ROUTES, submissionCorrectionPath } from '../../constants/routes.js';
import { statusLabel, statusTone } from '../../constants/statuses.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';

function RelatedList({ query, emptyText, children }) {
  const { t } = useTranslation();
  if (query.isPending) return <Skeleton className="h-24 w-full" />;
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

export function SubmissionDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const lang = currentLang();
  const detailQuery = useQuery({
    queryKey: ['submissions', id],
    queryFn: ({ signal }) => getSubmission(id, { signal }),
    enabled: Boolean(id),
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
    <div className="space-y-6">
      <Link className="text-sm underline" to={ROUTES.contributions}>
        {t('contributions.back')}
      </Link>

      <QueryState query={detailQuery} emptyText={t('contributions.empty')} skeletonCount={2}>
        {(submission) => (
          <>
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold">
                  {submission.archiveTitle || t('contributions.archive')}
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  {t('contributions.submittedAt')}: {formatDateTime(submission.submittedAt, lang)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {submission.editorialStatus === 'published' && (
                  <WithdrawPublicationButton submissionId={submission.id} />
                )}
                {['draft', 'submitted', 'in_review', 'corrections_requested'].includes(
                  submission.editorialStatus,
                ) && (
                  <Link className="text-sm underline" to={submissionCorrectionPath(submission.id)}>
                    {t('contributions.correct')}
                  </Link>
                )}
                <Badge tone={statusTone(submission.editorialStatus)}>
                  {statusLabel(submission.editorialStatus, lang)}
                </Badge>
              </div>
            </header>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold">{t('contributions.detailTitle')}</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    {t('contributions.kind')}
                  </dt>
                  <dd className="mt-1">{submission.submissionKind || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    {t('contributions.sla')}
                  </dt>
                  <dd className="mt-1">{formatDateTime(submission.slaDueAt, lang)}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    {t('contributions.version')}
                  </dt>
                  <dd className="mt-1">{submission.currentVersion?.versionNumber ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    {t('contributions.approval')}
                  </dt>
                  <dd className="mt-1">
                    {submission.approvalProgress?.approved ?? 0} /{' '}
                    {submission.approvalProgress?.required ?? 0}
                  </dd>
                </div>
              </dl>
              {submission.approvalProgress?.approvers?.length > 0 && (
                <p className="mt-4 text-sm text-slate-600">
                  {t('contributions.approvers')}: {submission.approvalProgress.approvers.length}
                </p>
              )}
            </section>

            <section>
              <h2 className="text-lg font-semibold">{t('contributions.history')}</h2>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
                <RelatedList query={historyQuery} emptyText={t('contributions.noHistory')}>
                  {(item) => (
                    <li key={item.id} className="py-3 text-sm">
                      <p className="font-medium">
                        {statusLabel(item.fromStatus, lang)} → {statusLabel(item.toStatus, lang)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(item.createdAt, lang)}
                        {item.reason ? ` · ${item.reason}` : ''}
                      </p>
                    </li>
                  )}
                </RelatedList>
              </div>
            </section>

            <section>
              <h2 className="text-lg font-semibold">{t('contributions.decisions')}</h2>
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-4">
                <RelatedList query={decisionsQuery} emptyText={t('contributions.noDecisions')}>
                  {(item) => (
                    <li key={item.id} className="py-3 text-sm">
                      <p className="font-medium">{item.decision}</p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(item.createdAt, lang)}
                        {item.comment ? ` · ${item.comment}` : ''}
                      </p>
                    </li>
                  )}
                </RelatedList>
              </div>
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
