import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '../../components/common/Alert.jsx';
import { ROUTES } from '../../constants/routes.js';
import { useAuth } from '../../hooks/useSession.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';

export function DashboardPage() {
  const { t } = useTranslation();
  const { session } = useAuth();

  useDocumentMeta(t('member.title'), t('member.description'));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{t('member.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {t('member.description')} {session?.user?.displayName || ''}
        </p>
      </header>

      {session && !session.user?.emailVerified && (
        <Alert tone="warning" title={t('member.verifyEmail')}>
          <Link className="underline" to={ROUTES.verifyEmail}>
            {t('member.verifyAction')}
          </Link>
        </Alert>
      )}

      <section aria-labelledby="member-shortcuts">
        <h2 id="member-shortcuts" className="text-lg font-semibold">
          {t('member.shortcuts')}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Link
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400"
            to={ROUTES.profile}
          >
            {t('member.profile')}
          </Link>
          <Link
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400"
            to={ROUTES.contributions}
          >
            {t('member.contributions')}
          </Link>
          <Link
            className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-400"
            to={ROUTES.submit}
          >
            {t('member.submit')}
          </Link>
        </div>
      </section>
    </div>
  );
}
