import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resendVerification, verifyEmail } from '../../api/auth.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { AuthCard } from './AuthCard.jsx';
import { authErrorMessage } from './authErrors.js';
import { forgotPasswordSchema, validationErrors, verifyEmailSchema } from './authSchemas.js';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get('token') || '';
  const codeFromUrl = searchParams.get('code') || '';
  const emailFromUrl = searchParams.get('email') || '';
  const [mode, setMode] = useState('verify');
  const [values, setValues] = useState({ code: codeFromUrl, email: emailFromUrl, token: tokenFromUrl });
  const [errors, setErrors] = useState({});
  const [verified, setVerified] = useState(false);
  const [resent, setResent] = useState(false);
  const [devToken, setDevToken] = useState('');
  const started = useRef(false);
  const {
    mutate: verify,
    isPending: verifying,
    isError: verifyFailed,
    error: verifyError,
  } = useMutation({ mutationFn: verifyEmail, onSuccess: () => setVerified(true) });
  const {
    mutate: resend,
    isPending: resending,
    isError: resendFailed,
    error: resendError,
  } = useMutation({
    mutationFn: resendVerification,
    onSuccess: (data) => {
      setDevToken(data.devToken || data.devVerificationToken || '');
      setResent(true);
    },
  });

  useDocumentMeta(t('auth.verifyEmail.title'), t('auth.verifyEmail.description'));

  useEffect(() => {
    if (mode !== 'verify' || started.current) return;
    if (tokenFromUrl) {
      started.current = true;
      verify({ token: tokenFromUrl });
      return;
    }
    if (codeFromUrl && emailFromUrl) {
      started.current = true;
      verify({ email: emailFromUrl, code: codeFromUrl });
    }
  }, [mode, tokenFromUrl, codeFromUrl, emailFromUrl, verify]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setErrors({});
  }

  function handleVerifySubmit(event) {
    event.preventDefault();
    const result = verifyEmailSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    verify(result.data);
  }

  function handleResendSubmit(event) {
    event.preventDefault();
    const result = forgotPasswordSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    resend({ email: result.data.email });
  }

  return (
    <AuthCard
      title={t('auth.verifyEmail.title')}
      description={t('auth.verifyEmail.description')}
      footer={
        <Link to={ROUTES.login} className="underline">
          {t('auth.verifyEmail.login')}
        </Link>
      }
    >
      {verified ? (
        <Alert tone="success" title={t('auth.verifyEmail.successTitle')}>
          {t('auth.verifyEmail.success')}
        </Alert>
      ) : mode === 'verify' ? (
        <>
          {verifyFailed && (
            <Alert tone="danger" title={t('auth.errors.title')} className="mb-4">
              {authErrorMessage(t, verifyError)}
            </Alert>
          )}
          <form onSubmit={handleVerifySubmit} noValidate aria-busy={verifying}>
            <Field label={t('auth.verifyEmail.token')} htmlFor="token" error={errors.token || errors.code}>
              <Input
                id="token"
                name="token"
                value={values.token || values.code}
                onChange={(event) => {
                  const value = event.target.value;
                  setValues((current) => ({ ...current, token: value, code: /^\d{6}$/.test(value.trim()) ? value.trim() : current.code }));
                  setErrors((current) => ({ ...current, token: undefined, code: undefined }));
                }}
                invalid={Boolean(errors.token || errors.code)}
              />
            </Field>
            <Field label={t('auth.verifyEmail.email')} htmlFor="email" error={errors.email}>
              <Input
                id="email"
                name="email"
                type="email"
                value={values.email}
                onChange={handleChange}
                invalid={Boolean(errors.email)}
              />
            </Field>
            <div className="mt-4 space-y-3">
              <Button type="submit" className="w-full" disabled={verifying}>
                {verifying ? t('auth.verifyEmail.submitting') : t('auth.verifyEmail.submit')}
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => switchMode('resend')}
              >
                {t('auth.verifyEmail.useResend')}
              </Button>
            </div>
          </form>
        </>
      ) : (
        <>
          <h2 className="text-lg font-semibold text-slate-900">
            {t('auth.verifyEmail.resendTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{t('auth.verifyEmail.resendDescription')}</p>
          {resent && (
            <Alert tone="success" title={t('auth.verifyEmail.successTitle')} className="mt-4">
              <p>{t('auth.verifyEmail.resendSuccess')}</p>
              {devToken && (
                <Link
                  className="mt-2 block underline"
                  to={`${ROUTES.verifyEmail}?token=${encodeURIComponent(devToken)}${values.email ? `&email=${encodeURIComponent(values.email)}` : ''}`}
                >
                  {t('auth.verifyEmail.devResend')}
                </Link>
              )}
            </Alert>
          )}
          {resendFailed && (
            <Alert tone="danger" title={t('auth.errors.title')} className="mt-4">
              {authErrorMessage(t, resendError)}
            </Alert>
          )}
          <form
            className="mt-4 space-y-4"
            onSubmit={handleResendSubmit}
            noValidate
            aria-busy={resending}
          >
            <Field label={t('auth.verifyEmail.email')} htmlFor="email" error={errors.email}>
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
            <Button type="submit" className="w-full" disabled={resending}>
              {resending ? t('auth.verifyEmail.resending') : t('auth.verifyEmail.resend')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => switchMode('verify')}
            >
              {t('auth.verifyEmail.submit')}
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
