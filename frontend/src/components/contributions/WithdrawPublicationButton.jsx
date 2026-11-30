import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client.js';
import { withdrawSubmission } from '../../api/submissions.js';
import { Alert, Button, Field, Modal } from '../common/index.js';
import { useToast } from '../../hooks/useToast.js';

export function WithdrawPublicationButton({ submissionId }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);

  const mutation = useMutation({
    mutationFn: () => withdrawSubmission(submissionId, { reason: reason.trim() || undefined }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['archives'] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      setOpen(false);
      setReason('');
      setError(null);
      show(t('contributions.withdrawn'));
    },
    onError: (e) => setError(e instanceof ApiError ? e : new ApiError({ status: 0, code: e?.code || 'INTERNAL_ERROR', message: e?.message })),
  });

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>{t('contributions.withdraw')}</Button>
      <Modal
        open={open}
        title={t('contributions.withdrawTitle')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? t('common.loading') : t('contributions.withdrawConfirm')}
            </Button>
          </>
        }
      >
        <p>{t('contributions.withdrawHelp')}</p>
        {error && <Alert className="mt-3" tone="danger">{error.message || t('common.error')}</Alert>}
        <Field label={t('contributions.withdrawReason')} htmlFor="withdrawReason">
          <textarea
            id="withdrawReason"
            className="w-full rounded-md border border-slate-300 px-3 py-2"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}
