import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUpRight, Download, Route } from 'lucide-react';
import marketContext from '../../shared/market-context.json';
import { label, countries, regions, paymentMethodLabel, providerFitLink } from '../network';
import { paymentRfpPath, rfpFlows } from '../paymentRfp';
import {
  paymentRouteId,
  readPaymentRoute,
  registrationOptions,
  routeChecks,
} from '../paymentRoute';
import { useLocale } from '../locale';
import { CountryImpression } from './MarketImpression';
import { NLink } from './NetworkLayout';
import { RouteQuoteRequest } from './RouteQuoteRequest';
import { plain } from '../wording';
import './payment-route.css';

const examples = [
  { countryId: 'brazil', method: 'Pix', en: 'Brazil', ru: 'Бразилия' },
  { countryId: 'kenya', method: 'M-Pesa', en: 'Kenya', ru: 'Кения' },
  { countryId: 'mozambique', method: 'e-Mola', en: 'Mozambique', ru: 'Мозамбик' },
] as const;
const marketGroups = regions.map((region) => ({
  region,
  markets: countries.filter((country) => country.region === region.id),
}));

export function PaymentRoutePlanner() {
  const { t, language } = useLocale();
  const { search, hash, key } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const [ready, setReady] = useState(false);
  const [pendingRoute, setPendingRoute] = useState<{
    key: string;
    value: ReturnType<typeof readPaymentRoute>;
  }>();
  const [quoteOpen, setQuoteOpen] = useState(false);
  const quotePanel = useRef<HTMLElement>(null);
  useEffect(() => setReady(true), []);
  const route =
    pendingRoute?.key === key
      ? pendingRoute.value
      : ready
        ? readPaymentRoute(
            params.get('routeMarket') ?? '',
            params.get('routeMethod') ?? '',
            params.get('routeFlow') ?? '',
            params.get('routeEntity') ?? '',
          )
        : readPaymentRoute();
  const setRoute = (changes: Partial<typeof route>) => {
    const draft = { ...route, ...changes };
    const next = readPaymentRoute(draft.countryId, draft.method, draft.flow, draft.registration);
    for (const [name, value] of [
      ['routeMarket', next.countryId],
      ['routeMethod', next.method],
      ['routeFlow', next.flow === 'collections' ? '' : next.flow],
      ['routeEntity', next.registration === 'unknown' ? '' : next.registration],
    ]) {
      if (value) params.set(name, value);
      else params.delete(name);
    }
    const anchor = '#' + paymentRouteId;
    if (params.toString() !== search.slice(1) || hash !== anchor) {
      setPendingRoute({ key, value: next });
      navigate({ search: params.toString(), hash: anchor }, { replace: true });
    }
  };

  const market = countries.find((entry) => entry.id === route.countryId);
  const preview = !market;
  const result = preview
    ? { ...route, countryId: examples[0].countryId, method: examples[0].method }
    : route;
  const destination = market ?? countries.find((entry) => entry.id === result.countryId)!;
  const name = label(destination, language);
  const method = result.method
    ? paymentMethodLabel(result.method, language)
    : t('Method open', 'Метод уточняется');
  const flow = label(
    rfpFlows.find((entry) => entry.id === result.flow),
    language,
  );
  const registration = label(
    registrationOptions.find((entry) => entry.id === result.registration),
    language,
  );
  const context = marketContext[destination.id as keyof typeof marketContext];
  const focus = t(context.focus, context.focusRu);
  const checks = routeChecks(result, destination, language);
  const scope = `${name} (${destination.currency}) · ${method} · ${flow}`;
  const profile = `/markets/${destination.id}`;
  const rfp = new URLSearchParams({
    country: destination.id,
    method: result.method,
    flow: result.flow,
  });
  const worksheet = [
    scope,
    registration,
    '',
    focus,
    '',
    ...checks.map(({ title, text }, i) => `${i + 1}. ${title}\n${text}`),
    '',
    ...context.sources.map((source) => `${source.name} — ${source.url}`),
  ].join('\n');
  const openQuote = () => {
    setQuoteOpen(true);
    requestAnimationFrame(() => {
      quotePanel.current?.focus({ preventScroll: true });
      quotePanel.current?.scrollIntoView({ block: 'start' });
    });
  };

  return (
    <section
      className="payment-route-planner"
      id={paymentRouteId}
      aria-labelledby="payment-route-title"
    >
      <div className="wrap route-planner-inner">
        <div className="route-planner-heading">
          <div>
            <p className="world-label">
              <Route size={16} aria-hidden="true" /> {t('Route planner', 'Планировщик')}
            </p>
            <h2 id="payment-route-title">
              {t('Plan your', 'Платёжный')} <em>{t('payments.', 'маршрут.')}</em>
            </h2>
          </div>
          <p>
            {t(
              'Choose a market and payment method to get a checklist for your first conversation with a provider.',
              'Укажите страну и способ оплаты, чтобы получить список вопросов для первого разговора с провайдером.',
            )}
          </p>
        </div>
        <div className="route-console">
          <div className="route-inputs">
            <fieldset className="route-presets">
              <legend>{t('Try a route', 'Примеры маршрутов')}</legend>
              <div className="route-examples">
                {examples.map((example) => (
                  <button
                    type="button"
                    className="chip"
                    key={example.countryId}
                    aria-pressed={
                      route.countryId === example.countryId && route.method === example.method
                    }
                    onClick={() => setRoute(example)}
                  >
                    {example[language]} <span>· {example.method}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="route-select-label">
              {t('Target market', 'Целевой рынок')}
              <select
                value={route.countryId}
                onChange={(event) => setRoute({ countryId: event.target.value })}
              >
                <option value="" disabled>
                  {t('Choose a country', 'Выберите страну')}
                </option>
                {marketGroups.map(({ region, markets }) => (
                  <optgroup key={region.id} label={label(region, language)}>
                    {markets.map((country) => (
                      <option value={country.id} key={country.id}>
                        {label(country, language)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            <fieldset className="route-flow">
              <legend>{t('Payment flow', 'Сценарий платежа')}</legend>
              <div>
                {rfpFlows.map((item) => (
                  <label key={item.id}>
                    <input
                      type="radio"
                      name="payment-route-flow"
                      value={item.id}
                      checked={route.flow === item.id}
                      onChange={() => setRoute({ flow: item.id })}
                    />
                    <span>{t(item.en, item.ru)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="route-input-grid">
              <label className="route-select-label">
                {t('Local method', 'Локальный метод')}
                <select
                  value={route.method}
                  disabled={!market}
                  onChange={(event) => setRoute({ method: event.target.value })}
                >
                  <option value="">{t('Leave open', 'Любой')}</option>
                  {market?.methods.map((value) => (
                    <option key={value} value={value}>
                      {paymentMethodLabel(value, language)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="route-select-label">
                {t('Company registration', 'Регистрация компании')}
                <select
                  value={route.registration}
                  onChange={(event) =>
                    setRoute({ registration: event.target.value as typeof route.registration })
                  }
                >
                  {registrationOptions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {label(item, language)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <nav
              className="route-regions"
              aria-label={t('Browse markets by region', 'Рынки по регионам')}
            >
              {regions.map((region) => (
                <NLink key={region.id} to={`/markets?region=${region.id}`}>
                  {label(region, language)}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </NLink>
              ))}
            </nav>
          </div>
          <div className="route-result" aria-labelledby="route-destination">
            <div className="route-result-header">
              <div aria-live="polite">
                <p className="route-result-label">
                  {preview ? t('Example route', 'Пример маршрута') : t('Your route', 'Ваш маршрут')}
                </p>
                <h3 id="route-destination">
                  {name} <span>{destination.currency}</span>
                </h3>
                <p className="route-result-scope">
                  {method} · {flow}
                </p>
              </div>
              <div className="route-imprint" key={destination.id} aria-hidden="true">
                <CountryImpression code={destination.code} />
              </div>
            </div>
            <ol className="route-checks">
              {checks.map((check) => (
                <li key={check.title}>
                  <h4>{check.title}</h4>
                  <p>{check.text}</p>
                </li>
              ))}
            </ol>
            <details className="route-market-check">
              <summary>{t('What to verify in this market', 'Что уточнить на этом рынке')}</summary>
              <p>{focus}</p>
            </details>
            <div className="route-result-actions">
              {preview ? (
                <button
                  className="btn route-primary"
                  type="button"
                  onClick={() => setRoute(examples[0])}
                >
                  {t('Try this route', 'Попробовать этот маршрут')}
                  <ArrowRight aria-hidden="true" size={17} />
                </button>
              ) : (
                <>
                  <a
                    className="btn route-primary"
                    href={`data:text/plain;charset=utf-8,${encodeURIComponent(plain(worksheet))}`}
                    download={`vladdos-route-${destination.id}-${language}.txt`}
                  >
                    {t('Download my plan', 'Скачать мой план')}{' '}
                    <Download aria-hidden="true" size={16} />
                  </a>
                  <NLink className="route-small-link" to={`${paymentRfpPath}?${rfp}`}>
                    {t('Compare PSP proposals', 'Сравнить предложения PSP')}
                  </NLink>
                  {route.flow === 'collections' && (
                    <NLink
                      className="route-small-link"
                      to={providerFitLink(destination.id, result.method || undefined)}
                      animate={false}
                    >
                      {t('Check onboarding', 'Проверить подключение')}
                    </NLink>
                  )}
                </>
              )}
              <NLink className="route-profile" to={profile}>
                {destination.id === 'mozambique'
                  ? t('Compare providers and sources', 'Сравнить провайдеров и источники')
                  : t('Market profile and sources', 'Профиль рынка и источники')}{' '}
                <ArrowUpRight aria-hidden="true" size={15} />
              </NLink>
            </div>
          </div>
        </div>
        <div className="route-quote-offer">
          <div>
            <h3>{t('Want us to shortlist providers?', 'Подобрать для вас провайдеров?')}</h3>
            <p>
              {t(
                'Get a shortlist for one market, with sources and questions to verify. We agree on a fixed research fee before work starts.',
                'Подберём кандидатов для одной страны, приложим источники и список открытых вопросов. Фиксированную цену согласуем до начала работы.',
              )}
            </p>
          </div>
          {preview ? (
            <NLink className="route-small-link" to="/network#commercial-model">
              {t('How paid sourcing works', 'Как устроен платный подбор')}
            </NLink>
          ) : (
            <button
              className="btn route-primary"
              type="button"
              aria-expanded={quoteOpen}
              aria-controls="route-quote"
              onClick={openQuote}
            >
              {t('Get a shortlist quote', 'Узнать стоимость подбора')}{' '}
              <ArrowDown aria-hidden="true" size={16} />
            </button>
          )}
        </div>
        {market && (
          <section
            ref={quotePanel}
            id="route-quote"
            className="route-quote"
            aria-labelledby="route-quote-title"
            tabIndex={-1}
            hidden={!quoteOpen}
          >
            <h3 id="route-quote-title">
              {t('Get a quote for this route', 'Узнайте стоимость подбора')}
            </h3>
            <p>{scope}</p>
            <p>{t('Requesting a quote is free.', 'Запрос стоимости бесплатный.')}</p>
            {quoteOpen && (
              <RouteQuoteRequest
                route={route}
                scope={scope}
                context={registration}
                entry={params.get('entry') === 'payment-atlas' ? 'payment-atlas' : 'payment-route'}
              />
            )}
          </section>
        )}
      </div>
    </section>
  );
}
