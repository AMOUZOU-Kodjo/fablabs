import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resetPassword } from '../../api/auth.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { AuthCard } from './AuthCard.jsx';
import { authErrorMessage } from './authErrors.js';
import { resetPasswordSchema, validationErrors } from './authSchemas.js';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({
    token: searchParams.get('token') || '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const mutation = useMutation({ mutationFn: resetPassword });

  useDocumentMeta(t('auth.resetPassword.title'), t('auth.resetPassword.description'));

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = resetPasswordSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    mutation.mutate(
      { token: result.data.token, newPassword: result.data.newPassword },
      { onSuccess: () => setDone(true) },
    );
  }

  return (
    <AuthCard
      title={t('auth.resetPassword.title')}
      description={t('auth.resetPassword.description')}
      footer={
        <Link to={ROUTES.forgotPassword} className="underline">
          {t('auth.resetPassword.forgot')}
        </Link>
      }
    >
      {done ? (
        <Alert tone="success" title={t('auth.resetPassword.successTitle')}>
          <p>{t('auth.resetPassword.success')}</p>
          <Link className="mt-2 block underline" to={ROUTES.login}>
            {t('auth.resetPassword.login')}
          </Link>
        </Alert>
      ) : (
        <>
          {mutation.isError && (
            <Alert tone="danger" title={t('auth.errors.title')} className="mb-4">
              {authErrorMessage(t, mutation.error)}
            </Alert>
          )}
          <form onSubmit={handleSubmit} noValidate aria-busy={mutation.isPending}>
            <Field label={t('auth.resetPassword.token')} htmlFor="token" error={errors.token}>
              <Input
                id="token"
                name="token"
                value={values.token}
                onChange={handleChange}
                invalid={Boolean(errors.token)}
              />
            </Field>
            <div className="mt-4 space-y-4">
              <Field
                label={t('auth.resetPassword.newPassword')}
                htmlFor="newPassword"
                error={errors.newPassword}
              >
                <Input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  value={values.newPassword}
                  onChange={handleChange}
                  invalid={Boolean(errors.newPassword)}
                />
              </Field>
              <Field
                label={t('auth.resetPassword.confirmPassword')}
                htmlFor="confirmPassword"
                error={errors.confirmPassword}
              >
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={values.confirmPassword}
                  onChange={handleChange}
                  invalid={Boolean(errors.confirmPassword)}
                />
              </Field>
              <Button type="submit" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending
                  ? t('auth.resetPassword.submitting')
                  : t('auth.resetPassword.submit')}
              </Button>
            </div>
          </form>
        </>
      )}
    </AuthCard>
  );
}
