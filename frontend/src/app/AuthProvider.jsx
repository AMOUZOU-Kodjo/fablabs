import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clearCsrfToken, getSession, logout, rememberCsrfToken } from '../api/auth.js';
import { AuthContext } from './AuthContext.js';

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [sessionExpired, setSessionExpired] = useState(false);
  const sessionQuery = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: getSession,
    retry: false,
    staleTime: Infinity,
  });
  const lastStatus = useRef('loading');

  useEffect(() => {
    if (sessionQuery.data) rememberCsrfToken(sessionQuery.data);
  }, [sessionQuery.data]);

  const status = sessionQuery.isPending
    ? 'loading'
    : sessionQuery.data?.authenticated
      ? 'authenticated'
      : 'unauthenticated';

  useEffect(() => {
    lastStatus.current = status;
  }, [status]);

  useEffect(() => {
    const onUnauthenticated = () => {
      if (lastStatus.current === 'authenticated') setSessionExpired(true);
      queryClient.setQueryData(['auth', 'session'], null);
    };
    window.addEventListener('api:unauthenticated', onUnauthenticated);
    return () => window.removeEventListener('api:unauthenticated', onUnauthenticated);
  }, [queryClient]);

  const value = useMemo(
    () => ({
      session: sessionQuery.data || null,
      status,
      error: sessionQuery.error || null,
      isLoading: sessionQuery.isPending,
      refresh: () => sessionQuery.refetch(),
      clear: () => {
        clearCsrfToken();
        queryClient.clear();
      },
      setSession: (session) => {
        void queryClient.cancelQueries({ queryKey: ['auth', 'session'] });
        queryClient.setQueryData(['auth', 'session'], session);
        rememberCsrfToken(session);
      },
      logout: async () => {
        void queryClient.cancelQueries({ queryKey: ['auth', 'session'] });
        try {
          await logout();
        } finally {
          clearCsrfToken();
          queryClient.clear();
          queryClient.setQueryData(['auth', 'session'], null);
        }
      },
      sessionExpired,
      openSessionExpired: () => setSessionExpired(true),
      closeSessionExpired: () => setSessionExpired(false),
    }),
    [sessionQuery, status, queryClient, sessionExpired],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
