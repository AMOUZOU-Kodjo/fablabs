import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { safeNextPath } from '../../utils/nextPath.js';
import { AuthCard } from './AuthCard.jsx';

export function SessionExpiredPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const next = safeNextPath(location.state?.from, ROUTES.home);
  const title = t('errors.sessionExpired.title');

  useDocumentMeta(title, t('errors.sessionExpired.message'));

  return (
    <AuthCard
      title={title}
      description={t('errors.sessionExpired.message')}
      footer={
        <Link to={ROUTES.home} className="underline">
          {t('nav.home')}
        </Link>
      }
    >
      <Link
        to={ROUTES.login}
        replace
        state={{ from: next }}
        className="block rounded-md bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-blue-500"
      >
        {t('errors.sessionExpired.action')}
      </Link>
    </AuthCard>
  );
}
