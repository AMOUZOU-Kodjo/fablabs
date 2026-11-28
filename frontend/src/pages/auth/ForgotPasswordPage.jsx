import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { forgotPassword } from '../../api/auth.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { AuthCard } from './AuthCard.jsx';
import { authErrorMessage } from './authErrors.js';
import { forgotPasswordSchema, validationErrors } from './authSchemas.js';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [devToken, setDevToken] = useState('');
  const mutation = useMutation({ mutationFn: forgotPassword });

  useDocumentMeta(t('auth.forgotPassword.title'), t('auth.forgotPassword.description'));

  function handleSubmit(event) {
    event.preventDefault();
    const result = forgotPasswordSchema.safeParse({ email });
    if (!result.success) {
      setError(validationErrors(result, t).email);
      return;
    }
    setError(null);
    mutation.mutate(result.data, {
      onSuccess: (data) => {
        setDevToken(data.devToken || '');
        setDone(true);
      },
    });
  }

  return (
    <AuthCard
      title={t('auth.forgotPassword.title')}
      description={t('auth.forgotPassword.description')}
      footer={
        <Link to={ROUTES.login} className="underline">
          {t('auth.forgotPassword.login')}
        </Link>
      }
    >
      {done ? (
        <Alert tone="success" title={t('auth.forgotPassword.successTitle')}>
          <p>{t('auth.forgotPassword.success')}</p>
          {devToken && (
            <Link className="mt-2 block underline" to={`${ROUTES.resetPassword}?token=${devToken}`}>
              {t('auth.forgotPassword.devReset')}
            </Link>
          )}
        </Alert>
      ) : (
        <>
          {mutation.isError && (
            <Alert tone="danger" title={t('auth.errors.title')} className="mb-4">
              {authErrorMessage(t, mutation.error)}
            </Alert>
          )}
          <form onSubmit={handleSubmit} noValidate aria-busy={mutation.isPending}>
            <Field label={t('auth.forgotPassword.email')} htmlFor="email" error={error}>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError(null);
                }}
                invalid={Boolean(error)}
              />
            </Field>
            <Button type="submit" className="mt-4 w-full" disabled={mutation.isPending}>
              {mutation.isPending
                ? t('auth.forgotPassword.submitting')
                : t('auth.forgotPassword.submit')}
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
