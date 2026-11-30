import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../api/client.js';
import { deleteSubmission } from '../../api/submissions.js';
import { Alert, Button, Modal } from '../common/index.js';
import { useToast } from '../../hooks/useToast.js';

export function DeleteWithdrawnContributionButton({ submissionId }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);

  const mutation = useMutation({
    mutationFn: () => deleteSubmission(submissionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['archives'] });
      setOpen(false);
      setError(null);
      show(t('contributions.deleted'));
    },
    onError: (e) => setError(e instanceof ApiError ? e : new ApiError({ status: 0, code: e?.code || 'INTERNAL_ERROR', message: e?.message })),
  });

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>{t('contributions.delete')}</Button>
      <Modal
        open={open}
        title={t('contributions.deleteTitle')}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? t('common.loading') : t('contributions.deleteConfirm')}
            </Button>
          </>
        }
      >
        <p>{t('contributions.deleteHelp')}</p>
        {error && <Alert className="mt-3" tone="danger">{error.message || t('common.error')}</Alert>}
      </Modal>
    </>
  );
}
