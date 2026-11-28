import { useTranslation } from 'react-i18next';
import { Button } from './Button.jsx';

export function Pagination({ page = 1, pageSize = 25, total = 0, onPageChange }) {
  const { t } = useTranslation();
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;
  return (
    <nav className="flex items-center justify-between gap-4 py-4" aria-label={t('common.page')}>
      <p className="text-sm text-slate-600">
        {t('common.page')} {page} {t('common.of')} {totalPages}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          {t('common.previous')}
        </Button>
        <Button
          variant="secondary"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          {t('common.next')}
        </Button>
      </div>
    </nav>
  );
}
