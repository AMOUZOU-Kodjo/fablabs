import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi } from '../../api/index.js';
import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';
import { Markdown } from '../../components/common/Markdown.jsx';
import { Skeleton } from '../../components/common/Skeleton.jsx';
import { API_BASE_URL } from '../../constants/config.js';
import { ROUTES, organizationPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { usePublicDetail } from '../../hooks/usePublicQuery.js';
import { currentLang, formatDate } from '../../utils/date.js';

const SPECIALIZED_LABELS = {
  manufacturer: 'equipment.manufacturer',
  modelName: 'equipment.model',
  category: 'filters.category',
  technicalSpecs: 'equipment.technicalSpecs',
  startsAt: 'events.startsAt',
  endsAt: 'events.endsAt',
  eventFormat: 'events.format',
  capacity: 'events.capacity',
  languagePrimary: 'filters.lang',
  pages: 'common.page',
};

const DATE_KEYS = new Set(['startedOn', 'endedOn', 'startsAt', 'endsAt', 'documentDate']);

function fileUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//.test(value)) return value;
  if (value.startsWith('/api/v1/')) return `${API_BASE_URL}${value.slice('/api/v1'.length)}`;
  return value;
}

function formatSpecializedValue(key, value, lang) {
  if (value === null || value === undefined || value === '') return '';
  if (Array.isArray(value)) {
    return value
      .map((item) => formatSpecializedValue(key, item, lang))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    return Object.entries(value)
      .map(
        ([nestedKey, nestedValue]) =>
          `${nestedKey}: ${formatSpecializedValue(nestedKey, nestedValue, lang)}`,
      )
      .join(' · ');
  }
  if (DATE_KEYS.has(key)) return formatDate(value, lang);
  return String(value);
}

