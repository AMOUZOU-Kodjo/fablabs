import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { BrowserRouter } from 'react-router-dom';
import i18n from '../i18n/index.js';
import { ToastProvider } from '../components/common/ToastProvider.jsx';
import { AuthProvider } from './AuthProvider.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { SessionExpiredModal } from './SessionExpiredModal.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30000 },
    mutations: { retry: false },
  },
});

export function AppProviders({ children }) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <I18nextProvider i18n={i18n}>
          <BrowserRouter>
            <AuthProvider>
              <ToastProvider>
                {children}
                <SessionExpiredModal />
              </ToastProvider>
            </AuthProvider>
          </BrowserRouter>
        </I18nextProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
