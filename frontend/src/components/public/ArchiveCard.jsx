import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { Badge } from '../common/Badge.jsx';
import { mediaUrl } from '../../utils/media.js';
import { archivePath } from '../../constants/routes.js';
import { formatDate } from '../../utils/date.js';

export function ArchiveCard({ archive, lang }) {
  const { t } = useTranslation();
  const thumbnail = mediaUrl(archive.thumbnailUrl);
  const meta = [
    archive.region?.name,
    archive.organization?.name,
    archive.publicationDate && formatDate(archive.publicationDate, lang),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-52 overflow-hidden bg-slate-900 sm:h-56">
        {thumbnail ? (
          <img
            src={thumbnail}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 text-blue-200">
            <Sparkles size={32} aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/45 to-transparent" aria-hidden="true" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{t(`types.${archive.itemType}`)}</Badge>
          {archive.officialStatus === 'validated' && (
            <Badge tone="success">{t('archives.status.validated')}</Badge>
          )}
        </div>
        <h3 className="mt-3 text-base font-semibold leading-6 text-slate-950">
          <Link to={archivePath(archive.id)} className="line-clamp-2 hover:text-blue-700">
            {archive.title || t('common.empty')}
          </Link>
        </h3>
        {archive.summary && (
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{archive.summary}</p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="text-xs leading-5 text-slate-500">{meta || t('common.empty')}</p>
          <Link
            to={archivePath(archive.id)}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
          >
            {t('common.readMore', t('home.exploreArchives'))} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
