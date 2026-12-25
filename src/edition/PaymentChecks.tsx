import { useState } from 'react';
import { Arrow } from '../components/Ink';
import { NLink } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import {
  countries,
  cryptoFit,
  label,
  paymentCostPath,
  providerFitPath,
  providerFitReviews,
} from '../network';
import { paymentRfpPath } from '../paymentRfp';
import { compareProviders, providerEvidence, type FitEntity } from '../providerFit';
import { EntityChoice } from './EntityChoice';
import './payment-checks.css';

/* The markets the site has checked, a line of large type each: who describes a model for a company
   like the reader's. Crypto closes the list, as it needs no market. */
export function PaymentChecks() {
  const { language, t } = useLocale();
  const [entity, setEntity] = useState<FitEntity>('foreign');
  const query = entity === 'local' ? '?entity=local' : '';
  return (
    <section id="checks" className="payment-checks" aria-labelledby="checks-title">
      <header className="tool-head">
        <p className="world-label">{t('Payment providers', 'Платёжные провайдеры')}</p>
        <h2 id="checks-title">
          {t('Who can', 'Кто вас')} <em>{t('onboard you?', 'подключит?')}</em>
        </h2>
        <p className="tool-lead">
          {t(
            'Providers that describe your setup in their own documentation. Open a market for settlement terms and sources; each provider decides whether to approve your business.',
            'Провайдеры, которые описали вашу схему в своей документации. Откройте рынок, чтобы проверить условия расчётов и источники; решение по заявке принимает провайдер.',
          )}
        </p>
      </header>
      <EntityChoice name="entity-check" entity={entity} onChange={setEntity} />
      <nav
        className="checks-list"
        aria-live="polite"
        aria-label={t('Payment checks', 'Проверки подключения')}
      >
        {providerFitReviews.map(({ id, country, method, path }) => {
          const market = countries.find((item) => item.id === country)!;
          const providers = compareProviders(providerEvidence[id], {
            entity,
            settlement: 'undecided',
          });
          const documented = providers.filter((p) => p.fit === 'documented').map((p) => p.name);
          return (
            <NLink key={id} to={path + query} animate={false}>
              <strong>
                {label(market, language)} <em>{method}</em>
              </strong>
              <span key={entity} data-found={documented.length ? '' : undefined}>
                {documented.length
                  ? documented.join(' · ')
                  : t('Ask providers to confirm this setup', 'Нужно подтверждение провайдера')}
              </span>
              <Arrow />
            </NLink>
          );
        })}
        <NLink to={cryptoFit.path} animate={false}>
          <strong>
            {t('Any market', 'Любой рынок')} <em>{t('crypto', 'крипто')}</em>
          </strong>
          <span data-found="">{__EVIDENCE__.crypto.join(' · ')}</span>
          <Arrow />
        </NLink>
      </nav>
      <div className="checks-links">
        <NLink to={providerFitPath + query}>
          {t('All markets', 'Все рынки')} <Arrow />
        </NLink>
        <NLink to={paymentCostPath}>
          {t('Check fees', 'Комиссии')} <Arrow />
        </NLink>
        <NLink to={paymentRfpPath}>
          {t('Compare quotes', 'Тарифы PSP')} <Arrow />
        </NLink>
      </div>
    </section>
  );
}
