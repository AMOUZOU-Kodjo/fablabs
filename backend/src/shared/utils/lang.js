export const SUPPORTED_LANGS = ['fr', 'en'];

export function normalizeLang(value) {
  const candidates = String(value || '')
    .split(',')
    .map((part) => part.split(';')[0].trim().toLowerCase());
  for (const candidate of candidates) {
    const base = candidate.split('-')[0];
    if (SUPPORTED_LANGS.includes(base)) return base;
  }
  return null;
}

export function pickLang(requestedLang, acceptLanguage) {
  const lang = normalizeLang(requestedLang) || normalizeLang(acceptLanguage) || 'fr';
  return { lang, resolvedLang: lang, translationFallback: false };
}
