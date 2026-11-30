import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { login, rememberCsrfToken } from '../../api/auth.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES } from '../../constants/routes.js';
import { useAuth } from '../../hooks/useSession.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { safeNextPath } from '../../utils/nextPath.js';
import { AuthCard } from './AuthCard.jsx';
import { authErrorMessage } from './authErrors.js';
import { loginSchema, validationErrors } from './authSchemas.js';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const next = safeNextPath(location.state?.from, ROUTES.dashboard);
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const mutation = useMutation({ mutationFn: login });

  useDocumentMeta(t('auth.login.title'), t('auth.login.description'));

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = loginSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    mutation.mutate(result.data, {
      onSuccess: async (session) => {
        rememberCsrfToken(session);
        await setSession(session);
        navigate(next, { replace: true });
      },
    });
  }

  return (
    <AuthCard
      title={t('auth.login.title')}
      description={t('auth.login.description')}
      footer={
        <span>
          {t('auth.login.noAccount')}{' '}
          <Link to={ROUTES.register} className="underline">
            {t('auth.login.register')}
          </Link>
        </span>
      }
    >
      {mutation.isError && (
        <Alert tone="danger" title={t('auth.errors.title')} className="mb-4">
          {authErrorMessage(t, mutation.error)}
          {mutation.error?.code === 'AUTH_EMAIL_NOT_VERIFIED' && (
            <Link
              className="mt-2 block underline"
              to={`${ROUTES.verifyEmail}?email=${encodeURIComponent(values.email)}`}
            >
              {t('auth.login.resendVerification')}
            </Link>
          )}
        </Alert>
      )}
      <form className="space-y-4" onSubmit={handleSubmit} noValidate aria-busy={mutation.isPending}>
        <Field label={t('auth.login.email')} htmlFor="email" error={errors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            invalid={Boolean(errors.email)}
          />
        </Field>
        <Field label={t('auth.login.password')} htmlFor="password" error={errors.password}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            invalid={Boolean(errors.password)}
          />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <Link to={ROUTES.forgotPassword} className="underline">
            {t('auth.login.forgotPassword')}
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? t('auth.login.submitting') : t('auth.login.submit')}
        </Button>
      </form>
    </AuthCard>
  );
}
