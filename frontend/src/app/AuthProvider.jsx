import { useQuery, useQueryClient } from '@tanstack/react-query';
import { flushSync } from 'react-dom';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clearCsrfToken, getSession, logout, rememberCsrfToken } from '../api/auth.js';
import { SUPPORTED_LANGS } from '../constants/config.js';
import { setAppLanguage } from '../i18n/index.js';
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
  const [session, setSessionState] = useState(sessionQuery.data || null);
  const lastStatus = useRef('loading');
  const languageSynced = useRef(false);

  useEffect(() => {
    if (!sessionQuery.isPending) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSessionState(sessionQuery.data || null);
    }
  }, [sessionQuery.data, sessionQuery.isPending]);

  useEffect(() => {
    if (session) rememberCsrfToken(session);
  }, [session]);

  useEffect(() => {
    if (!session?.authenticated) {
      languageSynced.current = false;
      return;
    }
    if (languageSynced.current) return;
    const lang = session?.user?.preferredLang;
    if (!SUPPORTED_LANGS.includes(lang)) return;
    setAppLanguage(lang);
    languageSynced.current = true;
  }, [session]);

  const status = sessionQuery.isPending
    ? 'loading'
    : session?.authenticated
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
      session,
      status,
      error: sessionQuery.error || null,
      isLoading: sessionQuery.isPending,
      refresh: () => sessionQuery.refetch(),
      clear: () => {
        clearCsrfToken();
        queryClient.clear();
      },
      setSession: (session) => {
        flushSync(() => {
          void queryClient.cancelQueries({ queryKey: ['auth', 'session'] });
          queryClient.setQueryData(['auth', 'session'], session);
          rememberCsrfToken(session);
        });
      },
      logout: async () => {
        void queryClient.cancelQueries({ queryKey: ['auth', 'session'] });
        try {
          await logout();
        } finally {
          flushSync(() => {
            clearCsrfToken();
            queryClient.clear();
            queryClient.setQueryData(['auth', 'session'], null);
          });
        }
      },
      sessionExpired,
      openSessionExpired: () => setSessionExpired(true),
      closeSessionExpired: () => setSessionExpired(false),
    }),
    [session, sessionQuery, status, queryClient, sessionExpired],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
