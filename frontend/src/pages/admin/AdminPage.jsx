import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Badge, Button, Input } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { listAdminUsers, suspendAdminUser, unsuspendAdminUser, grantUserRole, listAuditLogs, getOutboxHealth, runRetentionJob, triggerSearchReindex, getBackupStatus } from '../../api/admin.js';
import { listReports, updateReport } from '../../api/reports.js';
import { listReexaminations, decideReexamination } from '../../api/reexaminations.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePermission } from '../../hooks/usePermission.js';

export function AdminPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const canSuspend = usePermission('user.suspend');
  const canGrant = usePermission('system.role.grant');
  const canAudit = usePermission('audit.read');
  const [q, setQ] = useState('');
  const [roleCode, setRoleCode] = useState('moderator_specialized');
  const [selectedUser, setSelectedUser] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useDocumentMeta(t('admin.title'), t('admin.description'));

  const users = useQuery({ queryKey: ['admin','users',q], queryFn: ({signal}) => listAdminUsers({ q }, {signal}) });
  const audits = useQuery({ queryKey: ['admin','audit'], queryFn: ({signal}) => listAuditLogs({ page:1, pageSize:20 }, {signal}), enabled: canAudit });
  const outbox = useQuery({ queryKey: ['admin','outbox'], queryFn: ({signal}) => getOutboxHealth({signal}), enabled: canAudit });
  const backups = useQuery({ queryKey: ['admin','backups'], queryFn: ({signal}) => getBackupStatus({signal}), enabled: canAudit });
  const reports = useQuery({ queryKey: ['admin','reports'], queryFn: ({signal}) => listReports({ status:'open', page:1, pageSize:20 }, {signal}), enabled: canAudit });
  const reexams = useQuery({ queryKey: ['admin','reexams'], queryFn: ({signal}) => listReexaminations({ status:'open', page:1, pageSize:20 }, {signal}), enabled: canAudit });

  function ok(m){ setMsg(m); setErr(''); }
  function bad(e){ setErr(e.message || t('common.error')); setMsg(''); }
  const suspend = useMutation({ mutationFn: (id) => suspendAdminUser(id, { reason:'admin' }), onSuccess: ()=>{ qc.invalidateQueries({queryKey:['admin','users']}); ok(t('admin.userUpdated')); }, onError: bad });
  const unsuspend = useMutation({ mutationFn: (id) => unsuspendAdminUser(id, {}), onSuccess: ()=>{ qc.invalidateQueries({queryKey:['admin','users']}); ok(t('admin.userUpdated')); }, onError: bad });
  const grant = useMutation({ mutationFn: () => grantUserRole(selectedUser, { roleCode, scopeType:'global' }), onSuccess: ()=>ok(t('admin.roleGranted')), onError: bad });
  const reindex = useMutation({ mutationFn: () => triggerSearchReindex({ full:false }), onSuccess: ()=>ok(t('admin.jobQueued')), onError: bad });
  const retention = useMutation({ mutationFn: () => runRetentionJob({ dryRun:true }), onSuccess: ()=>ok(t('admin.jobQueued')), onError: bad });
  const resolveReport = useMutation({ mutationFn: (id) => updateReport(id, { status:'actioned', resolutionNote:'Handled in admin' }), onSuccess: ()=>{ qc.invalidateQueries({queryKey:['admin','reports']}); ok(t('admin.userUpdated')); }, onError: bad });
  const decideReexam = useMutation({ mutationFn: (id) => decideReexamination(id, { status:'accepted', decisionNote:'Accepted' }), onSuccess: ()=>{ qc.invalidateQueries({queryKey:['admin','reexams']}); ok(t('admin.userUpdated')); }, onError: bad });

  return (
    <div className="space-y-6">
      <header><h1 className="text-2xl font-semibold">{t('admin.title')}</h1><p className="mt-1 text-sm text-slate-600">{t('admin.description')}</p></header>
      {msg && <Alert tone="success">{msg}</Alert>}
      {err && <Alert tone="danger">{err}</Alert>}

      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">{t('admin.users')}</h2>
        <div className="max-w-sm"><Input placeholder={t('common.search')} value={q} onChange={(e)=>setQ(e.target.value)} /></div>
        <QueryState query={users} emptyText={t('common.empty')}>
          {(items) => <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="text-left text-slate-500"><tr><th className="py-2">Email</th><th>{t('profile.displayName')}</th><th>Status</th><th>Roles</th><th></th></tr></thead><tbody className="divide-y">{items.map((u) => (
            <tr key={u.id}><td className="py-2">{u.email}</td><td>{u.displayName || '-'}</td><td><Badge tone={u.status==='suspended'?'danger':'neutral'}>{u.status}</Badge></td><td>{(u.roles||[]).map((r)=>r.code).join(', ')}</td><td className="space-x-2 py-2 text-right">
              <Button variant="secondary" onClick={()=>setSelectedUser(u.id)}>{t('admin.select')}</Button>
              {canSuspend && u.status !== 'suspended' && <Button variant="danger" onClick={()=>suspend.mutate(u.id)}>{t('admin.suspend')}</Button>}
              {canSuspend && u.status === 'suspended' && <Button variant="secondary" onClick={()=>unsuspend.mutate(u.id)}>{t('admin.unsuspend')}</Button>}
            </td></tr>))}</tbody></table></div>}
        </QueryState>
        {canGrant && <div className="grid gap-2 sm:grid-cols-[1fr_220px_auto]"><Input placeholder="userId" value={selectedUser} onChange={(e)=>setSelectedUser(e.target.value)} /><Input placeholder="roleCode" value={roleCode} onChange={(e)=>setRoleCode(e.target.value)} /><Button onClick={()=>grant.mutate()} disabled={!selectedUser}>{t('admin.grantRole')}</Button></div>}
      </section>

      {canAudit && <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-3"><h2 className="font-semibold">{t('admin.system')}</h2>
          <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>reindex.mutate()}>{t('admin.reindex')}</Button><Button variant="secondary" onClick={()=>retention.mutate()}>{t('admin.retention')}</Button></div>
          <QueryState query={outbox} emptyText={t('common.empty')}>{(data) => <div className="text-sm"><pre className="overflow-auto text-xs">{JSON.stringify(data, null, 2)}</pre></div>}</QueryState>
          <QueryState query={backups} emptyText={t('common.empty')}>{(data) => <div className="text-sm"><pre className="overflow-auto text-xs">{JSON.stringify(data, null, 2)}</pre></div>}</QueryState>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5"><h2 className="font-semibold">{t('admin.audit')}</h2><QueryState query={audits} emptyText={t('common.empty')}>{(items) => <ul className="space-y-2 text-xs">{(Array.isArray(items)?items:[]).slice(0,15).map((a)=><li key={a.id} className="border-b pb-1">{a.action} · {a.entityType || a.entity_type} · {a.createdAt || a.created_at}</li>)}</ul>}</QueryState></div>
      </section>}

      {canAudit && <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5"><h2 className="font-semibold">{t('admin.reports')}</h2><QueryState query={reports} emptyText={t('common.empty')}>{(items) => <ul className="space-y-2 text-sm">{(Array.isArray(items)?items:[]).map((r)=><li key={r.id} className="flex items-center justify-between gap-2 border-b pb-2"><span>{r.reasonCode || r.reason_code} · {r.riskLevel || r.risk_level}</span><Button variant="secondary" onClick={()=>resolveReport.mutate(r.id)}>{t('admin.resolve')}</Button></li>)}</ul>}</QueryState></div>
        <div className="rounded-lg border border-slate-200 bg-white p-5"><h2 className="font-semibold">{t('admin.reexaminations')}</h2><QueryState query={reexams} emptyText={t('common.empty')}>{(items) => <ul className="space-y-2 text-sm">{(Array.isArray(items)?items:[]).map((r)=><li key={r.id} className="flex items-center justify-between gap-2 border-b pb-2"><span>{r.status} · {r.archiveItemId || r.archive_item_id}</span><Button variant="secondary" onClick={()=>decideReexam.mutate(r.id)}>{t('admin.accept')}</Button></li>)}</ul>}</QueryState></div>
      </section>}
    </div>
  );
}
