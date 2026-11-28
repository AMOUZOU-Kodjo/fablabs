import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { ROUTES } from '../../constants/routes.js';

export function ForbiddenPage() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl py-16 text-center">
      <p className="text-sm font-semibold text-red-700">403</p>
      <h1 className="mt-2 text-3xl font-semibold">{t('errors.forbidden.title')}</h1>
      <p className="mt-3 text-slate-600">{t('errors.forbidden.message')}</p>
      <div className="mt-6">
        <Link to={ROUTES.home}>
          <Button>Retour à l’accueil</Button>
        </Link>
      </div>
    </section>
  );
}
