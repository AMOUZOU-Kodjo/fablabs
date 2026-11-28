import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../components/common/Spinner.jsx';
import { ROUTES } from '../constants/routes.js';
import { useAuth } from '../hooks/useSession.js';

export function RequireAuth({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Spinner />;
  if (status !== 'authenticated') {
    return (
      <Navigate
        to={ROUTES.login}
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  return children;
}
