import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getMe, listSessions, patchMeLang, revokeSession } from '../../api/me.js';
import { Alert, Button } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { SUPPORTED_LANGS } from '../../constants/config.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { setAppLanguage } from '../../i18n/index.js';
import { formatDateTime } from '../../utils/date.js';

export function ProfilePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const meQuery = useQuery({ queryKey: ['me'], queryFn: getMe });
  const sessionsQuery = useQuery({ queryKey: ['me', 'sessions'], queryFn: listSessions });

  const langMutation = useMutation({
    mutationFn: patchMeLang,
    onSuccess: ({ preferredLang }) => {
      setAppLanguage(preferredLang);
      queryClient.setQueryData(['me'], (current) =>
        current ? { ...current, preferredLang } : current,
      );
      queryClient.setQueryData(['auth', 'session'], (current) =>
        current ? { ...current, user: { ...current.user, preferredLang } } : current,
      );
      setNotice(t('profile.languageUpdated'));
    },
  });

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
      <header>
        <h1 className="text-2xl font-semibold">{t('profile.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('profile.description')}</p>
      </header>

      {notice && <Alert tone="success">{notice}</Alert>}

      <QueryState query={meQuery} emptyText={t('common.empty')}>
        {(me) => (
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">{t('profile.title')}</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('profile.displayName')}
                </dt>
                <dd className="mt-1">{me.profile?.displayName || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('profile.email')}
                </dt>
                <dd className="mt-1">{me.email}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('profile.emailVerified')}
                </dt>
                <dd className="mt-1">{me.emailVerified ? t('profile.yes') : t('profile.no')}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('profile.publicProfile')}
                </dt>
                <dd className="mt-1">
                  {me.profile?.publicProfile ? t('profile.yes') : t('profile.no')}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('profile.bio')}
                </dt>
                <dd className="mt-1 whitespace-pre-line">{me.profile?.bio || '—'}</dd>
              </div>
            </dl>
            <label className="mt-5 block max-w-xs text-sm" htmlFor="profile-lang">
              <span className="block font-medium">{t('profile.language')}</span>
              <select
                id="profile-lang"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
                value={me.preferredLang}
                disabled={langMutation.isPending}
                onChange={(event) => langMutation.mutate(event.target.value)}
              >
                {SUPPORTED_LANGS.map((lang) => (
                  <option key={lang} value={lang}>
                    {t(`language.${lang}`)}
                  </option>
                ))}
              </select>
            </label>
            {langMutation.isError && (
              <Alert tone="danger" className="mt-3">
                {langMutation.error.message}
              </Alert>
            )}
          </section>
        )}
      </QueryState>

      <section>
        <h2 className="text-lg font-semibold">{t('profile.sessions')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('profile.sessionsDescription')}</p>
        <div className="mt-3">
          <QueryState query={sessionsQuery} emptyText={t('common.empty')} skeletonCount={2}>
            {(sessions) => (
              <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                {sessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="text-sm font-medium">
                        {session.device || session.userAgent || t('profile.device')}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t('profile.lastSeen')}:{' '}
                        {formatDateTime(session.lastSeenAt || session.createdAt)}
                      </p>
                      <p className="text-xs text-slate-500">
                        {t('profile.expires')}: {formatDateTime(session.expiresAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {session.current && (
                        <span className="text-xs font-medium text-blue-700">
                          {t('profile.current')}
                        </span>
                      )}
                      {!session.current && (
                        <Button
                          variant="secondary"
                          disabled={revokeMutation.isPending}
                          onClick={() => revokeMutation.mutate(session.id)}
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
    </div>
  );
}
