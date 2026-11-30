import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Badge, Button, Field, Input } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { listModerationQueue, listEligibleModerators } from '../../api/moderation.js';
import { getSubmission, decideSubmission, publishSubmission, listSubmissionAssignments, createSubmissionAssignment, listSubmissionRecommendations, generateSubmissionRecommendations } from '../../api/submissions.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { statusLabel, statusTone } from '../../constants/statuses.js';
import { currentLang, formatDateTime } from '../../utils/date.js';

export function ModerationPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ assignment: 'assigned', status: '' });
  const [selectedId, setSelectedId] = useState(null);
  const [comment, setComment] = useState('');
  const [assignModeratorId, setAssignModeratorId] = useState('');
  const [justification, setJustification] = useState('');
  const [error, setError] = useState(null);
  useDocumentMeta(t('moderation.title'), t('moderation.description'));

  const queue = useQuery({ queryKey: ['moderation', 'queue', filters], queryFn: ({ signal }) => listModerationQueue(filters, { signal }) });
  const detail = useQuery({ queryKey: ['submission', selectedId], queryFn: ({ signal }) => getSubmission(selectedId, { signal }), enabled: Boolean(selectedId) });
  const assignments = useQuery({ queryKey: ['submission', selectedId, 'assignments'], queryFn: ({ signal }) => listSubmissionAssignments(selectedId, { signal }), enabled: Boolean(selectedId) });
  const recs = useQuery({ queryKey: ['submission', selectedId, 'recommendations'], queryFn: ({ signal }) => listSubmissionRecommendations(selectedId, { signal }), enabled: Boolean(selectedId) });
  const eligible = useQuery({ queryKey: ['moderators', 'eligible', selectedId], queryFn: ({ signal }) => listEligibleModerators({ submissionId: selectedId }, { signal }), enabled: Boolean(selectedId) });

  function refresh() { qc.invalidateQueries({ queryKey: ['moderation'] }); if (selectedId) qc.invalidateQueries({ queryKey: ['submission', selectedId] }); }
  function canDecide(sub) { return ['submitted', 'in_review', 'corrections_requested'].includes(sub?.editorialStatus); }
  function actionError(e) {
    const parts = [e.message || t('common.error')];
    if (e.code) parts.push(`(${e.code})`);
    if (e.requestId) parts.push(`${t('common.requestId')}: ${e.requestId}`);
    setError(parts.join(' '));
  }
  const selected = detail.data?.data;
  const statusOptions = ['submitted', 'in_review', 'corrections_requested', 'approved'];
  const currentVersionId = selected?.currentVersionId || selected?.currentVersion?.id;
  const decide = useMutation({
    mutationFn: ({ decision }) => decideSubmission(selectedId, { decision, comment: comment || undefined, contentVersionId: currentVersionId }),
    onSuccess: () => { setComment(''); setError(null); refresh(); },
    onError: actionError,
  });
  const publish = useMutation({ mutationFn: () => publishSubmission(selectedId, {}), onSuccess: () => { setError(null); refresh(); }, onError: actionError });
  const assign = useMutation({ mutationFn: () => createSubmissionAssignment(selectedId, { moderatorId: assignModeratorId, assignmentKind: 'manual', justification }), onSuccess: () => { setJustification(''); setError(null); refresh(); }, onError: actionError });
  const generateRecs = useMutation({ mutationFn: () => generateSubmissionRecommendations(selectedId, {}), onSuccess: () => { setError(null); refresh(); }, onError: actionError });

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">{t('moderation.title')}</h1><p className="mt-1 text-sm text-slate-600">{t('moderation.description')}</p></header>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filters.assignment} onChange={(e) => setFilters({ ...filters, assignment: e.target.value })}>
              <option value="assigned">{t('moderation.assigned')}</option><option value="unassigned">{t('moderation.unassigned')}</option><option value="all">{t('common.all')}</option>
            </select>
            <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">{t('moderation.toPublish')}</option>
              {statusOptions.map((status) => <option key={status} value={status}>{statusLabel(status, currentLang())}</option>)}
            </select>
          </div>
          <QueryState query={queue} emptyText={t('moderation.empty')}>
            {(items) => <ul className="space-y-2">{items.map((item) => (
              <li key={item.id}><button type="button" className={`w-full rounded-lg border p-3 text-left ${selectedId===item.id?'border-blue-500 bg-blue-50':'border-slate-200 bg-white'}`} onClick={() => { setSelectedId(item.id); setError(null); }}>
                <div className="flex items-center justify-between gap-2"><span className="font-medium">{item.archiveTitle || item.archive?.title || item.id}</span><Badge tone={item.slaStatus==='overdue'?'danger':item.slaStatus==='at_risk'?'warning':'neutral'}>{item.slaStatus || '-'}</Badge></div>
                <div className="mt-1 text-xs text-slate-500">
                  <Badge tone={statusTone(item.editorialStatus)}>{statusLabel(item.editorialStatus, currentLang())}</Badge>
                  {' '}· {formatDateTime(item.submittedAt)}
                </div>
              </button></li>
            ))}</ul>}
          </QueryState>
        </section>
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          {!selectedId && <p className="text-sm text-slate-500">{t('moderation.select')}</p>}
          {selectedId && <QueryState query={detail} emptyText={t('common.empty')}>
            {(sub) => <div className="space-y-4">
              {!['submitted', 'in_review', 'corrections_requested'].includes(sub.editorialStatus) && <Alert tone="warning">{statusLabel(sub.editorialStatus, currentLang())} — {t('moderation.decisionsClosed')}</Alert>}
              <div>
                <h2 className="text-lg font-semibold">{sub.archiveTitle || sub.archive?.title}</h2>
                <p className="text-sm text-slate-500">
                  <Badge tone={statusTone(sub.editorialStatus)}>{statusLabel(sub.editorialStatus, currentLang())}</Badge>
                  {' '}· {t('moderation.approvals', { count: sub.approvedCount || 0, required: sub.requiredApprovals || 1 })}
                </p>
              </div>
              <Field label={t('moderation.comment')} htmlFor="decision-comment"><textarea id="decision-comment" className="w-full rounded-md border border-slate-300 px-3 py-2" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => decide.mutate({ decision: 'approve' })} disabled={decide.isPending || !currentVersionId || !canDecide(sub)}>{t('moderation.approve')}</Button>
                <Button variant="secondary" onClick={() => decide.mutate({ decision: 'request_changes' })} disabled={decide.isPending || !comment || !currentVersionId || !canDecide(sub)}>{t('moderation.requestChanges')}</Button>
                <Button variant="danger" onClick={() => decide.mutate({ decision: 'reject' })} disabled={decide.isPending || !comment || !currentVersionId || !canDecide(sub)}>{t('moderation.reject')}</Button>
                <Button variant="secondary" onClick={() => publish.mutate()} disabled={publish.isPending || sub.editorialStatus !== 'approved'}>{t('moderation.publish')}</Button>
              </div>
              {!currentVersionId && <p className="text-xs text-amber-700">{t('common.error')}</p>}
              <div className="border-t pt-4">
                <h3 className="font-medium">{t('moderation.assignment')}</h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={assignModeratorId} onChange={(e) => setAssignModeratorId(e.target.value)}>
                    <option value="">{t('moderation.selectModerator')}</option>
                    {(eligible.data?.data || eligible.data || []).map((m) => <option key={m.userId || m.id} value={m.userId || m.id}>{m.displayName || m.userId || m.id}</option>)}
                  </select>
                  <Input placeholder={t('moderation.justification')} value={justification} onChange={(e) => setJustification(e.target.value)} />
                  <Button variant="secondary" onClick={() => assign.mutate()} disabled={!assignModeratorId || !justification || assign.isPending}>{t('moderation.assign')}</Button>
                </div>
                <div className="mt-2 flex gap-2"><Button variant="secondary" onClick={() => generateRecs.mutate()} disabled={generateRecs.isPending}>{t('moderation.recommend')}</Button></div>
                <div className="mt-3 text-xs text-slate-600">
                  <div>{t('moderation.activeAssignments')}: {(assignments.data?.data || assignments.data || []).filter((a)=>a.status==='active').length}</div>
                  <div>{t('moderation.recommendations')}: {(recs.data?.data || recs.data || []).length}</div>
                </div>
              </div>
            </div>}
          </QueryState>}
        </section>
      </div>
    </div>
  );
}
