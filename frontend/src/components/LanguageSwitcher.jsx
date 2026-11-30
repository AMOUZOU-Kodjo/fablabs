import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGS } from '../constants/config.js';
import { usePreferredLanguage } from '../hooks/usePreferredLanguage.js';

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { preferredLang, changeLanguage, isPending } = usePreferredLanguage();

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <span>{t('language.label')}</span>
      <select
        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm"
        value={preferredLang}
        disabled={isPending}
        onChange={(event) => changeLanguage(event.target.value)}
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
