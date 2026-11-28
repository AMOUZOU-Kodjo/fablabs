import { Navigate } from 'react-router-dom';
import { Spinner } from '../components/common/Spinner.jsx';
import { ROUTES } from '../constants/routes.js';
import { usePermission } from '../hooks/usePermission.js';
import { useAuth } from '../hooks/useSession.js';

export function RequirePermission({ code, context, children }) {
  const { status } = useAuth();
  const allowed = usePermission(code, context);

  if (status === 'loading') return <Spinner />;
  if (status !== 'authenticated') return <Navigate to={ROUTES.login} replace />;
  if (!allowed) return <Navigate to={ROUTES.forbidden} replace />;
  return children;
}
