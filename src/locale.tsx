import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import mozambique from '../shared/mozambique.json';
import { bound } from './wording';

type Language = 'en' | 'ru';
export const languageFromSearch = (search: string): Language =>
  new URLSearchParams(search).get('lang') === 'ru' ? 'ru' : 'en';
export const documentLanguage = (pathname: string, search: string): Language | 'pt' =>
  pathname.replace(/\/+$/, '') === mozambique.path &&
  new URLSearchParams(search).get('lang') === 'pt'
    ? 'pt'
    : languageFromSearch(search);

const LocaleContext = createContext({
  language: 'en' as Language,
  t: (en: string, _ru: string) => en,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  // The URL is authoritative on the server and client. Stored preferences must not
  // silently replace EN content with RU under an EN canonical URL.
  const language = languageFromSearch(location.search);
  const contentLanguage = documentLanguage(location.pathname, location.search);
  useEffect(() => {
    document.documentElement.lang = contentLanguage;
  }, [contentLanguage]);
  return (
    <LocaleContext value={{ language, t: (en, ru) => (language === 'ru' ? bound(ru) : en) }}>
      {children}
    </LocaleContext>
  );
}
export const useLocale = () => useContext(LocaleContext);
