import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  listNotifications,
  markNotificationRead,
  markNotificationsRead,
} from '../../api/notifications.js';
import { Alert, Badge, Button } from '../../components/common/index.js';
import { QueryState } from '../../components/public/QueryState.jsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang, formatDateTime } from '../../utils/date.js';

export function NotificationsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [notice, setNotice] = useState('');
  const unreadOnly = searchParams.get('unread') === 'true';
  const lang = currentLang();
  const query = useQuery({
    queryKey: ['notifications', unreadOnly],
    queryFn: ({ signal }) => listNotifications({ limit: 50, unread: unreadOnly ? 'true' : undefined }, { signal }),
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

  function toggleUnread(next) {
    const params = new URLSearchParams(searchParams);
    if (next) params.set('unread', 'true');
    else params.delete('unread');
    setSearchParams(params);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t('notifications.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('notifications.description')}</p>
        </div>
        <Button variant="secondary" disabled={markAll.isPending} onClick={() => markAll.mutate()}>
          {t('notifications.markAll')}
        </Button>
      </header>

      {notice && <Alert tone="success">{notice}</Alert>}

      <label className="block max-w-xs text-sm">
        <span className="block font-medium">{t('notifications.status')}</span>
        <select
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
          value={unreadOnly ? 'unread' : 'all'}
          onChange={(event) => toggleUnread(event.target.value === 'unread')}
        >
          <option value="all">{t('notifications.all')}</option>
          <option value="unread">{t('notifications.unread')}</option>
        </select>
      </label>

      <QueryState query={query} emptyText={t('notifications.empty')} skeletonCount={3}>
        {(notifications) => (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {notifications.map((notification) => {
              const title =
                notification.title ||
                notification.payload?.title ||
                t(`notifications.types.${notification.type}`, {
                  defaultValue: t('notifications.types.default'),
                });
              const body = notification.body || notification.payload?.body || notification.payload?.message || '';
              return (
                <li
                  key={notification.id}
                  className="flex flex-wrap items-start justify-between gap-3 p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{title}</p>
                      <Badge tone={notification.readAt ? 'neutral' : 'info'}>
                        {notification.readAt
                          ? t('notifications.read')
                          : t('notifications.unreadBadge')}
                      </Badge>
                    </div>
                    {body && <p className="mt-1 text-sm text-slate-600">{body}</p>}
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(notification.createdAt, lang)}
                    </p>
                  </div>
                  {!notification.readAt && (
                    <Button
                      variant="secondary"
                      disabled={markOne.isPending}
                      onClick={() => markOne.mutate(notification.id)}
                    >
                      {t('notifications.markRead')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </div>
  );
}
