import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from './useSession.js';
import { patchMeLang } from '../api/me.js';
import { DEFAULT_LANG, SUPPORTED_LANGS } from '../constants/config.js';
import i18n, { setAppLanguage } from '../i18n/index.js';

function updateMeCache(current, preferredLang) {
  if (!current) return current;
  if (current.data !== undefined) {
    return { ...current, data: { ...current.data, preferredLang } };
  }
  return { ...current, preferredLang };
}

export function usePreferredLanguage(fallbackLang) {
  const { status, user } = useAuth();
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: patchMeLang,
    onSuccess: ({ preferredLang }) => {
      if (!SUPPORTED_LANGS.includes(preferredLang)) return;
      setAppLanguage(preferredLang);
      queryClient.setQueryData(['me'], (current) => updateMeCache(current, preferredLang));
      queryClient.setQueryData(['auth', 'session'], (current) =>
        current ? { ...current, user: { ...current.user, preferredLang } } : current,
      );
    },
  });

  function changeLanguage(lang) {
    if (!SUPPORTED_LANGS.includes(lang)) return;
    const previous = i18n.language?.slice(0, 2) || DEFAULT_LANG;
    setAppLanguage(lang);
    if (status === 'authenticated') {
      mutation.mutate(lang, { onError: () => setAppLanguage(previous) });
    }
  }

  const preferredLang = SUPPORTED_LANGS.includes(fallbackLang)
    ? fallbackLang
    : SUPPORTED_LANGS.includes(user?.preferredLang)
      ? user.preferredLang
      : i18n.language?.slice(0, 2) || DEFAULT_LANG;

  return {
    preferredLang,
    changeLanguage,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    error: mutation.error,
  };
}
