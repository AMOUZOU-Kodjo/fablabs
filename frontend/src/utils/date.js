import { DEFAULT_LANG } from '../constants/config.js';

export function currentLang() {
  const stored = localStorage.getItem('lang');
  return ['fr', 'en'].includes(stored) ? stored : DEFAULT_LANG;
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
