import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { getMe, listSessions, patchMeProfile, revokeSession } from '../../api/me.js';
import { Alert, Badge, Button, Field, Input } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { SUPPORTED_LANGS } from '../../constants/config.js';
import { usePreferredLanguage } from '../../hooks/usePreferredLanguage.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { formatDateTime } from '../../utils/date.js';

const profileSchema = z.object({
  displayName: z.string().min(1).max(120).refine((value) => value.trim().length > 0),
  bio: z.string().max(2000),
  publicProfile: z.boolean(),
});

function initials(name, email) {
  const source = (name || email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length > 1) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function updateMeCache(current, updater) {
  if (!current) return current;
  if (current.data !== undefined) return { ...current, data: updater(current.data) };
  return updater(current);
}

function ProfileSummary({ me }) {
  const { t } = useTranslation();
  const displayName = me.profile?.displayName || me.email;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-blue-100 text-lg font-semibold text-blue-800">
          {initials(displayName, me.email)}
        </div>
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-slate-900">{displayName}</h2>
          <p className="truncate text-sm text-slate-600">{me.email}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={me.emailVerified ? 'success' : 'warning'}>
              {me.emailVerified ? t('profile.emailVerified') : t('profile.emailNotVerified')}
            </Badge>
            <Badge tone={me.profile?.publicProfile ? 'info' : 'neutral'}>
              {me.profile?.publicProfile ? t('profile.publicProfile') : t('profile.privateProfile')}
            </Badge>
          </div>
        </div>
      </div>
      <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{t('profile.displayName')}</dt>
          <dd className="mt-1 text-sm text-slate-900">{me.profile?.displayName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">{t('profile.language')}</dt>
          <dd className="mt-1 text-sm text-slate-900">
            {SUPPORTED_LANGS.includes(me.preferredLang)
              ? t(`language.${me.preferredLang}`)
              : '—'}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs uppercase tracking-wide text-slate-500">{t('profile.bio')}</dt>
          <dd className="mt-1 whitespace-pre-line text-sm text-slate-700">{me.profile?.bio || '—'}</dd>
        </div>
      </dl>
    </section>
  );
}

function ProfileEditor({ me, onSaved }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => ({
    displayName: me.profile?.displayName || '',
    bio: me.profile?.bio || '',
    publicProfile: Boolean(me.profile?.publicProfile),
  }));
  const [errors, setErrors] = useState({});

  const mutation = useMutation({
    mutationFn: patchMeProfile,
    onSuccess: (updated) => {
      setValues({
        displayName: updated.profile?.displayName || '',
        bio: updated.profile?.bio || '',
        publicProfile: Boolean(updated.profile?.publicProfile),
      });
      updateMeCache(queryClient, (current) => ({ ...current, ...updated }));
      queryClient.setQueryData(['auth', 'session'], (current) =>
        current
          ? {
              ...current,
              user: {
                ...current.user,
                displayName: updated.profile?.displayName || null,
                profile: updated.profile || current.user?.profile,
              },
            }
          : current,
      );
      onSaved(t('profile.saved'));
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
    const result = profileSchema.safeParse(values);
    if (!result.success) {
      const nextErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        nextErrors[field] = t(`profile.errors.${field}`);
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    mutation.mutate({
      displayName: result.data.displayName.trim(),
      bio: result.data.bio.trim() || null,
      publicProfile: result.data.publicProfile,
    });
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h2 className="text-lg font-semibold text-slate-900">{t('profile.edit')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('profile.editDescription')}</p>
      </div>

      {mutation.isError && (
        <Alert tone="danger" className="mb-4">
          {mutation.error?.message || t('profile.saveFailed')}
          {mutation.error?.requestId && (
            <p className="mt-1 text-xs opacity-80">
              {t('common.requestId')}: {mutation.error.requestId}
            </p>
          )}
        </Alert>
      )}

      <form className="space-y-5" onSubmit={handleSubmit} noValidate aria-busy={mutation.isPending}>
        <Field label={t('profile.displayName')} htmlFor="profile-display-name" error={errors.displayName}>
          <Input
            id="profile-display-name"
            name="displayName"
            value={values.displayName}
            maxLength={120}
            invalid={Boolean(errors.displayName)}
            onChange={handleChange}
          />
        </Field>

        <Field
          label={t('profile.bio')}
          htmlFor="profile-bio"
          hint={`${t('profile.bioHint')} (${values.bio.length}/2000)`}
          error={errors.bio}
        >
          <textarea
            id="profile-bio"
            name="bio"
            rows={6}
            maxLength={2000}
            value={values.bio}
            className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 ${errors.bio ? 'border-red-500' : 'border-slate-300'}`}
            onChange={handleChange}
          />
        </Field>

        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
          <input
            id="profile-public"
            name="publicProfile"
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={values.publicProfile}
            onChange={handleChange}
          />
          <span>
            <span className="block text-sm font-medium text-slate-800">{t('profile.publicProfile')}</span>
            <span className="mt-1 block text-xs text-slate-500">{t('profile.publicProfileHint')}</span>
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t('profile.saving') : t('profile.save')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function LanguagePreference({ preferredLang, onSaved }) {
  const { t } = useTranslation();
  const { changeLanguage, isPending, error, isSuccess } = usePreferredLanguage(preferredLang);

  useEffect(() => {
    if (isSuccess) onSaved(t('profile.languageUpdated'));
  }, [isSuccess, onSaved, t]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{t('profile.preferences')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('profile.preferencesDescription')}</p>
      <label className="mt-5 block max-w-xs text-sm" htmlFor="profile-lang">
        <span className="block font-medium text-slate-800">{t('profile.language')}</span>
        <select
          id="profile-lang"
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          value={preferredLang}
          disabled={isPending}
          onChange={(event) => changeLanguage(event.target.value)}
        >
          {SUPPORTED_LANGS.map((lang) => (
            <option key={lang} value={lang}>
              {t(`language.${lang}`)}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-xs text-slate-500">{t('profile.languageHint')}</p>
      {error && (
        <Alert tone="danger" className="mt-3">
          {error.message || t('profile.languageError')}
        </Alert>
      )}
    </section>
  );
}

function SessionsSection({ sessionsQuery, revokeMutation, onRevoke }) {
  const { t } = useTranslation();

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t('profile.sessions')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('profile.sessionsDescription')}</p>
        </div>
        {revokeMutation.isError && (
          <Alert tone="danger">{revokeMutation.error?.message || t('profile.revokeFailed')}</Alert>
        )}
      </div>
      <div className="mt-4">
        <QueryState query={sessionsQuery} emptyText={t('common.empty')} skeletonCount={2}>
          {(sessions) => (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-sm">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {session.device || session.userAgent || t('profile.device')}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t('profile.lastSeen')}: {formatDateTime(session.lastSeenAt || session.createdAt)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t('profile.expires')}: {formatDateTime(session.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {session.current && (
                      <Badge tone="info">{t('profile.current')}</Badge>
                    )}
                    {!session.current && (
                      <Button
                        variant="secondary"
                        disabled={revokeMutation.isPending}
                        onClick={() => onRevoke(session.id)}
                      >
                        {t('profile.revoke')}
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </div>
    </section>
  );
}

export function ProfilePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const meQuery = useQuery({ queryKey: ['me'], queryFn: getMe });
  const sessionsQuery = useQuery({ queryKey: ['me', 'sessions'], queryFn: listSessions });

  const revokeMutation = useMutation({
    mutationFn: revokeSession,
    onSuccess: (_data, sessionId) => {
      queryClient.setQueryData(['me', 'sessions'], (current) =>
        current
          ? { ...current, data: current.data.filter((session) => session.id !== sessionId) }
          : current,
      );
      setNotice(t('profile.revoked'));
    },
  });

  useDocumentMeta(t('profile.title'), t('profile.description'));

  return (
    <div className="space-y-6">
      <header className="rounded-xl bg-slate-900 p-6 text-white shadow-sm">
        <p className="text-xs font-medium uppercase tracking-wide text-blue-200">{t('member.profile')}</p>
        <h1 className="mt-2 text-2xl font-semibold">{t('profile.title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-200">{t('profile.description')}</p>
      </header>

      {notice && <Alert tone="success">{notice}</Alert>}

      <QueryState query={meQuery} emptyText={t('common.empty')}>
        {(me) => (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-6">
              <ProfileSummary me={me} />
              <ProfileEditor me={me} onSaved={setNotice} />
            </div>
            <LanguagePreference preferredLang={me.preferredLang} onSaved={setNotice} />
          </div>
        )}
      </QueryState>

      <SessionsSection
        sessionsQuery={sessionsQuery}
        revokeMutation={revokeMutation}
        onRevoke={(sessionId) => revokeMutation.mutate(sessionId)}
      />
    </div>
  );
}
