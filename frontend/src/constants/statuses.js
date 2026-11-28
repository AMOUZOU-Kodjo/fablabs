export const ARCHIVE_STATUSES = {
  draft: { fr: 'Brouillon', en: 'Draft', tone: 'neutral' },
  submitted: { fr: 'Soumis', en: 'Submitted', tone: 'info' },
  in_review: { fr: 'En cours de revue', en: 'In review', tone: 'info' },
  corrections_requested: {
    fr: 'Corrections demandées',
    en: 'Corrections requested',
    tone: 'warning',
  },
  approved: { fr: 'Approuvé', en: 'Approved', tone: 'success' },
  published: { fr: 'Publié', en: 'Published', tone: 'success' },
  suspended: { fr: 'Suspendu', en: 'Suspended', tone: 'warning' },
  archived: { fr: 'Archivé', en: 'Archived', tone: 'neutral' },
  rejected: { fr: 'Refusé', en: 'Rejected', tone: 'danger' },
};

export function statusLabel(status, lang = 'fr') {
  return ARCHIVE_STATUSES[status]?.[lang] || status;
}

export function statusTone(status) {
  return ARCHIVE_STATUSES[status]?.tone || 'neutral';
}
