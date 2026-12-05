import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

type Language = 'en' | 'ru';
export const languageFromSearch = (search: string): Language =>
  new URLSearchParams(search).get('lang') === 'ru' ? 'ru' : 'en';

const LocaleContext = createContext({
  language: 'en' as Language,
  t: (en: string, _ru: string) => en,
});

export function LocaleProvider({
  children,
  initialLanguage: _initialLanguage = 'en',
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const location = useLocation();
  // The URL is authoritative on the server and client. Stored preferences must not
  // silently replace EN content with RU under an EN canonical URL.
  const language = languageFromSearch(location.search);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return (
    <LocaleContext value={{ language, t: (en, ru) => (language === 'ru' ? ru : en) }}>
      {children}
    </LocaleContext>
  );
}
export const useLocale = () => useContext(LocaleContext);
