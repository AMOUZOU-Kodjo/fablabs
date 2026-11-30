import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LANG, SUPPORTED_LANGS } from '../constants/config.js';
import en from './locales/en.json';
import fr from './locales/fr.json';

export function getAppLanguage() {
  const stored = localStorage.getItem('lang');
  if (SUPPORTED_LANGS.includes(stored)) return stored;
  const browserLang = navigator.language?.slice(0, 2);
  return SUPPORTED_LANGS.includes(browserLang) ? browserLang : DEFAULT_LANG;
}

function initialLang() {
  return getAppLanguage();
}

i18next.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: initialLang(),
  fallbackLng: DEFAULT_LANG,
  interpolation: { escapeValue: false },
  returnNull: false,
});

document.documentElement.lang = i18next.language;

export function setAppLanguage(lang) {
  if (!SUPPORTED_LANGS.includes(lang)) return;
  localStorage.setItem('lang', lang);
  document.documentElement.lang = lang;
  i18next.changeLanguage(lang);
}

export default i18next;
