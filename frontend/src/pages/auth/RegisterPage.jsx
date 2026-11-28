import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { registerUser } from '../../api/auth.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { currentLang } from '../../utils/date.js';
import { AuthCard } from './AuthCard.jsx';
import { authErrorMessage } from './authErrors.js';
import { registerSchema, validationErrors } from './authSchemas.js';

const SELECT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500';

export function RegisterPage() {
  const { t } = useTranslation();
  const [values, setValues] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
    lang: currentLang(),
  });
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const [devToken, setDevToken] = useState('');
  const mutation = useMutation({ mutationFn: registerUser });

  useDocumentMeta(t('auth.register.title'), t('auth.register.description'));

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = registerSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    mutation.mutate(
      {
        displayName: result.data.displayName,
        email: result.data.email,
        password: result.data.password,
        lang: result.data.lang,
      },
      {
        onSuccess: (data) => {
          setDevToken(data.devVerificationToken || '');
          setDone(true);
        },
      },
    );
  }

  return (
    <AuthCard
      title={t('auth.register.title')}
      description={t('auth.register.description')}
      footer={
        <span>
          {t('auth.register.hasAccount')}{' '}
          <Link to={ROUTES.login} className="underline">
            {t('auth.register.login')}
          </Link>
        </span>
      }
    >
      {done ? (
        <Alert tone="success" title={t('auth.register.successTitle')}>
          <p>{t('auth.register.success')}</p>
          {devToken && (
            <Link
              className="mt-2 block underline"
              to={`${ROUTES.verifyEmail}?token=${devToken}&email=${encodeURIComponent(values.email)}`}
            >
              {t('auth.register.devVerification')}
            </Link>
          )}
          <Link className="mt-2 block underline" to={ROUTES.login}>
            {t('auth.register.login')}
          </Link>
        </Alert>
      ) : (
        <>
          {mutation.isError && (
            <Alert tone="danger" title={t('auth.errors.title')} className="mb-4">
              {authErrorMessage(t, mutation.error)}
            </Alert>
          )}
          <form
            className="space-y-4"
            onSubmit={handleSubmit}
            noValidate
            aria-busy={mutation.isPending}
          >
            <Field
              label={t('auth.register.displayName')}
              htmlFor="displayName"
              error={errors.displayName}
            >
              <Input
                id="displayName"
                name="displayName"
                autoComplete="name"
                value={values.displayName}
                onChange={handleChange}
                invalid={Boolean(errors.displayName)}
              />
            </Field>
            <Field label={t('auth.register.email')} htmlFor="email" error={errors.email}>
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
            <Field label={t('auth.register.password')} htmlFor="password" error={errors.password}>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                invalid={Boolean(errors.password)}
              />
            </Field>
            <Field
              label={t('auth.register.confirmPassword')}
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
            <Field label={t('language.label')} htmlFor="lang">
              <select
                id="lang"
                name="lang"
                className={SELECT_CLASS}
                value={values.lang}
                onChange={handleChange}
              >
                <option value="fr">{t('language.fr')}</option>
                <option value="en">{t('language.en')}</option>
              </select>
            </Field>
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? t('auth.register.submitting') : t('auth.register.submit')}
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
