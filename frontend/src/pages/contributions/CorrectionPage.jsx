import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { submitCorrection } from '../../api/submissions.js';
import { Alert, Button, Field, Input } from '../../components/common/index.js';
import { ROUTES, submissionPath } from '../../constants/routes.js';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.js';
import { authErrorMessage } from '../auth/authErrors.js';
import { validationErrors } from '../auth/authSchemas.js';

const correctionSchema = z.object({
  changeSummary: z
    .string()
    .trim()
    .min(1, 'corrections.validation.summaryRequired')
    .max(2000, 'corrections.validation.summaryMax'),
  isMajorChange: z.boolean(),
});

export function CorrectionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [values, setValues] = useState({ changeSummary: '', isMajorChange: false });
  const [errors, setErrors] = useState({});
  const mutation = useMutation({
    mutationFn: (payload) => submitCorrection(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['submissions'] });
      navigate(submissionPath(id), { replace: true });
    },
  });

  useDocumentMeta(t('corrections.title'), t('corrections.description'));

  function handleChange(event) {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = correctionSchema.safeParse(values);
    if (!result.success) {
      setErrors(validationErrors(result, t));
      return;
    }
    setErrors({});
    mutation.mutate(result.data);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link className="text-sm underline" to={submissionPath(id)}>
        {t('contributions.back')}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold">{t('corrections.title')}</h1>
        <p className="mt-1 text-sm text-slate-600">{t('corrections.description')}</p>
      </header>

      {mutation.isError && (
        <Alert tone="danger" title={t('auth.errors.title')}>
          {authErrorMessage(t, mutation.error, 'common.error')}
        </Alert>
      )}

      <form
        className="space-y-5 rounded-lg border border-slate-200 bg-white p-5"
        onSubmit={handleSubmit}
        noValidate
        aria-busy={mutation.isPending}
      >
        <Field
          label={t('corrections.changeSummary')}
          htmlFor="changeSummary"
          error={errors.changeSummary}
        >
          <textarea
            id="changeSummary"
            name="changeSummary"
            rows={5}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            value={values.changeSummary}
            onChange={handleChange}
            aria-invalid={errors.changeSummary ? 'true' : undefined}
          />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <Input
            id="isMajorChange"
            name="isMajorChange"
            type="checkbox"
            className="mt-1"
            checked={values.isMajorChange}
            onChange={handleChange}
          />
          <span>
            <span className="block font-medium">{t('corrections.isMajorChange')}</span>
            <span className="block text-slate-600">{t('corrections.isMajorChangeHelp')}</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t('corrections.submitting') : t('corrections.submit')}
          </Button>
          <Link
            className="rounded-md px-3 py-2 text-sm text-slate-600 underline"
            to={ROUTES.contributions}
          >
            {t('common.cancel')}
          </Link>
        </div>
      </form>
    </div>
  );
}
