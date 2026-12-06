import { useLocale } from '../locale';
import { NLink } from './NetworkLayout';
import { pixFitPath } from '../network';

export const briefIntents = [
  ['need', 'I NEED', 'Find a partner', 'Найти партнёра'],
  ['offer', 'I OFFER', 'Join the network', 'Стать партнёром'],
] as const;

export function BriefTickets({ startWithPix = false }: { startWithPix?: boolean }) {
  const { t } = useLocale();
  return (
    <div className="world-cover-choices">
      {briefIntents.map(([id, code, en, ru]) => {
        const checkPix = startWithPix && id === 'need';
        return (
          <NLink
            key={id}
            className="thread-ticket"
            data-intent={id}
            animate={!checkPix}
            to={checkPix ? pixFitPath : id === 'need' ? '/find-a-partner' : '/join'}
          >
            <small>
              {checkPix ? t('Brazil', 'Бразилия') : t(code, id === 'need' ? 'Ищу' : 'Предлагаю')}
            </small>
            <strong>
              {checkPix ? t('Check Pix onboarding', 'Проверить подключение Pix') : t(en, ru)}
            </strong>
          </NLink>
        );
      })}
    </div>
  );
}
