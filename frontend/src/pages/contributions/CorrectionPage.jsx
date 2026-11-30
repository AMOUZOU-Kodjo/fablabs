import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { getSubmission, submitCorrection } from '../../api/submissions.js';
import { createUploadIntent, completeUpload, uploadFile } from '../../api/files.js';
import { Alert, Button, Field, Input, Markdown } from '../../components/common/index.js';
import { ROUTES, submissionPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { useToast } from '../../hooks/useToast.js';
import { authErrorMessage } from '../auth/authErrors.js';
import { validationErrors } from '../auth/authSchemas.js';

const correctionSchema = z.object({
  changeSummary: z
    .string()
    .trim()
    .min(1, 'corrections.validation.summaryRequired')
    .max(2000, 'corrections.validation.summaryMax'),
  isMajorChange: z.boolean(),
});

async function readFileAsSha256(file) {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function currentFrenchTranslation(submission) {
  const payload = submission?.currentVersion?.payload || {};
  const translations = Array.isArray(payload.translations) ? payload.translations : [];
  return translations.find((item) => item.lang === 'fr') || translations[0] || {};
}

export function CorrectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const [bodyTab, setBodyTab] = useState('write');
  const [uploading, setUploading] = useState(false);
  const [values, setValues] = useState({
    titleFr: '',
    summaryFr: '',
    bodyFr: '',
    tags: '',
    fileIds: [],
    changeSummary: '',
    isMajorChange: false,
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);

  const detailQuery = useQuery({
    queryKey: ['submissions', id],
    queryFn: ({ signal }) => getSubmission(id, { signal }),
    enabled: Boolean(id),
  });

  useEffect(() => {
    const submission = detailQuery.data?.data;
    if (!submission) return;
    const translation = currentFrenchTranslation(submission);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues((current) => ({
      ...current,
      titleFr: translation.title || '',
      summaryFr: translation.summary || '',
      bodyFr: translation.body || '',
      tags: Array.isArray(translation.tags) ? translation.tags.join(', ') : '',
      fileIds: Array.isArray(submission.currentVersion?.payload?.fileIds)
        ? submission.currentVersion.payload.fileIds
        : [],
    }));
  }, [detailQuery.data]);

  useDocumentMeta(t('corrections.title'), t('corrections.description'));

  async function uploadSelected(file) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const sha256 = await readFileAsSha256(file);
      const intent = await createUploadIntent({ purpose: 'archive_document', originalFilename: file.name, mimeType: file.type || 'application/octet-stream', byteSize: file.size });
      const payload = intent?.data || intent || {};
      const fileId = payload.fileId;
      if (!fileId) throw new Error('UPLOAD_INTENT_INVALID');
      let uploadResult;
      if (payload.provider === 'r2') {
        uploadResult = await uploadFile(fileId, file, file.type || 'application/octet-stream');
      } else {
        if (!payload.uploadUrl) throw new Error('UPLOAD_INTENT_INVALID');
        const fd = new FormData();
        Object.entries(payload.fields || {}).forEach(([k, v]) => fd.append(k, v));
        fd.append('file', file);
        const uploadRes = await fetch(payload.uploadUrl, { method: 'POST', body: fd });
        if (!uploadRes.ok) throw new Error('UPLOAD_FAILED');
        try { uploadResult = await uploadRes.json(); } catch { uploadResult = null; }
      }
      const providerPayload = uploadResult?.data || uploadResult || null;
      const publicUrl = providerPayload?.secure_url || providerPayload?.url || payload.publicUrl;
      await completeUpload(fileId, { sha256, publicUrl, providerPayload: providerPayload && typeof providerPayload === 'object' ? providerPayload : undefined });
      setValues((current) => ({ ...current, fileIds: [...current.fileIds, fileId] }));
      show(t('submit.fileAdded'));
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setUploading(false);
    }
  }

  const mutation = useMutation({
    mutationFn: (payload) => submitCorrection(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['submissions'] });
      navigate(submissionPath(id), { replace: true });
    },
  });

  function handleChange(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = correctionSchema.safeParse({
      changeSummary: values.changeSummary,
      isMajorChange: values.isMajorChange,
    });
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    const tags = values.tags.split(',').map((tag) => tag.trim()).filter(Boolean);
    mutation.mutate({
      translations: [
        {
          lang: 'fr',
          title: values.titleFr,
          summary: values.summaryFr || null,
          body: values.bodyFr || null,
          tags,
        },
      ],
      fileIds: values.fileIds,
      changeSummary: values.changeSummary,
      isMajorChange: values.isMajorChange,
    });
  }

  if (detailQuery.isPending) {
    return <div className="mx-auto max-w-3xl"><p className="text-sm text-slate-500">{t('common.loading')}</p></div>;
  }
  if (detailQuery.error) {
    return <Alert tone="danger">{detailQuery.error.message || t('common.error')}</Alert>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link className="text-sm underline" to={submissionPath(id)}>
        {t('contributions.back')}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">{t('corrections.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('corrections.description')}</p>
      </header>

      {mutation.isError && (
        <Alert tone="danger" title={t('auth.errors.title')}>
          {authErrorMessage(t, mutation.error, 'common.error')}
        </Alert>
      )}
      {error && <Alert tone="danger">{error.message}</Alert>}

      <form className="space-y-5 rounded-lg border border-slate-200 bg-white p-5" onSubmit={handleSubmit} noValidate aria-busy={mutation.isPending || uploading}>
        <Field label={t('submit.titleFr')} htmlFor="titleFr">
          <Input id="titleFr" name="titleFr" value={values.titleFr} onChange={handleChange} />
        </Field>
        <Field label={t('submit.summaryFr')} htmlFor="summaryFr">
          <textarea id="summaryFr" name="summaryFr" rows={3} className="w-full rounded-md border border-slate-300 px-3 py-2" value={values.summaryFr} onChange={handleChange} />
        </Field>
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="bodyFr" className="text-sm font-medium text-slate-700">{t('submit.bodyFr')}</label>
            <div className="inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
              {['write', 'preview'].map((tab) => (
                <button key={tab} type="button" role="tab" aria-selected={bodyTab === tab} onClick={() => setBodyTab(tab)} className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${bodyTab === tab ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                  {t(`submit.${tab}`)}
                </button>
              ))}
            </div>
          </div>
          {bodyTab === 'write' ? (
            <textarea id="bodyFr" name="bodyFr" rows={8} className="w-full rounded-md border border-slate-300 px-3 py-2" value={values.bodyFr} onChange={handleChange} />
          ) : (
            <div className="min-h-[13rem] rounded-md border border-slate-200 bg-slate-50 p-4">
              {values.bodyFr.trim() ? <Markdown>{values.bodyFr}</Markdown> : <p className="text-sm text-slate-500">{t('submit.emptyPreview')}</p>}
            </div>
          )}
        </div>
        <Field label={t('submit.files')} htmlFor="correctionFile">
          <input id="correctionFile" type="file" className="block w-full text-sm" onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadSelected(file); e.target.value = ''; }} disabled={uploading} />
        </Field>
        {uploading && <p className="text-sm text-slate-500">{t('submit.uploading')}</p>}
        {values.fileIds.length > 0 && (
          <ul className="space-y-1 text-sm text-slate-600">
            {values.fileIds.map((fileId) => (
              <li key={fileId} className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2">
                <span className="truncate">{fileId}</span>
                <button type="button" className="text-xs text-rose-700 hover:underline" onClick={() => setValues((current) => ({ ...current, fileIds: current.fileIds.filter((item) => item !== fileId) }))}>
                  {t('common.delete')}
                </button>
              </li>
            ))}
          </ul>
        )}
        <Field label={t('corrections.changeSummary')} htmlFor="changeSummary" error={errors.changeSummary}>
          <textarea id="changeSummary" name="changeSummary" rows={4} className="w-full rounded-md border border-slate-300 px-3 py-2" value={values.changeSummary} onChange={handleChange} aria-invalid={errors.changeSummary ? 'true' : undefined} />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <Input id="isMajorChange" name="isMajorChange" type="checkbox" className="mt-1" checked={values.isMajorChange} onChange={handleChange} />
          <span>
            <span className="block font-medium">{t('corrections.isMajorChange')}</span>
            <span className="block text-slate-600">{t('corrections.isMajorChangeHelp')}</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={mutation.isPending || uploading || !values.titleFr.trim()}>
            {mutation.isPending ? t('corrections.submitting') : t('corrections.submit')}
          </Button>
          <Link className="rounded-md px-3 py-2 text-sm text-slate-600 underline" to={ROUTES.contributions}>
            {t('common.cancel')}
          </Link>
        </div>
      </form>
    </div>
  );
}
