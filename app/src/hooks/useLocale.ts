import { useTranslation } from 'react-i18next';

/** Langue courante normalisée ('fr' | 'en') et locale Intl. */
export function useLocale() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('fr') ? 'fr' : 'en';
  return { lang, intlLocale: lang === 'fr' ? 'fr-FR' : 'en-GB' };
}
