import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Cpu } from 'lucide-react';
import { Badge } from '../common/Badge.jsx';
import { archivePath } from '../../constants/routes.js';

export function EquipmentModelCard({ model }) {
  const { t } = useTranslation();
  const title = model.title || [model.manufacturer, model.modelName].filter(Boolean).join(' ');

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex h-36 items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900 text-blue-200">
        <Cpu size={34} aria-hidden="true" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{model.category || t('equipment.category')}</Badge>
        </div>
        <h3 className="mt-3 text-base font-semibold leading-6 text-slate-950">
          <Link to={archivePath(model.archiveItemId)} className="line-clamp-2 hover:text-blue-700">
            {title || t('common.empty')}
          </Link>
        </h3>
        {model.summary && (
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{model.summary}</p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          {[model.manufacturer, model.modelName].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <span className="text-xs text-slate-500">{model.category || '—'}</span>
          <Link
            to={archivePath(model.archiveItemId)}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
          >
            {t('home.exploreArchives')} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
