import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PageCover } from '../edition/PageCover';
import { useLocation, useNavigate } from 'react-router-dom';
import { NLink } from '../components/NetworkLayout';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import { useLocale } from '../locale';
import {
  countries,
  label,
  paymentCostPath,
  paymentMethodLabel,
  providerFitLink,
  providerFitReviews,
  regions,
} from '../network';
import { paymentRouteLink, readPaymentRoute } from '../paymentRoute';
import { compareProviders, providerEvidence, readFitSetup, type FitSetup } from '../providerFit';
import {
  emptyProvider,
  emptyScorecard,
  maxProviders,
  paymentRfpPath,
  writeScorecard,
} from '../paymentRfp';
import { csvText, saveCsv } from '../csv';

type Market = (typeof countries)[number];
const marketGroups = regions.map((region) => ({
  region,
  markets: countries.filter((country) => country.region === region.id),
}));

export function ProviderFit() {
  const { t, language } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  // The static page is shared by URLs with different scenarios.
  useEffect(() => setReady(true), []);
  const params = new URLSearchParams(ready ? location.search : '');
  const path = location.pathname.toLowerCase().replace(/\/+$/, '');
  const preset = providerFitReviews.find((review) => review.path === path);
  const market = countries.find(({ id }) => id === (preset?.country ?? params.get('market')));
  const requestedMethod = preset?.method ?? params.get('method') ?? '';
  const method = market?.methods.includes(requestedMethod) ? requestedMethod : '';
  const review = providerFitReviews.find(
    (item) => item.country === market?.id && item.method === method,
  );
  const setup = readFitSetup(params);
  const marketName = label(market, language);
  const methodName = paymentMethodLabel(method, language);

  const chooseMarket = (id: string, method?: string) => {
    const [pathname, search] = providerFitLink(id, method).split('?');
    const destination = new URLSearchParams(search);
    for (const key of ['market', 'method']) {
      const value = destination.get(key);
      if (value) params.set(key, value);
      else params.delete(key);
    }
    navigate({ pathname, search: params.toString() }, { state: { providerFitFilter: true } });
  };
  const updateSetup = ({ entity, settlement }: FitSetup) => {
    if (entity === 'local') params.set('entity', entity);
    else params.delete('entity');
    if (settlement !== 'undecided') params.set('settlement', settlement);
    else params.delete('settlement');
    navigate({ search: params.toString() }, { replace: true });
  };

  return (
    <>
      <PageCover
        art="provider-fit"
        folio={
          market
            ? [marketName, methodName, t('Payment acceptance', 'Приём платежей')]
                .filter(Boolean)
                .join(' · ')
            : t('Provider eligibility', 'Проверка подключения')
        }
        title={t('Which PSP', 'Какой PSP')}
        accent={
          review
            ? t(`can onboard you for ${methodName}?`, `подключит вас к ${methodName}?`)
            : t('can onboard you?', 'подключит ваш бизнес?')
        }
        lead={t(
          'Check who can sign a contract with your company, where funds can settle and what to confirm before integration.',
          'Проверьте, кто заключит договор с вашей компанией, куда поступят деньги и что уточнить до интеграции.',
        )}
      />
      <article className="provider-fit">
        <div className="wrap fit-inner">
          <div className="fit-picker">
            <label>
              {t('Target market', 'Целевой рынок')}
              <select
                value={market?.id ?? ''}
                onChange={(event) => chooseMarket(event.target.value)}
              >
                <option value="">{t('Choose a country', 'Выберите страну')}</option>
                {marketGroups.map(({ region, markets }) => (
                  <optgroup key={region.id} label={label(region, language)}>
                    {markets.map((country) => (
                      <option key={country.id} value={country.id}>
                        {label(country, language)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {market ? (
              <label>
                {t('Payment method', 'Способ оплаты')}
                <select
                  value={method}
                  onChange={(event) => chooseMarket(market.id, event.target.value)}
                >
                  <option value="">{t('Still deciding', 'Ещё выбираю')}</option>
                  {market.methods.map((value) => (
                    <option key={value} value={value}>
                      {paymentMethodLabel(value, language)}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <nav
                className="fit-market-links"
                aria-label={t('Published checks', 'Готовые сравнения')}
              >
                {providerFitReviews.map(({ country, method, path }) => (
                  <NLink key={path} className="chip" to={path} animate={false}>
                    {label(
                      countries.find(({ id }) => id === country),
                      language,
                    )}
                    <span> · {method}</span>
                  </NLink>
                ))}
              </nav>
            )}
          </div>

          {market && (
            <ProviderReview
              key={market.id + ':' + method}
              market={market}
              method={method}
              reviewId={review?.id}
              setup={setup}
              onSetupChange={updateSetup}
            />
          )}

          <nav className="fit-related" aria-label={t('Payment tools', 'Инструменты для платежей')}>
            <NLink to={paymentRouteLink(market?.id, method, '', 'payouts')} animate={false}>
              {t('Planning payouts? Open the route planner', 'Нужны выплаты? Откройте планировщик')}
            </NLink>
            <NLink to={paymentCostPath}>
              {t('Already have quotes? Compare costs', 'Есть предложения? Сравните комиссии')}
            </NLink>
          </nav>
        </div>
      </article>
    </>
  );
}

function ProviderReview({
  market,
  method,
  reviewId,
  setup,
  onSetupChange,
}: {
  market: Market;
  method: string;
  reviewId?: string;
  setup: FitSetup;
  onSetupChange: (setup: FitSetup) => void;
}) {
  const { t, language } = useLocale();
  const { entity, settlement } = setup;
  const [requestOpen, setRequestOpen] = useState(false);
  const requestPanel = useRef<HTMLElement>(null);
  const providerList = useRef<HTMLOListElement>(null);
  const previousPositions = useRef<Map<Element, DOMRect> | null>(null);
  const setupKey = entity + '-' + settlement;
  const evidence = reviewId ? providerEvidence[reviewId] : undefined;
  const providers = compareProviders(evidence, setup);
  const documented = providers
    .filter((provider) => provider.fit === 'documented')
    .map((provider) => provider.name)
    .join(', ');

  const changeSetup = (change: Partial<FitSetup>) => {
    if (
      providerList.current &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    ) {
      previousPositions.current = new Map(
        Array.from(providerList.current.children, (card) => [card, card.getBoundingClientRect()]),
      );
    }
    onSetupChange({ entity, settlement, ...change });
  };
  useLayoutEffect(() => {
    const before = previousPositions.current;
    previousPositions.current = null;
    if (!before) return;
    const moves = Array.from(before, ([card, previous]) => {
      const current = card.getBoundingClientRect();
      return { card, x: previous.left - current.left, y: previous.top - current.top };
    });
    const animations = moves.flatMap(({ card, x, y }) =>
      typeof card.animate === 'function' && Math.abs(x) + Math.abs(y) > 1
        ? [
            card.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
              duration: 360,
              easing: 'cubic-bezier(.22, 1, .36, 1)',
            }),
          ]
        : [],
    );
    return () => animations.forEach((animation) => animation.cancel());
  }, [entity, settlement]);

  const marketName = label(market, language);
  const methodName = paymentMethodLabel(method, language);
  const scope = [marketName, methodName, t('Payment acceptance', 'Приём платежей')]
    .filter(Boolean)
    .join(' · ');
  const pix = reviewId === 'brazil-pix';
  const entityLabels = {
    local: pix ? t('In Brazil', 'В Бразилии') : t('In this market', 'В этой стране'),
    foreign: pix ? t('Outside Brazil', 'Вне Бразилии') : t('Abroad', 'За рубежом'),
  };
  const settlementLabels = {
    undecided: t('Compare options', 'Сравнить варианты'),
    local: pix ? t('Account in Brazil', 'Счёт в Бразилии') : t('Local account', 'Местный счёт'),
    abroad: pix
      ? t('Outside Brazil', 'Счёт вне Бразилии')
      : t('Overseas account', 'Счёт за рубежом'),
  };
  const context = [
    t('Company registered', 'Компания зарегистрирована') + ' · ' + entityLabels[entity],
    t('Settlement destination', 'Куда зачислять средства') + ' · ' + settlementLabels[settlement],
  ].join('\n');
  const settlementQuestion = {
    abroad: t(
      `Can you settle ${market.currency} collections into our overseas account? Confirm the account country, settlement currency, FX cost and schedule.`,
      `Можно ли зачислять платежи в ${market.currency} на зарубежный счёт? Подтвердите страну счёта, валюту, стоимость конвертации и сроки.`,
    ),
    local: t(
      `Can you settle in ${market.currency} to our bank account in ${market.en}? Confirm the account owner and schedule.`,
      `Можно ли зачислять средства в ${market.currency} на наш местный счёт? Уточните получателя и сроки.`,
    ),
    undecided: t(
      'Which bank accounts and currencies can receive settlement, and when does the settlement clock start?',
      'На какие счета и в каких валютах возможны зачисления? С какого момента считается срок?',
    ),
  }[settlement];
  const questions = [
    entity === 'foreign'
      ? t(
          'Which entity would sign with our foreign company? Would we need local incorporation or a local account?',
          'Кто подпишет договор с нашим иностранным юрлицом? Понадобится ли местное юрлицо или счёт?',
        )
      : t(
          'Which entity would sign with our local company and what documents are required?',
          'Кто подпишет договор с нашим местным юрлицом и какие документы нужны для подключения?',
        ),
    t(
      `Can you enable ${methodName || 'the required payment method'} for our business category? Show a live checkout and refund.`,
      `Доступен ли ${methodName || 'нужный способ оплаты'} для нашей категории бизнеса? Покажите, как проходят оплата и возврат.`,
    ),
    settlementQuestion,
    t(
      'Quote processing and settlement fees, FX, minimums and reserves. Include a sample settlement report.',
      'Укажите комиссии за операции и зачисления, конвертацию, минимальные платежи и резервы. Приложите пример отчёта по расчётам.',
    ),
  ];
  const fitLabels = {
    documented: t('Published model', 'Схема опубликована'),
    confirm: t('Confirm this setup', 'Уточнить вашу схему'),
    'local-entity-required': pix
      ? t('Brazilian entity required', 'Требуется юрлицо в Бразилии')
      : t('Local entity required', 'Требуется местное юрлицо'),
  };
  const reviewed =
    evidence &&
    new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(evidence.reviewed));
  const brief = [
    scope,
    context,
    '',
    ...questions.map((question, i) => `${i + 1}. ${question}`),
    ...providers.flatMap((provider) => [
      '',
      provider.name + ' · ' + fitLabels[provider.fit],
      provider.firstQuestion[language],
      ...provider.sources.map(({ url }) => url),
    ]),
  ].join('\n');
  // The same review as a table to keep, and as a scorecard with these providers already named.
  const saveTable = () =>
    saveCsv(
      csvText(
        [
          [t('Provider check', 'Проверка PSP'), scope],
          [context.replace('\n', ' · ')],
          [t('Sources reviewed', 'Источники проверены'), reviewed ?? ''],
          [],
          [
            t('Provider', 'Провайдер'),
            t('Status for this setup', 'Статус для вашей схемы'),
            t('Company', 'Юрлицо'),
            t('Settlement', 'Зачисление'),
            t('Ask first', 'Спросите сначала'),
            t('Sources', 'Источники'),
          ],
          ...providers.map((provider) => [
            provider.name,
            fitLabels[provider.fit],
            provider.entity[language],
            provider.settlement[language],
            provider.firstQuestion[language],
            provider.sources.map(({ url }) => url).join(' '),
          ]),
        ],
        language,
      ),
      `${pix ? 'pix' : market.id}-providers-${language}.csv`,
    );
  const scorecard = emptyScorecard();
  scorecard.country = market.id;
  scorecard.method = market.methods.includes(method) ? method : '';
  if (providers.length)
    scorecard.providers = providers
      .slice(0, maxProviders)
      .map((provider) => ({ ...emptyProvider(), name: provider.name }));
  const openRequest = () => {
    setRequestOpen(true);
    requestAnimationFrame(() => {
      requestPanel.current?.focus({ preventScroll: true });
      requestPanel.current?.scrollIntoView({ block: 'start' });
    });
  };

  return (
    <>
      <section className="fit-controls" aria-label={t('Your setup', 'Ваш сценарий')}>
        <div className="fit-stop" data-stop="company">
          <span className="fit-route-art" aria-hidden="true">
            <span className="fit-route-line">
              <span key={setupKey} />
            </span>
            <img className="fit-route-monogram" src="/favicon.svg" alt="" width="34" height="34" />
          </span>
          <label>
            {t('Where is your company registered?', 'Где зарегистрирована компания?')}
            <select
              value={entity}
              onChange={(event) =>
                changeSetup({ entity: event.target.value as FitSetup['entity'] })
              }
            >
              <option value="foreign">{entityLabels.foreign}</option>
              <option value="local">{entityLabels.local}</option>
            </select>
          </label>
        </div>
        <div className="fit-stop" data-stop="settlement">
          <span className="fit-route-art" aria-hidden="true">
            <span className="fit-route-line">
              <span key={setupKey} />
            </span>
            <span className="fit-route-eyelet" />
          </span>
          <label>
            {t('Where should the money arrive?', 'Куда должны приходить деньги?')}
            <select
              value={settlement}
              onChange={(event) =>
                changeSetup({ settlement: event.target.value as FitSetup['settlement'] })
              }
            >
              <option value="undecided">{settlementLabels.undecided}</option>
              <option value="abroad">{settlementLabels.abroad}</option>
              <option value="local">{settlementLabels.local}</option>
            </select>
          </label>
        </div>
        <div className="fit-stop" data-stop="result">
          <span className="fit-route-art" aria-hidden="true">
            <span className="fit-route-eyelet">
              <span key={setupKey} />
            </span>
          </span>
          <div className="fit-match" role="status">
            <strong>{t('Where to start', 'С чего начать')}</strong>
            <span>
              {documented
                ? t(`Review ${documented}`, `Проверьте ${documented}`)
                : t('Confirm the contract and settlement', 'Уточните договор и зачисление')}
            </span>
          </div>
        </div>
      </section>

      {evidence ? (
        <section className="fit-evidence" aria-labelledby="fit-evidence-title">
          <div className="fit-evidence-head">
            <h2 id="fit-evidence-title">{t('What providers publish', 'Что пишут провайдеры')}</h2>
            <p>
              {t('Sources reviewed', 'Источники проверены')} ·{' '}
              <time dateTime={evidence.reviewed}>{reviewed}</time>
            </p>
          </div>
          <ol className="fit-cards" ref={providerList}>
            {providers.map((provider) => (
              <li key={provider.id} data-fit={provider.fit}>
                <header className="fit-card-head">
                  <h3>{provider.name}</h3>
                  <span className="fit-status" key={provider.fit}>
                    {fitLabels[provider.fit]}
                  </span>
                </header>
                <dl className="fit-facts">
                  <div>
                    <dt>{t('Company', 'Юрлицо')}</dt>
                    <dd>{provider.entity[language]}</dd>
                  </div>
                  <div>
                    <dt>{t('Settlement', 'Зачисление')}</dt>
                    <dd>{provider.settlement[language]}</dd>
                  </div>
                </dl>
                <p className="fit-question">
                  <strong>{t('Ask first', 'Спросите сначала')}</strong>
                  {provider.firstQuestion[language]}
                </p>
                <ul
                  className="fit-sources"
                  aria-label={t('Provider sources', 'Источники провайдера')}
                >
                  {provider.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url}>{label(source, language)}</a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className="fit-evidence-actions">
            <NLink to={paymentRfpPath + '#' + writeScorecard(scorecard)}>
              {t(
                'Score their replies in the PSP scorecard',
                'Оценить их ответы в карте оценки PSP',
              )}
            </NLink>
            <button type="button" onClick={saveTable}>
              {t('Download the table (CSV)', 'Скачать таблицу (CSV)')}
            </button>
          </div>
        </section>
      ) : (
        <section className="fit-research" aria-labelledby="fit-research-title">
          <h2 id="fit-research-title">
            {t('This setup needs a written check', 'Нужна письменная проверка')}
          </h2>
          <p>{settlementQuestion}</p>
          <NLink to={'/markets/' + market.id}>
            {t('Open market research', 'Посмотреть исследование рынка')}
          </NLink>
        </section>
      )}

      <section className="fit-offer" aria-labelledby="fit-offer-title">
        <div>
          <h2 id="fit-offer-title">
            {t(
              'Get written terms for your company',
              'Получите письменные условия для своего юрлица',
            )}
          </h2>
          <p>
            {t(
              'We agree a fixed fee, ask providers who can contract with you and compare written replies on settlement, pricing and reserves.',
              'Согласуем фиксированную стоимость, узнаем, кто заключит договор с вашим юрлицом, и сравним письменные ответы по зачислению, комиссиям и резервам.',
            )}
          </p>
        </div>
        <div className="fit-actions">
          <button
            type="button"
            className="btn route-primary"
            onClick={openRequest}
            aria-expanded={requestOpen}
            aria-controls="fit-request"
          >
            {t('Request a review quote', 'Узнать стоимость проверки')}
          </button>
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(brief)}`}
            download={`${pix ? 'pix' : market.id}-provider-questions-${language}.txt`}
          >
            {t('Download questions for a PSP', 'Скачать вопросы для PSP')}
          </a>
        </div>
      </section>

      <section
        className="route-quote fit-request"
        id="fit-request"
        ref={requestPanel}
        tabIndex={-1}
        aria-labelledby="fit-request-title"
        hidden={!requestOpen}
      >
        <h2 id="fit-request-title">
          {t('Request an onboarding review', 'Запросить проверку подключения')}
        </h2>
        <p>
          {scope} · {entityLabels[entity]} · {settlementLabels[settlement]}
        </p>
        <p>{t('The price request is free.', 'Запрос стоимости бесплатный.')}</p>
        {requestOpen && (
          <RouteQuoteRequest
            route={readPaymentRoute(market.id, method, 'collections', entity)}
            scope={scope}
            context={context}
            entry={pix ? 'pix-fit-check' : 'provider-fit-check'}
          />
        )}
      </section>
    </>
  );
}
