import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CountryImpression } from '../components/MarketImpression';
import { NLink } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { countries, label, paymentCostPath, providerFitPath, providerFitReviews } from '../network';
import { paymentRfpPath } from '../paymentRfp';
import { compareProviders, providerEvidence, type FitEntity } from '../providerFit';
import './payment-checks.css';

export function PaymentChecks() {
  const { language, t } = useLocale();
  const [entity, setEntity] = useState<FitEntity>('foreign');
  const query = entity === 'local' ? '?entity=local' : '';
  return (
    <section id="checks" className="payment-checks" aria-labelledby="checks-title">
      <div>
        <p className="world-label">{t('Payment providers', 'Платёжные провайдеры')}</p>
        <h2 id="checks-title">
          {t('Who can ', 'Кто вас ')}
          <em>{t('onboard you?', 'подключит?')}</em>
        </h2>
        <p className="checks-lead">
          {t(
            'See which providers describe your company setup in their documentation. Open a market to check settlement terms and sources. Each provider decides whether to approve your business.',
            'В списке — провайдеры, которые описали подходящую схему подключения. Выберите рынок, чтобы проверить условия расчётов и источники. Решение по заявке принимает провайдер.',
          )}
        </p>
        <fieldset>
          <legend>
            {t('Where is your company registered?', 'Где зарегистрирована ваша компания?')}
          </legend>
          {(['foreign', 'local'] as const).map((key) => (
            <label key={key}>
              <input
                type="radio"
                name="entity-check"
                checked={entity === key}
                onChange={() => setEntity(key)}
              />
              <span>
                {key === 'foreign'
                  ? t('Abroad', 'За рубежом')
                  : t('In the target market', 'В стране приёма платежей')}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="checks-links">
          <NLink to={providerFitPath + query}>
            {t('All markets', 'Все рынки')} <ArrowUpRight size={15} />
          </NLink>
          <NLink to={paymentCostPath}>
            {t('Check fees', 'Комиссии')} <ArrowUpRight size={15} />
          </NLink>
          <NLink to={paymentRfpPath}>
            {t('Compare quotes', 'Тарифы PSP')} <ArrowUpRight size={15} />
          </NLink>
        </div>
      </div>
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
              <CountryImpression code={market.code} />
              <div>
                <strong>
                  {label(market, language)} <em>{method}</em>
                </strong>
                <span>
                  {documented.length
                    ? documented.join(' · ')
                    : t('Ask providers to confirm this setup', 'Нужно подтверждение провайдера')}
                </span>
              </div>
              <ArrowUpRight size={23} strokeWidth={1.5} aria-hidden="true" />
            </NLink>
          );
        })}
      </nav>
    </section>
  );
}
