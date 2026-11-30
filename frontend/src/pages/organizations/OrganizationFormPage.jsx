import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ApiError } from '../../api/client.js';
import { getManagedOrganization, createOrganization, updateOrganization } from '../../api/organizations.js';
import { createUploadIntent, completeUpload, uploadFile, getFileDownloadUrl } from '../../api/files.js';
import { ROUTES, organizationEditPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { useToast } from '../../hooks/useToast.js';
import { useAuth } from '../../hooks/useSession.js';
import { mediaUrl } from '../../utils/media.js';

const ORG_TYPES = ['fablab', 'school', 'training', 'ngo', 'company', 'public_institution', 'other'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function emptyForm() {
  return { orgType: 'fablab', nameFr: '', descriptionFr: '', nameEn: '', descriptionEn: '', website: '', emailPublic: '', phonePublic: '', logoFileId: null, logoUrl: '' };
}

function formFromOrg(org) {
  const byLang = Object.fromEntries((org.translations || []).map((item) => [item.lang, item]));
  return {
    orgType: org.orgType || 'fablab',
    nameFr: byLang.fr?.name || '',
    descriptionFr: byLang.fr?.description || '',
    nameEn: byLang.en?.name || '',
    descriptionEn: byLang.en?.description || '',
    website: org.website || '',
    emailPublic: org.emailPublic || '',
    phonePublic: org.phonePublic || '',
    logoFileId: org.logoFileId || null,
    logoUrl: org.logoUrl || '',
  };
}

async function readFileAsSha256(file) {
  const buf = await file.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function asApiError(e) {
  if (e instanceof ApiError) return e;
  return new ApiError({ status: 0, code: e?.code || 'INTERNAL_ERROR', message: e?.message });
}

function errorContent(t, e, email) {
  const err = asApiError(e);
  const meta = err.requestId ? <p className="mt-1 text-xs opacity-80">{t('common.requestId')}: {err.requestId}</p> : null;
  if (err.code === 'AUTH_EMAIL_NOT_VERIFIED') {
    return <span>{t('organizationForm.emailNotVerified')} <Link className="underline" to={`${ROUTES.verifyEmail}?email=${encodeURIComponent(email || '')}`}>{t('submit.verifyEmail')}</Link>{meta}</span>;
  }
  if (err.code === 'CSRF_INVALID') {
    return <span>{t('organizationForm.csrfRetry')}{meta}</span>;
  }
  if (err.code === 'SERVICE_UNAVAILABLE') {
    return <span>{t('organizationForm.uploadUnavailable')}{meta}</span>;
  }
  if (err.code === 'UNAUTHENTICATED' || err.code === 'SESSION_EXPIRED') {
    return <span>{t('submit.sessionExpired')} <Link className="underline" to={ROUTES.login}>{t('nav.login')}</Link>{meta}</span>;
  }
  return <span>{err.message || t('common.error')}{err.code ? <span className="ml-1 text-xs opacity-80">({err.code})</span> : null}{meta}</span>;
}

function OrganizationForm({ id, initial }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const { session } = useAuth();
  const user = session?.user;
  const emailVerified = Boolean(user?.emailVerified);
  const [form, setForm] = useState(() => (initial ? formFromOrg(initial) : emptyForm()));
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);

  useDocumentMeta(id ? t('organizationForm.editTitle') : t('organizationForm.newTitle'), t('organizationForm.description'));

  async function uploadLogo(file) {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setError(new ApiError({ status: 0, code: 'INVALID_MIME', message: t('organizationForm.invalidLogoType') }));
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const sha256 = await readFileAsSha256(file);
      const intent = await createUploadIntent({ purpose: 'organization_logo', originalFilename: file.name, mimeType: file.type, byteSize: file.size });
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
      setForm((current) => ({ ...current, logoFileId: fileId, logoUrl: publicUrl || getFileDownloadUrl(fileId) }));
      show(t('organizationForm.logoUploaded'));
    } catch (e) {
      setError(new ApiError({ status: 0, code: e?.code || 'UPLOAD_FAILED', message: e?.message || t('submit.uploadError') }));
    } finally {
      setUploading(false);
    }
  }

  const save = useMutation({
    mutationFn: async () => {
      const translations = [{ lang: 'fr', name: form.nameFr, description: form.descriptionFr || null }];
      if (form.nameEn.trim()) translations.push({ lang: 'en', name: form.nameEn, description: form.descriptionEn || null });
      const payload = {
        orgType: form.orgType,
        translations,
        website: form.website.trim() || null,
        emailPublic: form.emailPublic.trim() || null,
        phonePublic: form.phonePublic.trim() || null,
      };
      if (form.logoFileId) payload.logoFileId = form.logoFileId;
      return id ? updateOrganization(id, payload) : createOrganization(payload);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'organizations'] });
      setError(null);
      show(id ? t('organizationForm.updated') : t('organizationForm.created'));
      if (id) navigate(ROUTES.myOrganizations);
      else navigate(organizationEditPath(data.id));
    },
    onError: (e) => setError(asApiError(e)),
  });

  const logo = mediaUrl(form.logoUrl);
  const canSave = emailVerified && form.nameFr.trim().length > 0 && !save.isPending && !uploading;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{id ? t('organizationForm.editTitle') : t('organizationForm.newTitle')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('organizationForm.description')}</p>
      </header>
      {!emailVerified && (
        <Alert tone="warning">
          {t('organizationForm.emailNotVerified')}{' '}
          <Link className="underline" to={`${ROUTES.verifyEmail}?email=${encodeURIComponent(user?.email || '')}`}>{t('submit.verifyEmail')}</Link>
        </Alert>
      )}
      {error && <Alert tone="danger">{errorContent(t, error, user?.email)}</Alert>}
      <form className="space-y-5 rounded-lg border border-slate-200 bg-white p-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label={t('organizationForm.orgType')} htmlFor="orgType">
          <select id="orgType" className="w-full rounded-md border border-slate-300 px-3 py-2" value={form.orgType} onChange={(e) => setForm({ ...form, orgType: e.target.value })}>
            {ORG_TYPES.map((type) => <option key={type} value={type}>{t(`organizationTypes.${type}`, type)}</option>)}
          </select>
        </Field>
        <Field label={t('organizationForm.nameFr')} htmlFor="nameFr"><Input id="nameFr" value={form.nameFr} onChange={(e) => setForm({ ...form, nameFr: e.target.value })} /></Field>
        <Field label={t('organizationForm.descriptionFr')} htmlFor="descriptionFr"><textarea id="descriptionFr" className="w-full rounded-md border border-slate-300 px-3 py-2" rows={4} value={form.descriptionFr} onChange={(e) => setForm({ ...form, descriptionFr: e.target.value })} /></Field>
        <Field label={t('organizationForm.nameEn')} htmlFor="nameEn"><Input id="nameEn" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} /></Field>
        <Field label={t('organizationForm.descriptionEn')} htmlFor="descriptionEn"><textarea id="descriptionEn" className="w-full rounded-md border border-slate-300 px-3 py-2" rows={4} value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} /></Field>
        <Field label={t('organizationForm.website')} htmlFor="website"><Input id="website" type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('organizationForm.emailPublic')} htmlFor="emailPublic"><Input id="emailPublic" type="email" value={form.emailPublic} onChange={(e) => setForm({ ...form, emailPublic: e.target.value })} /></Field>
          <Field label={t('organizationForm.phonePublic')} htmlFor="phonePublic"><Input id="phonePublic" value={form.phonePublic} onChange={(e) => setForm({ ...form, phonePublic: e.target.value })} /></Field>
        </div>
        <Field label={t('organizationForm.logo')} hint={t('organizationForm.logoHelp')} htmlFor="logoFile">
          <input id="logoFile" className="block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = ''; }} disabled={uploading || !emailVerified} />
          {uploading && <span className="text-xs text-slate-500">{t('submit.uploading')}</span>}
        </Field>
        {logo && <img src={logo} alt="" className="h-20 w-20 rounded-md border border-slate-200 object-contain" />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => navigate(ROUTES.myOrganizations)}>{t('common.cancel')}</Button>
          <Button type="submit" disabled={!canSave}>{save.isPending ? t('common.loading') : t('common.save')}</Button>
        </div>
      </form>
    </div>
  );
}

export function OrganizationFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const managed = useQuery({
    queryKey: ['organizations', 'manage', id],
    queryFn: ({ signal }) => getManagedOrganization(id, { signal }),
    enabled: Boolean(id),
  });

  useDocumentMeta(id ? t('organizationForm.editTitle') : t('organizationForm.newTitle'), t('organizationForm.description'));

  if (id && managed.isLoading) return <p className="text-sm text-slate-500">{t('common.loading')}</p>;
  if (id && managed.isError) return <Alert tone="danger">{errorContent(t, managed.error)}</Alert>;
  if (id && !managed.data?.data) return <Alert tone="danger">{t('organizationForm.notFound')}</Alert>;

  return <OrganizationForm key={id || 'new'} id={id} initial={managed.data?.data} />;
}
