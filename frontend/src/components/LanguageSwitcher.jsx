import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGS } from '../constants/config.js';
import i18n, { setAppLanguage } from '../i18n/index.js';

export function LanguageSwitcher() {
  const { t } = useTranslation();

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span>{t('language.label')}</span>
      <select
        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
        value={i18n.language?.slice(0, 2) || 'fr'}
        onChange={(event) => setAppLanguage(event.target.value)}
        aria-label={t('language.label')}
      >
        {SUPPORTED_LANGS.map((lang) => (
          <option key={lang} value={lang}>
            {t(`language.${lang}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
