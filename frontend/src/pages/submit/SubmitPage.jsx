import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Badge, Button, Field, Input, Markdown } from '../../components/common/index.js';
import { createUploadIntent, completeUpload, getFileDownloadUrl, uploadFile } from '../../api/files.js';
import { createSubmission } from '../../api/submissions.js';
import { ROUTES, submissionPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { useToast } from '../../hooks/useToast.js';
import { useAuth } from '../../hooks/useSession.js';
import { ApiError, api } from '../../api/client.js';

const ITEM_TYPES = ['project', 'document', 'equipment', 'event'];

async function readFileAsSha256(file) {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function SubmitPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const { session } = useAuth();
  const user = session?.user;
  const emailVerified = Boolean(user?.emailVerified);
  const [step, setStep] = useState(1);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState(null);
  const [form, setForm] = useState({ itemType: 'project', titleFr: '', summaryFr: '', bodyFr: '', sensitivity: 'public', visibility: 'public' });
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const bodyTextareaRef = useRef(null);
  const [bodyTab, setBodyTab] = useState('write');
  const [rights, setRights] = useState({ licenseCode: 'CC-BY-4.0', attributionText: '', reuseAllowed: true });

  useDocumentMeta(t('submit.title'), t('submit.description'));

  function asApiError(e) {
    if (e instanceof ApiError) return e;
    return new ApiError({ status: 0, code: e?.code || 'INTERNAL_ERROR', message: e?.message });
  }

  function errorContent(e) {
    const err = asApiError(e);
    const meta = err.requestId ? <p className="mt-1 text-xs opacity-80">{t('common.requestId')}: {err.requestId}</p> : null;
    if (err.code === 'AUTH_EMAIL_NOT_VERIFIED') {
      return <span>{t('submit.emailNotVerified')} <Link className="underline" to={`${ROUTES.verifyEmail}?email=${encodeURIComponent(user?.email || '')}`}>{t('submit.verifyEmail')}</Link>{meta}</span>;
    }
    if (err.code === 'CSRF_INVALID') {
      return <span>{t('submit.csrfRetry')}{meta}</span>;
    }
    if (err.code === 'SERVICE_UNAVAILABLE') {
      return <span>{t('submit.uploadUnavailable')}{meta}</span>;
    }
    if (err.code === 'UNAUTHENTICATED' || err.code === 'SESSION_EXPIRED') {
      return <span>{t('submit.sessionExpired')} <Link className="underline" to={ROUTES.login}>{t('nav.login')}</Link>{meta}</span>;
    }
    return <span>{err.message || t('common.error')}{err.code ? <span className="ml-1 text-xs opacity-80">({err.code})</span> : null}{meta}</span>;
  }

  const createDraft = useMutation({
    mutationFn: () => api.post('/archives', {
      itemType: form.itemType,
      sensitivity: form.sensitivity,
      visibility: form.visibility,
      translations: [{ lang: 'fr', title: form.titleFr, summary: form.summaryFr, body: form.bodyFr, tags: [] }],
      licenseCode: rights.licenseCode || null,
      attributionText: rights.attributionText || null,
      reuseAllowed: rights.reuseAllowed,
      fileIds: files.map((f) => f.fileId),
    }),
    onSuccess: (data) => { setDraft(data); setStep(2); setError(null); },
    onError: (e) => setError(asApiError(e)),
  });

  async function uploadSelected(file) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const sha256 = await readFileAsSha256(file);
      const intent = await createUploadIntent({ purpose: 'archive_document', originalFilename: file.name, mimeType: file.type || 'application/octet-stream', byteSize: file.size });
      const payload = intent?.data || intent || {};
      const fileId = payload.fileId;
      if (!fileId) throw new ApiError({ status: 0, code: 'UPLOAD_INTENT_INVALID', message: t('submit.uploadError') });

      let uploadResult;
      if (payload.provider === 'r2') {
        uploadResult = await uploadFile(fileId, file, file.type || 'application/octet-stream');
      } else {
        if (!payload.uploadUrl) throw new ApiError({ status: 0, code: 'UPLOAD_INTENT_INVALID', message: t('submit.uploadError') });
        const fd = new FormData();
        Object.entries(payload.fields || {}).forEach(([k, v]) => fd.append(k, v));
        fd.append('file', file);
        const uploadRes = await fetch(payload.uploadUrl, { method: 'POST', body: fd });
        if (!uploadRes.ok) throw new ApiError({ status: uploadRes.status, code: 'UPLOAD_FAILED', message: t('submit.uploadError') });
        try { uploadResult = await uploadRes.json(); } catch { uploadResult = null; }
      }

      const providerPayload = uploadResult?.data || uploadResult || null;
      const publicUrl = providerPayload?.secure_url || providerPayload?.url || payload.publicUrl;
      await completeUpload(fileId, { sha256, publicUrl, providerPayload: providerPayload && typeof providerPayload === 'object' ? providerPayload : undefined });
      const nextFile = { fileId, name: file.name, size: file.size };
      const nextIds = [...files.map((f) => f.fileId), fileId];
      setFiles((current) => [...current, nextFile]);
      if (draft?.id) await api.patch(`/archives/${encodeURIComponent(draft.id)}`, { fileIds: nextIds });
      show(t('submit.fileAdded'));
    } catch (e) {
      if (e instanceof TypeError) {
        setError(new ApiError({ status: 0, code: 'UPLOAD_NETWORK_ERROR', message: t('submit.uploadNetworkError') }));
      } else {
        setError(asApiError(e));
      }
    } finally {
      setUploading(false);
    }
  }

  function insertAtCursor(text) {
    const textarea = bodyTextareaRef.current;
    const start = textarea?.selectionStart ?? form.bodyFr.length;
    const end = textarea?.selectionEnd ?? start;
    setForm((current) => ({
      ...current,
      bodyFr: `${current.bodyFr.slice(0, start)}${text}${current.bodyFr.slice(end)}`,
    }));
    window.setTimeout(() => {
      if (!textarea) return;
      textarea.focus();
      const position = start + text.length;
      textarea.setSelectionRange(position, position);
    }, 0);
  }

  async function insertImage(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(new ApiError({ status: 0, code: 'INVALID_MIME', message: t('submit.uploadError') }));
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const sha256 = await readFileAsSha256(file);
      const intent = await createUploadIntent({ purpose: 'archive_image', originalFilename: file.name, mimeType: file.type, byteSize: file.size });
      const payload = intent?.data || intent || {};
      const fileId = payload.fileId;
      if (!fileId) throw new ApiError({ status: 0, code: 'UPLOAD_INTENT_INVALID', message: t('submit.uploadError') });
      let uploadResult;
      if (payload.provider === 'r2') {
        uploadResult = await uploadFile(fileId, file, file.type);
      } else {
        if (!payload.uploadUrl) throw new ApiError({ status: 0, code: 'UPLOAD_INTENT_INVALID', message: t('submit.uploadError') });
        const fd = new FormData();
        Object.entries(payload.fields || {}).forEach(([k, v]) => fd.append(k, v));
        fd.append('file', file);
        const uploadRes = await fetch(payload.uploadUrl, { method: 'POST', body: fd });
        if (!uploadRes.ok) throw new ApiError({ status: uploadRes.status, code: 'UPLOAD_FAILED', message: t('submit.uploadError') });
        try { uploadResult = await uploadRes.json(); } catch { uploadResult = null; }
      }
      const providerPayload = uploadResult?.data || uploadResult || null;
      const publicUrl = providerPayload?.secure_url || providerPayload?.url || payload.publicUrl;
      await completeUpload(fileId, { sha256, publicUrl, providerPayload: providerPayload && typeof providerPayload === 'object' ? providerPayload : undefined });
      insertAtCursor(`\n![${file.name}](${publicUrl || getFileDownloadUrl(fileId)})\n`);
      show(t('submit.fileAdded'));
    } catch (e) {
      setError(asApiError(e));
    } finally {
      setUploading(false);
    }
  }

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!draft?.id) throw new Error('Draft missing');
      await api.patch(`/archives/${encodeURIComponent(draft.id)}`, {
        licenseCode: rights.licenseCode || null,
        attributionText: rights.attributionText || null,
        reuseAllowed: rights.reuseAllowed,
        fileIds: files.map((f) => f.fileId),
      });
      return createSubmission({ archiveItemId: draft.id, submissionKind: 'new' });
    },
    onSuccess: (submission) => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      show(t('submit.submitted'));
      navigate(submissionPath(submission.id));
    },
    onError: (e) => setError(asApiError(e)),
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('submit.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('submit.description')}</p>
      </header>
      {!emailVerified && (
        <Alert tone="warning">
          {t('submit.emailNotVerified')}{' '}
          <Link className="underline" to={`${ROUTES.verifyEmail}?email=${encodeURIComponent(user?.email || '')}`}>{t('submit.verifyEmail')}</Link>
        </Alert>
      )}
      <div className="flex gap-2 text-sm">{[1, 2, 3].map((n) => <Badge key={n} tone={step === n ? 'info' : 'neutral'}>{t('submit.step', { n })}</Badge>)}</div>
      {error && <Alert tone="danger">{errorContent(error)}</Alert>}
      {step === 1 && (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <Field label={t('submit.itemType')} htmlFor="itemType">
            <select id="itemType" className="w-full rounded-md border border-slate-300 px-3 py-2" value={form.itemType} onChange={(e) => setForm({ ...form, itemType: e.target.value })}>
              {ITEM_TYPES.map((type) => <option key={type} value={type}>{t(`types.${type}`, type)}</option>)}
            </select>
          </Field>
          <Field label={t('submit.titleFr')} htmlFor="titleFr"><Input id="titleFr" value={form.titleFr} onChange={(e) => setForm({ ...form, titleFr: e.target.value })} /></Field>
          <Field label={t('submit.summaryFr')} htmlFor="summaryFr"><textarea id="summaryFr" className="w-full rounded-md border border-slate-300 px-3 py-2" rows={3} value={form.summaryFr} onChange={(e) => setForm({ ...form, summaryFr: e.target.value })} /></Field>
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="bodyFr" className="text-sm font-medium text-slate-700">{t('submit.bodyFr')}</label>
              <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
                {['write', 'preview'].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={bodyTab === tab}
                    onClick={() => setBodyTab(tab)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${bodyTab === tab ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                  >
                    {t(`submit.${tab}`)}
                  </button>
                ))}
              </div>
            </div>
            {bodyTab === 'write' ? (
              <div className="space-y-2">
                <div className="flex justify-end">
                  <label className="cursor-pointer rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    {uploading ? t('submit.uploading') : t('submit.insertImage')}
                    <input className="hidden" type="file" accept="image/*" onChange={(e) => { const file = e.target.files?.[0]; if (file) insertImage(file); e.target.value = ''; }} disabled={uploading} />
                  </label>
                </div>
                <textarea id="bodyFr" ref={bodyTextareaRef} className="w-full rounded-md border border-slate-300 px-3 py-2" rows={8} value={form.bodyFr} onChange={(e) => setForm({ ...form, bodyFr: e.target.value })} />
              </div>
            ) : (
              <div className="min-h-[13rem] rounded-md border border-slate-200 bg-slate-50 p-4" role="tabpanel">
                {form.bodyFr.trim() ? (
                  <Markdown>{form.bodyFr}</Markdown>
                ) : (
                  <p className="text-sm text-slate-500">{t('submit.emptyPreview')}</p>
                )}
              </div>
            )}
            <p className="mt-2 text-xs text-slate-500">{t('submit.markdownHelp')}</p>
          </div>
          <div className="flex justify-end"><Button onClick={() => createDraft.mutate()} disabled={!emailVerified || createDraft.isPending || !form.titleFr.trim()}>{createDraft.isPending ? t('common.loading') : t('common.next')}</Button></div>
        </section>
      )}
      {step === 2 && (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <h2 className="font-semibold">{t('submit.files')}</h2>
            <p className="text-sm text-slate-500">{t('submit.filesHelp')}</p>
          </div>
          <label className="block rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm">
            <span className="font-medium text-slate-700">{t('submit.chooseFile')}</span>
            <input className="mt-2 block w-full text-sm" type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadSelected(f); e.target.value = ''; }} disabled={uploading || !emailVerified} />
          </label>
          {uploading && <Alert tone="info">{t('submit.uploading')}</Alert>}
          {files.length > 0 ? (
            <ul className="space-y-2">{files.map((f) => <li key={f.fileId} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm"><span className="truncate">{f.name}</span><span className="ml-3 shrink-0 text-slate-500">{Math.max(1, Math.round((f.size || 0) / 1024))} Ko</span></li>)}</ul>
          ) : (
            <p className="text-sm text-slate-500">{t('submit.noFiles')}</p>
          )}
          <div className="flex justify-between"><Button variant="secondary" onClick={() => setStep(1)}>{t('common.back')}</Button><Button onClick={() => setStep(3)}>{t('common.next')}</Button></div>
        </section>
      )}
      {step === 3 && (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{t('submit.rights')}</h2>
          <Field label={t('submit.license')} htmlFor="licenseCode"><Input id="licenseCode" value={rights.licenseCode} onChange={(e) => setRights({ ...rights, licenseCode: e.target.value })} /></Field>
          <Field label={t('submit.attribution')} htmlFor="attributionText"><Input id="attributionText" value={rights.attributionText} onChange={(e) => setRights({ ...rights, attributionText: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rights.reuseAllowed} onChange={(e) => setRights({ ...rights, reuseAllowed: e.target.checked })} />{t('submit.reuseAllowed')}</label>
          <div className="flex justify-between"><Button variant="secondary" onClick={() => setStep(2)}>{t('common.back')}</Button><Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending || !draft?.id}>{submitMutation.isPending ? t('common.loading') : t('submit.submit')}</Button></div>
        </section>
      )}
    </div>
  );
}
