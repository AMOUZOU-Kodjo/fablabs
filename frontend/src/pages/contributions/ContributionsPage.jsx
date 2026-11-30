import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listSubmissions } from '../../api/submissions.js';
import { Badge } from '../../components/common/Badge.jsx';
import { Pagination } from '../../components/common/Pagination.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { WithdrawPublicationButton } from '../../components/contributions/WithdrawPublicationButton.jsx';
import { ARCHIVE_STATUSES, statusLabel, statusTone } from '../../constants/statuses.js';
import { ROUTES, submissionPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';
import { parseInteger } from '../../utils/query.js';

export function ContributionsPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('status') || '';
  const page = parseInteger(searchParams.get('page'), 1);
  const lang = currentLang();
  const query = useQuery({
    queryKey: ['submissions', 'mine', status, page],
    queryFn: ({ signal }) =>
      listSubmissions({ scope: 'mine', status, page, pageSize: 25 }, { signal }),
    staleTime: 30_000,
  });

  useDocumentMeta(t('contributions.title'), t('contributions.description'));

  function applyFilter(nextStatus) {
    const params = new URLSearchParams(searchParams);
    if (nextStatus) params.set('status', nextStatus);
    else params.delete('status');
    params.delete('page');
    setSearchParams(params);
  }

  function changePage(nextPage) {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(nextPage));
    setSearchParams(params);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t('contributions.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('contributions.description')}</p>
        </div>
        <Link className="text-sm underline" to={ROUTES.submit}>
          {t('member.submit')}
        </Link>
      </header>

      <label className="block max-w-xs text-sm">
        <span className="block font-medium">{t('contributions.status')}</span>
        <select
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          value={status}
          onChange={(event) => applyFilter(event.target.value)}
        >
          <option value="">{t('contributions.allStatuses')}</option>
          {Object.keys(ARCHIVE_STATUSES).map((value) => (
            <option key={value} value={value}>
              {statusLabel(value, lang)}
            </option>
          ))}
        </select>
      </label>

      <QueryState query={query} emptyText={t('contributions.empty')} skeletonCount={4}>
        {(submissions, meta) => (
          <>
            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">{t('contributions.archive')}</th>
                    <th className="px-4 py-3">{t('contributions.kind')}</th>
                    <th className="px-4 py-3">{t('contributions.status')}</th>
                    <th className="px-4 py-3">{t('contributions.submittedAt')}</th>
                    <th className="px-4 py-3">{t('contributions.sla')}</th>
                    <th className="px-4 py-3">{t('contributions.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissions.map((submission) => (
                    <tr key={submission.id}>
                      <td className="px-4 py-3 font-medium">{submission.archiveTitle}</td>
                      <td className="px-4 py-3">{submission.submissionKind || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusTone(submission.editorialStatus)}>
                          {statusLabel(submission.editorialStatus, lang)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{formatDateTime(submission.submittedAt, lang)}</td>
                      <td className="px-4 py-3">{formatDateTime(submission.slaDueAt, lang)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-3">
                          {submission.editorialStatus === 'published' && (
                            <WithdrawPublicationButton submissionId={submission.id} />
                          )}
                          <Link className="underline" to={submissionPath(submission.id)}>
                            {t('common.viewDetails')}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={25}
              total={meta.total || 0}
              onPageChange={changePage}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
