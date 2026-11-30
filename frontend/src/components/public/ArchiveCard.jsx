import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge } from '../common/Badge.jsx';
import { API_BASE_URL } from '../../constants/config.js';
import { archivePath } from '../../constants/routes.js';
import { formatDate } from '../../utils/date.js';

function thumbnailUrl(value) {
  if (!value) return '';
  if (/^https?:\/\//.test(value)) return value;
  if (value.startsWith('/api/v1/')) return `${API_BASE_URL}${value.slice('/api/v1'.length)}`;
  return value;
}

export function ArchiveCard({ archive, lang }) {
  const { t } = useTranslation();
  return (
    <article className="flex gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      {archive.thumbnailUrl ? (
        <img
          src={thumbnailUrl(archive.thumbnailUrl)}
          alt=""
          loading="lazy"
          className="h-24 w-32 shrink-0 rounded-md object-cover"
        />
      ) : (
        <div className="h-24 w-32 shrink-0 rounded-md bg-slate-100" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{t(`types.${archive.itemType}`)}</Badge>
          {archive.officialStatus === 'validated' && (
            <Badge tone="success">{t('archives.status.validated')}</Badge>
          )}
        </div>
        <h3 className="mt-2 truncate font-semibold text-slate-950">
          <Link to={archivePath(archive.id)} className="hover:underline">
            {archive.title || t('common.empty')}
          </Link>
        </h3>
        {archive.summary && (
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{archive.summary}</p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          {[
            archive.region?.name,
            archive.organization?.name,
            archive.publicationDate && formatDate(archive.publicationDate, lang),
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </article>
  );
}
