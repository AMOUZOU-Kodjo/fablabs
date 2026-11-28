import { useEffect } from 'react';
import i18n from '../i18n/index.js';

export function useDocumentMeta(title, description) {
  useEffect(() => {
    document.title = title ? `${title} — ${i18n.t('app.name')}` : i18n.t('app.name');
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', description || '');
  }, [title, description]);
}
