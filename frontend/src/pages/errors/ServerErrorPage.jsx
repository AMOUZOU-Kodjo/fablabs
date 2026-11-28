import { useTranslation } from 'react-i18next';
import { Alert } from '../../components/common/Alert.jsx';

export function ServerErrorPage() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-xl py-16">
      <Alert tone="danger" title={t('errors.server.title')}>
        {t('errors.server.message')}
      </Alert>
    </section>
  );
}
