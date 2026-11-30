import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Badge } from '../common/Badge.jsx';
import { organizationPath } from '../../constants/routes.js';
import { mediaUrl } from '../../utils/media.js';

export function OrganizationCard({ organization }) {
  const { t } = useTranslation();
  const tone = organization.verificationStatus === 'verified' ? 'success' : 'neutral';
  return (
    <article className="flex gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      {organization.logoUrl ? (
        <img
          src={mediaUrl(organization.logoUrl)}
          alt=""
          loading="lazy"
          className="h-16 w-16 shrink-0 rounded-md object-contain"
        />
      ) : (
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-slate-100 text-lg font-semibold text-slate-500"
          aria-hidden="true"
        >
          {(organization.name || '?').slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h3 className="truncate font-semibold text-slate-950">
          <Link to={organizationPath(organization.id)} className="hover:underline">
            {organization.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {[organization.region?.name, organization.orgType?.replaceAll('_', ' ')]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mt-2">
          <Badge tone={tone}>
            {organization.verificationStatus === 'verified'
              ? t('organizations.verified')
              : organization.verificationStatus === 'pending'
                ? t('organizations.pending')
                : t('organizations.unverified')}
          </Badge>
        </div>
      </div>
    </article>
  );
}
