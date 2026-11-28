import { useTranslation } from 'react-i18next';
import { Alert } from '../common/Alert.jsx';
import { Button } from '../common/Button.jsx';
import { EmptyState } from '../common/EmptyState.jsx';
import { Skeleton } from '../common/Skeleton.jsx';

export function TranslationFallbackNotice({ meta, lang }) {
  const { t } = useTranslation();
  if (!meta?.translationFallback && (!meta?.resolvedLang || meta.resolvedLang === lang))
    return null;
  return <Alert tone="info">{t('common.translationFallback')}</Alert>;
}

export function QueryState({
  query,
  children,
  emptyText,
  skeletonCount = 3,
  skeleton,
  retryLabel,
}) {
  const { t } = useTranslation();

  if (query.isPending) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label={t('common.loading')}>
        {skeleton || (
          <>
            {Array.from({ length: skeletonCount }, (_, index) => (
              <Skeleton key={index} className="h-20 w-full" />
            ))}
          </>
        )}
      </div>
    );
  }

  if (query.error) {
    const error = query.error;
    const isNetwork = error.code === 'NETWORK_ERROR';
    return (
      <Alert
        tone="danger"
        title={isNetwork ? t('common.networkError') : error.message || t('common.error')}
      >
        {isNetwork && <p>{t('common.unstableConnection')}</p>}
        {error.requestId && (
          <p className="mt-1 text-xs opacity-80">
            {t('common.requestId')}: {error.requestId}
          </p>
        )}
        <div className="mt-3">
          <Button variant="secondary" onClick={() => query.refetch()} disabled={query.isFetching}>
            {retryLabel || t('common.retry')}
          </Button>
        </div>
      </Alert>
    );
  }

  const data = query.data?.data;
  const isEmpty = Array.isArray(data) ? data.length === 0 : !data;
  if (isEmpty) return <EmptyState title={emptyText || t('common.empty')} />;
  return children(data, query.data?.meta || {});
}
