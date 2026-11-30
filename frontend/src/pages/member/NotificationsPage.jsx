import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getUnreadCount,
  listNotifications,
  markNotificationRead,
  markNotificationsRead,
} from '../../api/notifications.js';
import { Alert, Badge, Button } from '../../components/common/index.js';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';

const VIEWS = ['all', 'unread', 'read'];
const TYPES = ['submission', 'moderation', 'security', 'account'];

function viewFromParams(searchParams) {
  const unread = searchParams.get('unread');
  if (unread === 'true') return 'unread';
  if (unread === 'false') return 'read';
  return 'all';
}

function typeLabel(type, t) {
  return t(`notifications.types.${type}`, { defaultValue: t('notifications.types.default') });
}

function NotificationCard({ notification, lang, t, onMarkRead, isPending }) {
  const body = notification.body || notification.payload?.body || notification.payload?.message || '';
  const isUnread = !notification.readAt;
  const type = typeLabel(notification.type, t);

  return (
    <li className="relative overflow-hidden rounded-xl border border-slate-200 bg-white pl-5 shadow-sm transition hover:border-blue-200 hover:shadow-md">
      <div
        className={`absolute inset-y-0 left-0 w-1 ${isUnread ? 'bg-blue-500' : 'bg-slate-200'}`}
        aria-hidden="true"
      />
      <div className="flex flex-wrap items-start justify-between gap-4 p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-950">
              {notification.title || notification.payload?.title || type}
            </p>
            <Badge tone={isUnread ? 'info' : 'neutral'}>
              {isUnread ? t('notifications.unreadBadge') : t('notifications.read')}
            </Badge>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {type}
            </span>
          </div>
          {body && <p className="mt-2 text-sm text-slate-600">{body}</p>}
          <p className="mt-2 text-xs text-slate-500">{formatDateTime(notification.createdAt, lang)}</p>
        </div>
        {isUnread && (
          <Button variant="secondary" disabled={isPending} onClick={() => onMarkRead(notification.id)}>
            {t('notifications.markRead')}
          </Button>
        )}
      </div>
    </li>
  );
}

export function NotificationsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [notice, setNotice] = useState('');
  const view = viewFromParams(searchParams);
  const type = searchParams.get('type') || '';
  const lang = currentLang();

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: ({ signal }) => getUnreadCount({ signal }),
    staleTime: 30_000,
  });
  const query = useQuery({
    queryKey: ['notifications', view, type],
    queryFn: ({ signal }) =>
      listNotifications(
        {
          limit: 50,
          unread: view === 'unread' ? 'true' : view === 'read' ? 'false' : undefined,
          type: type || undefined,
        },
        { signal },
      ),
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });

  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setNotice(t('notifications.marked'));
    },
  });
  const markAll = useMutation({
    mutationFn: () => markNotificationsRead(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setNotice(t('notifications.allMarked'));
    },
  });

  useDocumentMeta(t('notifications.title'), t('notifications.description'));

  function updateParams(updates) {
    const params = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value) params.set(key, String(value));
      else params.delete(key);
    }
    setNotice('');
    setSearchParams(params, { replace: true });
  }

  function setView(next) {
    if (next === 'all') {
      updateParams({ unread: '' });
      return;
    }
    updateParams({ unread: next === 'unread' ? 'true' : 'false' });
  }

  const unreadCount = unreadQuery.data?.data?.count || 0;

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-2xl bg-slate-950 px-6 py-8 text-white shadow-lg sm:px-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-24 right-32 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-300">
              {t('notifications.heroEyebrow')}
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              {t('notifications.title')}
            </h1>
            <p className="mt-2 text-sm text-white/70">{t('notifications.heroHint')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border border-white/10 bg-white/5 px-5 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-white/60">
                {t('notifications.unreadTotal')}
              </p>
              {unreadQuery.isPending ? (
                <Skeleton className="mt-2 h-7 w-10 bg-white/20" />
              ) : (
                <p className="mt-1 text-2xl font-semibold">{unreadCount}</p>
              )}
            </div>
            <Button
              variant="secondary"
              disabled={markAll.isPending || unreadCount === 0}
              onClick={() => markAll.mutate()}
            >
              {markAll.isPending ? t('common.loading') : t('notifications.markAll')}
            </Button>
          </div>
        </div>
      </header>

      {notice && <Alert tone="success">{notice}</Alert>}
      {markAll.isError && (
        <Alert tone="danger" title={t('common.error')}>
          {markAll.error.message}
        </Alert>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-950">{t('notifications.filtersTitle')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('notifications.filtersHint')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {VIEWS.map((item) => (
              <button
                key={item}
                type="button"
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  view === item
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                onClick={() => setView(item)}
              >
                {t(`notifications.${item}`)}
              </button>
            ))}
          </div>
        </div>
        <label className="mt-4 block max-w-xs text-sm">
          <span className="block font-medium">{t('notifications.status')}</span>
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            value={type}
            onChange={(event) => updateParams({ type: event.target.value })}
          >
            <option value="">{t('notifications.allTypes')}</option>
            {TYPES.map((item) => (
              <option key={item} value={item}>
                {typeLabel(item, t)}
              </option>
            ))}
          </select>
        </label>
      </section>

      <QueryState
        query={query}
        emptyText={t(view === 'all' ? 'notifications.empty' : 'notifications.emptyFiltered')}
      >
        {(notifications) => (
          <ul className="space-y-3">
            {notifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                lang={lang}
                t={t}
                isPending={markOne.isPending}
                onMarkRead={(id) => markOne.mutate(id)}
              />
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}