function SpecializedDetails({ itemType, specialized, lang }) {
  const { t } = useTranslation();
  if (!specialized) return null;

  const entries = Object.entries(specialized)
    .filter(
      ([key, value]) =>
        key !== 'archiveItemId' &&
        value !== null &&
        value !== undefined &&
        value !== '' &&
        (!Array.isArray(value) || value.length > 0),
    )
    .map(([key, value]) => [
      SPECIALIZED_LABELS[key]
        ? t(SPECIALIZED_LABELS[key])
        : key.replace(/([A-Z])/g, ' $1').replace(/^./, (character) => character.toUpperCase()),
      formatSpecializedValue(key, value, lang),
    ])
    .filter(([, value]) => value);

  if (entries.length === 0) return null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-950">{t(`types.${itemType}`)}</h2>
      <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {entries.map(([label, value], index) => (
          <div key={`${label}-${index}`}>
            <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ArchiveDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation();
  const lang = currentLang();

  const query = usePublicDetail(['public', 'archives', 'detail'], publicApi.getArchive, id, {
    lang,
  });

  const data = query.data?.data || {};
  const meta = query.data?.meta || {};
  const translations = Array.isArray(data.translations) ? data.translations : [];
  const resolvedLang = meta.resolvedLang || data.resolvedLang || lang;
  const translation =
    translations.find((item) => item.lang === resolvedLang) ||
    translations.find((item) => item.lang === lang) ||
    translations[0] ||
    {};
  const title = translation.title || data.title || '';
  const summary = translation.summary || data.summary || '';
  const content = translation.body || data.body || '';
  const files = Array.isArray(data.files)
    ? data.files.filter((file) => file?.scanStatus === 'clean')
    : [];
  const imageFiles = files.filter((file) => String(file.mimeType || '').startsWith('image/'));
  const previewFile = imageFiles.find((file) => file.role === 'thumbnail')
    || imageFiles.find((file) => file.role === 'main')
    || imageFiles[0]
    || null;
  const previewUrl = fileUrl(data.thumbnailUrl || (previewFile && (previewFile.downloadUrl || `/api/v1/files/${previewFile.id}/download`)));
  const authorization = data.publicationAuthorization || null;
  const status = ['validated', 'claimed', 'contested'].includes(data.officialStatus)
    ? data.officialStatus
    : 'none';
  const statusTone = {
    validated: 'success',
    claimed: 'warning',
    contested: 'danger',
    none: 'neutral',
  }[status];
  const showFallback = Boolean(meta.translationFallback || (resolvedLang && resolvedLang !== lang));

  useDocumentMeta(title || t('archives.title'), summary || t('archives.description'));

  if (query.isPending) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label={t('common.loading')}>
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.error || !data.id) {
    const notFound = !query.error || query.error.status === 404;
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-8">
        <Alert tone={notFound ? 'warning' : 'danger'} title={t('archives.notFound')}>
          {!notFound && <p>{query.error.message || t('common.error')}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {!notFound && (
              <Button
                variant="secondary"
                onClick={() => query.refetch()}
                disabled={query.isFetching}
              >
                {t('common.retry')}
              </Button>
            )}
            <Link to={ROUTES.archives} className="text-blue-700 hover:underline">
              {t('common.back')}
            </Link>
          </div>
        </Alert>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3">
        <Link to={ROUTES.archives} className="text-sm text-blue-700 hover:underline">
          ← {t('common.back')}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{t(`types.${data.itemType}`)}</Badge>
          <Badge tone={statusTone}>{t(`archives.status.${status}`)}</Badge>
        </div>
      </div>

      {showFallback && <Alert tone="info">{t('common.translationFallback')}</Alert>}

      <header className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-950">{title}</h1>
        {summary && <p className="mt-3 text-slate-600">{summary}</p>}
        {previewUrl && (
          <img
            src={previewUrl}
            alt={title}
            className="mt-5 max-h-96 w-full rounded-lg object-cover"
          />
        )}
        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">{t('filters.type')}</dt>
            <dd className="mt-1 text-sm text-slate-800">{t(`types.${data.itemType}`)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              {t('archives.publishedAt')}
            </dt>
            <dd className="mt-1 text-sm text-slate-800">
              {formatDate(data.publicationDate, lang) || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              {t('archives.region')}
            </dt>
            <dd className="mt-1 text-sm text-slate-800">{data.region?.name || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              {t('archives.organization')}
            </dt>
            <dd className="mt-1 text-sm text-slate-800">
              {data.organization?.id ? (
                <Link
                  to={organizationPath(data.organization.id)}
                  className="text-blue-700 hover:underline"
                >
                  {data.organization.name || '—'}
                </Link>
              ) : (
                data.organization?.name || '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">
              {t('filters.verificationStatus')}
            </dt>
            <dd className="mt-1 text-sm text-slate-800">{t(`archives.status.${status}`)}</dd>
          </div>
        </dl>
      </header>

      {translations.length > 0 && (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-950">{t('filters.lang')}</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {translations.map((item) => (
              <Badge key={item.lang} tone={item.lang === resolvedLang ? 'success' : 'neutral'}>
                {item.lang}
              </Badge>
            ))}
          </div>
          {Array.isArray(translation.tags) && translation.tags.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-medium text-slate-800">{t('archives.tags')}</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {translation.tags.map((tag) => (
                  <Badge key={tag}>{tag}</Badge>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {(summary || content) && (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6">
          {summary && (
            <div>
              <h2 className="text-lg font-semibold text-slate-950">{t('archives.summary')}</h2>
              <p className="mt-2 text-slate-600">{summary}</p>
            </div>
          )}
          {content && (
            <div>
              <h2 className="text-lg font-semibold text-slate-950">{t('archives.content')}</h2>
              <div className="mt-2 text-slate-700"><Markdown>{content}</Markdown></div>
            </div>
          )}
        </section>
      )}

      <SpecializedDetails itemType={data.itemType} specialized={data.specialized} lang={lang} />

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-950">{t('archives.files')}</h2>
        {files.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">{t('archives.noFiles')}</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {files.map((file) => (
              <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                {String(file.mimeType || '').startsWith('image/') && (
                  <img
                    src={fileUrl(file.downloadUrl || `/api/v1/files/${file.id}/download`)}
                    alt={file.originalFilename || ''}
                    className="h-16 w-16 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {file.originalFilename}
                  </p>
                  <p className="text-xs text-slate-500">
                    {[file.mimeType, file.byteSize].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <a
                  href={file.downloadUrl || `/api/v1/files/${file.id}/download`}
                  download
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  {t('archives.download')}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {authorization && (
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-950">{t('archives.license')}</h2>
          <dl className="mt-4 space-y-4">
            {authorization.licenseCode && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('archives.license')}
                </dt>
                <dd className="mt-1 text-sm text-slate-800">{authorization.licenseCode}</dd>
              </div>
            )}
            {authorization.attributionText && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  {t('archives.attribution')}
                </dt>
                <dd className="mt-1 text-sm text-slate-800">{authorization.attributionText}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                {t('archives.reuseAllowed')}
              </dt>
              <dd className="mt-2">
                <Badge tone={authorization.reuseAllowed ? 'success' : 'danger'}>
                  {authorization.reuseAllowed
                    ? t('archives.reuseAllowed')
                    : t('archives.reuseNotAllowed')}
                </Badge>
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
