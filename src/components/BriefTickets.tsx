import { useLocale } from '../locale';
import { NLink } from './NetworkLayout';
import { paymentRouteId } from '../paymentRoute';

export const briefIntents = [
  ['need', 'I NEED', 'Find a partner', 'Найти партнёра'],
  ['offer', 'I OFFER', 'Join the network', 'Стать партнёром'],
] as const;

export function BriefTickets({ startWithRoute = false }: { startWithRoute?: boolean }) {
  const { t } = useLocale();
  return (
    <div className="world-cover-choices">
      {briefIntents.map(([id, code, en, ru]) => {
        const planner = startWithRoute && id === 'need';
        const content = (
          <>
            <small>{t(code, id === 'need' ? 'Ищу' : 'Предлагаю')}</small>
            <strong>{planner ? t('Build my route', 'Собрать маршрут') : t(en, ru)}</strong>
          </>
        );
        return planner ? (
          <a key={id} className="thread-ticket" data-intent={id} href={'#' + paymentRouteId}>
            {content}
          </a>
        ) : (
          <NLink
            key={id}
            className="thread-ticket"
            data-intent={id}
            to={id === 'need' ? '/find-a-partner' : '/join'}
          >
            {content}
          </NLink>
        );
      })}
    </div>
  );
}
