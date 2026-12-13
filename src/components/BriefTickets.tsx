import { useLocale } from '../locale';
import { ArrowUpRight } from 'lucide-react';
import { NLink } from './NetworkLayout';
import { providerFitPath } from '../network';

export const briefIntents = [
  ['need', 'I NEED', 'Find a partner', 'Найти партнёра'],
  ['offer', 'I OFFER', 'Join the network', 'Стать партнёром'],
] as const;

export function BriefTickets({ startWithProviderFit = false }: { startWithProviderFit?: boolean }) {
  const { t } = useLocale();
  return (
    <div className="world-cover-choices">
      {briefIntents.map(([id, code, en, ru]) => {
        const checkProvider = startWithProviderFit && id === 'need';
        return (
          <NLink
            key={id}
            className="thread-ticket"
            data-intent={id}
            animate={!checkProvider}
            to={checkProvider ? providerFitPath : id === 'need' ? '/find-a-partner' : '/join'}
          >
            <small>{t(code, id === 'need' ? 'Ищу' : 'Предлагаю')}</small>
            <strong>{checkProvider ? t('Check providers', 'Проверить PSP') : t(en, ru)}</strong>
            {startWithProviderFit && (
              <ArrowUpRight size={24} strokeWidth={1.5} aria-hidden="true" />
            )}
          </NLink>
        );
      })}
    </div>
  );
}
