import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { publicApi } from '../../api/index.js';
import { getManagedOrganization } from '../../api/organizations.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { EmptyState } from '../../components/common/EmptyState.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { useAuth } from '../../hooks/useSession.js';
import { useQuery } from '@tanstack/react-query';
import { usePublicDetail } from '../../hooks/usePublicQuery.js';
import { currentLang } from '../../utils/date.js';
import { mediaUrl } from '../../utils/media.js';

function TranslationNotice({ meta, lang, label }) {
  if (!meta?.translationFallback && (!meta?.resolvedLang || meta.resolvedLang === lang))
    return null;
  return <Alert tone="info">{label}</Alert>;
}

function PageQueryState({ query, children, emptyText, skeletonCount = 1 }) {
  const { t } = useTranslation();

  if (query.isPending) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label={t('common.loading')}>
        {Array.from({ length: skeletonCount }, (_, index) => (
          <Skeleton key={index} className="h-32 w-full" />
        ))}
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
            {t('common.retry')}
          </Button>
        </div>
      </Alert>
    );
  }

  const data = query.data?.data;
  if (!data) return <EmptyState title={emptyText || t('common.empty')} />;
  return children(data, query.data?.meta || {});
}

function verificationLabel(t, status) {
  return t(`organizations.${status}`, { defaultValue: status.replaceAll('_', ' ') });
}

export function OrganizationDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { session } = useAuth();
  const lang = currentLang();
  const publicQuery = usePublicDetail(['organizations', 'detail'], publicApi.getOrganization, id, {
    lang,
  });
  const canManage = Boolean(session);
  const useManaged = canManage && Boolean(id) && publicQuery.isError && (publicQuery.error?.status === 404 || publicQuery.error?.code === 'NOT_FOUND');
  const managedQuery = useQuery({
    queryKey: ['organizations', 'manage', id],
    queryFn: ({ signal }) => getManagedOrganization(id, { signal }),
    enabled: useManaged,
  });
  const query = useManaged ? managedQuery : publicQuery;
  const organization = query.data?.data;
  const meta = query.data?.meta || {};

  useDocumentMeta(
    organization?.name || t('organizations.detailTitle'),
    organization?.description || t('organizations.description'),
  );

  if ((query.error?.code === 'NOT_FOUND' || query.error?.status === 404) && !managedQuery.data?.data) {
    return (
      <section className="mx-auto max-w-xl space-y-4 py-12 text-center">
        <Alert tone="danger" title={t('organizations.notFound')}>
          {t('errors.notFound.message')}
        </Alert>
        <Link to={ROUTES.organizations}>
          <Button variant="secondary">{t('common.back')}</Button>
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {organization && organization.isPublished === false && (
        <Alert tone="info">
          {t('organizations.draftNotice', { defaultValue: 'Cette structure n’est pas encore publiée.' })}
        </Alert>
      )}
      <TranslationNotice meta={meta} lang={lang} label={t('common.translationFallback')} />

      <PageQueryState query={query} emptyText={t('organizations.notFound')}>
        {(data, detailMeta) => (
          <>
            <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
              {data.logoUrl ? (
                <img
                  src={mediaUrl(data.logoUrl)}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-md object-contain"
                />
              ) : (
                <div
                  className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md bg-slate-100 text-2xl font-semibold text-slate-500"
                  aria-hidden="true"
                >
                  {(data.name || '?').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
                  {data.name}
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  {[data.region?.name, data.orgType?.replaceAll('_', ' ')]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={data.verificationStatus === 'verified' ? 'success' : 'neutral'}>
                  {verificationLabel(t, data.verificationStatus)}
                </Badge>
                {data.orgType && <Badge tone="info">{data.orgType.replaceAll('_', ' ')}</Badge>}
              </div>
            </div>

            {data.description && (
              <p className="max-w-3xl whitespace-pre-line text-slate-700">{data.description}</p>
            )}

            {(data.website || data.emailPublic || data.phonePublic) && (
              <dl className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-3">
                {data.website && (
                  <div className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('organizations.website')}
                    </dt>
                    <dd className="mt-1 truncate text-sm">
                      <a
                        href={data.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 hover:underline"
                      >
                        {data.website}
                      </a>
                    </dd>
                  </div>
                )}
                {data.emailPublic && (
                  <div className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('organizations.email')}
                    </dt>
                    <dd className="mt-1 truncate text-sm">
                      <a
                        href={`mailto:${data.emailPublic}`}
                        className="text-blue-700 hover:underline"
                      >
                        {data.emailPublic}
                      </a>
                    </dd>
                  </div>
                )}
                {data.phonePublic && (
                  <div className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      {t('organizations.phone')}
                    </dt>
                    <dd className="mt-1 text-sm">
                      <a
                        href={`tel:${data.phonePublic.replace(/\s+/g, '')}`}
                        className="text-blue-700 hover:underline"
                      >
                        {data.phonePublic}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            )}

            {data.location && (
              <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-950">
                  {t('organizations.address')}
                </h2>
                <p className="mt-2 text-sm text-slate-700">
                  {[
                    data.location.addressLine,
                    data.location.city,
                    data.location.postalCode,
                    data.region?.name,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {Number.isFinite(data.location.latitude) &&
                  Number.isFinite(data.location.longitude) && (
                    <p className="mt-1 text-xs text-slate-500">
                      {data.location.latitude}, {data.location.longitude}
                    </p>
                  )}
              </section>
            )}

            {Array.isArray(data.translations) && data.translations.length > 0 && (
              <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-slate-950">{t('filters.lang')}</h2>
                <ul className="mt-3 space-y-3">
                  {data.translations.map((translation) => (
                    <li key={translation.lang} className="rounded-md border border-slate-200 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          tone={translation.lang === detailMeta.resolvedLang ? 'info' : 'neutral'}
                        >
                          {translation.lang}
                        </Badge>
                        <span className="font-medium text-slate-900">{translation.name}</span>
                      </div>
                      {translation.description && (
                        <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
                          {translation.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="flex flex-wrap gap-3">
              <Link
                to={{
                  pathname: ROUTES.search,
                  search: `?${new URLSearchParams({ organization: data.id })}`,
                }}
              >
                <Button variant="secondary">{t('nav.search')}</Button>
              </Link>
              <Link to={ROUTES.organizations}>
                <Button variant="secondary">{t('common.back')}</Button>
              </Link>
            </div>
          </>
        )}
      </PageQueryState>
    </section>
  );
}
