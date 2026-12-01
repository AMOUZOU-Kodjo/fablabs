import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getMyOrganizations } from '../../api/me.js';
import { Badge } from '../../components/common/Badge.jsx';
import { QueryState } from '../../components/public/QueryState.jsx';
import { Button } from '../../components/common/Button.jsx';
import {
  organizationEditPath,
  organizationNewPath,
  organizationPath,
  ROUTES,
} from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';

export function MyOrganizationsPage() {
  const { t } = useTranslation();
  const query = useQuery({
    queryKey: ['me', 'organizations'],
    queryFn: ({ signal }) => getMyOrganizations({ signal }),
    staleTime: 30_000,
  });

  useDocumentMeta(t('myOrganizations.title'), t('myOrganizations.description'));

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t('myOrganizations.title')}</h1>
          <p className="mt-1 text-sm text-slate-600">{t('myOrganizations.description')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link className="text-sm underline" to={ROUTES.organizations}>
            {t('nav.organizations')}
          </Link>
          <Link to={organizationNewPath()}>
            <Button>{t('myOrganizations.create')}</Button>
          </Link>
        </div>
      </header>

      <QueryState query={query} emptyText={t('myOrganizations.empty')} skeletonCount={2}>
        {(organizations) => (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {organizations.map((organization) => (
              <li
                key={organization.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <Link className="font-medium underline" to={organization.isPublished ? organizationPath(organization.id) : organizationEditPath(organization.id)}>
                    {organization.name}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">
                    {t('myOrganizations.role')}: {organization.membershipRole}
                    {organization.isRepresentative
                      ? ` · ${t('myOrganizations.representative')}`
                      : ''}
                  </p>
                </div>
                {['owner', 'staff', 'representative'].includes(organization.membershipRole) && (
                  <Link className="text-sm underline" to={organizationEditPath(organization.id)}>
                    {t('myOrganizations.edit')}
                  </Link>
                )}
                <Badge
                  tone={organization.verificationStatus === 'verified' ? 'success' : 'neutral'}
                >
                  {t('myOrganizations.verificationStatus')}: {organization.verificationStatus}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}
