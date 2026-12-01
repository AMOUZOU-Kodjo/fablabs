import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Building2 } from 'lucide-react';
import { Badge } from '../common/Badge.jsx';
import { mediaUrl } from '../../utils/media.js';
import { organizationPath } from '../../constants/routes.js';

export function OrganizationCard({ organization }) {
  const { t } = useTranslation();
  const logo = mediaUrl(organization.logoUrl);
  const tone = organization.verificationStatus === 'verified' ? 'success' : 'neutral';
  const statusLabel =
    organization.verificationStatus === 'verified'
      ? t('organizations.verified')
      : organization.verificationStatus === 'pending'
        ? t('organizations.pending')
        : t('organizations.unverified');

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-blue-900">
        {logo ? (
          <img
            src={logo}
            alt=""
            loading="lazy"
            className="h-full w-full object-contain bg-white p-6 transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-blue-200">
            <Building2 size={36} aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{organization.orgType?.replaceAll('_', ' ') || t('organizations.title')}</Badge>
          <Badge tone={tone}>{statusLabel}</Badge>
        </div>
        <h3 className="mt-3 text-base font-semibold leading-6 text-slate-950">
          <Link to={organizationPath(organization.id)} className="line-clamp-2 hover:text-blue-700">
            {organization.name || t('common.empty')}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">
          {organization.region?.name || t('organizations.description')}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4">
          <p className="text-xs leading-5 text-slate-500">{organization.region?.name || '—'}</p>
          <Link
            to={organizationPath(organization.id)}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
          >
            {t('home.exploreOrganizations')} <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}
