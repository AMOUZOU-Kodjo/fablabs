import { getAppLanguage } from '../i18n/index.js';

export function currentLang() {
  return getAppLanguage();
}

export function formatDate(value, lang = currentLang(), options = { dateStyle: 'medium' }) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(lang, { timeZone: 'Africa/Lome', ...options }).format(date);
}

export function formatDateTime(value, lang = currentLang()) {
  return formatDate(value, lang, { dateStyle: 'medium', timeStyle: 'short' });
}
