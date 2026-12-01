import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Badge, Button, Input, Modal } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { getAdminUser, listAdminUsers, revokeUserRole, suspendAdminUser, unsuspendAdminUser, grantUserRole, listAuditLogs, getOutboxHealth, runRetentionJob, triggerSearchReindex, getBackupStatus } from '../../api/admin.js';
import { listReports, updateReport } from '../../api/reports.js';
import { listReexaminations, decideReexamination } from '../../api/reexaminations.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePermission } from '../../hooks/usePermission.js';
import { formatDateTime } from '../../utils/date.js';

const STATUS_TONES = { active: 'success', suspended: 'danger', pending_verification: 'warning', deleted: 'neutral' };

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

function humanizeAuditCode(code = '') {
  return String(code).replace(/[._:]+/g, ' ').replace(/\s+/g, ' ').trim()
}

export function AdminPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const canSuspend = usePermission('user.suspend');
  const canGrant = usePermission('system.role.grant');
  const canAudit = usePermission('audit.read');
  const [q, setQ] = useState('');
  const [roleCode, setRoleCode] = useState('moderator_specialized');
  const [selectedUser, setSelectedUser] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useDocumentMeta(t('admin.title'), t('admin.description'));

  const users = useQuery({ queryKey: ['admin', 'users', q], queryFn: ({ signal }) => listAdminUsers({ q }, { signal }) });
  const selectedDetail = useQuery({ queryKey: ['admin', 'user', selectedUser], queryFn: ({ signal }) => getAdminUser(selectedUser, { signal }), enabled: Boolean(selectedUser) });
  const audits = useQuery({ queryKey: ['admin', 'audit', selectedUser], queryFn: ({ signal }) => listAuditLogs({ actor: selectedUser || undefined, page: 1, pageSize: 20 }, { signal }), enabled: canAudit });
  const outbox = useQuery({ queryKey: ['admin', 'outbox'], queryFn: ({ signal }) => getOutboxHealth({ signal }), enabled: canAudit });
  const backups = useQuery({ queryKey: ['admin', 'backups'], queryFn: ({ signal }) => getBackupStatus({ signal }), enabled: canAudit });
  const reports = useQuery({ queryKey: ['admin', 'reports'], queryFn: ({ signal }) => listReports({ status: 'open', page: 1, pageSize: 20 }, { signal }), enabled: canAudit });
  const reexams = useQuery({ queryKey: ['admin', 'reexams'], queryFn: ({ signal }) => listReexaminations({ status: 'open', page: 1, pageSize: 20 }, { signal }), enabled: canAudit });

  function ok(m) { setMsg(m); setErr(''); }
  function bad(e) { setErr(e.message || t('common.error')); setMsg(''); }
  const suspend = useMutation({ mutationFn: (id) => suspendAdminUser(id, { reason: 'admin' }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'users'] }); qc.invalidateQueries({ queryKey: ['admin', 'user', selectedUser] }); ok(t('admin.userUpdated')); }, onError: bad });
  const unsuspend = useMutation({ mutationFn: (id) => unsuspendAdminUser(id, {}), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'users'] }); qc.invalidateQueries({ queryKey: ['admin', 'user', selectedUser] }); ok(t('admin.userUpdated')); }, onError: bad });
  const grant = useMutation({ mutationFn: () => grantUserRole(selectedUser, { roleCode, scopeType: 'global' }), onSuccess: () => ok(t('admin.roleGranted')), onError: bad });
  const revoke = useMutation({ mutationFn: ({ userRoleId, reason }) => revokeUserRole(selectedUser, userRoleId, { reason }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'user', selectedUser] }); ok(t('admin.roleRevoked')); }, onError: bad });
  const reindex = useMutation({ mutationFn: () => triggerSearchReindex({ full: false }), onSuccess: () => ok(t('admin.jobQueued')), onError: bad });
  const retention = useMutation({ mutationFn: () => runRetentionJob({ dryRun: true }), onSuccess: () => ok(t('admin.jobQueued')), onError: bad });
  const resolveReport = useMutation({ mutationFn: (id) => updateReport(id, { status: 'actioned', resolutionNote: 'Handled in admin' }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'reports'] }); ok(t('admin.userUpdated')); }, onError: bad });
  const decideReexam = useMutation({ mutationFn: (id) => decideReexamination(id, { status: 'accepted', decisionNote: 'Accepted' }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin', 'reexams'] }); ok(t('admin.userUpdated')); }, onError: bad });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('admin.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('admin.description')}</p>
      </header>
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="danger">{err}</Alert>}

      <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <h2 className="font-semibold">{t('admin.users')}</h2>
          <p className="text-sm text-slate-500">{t('admin.usersHelp')}</p>
        </div>
        <div className="max-w-sm"><Input placeholder={t('common.search')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('common.search')} /></div>
        <QueryState query={users} emptyText={t('common.empty')}>
          {(items) => (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="text-left text-slate-500"><tr><th className="py-2 pr-3">{t('auth.login.email')}</th><th className="py-2 pr-3">{t('profile.displayName')}</th><th className="py-2 pr-3">Statut</th><th className="py-2 pr-3">{t('admin.roleLabel')}</th><th className="py-2"></th></tr></thead>
                <tbody className="divide-y">
                  {(Array.isArray(items) ? items : []).map((u) => {
                    const roles = (u.roles || []).map((r) => t(`admin.role.${r.code}`, { defaultValue: r.code })).filter(Boolean);
                    return (
                      <tr key={u.id}>
                        <td className="py-2 pr-3">{u.email}</td>
                        <td className="py-2 pr-3">{u.displayName || '-'}</td>
                        <td className="py-2 pr-3"><Badge tone={STATUS_TONES[u.status] || 'neutral'}>{t(`admin.status.${u.status}`, { defaultValue: u.status })}</Badge></td>
                        <td className="py-2 pr-3 text-slate-600">{roles.join(', ') || t('admin.noRole')}</td>
                        <td className="space-x-2 py-2 text-right whitespace-nowrap">
                          <Button variant="secondary" size="sm" onClick={() => setSelectedUser(u.id)}>{t('admin.select')}</Button>
                          {canSuspend && u.status !== 'suspended' && <Button variant="danger" size="sm" onClick={() => suspend.mutate(u.id)}>{t('admin.suspend')}</Button>}
                          {canSuspend && u.status === 'suspended' && <Button variant="secondary" size="sm" onClick={() => unsuspend.mutate(u.id)}>{t('admin.unsuspend')}</Button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </QueryState>
        {selectedUser && (
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
            <h3 className="font-medium text-slate-900">{t('admin.selectedUser')}</h3>
            <QueryState query={selectedDetail} emptyText={t('common.empty')}>
              {(user) => (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p><span className="font-medium">{t('auth.login.email')}:</span> {user.email}</p>
                    <p><span className="font-medium">{t('profile.displayName')}:</span> {user.displayName || '-'}</p>
                    <p><span className="font-medium">Statut:</span> <Badge tone={STATUS_TONES[user.status] || 'neutral'}>{t(`admin.status.${user.status}`, { defaultValue: user.status })}</Badge></p>
                    <p><span className="font-medium">{t('admin.roleLabel')}:</span> {(user.roles || []).map((role) => role.code).join(', ') || t('admin.noRole')}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canSuspend && user.status !== 'suspended' && (
                      <Button variant="danger" size="sm" onClick={() => setConfirm({ title: t('admin.suspend'), description: t('admin.suspendConfirm'), tone: 'danger', action: () => suspend.mutate(user.id) })}>
                        {t('admin.suspend')}
                      </Button>
                    )}
                    {canSuspend && user.status === 'suspended' && (
                      <Button variant="secondary" size="sm" onClick={() => setConfirm({ title: t('admin.unsuspend'), description: t('admin.unsuspendConfirm'), tone: 'secondary', action: () => unsuspend.mutate(user.id) })}>
                        {t('admin.unsuspend')}
                      </Button>
                    )}
                  </div>
                  {(user.roles || []).length > 0 && (
                    <ul className="space-y-1 text-sm">
                      {(user.roles || []).map((role) => (
                        <li key={role.id || role.code} className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-white px-3 py-2">
                          <span>{role.code}</span>
                          {canGrant && (
                            <Button variant="secondary" size="sm" onClick={() => setConfirm({ title: t('admin.revokeRole'), description: t('admin.revokeRoleConfirm'), tone: 'secondary', action: () => revoke.mutate({ userRoleId: role.id, reason: 'admin' }) })}>
                              {t('admin.revoke')}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </QueryState>
          </div>
        )}
        {canGrant && (
          <div className="grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_220px_auto]">
            <Input placeholder="ID utilisateur" value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)} aria-label="ID utilisateur" />
            <select className="rounded-md border border-slate-300 px-3 py-2 text-sm" value={roleCode} onChange={(e) => setRoleCode(e.target.value)} aria-label={t('admin.roleLabel')}>
              {['member','org_representative','moderator_specialized','national_team','national_replacement','admin','superadmin'].map((code) => (
                <option key={code} value={code}>{t(`admin.role.${code}`)}</option>
              ))}
            </select>
            <Button onClick={() => grant.mutate()} disabled={!selectedUser || grant.isPending}>{t('admin.grantRole')}</Button>
          </div>
        )}
      </section>

      {canAudit && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold">{t('admin.system')}</h2>
              <p className="text-sm text-slate-500">{t('admin.systemHelp')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => reindex.mutate()} disabled={reindex.isPending}>{t('admin.reindex')}</Button>
              <Button variant="secondary" onClick={() => retention.mutate()} disabled={retention.isPending}>{t('admin.retention')}</Button>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium text-slate-700">{t('admin.outboxTitle')}</h3>
              <QueryState query={outbox} emptyText={t('common.empty')}>
                {(data) => {
                  const health = data?.health || {};
                  const processed = Number(health.processed || 0);
                  const pending = Number(health.pending || 0);
                  const failed = Number(health.failed || 0);
                  return (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <StatCard label={t('admin.processed')} value={processed} />
                      <StatCard label={t('admin.pending')} value={pending} hint={pending ? t('admin.outboxPending', { count: pending }) : t('admin.outboxNonePending')} />
                      <StatCard label={t('admin.failed')} value={failed} />
                      {data?.oldestPendingAt ? <p className="text-xs text-slate-500 sm:col-span-3">{t('admin.outboxOldest', { date: formatDateTime(data.oldestPendingAt) })}</p> : null}
                    </div>
                  );
                }}
              </QueryState>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium text-slate-700">{t('admin.backupTitle')}</h3>
              <QueryState query={backups} emptyText={t('common.empty')}>
                {(data) => (
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    {data?.status === 'unknown' || !data?.lastBackupAt ? (
                      <p>{t('admin.backupUnknown')}</p>
                    ) : (
                      <p>{t('admin.backupLast', { date: formatDateTime(data.lastBackupAt) })}</p>
                    )}
                    {data?.checkedAt ? <p className="mt-1 text-xs text-slate-500">{t('admin.backupChecked', { date: formatDateTime(data.checkedAt) })}</p> : null}
                  </div>
                )}
              </QueryState>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold">{t('admin.auditTitle')}</h2>
              <p className="text-sm text-slate-500">{t('admin.auditHelp')}</p>
            </div>
            <QueryState query={audits} emptyText={t('common.empty')}>
              {(items) => (
                <ul className="space-y-2 text-sm">
                  {(Array.isArray(items) ? items : []).slice(0, 15).map((a) => {
                    const action = a.action || '';
                    const entity = a.entityType || a.entity_type || '';
                    const actionLabel = t(`admin.auditAction.${action}`, { defaultValue: humanizeAuditCode(action) });
                    const entityLabel = t(`admin.auditEntity.${entity}`, { defaultValue: humanizeAuditCode(entity) });
                    const when = a.createdAt || a.created_at;
                    return (
                      <li key={a.id} className="border-b border-slate-100 pb-2">
                        <p className="font-medium text-slate-800">{actionLabel}</p>
                        <p className="text-xs text-slate-500">{entityLabel}{when ? ` · ${formatDateTime(when)}` : ''}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </QueryState>
          </div>
        </section>
      )}

      {canAudit && (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold">{t('admin.reports')}</h2>
              <p className="text-sm text-slate-500">{t('admin.reportsHelp')}</p>
            </div>
            <QueryState query={reports} emptyText={t('common.empty')}>
              {(items) => (
                <ul className="space-y-2 text-sm">
                  {(Array.isArray(items) ? items : []).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                      <div>
                        <p className="font-medium text-slate-800">{r.reasonCode || r.reason_code}</p>
                        <p className="text-xs text-slate-500">Niveau de risque : {t(`admin.risk.${r.riskLevel || r.risk_level}`, { defaultValue: r.riskLevel || r.risk_level })}</p>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => resolveReport.mutate(r.id)}>{t('admin.resolve')}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold">{t('admin.reexaminations')}</h2>
              <p className="text-sm text-slate-500">{t('admin.reexaminationsHelp')}</p>
            </div>
            <QueryState query={reexams} emptyText={t('common.empty')}>
              {(items) => (
                <ul className="space-y-2 text-sm">
                  {(Array.isArray(items) ? items : []).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
                      <div>
                        <p className="font-medium text-slate-800">{r.archiveItemId || r.archive_item_id}</p>
                        <p className="text-xs text-slate-500">Statut : {t(`admin.reexamStatus.${r.status}`, { defaultValue: r.status })}</p>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => decideReexam.mutate(r.id)}>{t('admin.accept')}</Button>
                    </li>
                  ))}
                </ul>
              )}
            </QueryState>
          </div>
        </section>
      )}
      <Modal
        open={Boolean(confirm)}
        title={confirm?.title || ''}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>{t('common.cancel')}</Button>
            <Button variant={confirm?.tone === 'danger' ? 'danger' : 'primary'} onClick={() => { confirm?.action?.(); setConfirm(null); }}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <p>{confirm?.description}</p>
      </Modal>
    </div>
  );
}
