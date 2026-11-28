import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button, Modal } from '../components/common/index.js';
import { ROUTES } from '../constants/routes.js';
import { useAuth } from '../hooks/useSession.js';
import { safeNextPath } from '../utils/nextPath.js';

export function SessionExpiredModal() {
  const { sessionExpired, closeSessionExpired, clear } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const next = safeNextPath(`${location.pathname}${location.search}`, ROUTES.home);

  const onConfirm = () => {
    clear();
    closeSessionExpired();
    navigate(ROUTES.login, { replace: true, state: { from: next } });
  };

  return (
    <Modal
      open={sessionExpired}
      title={t('errors.sessionExpired.title')}
      onClose={onConfirm}
      footer={<Button onClick={onConfirm}>{t('errors.sessionExpired.action')}</Button>}
    >
      <p>{t('errors.sessionExpired.message')}</p>
    </Modal>
  );
}
