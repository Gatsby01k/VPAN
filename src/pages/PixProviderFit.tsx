import { useLayoutEffect, useRef, useState } from 'react';
import { NLink } from '../components/NetworkLayout';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import { useLocale } from '../locale';
import { label, paymentCostPath } from '../network';
import { paymentRouteLink, readPaymentRoute } from '../paymentRoute';
import {
  comparePixProviders,
  pixEntityOptions,
  pixEvidenceDate,
  pixSettlementOptions,
  type PixEntity,
  type PixSettlement,
} from '../pixFit';

type PixSetup = { entity: PixEntity; settlement: PixSettlement };

export function PixProviderFit() {
  const { t, language } = useLocale();
  const [{ entity, settlement }, setSetup] = useState<PixSetup>({
    entity: 'foreign',
    settlement: 'undecided',
  });
  const [requestOpen, setRequestOpen] = useState(false);
  const requestPanel = useRef<HTMLElement>(null);
  const providerList = useRef<HTMLOListElement>(null);
  const previousPositions = useRef<Map<Element, DOMRect> | null>(null);
  const setupKey = entity + '-' + settlement;

  const changeSetup = (change: Partial<PixSetup>) => {
    const next = { entity, settlement, ...change };
    if (next.entity === entity && next.settlement === settlement) return;
    if (
      providerList.current &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    ) {
      previousPositions.current = new Map(
        Array.from(providerList.current.children, (card) => [card, card.getBoundingClientRect()]),
      );
    }
    setSetup((current) => ({ ...current, ...change }));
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

  const providers = comparePixProviders(entity, settlement);
  const documented = providers
    .filter((provider) => provider.fit === 'documented')
    .map((provider) => provider.name)
    .join(', ');
  const entityLabel = label(
    pixEntityOptions.find((option) => option.id === entity),
    language,
  );
  const settlementLabel = label(
    pixSettlementOptions.find((option) => option.id === settlement),
    language,
  );
  const scope = t('Brazil', 'Бразилия') + ' · Pix · ' + t('Payment acceptance', 'Приём платежей');
  const context = [
    t('Company registered', 'Компания зарегистрирована') + ' · ' + entityLabel,
    t('Settlement destination', 'Куда зачислять средства') + ' · ' + settlementLabel,
  ].join('\n');
  const settlementQuestion = {
    abroad: t(
      'Can you settle our BRL collections to an account outside Brazil? Name the beneficiary, destination country, settlement currency and FX charges.',
      'Можете ли перечислять принятые в BRL средства на счёт за пределами Бразилии? Уточните получателя, страну счёта, валюту и стоимость конвертации.',
    ),
    local: t(
      'Can you settle in BRL to our Brazilian bank account? Confirm who must own that account and when the funds arrive.',
      'Можете ли зачислять средства в BRL на наш счёт в Бразилии? Уточните, кому должен принадлежать счёт и когда поступят деньги.',
    ),
    undecided: t(
      'Who receives the funds, which bank accounts and currencies are supported, and how long does settlement take?',
      'Кто получит средства, на какие банковские счета и в каких валютах возможны зачисления? Сколько занимает зачисление?',
    ),
  }[settlement];
  const questions = [
    entity === 'foreign'
      ? t(
          'Which entity would sign with our foreign company, and would we need a Brazilian entity or local bank account?',
          'Кто подпишет договор с нашим иностранным юрлицом? Понадобится ли местное юрлицо или счёт в Бразилии?',
        )
      : t(
          'Which entity would sign with our Brazilian company and what onboarding documents are required?',
          'Кто подпишет договор с нашим бразильским юрлицом и какие документы нужны для подключения?',
        ),
    t(
      'Can you confirm Pix checkout for our business category and intended payment flow in production?',
      'Доступен ли приём Pix в продакшене для нашей категории бизнеса и способа приёма?',
    ),
    settlementQuestion,
    t(
      'Please quote transaction and settlement fees, FX, any minimums and reserves, and send an example settlement report.',
      'Укажите комиссии за операции и зачисления, конвертацию, минимальные платежи и резервы. Приложите пример отчёта по расчётам.',
    ),
  ];
  const brief = [
    scope,
    context,
    '',
    ...questions.map((question, i) => `${i + 1}. ${question}`),
  ].join('\n');
  const reviewed = new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(pixEvidenceDate));
  const fitLabels = {
    documented: t('Public model documented', 'Схема описана в документации'),
    confirm: t('Confirm this setup', 'Уточнить вашу схему'),
    'local-entity-required': t('Brazilian entity required', 'Требуется юрлицо в Бразилии'),
  };
  const openRequest = () => {
    setRequestOpen(true);
    requestAnimationFrame(() => {
      requestPanel.current?.focus({ preventScroll: true });
      requestPanel.current?.scrollIntoView({ block: 'start' });
    });
  };

  return (
    <article className="pix-fit">
      <div className="wrap pix-fit-inner">
        <header className="pix-fit-heading">
          <p className="pix-fit-market">{scope}</p>
          <h1>
            {t('Which PSP can', 'Какой PSP')}{' '}
            <em>{t('onboard you for Pix?', 'подключит вас к Pix?')}</em>
          </h1>
          <p>
            {t(
              'Compare what providers publish about your company setup and settlement destination. Take the remaining questions to their sales teams.',
              'Сравните опубликованные условия для вашего юрлица и счёта получателя. Узнайте, что ещё нужно подтвердить у провайдеров.',
            )}
          </p>
        </header>

        <section className="pix-fit-controls" aria-label={t('Your Pix setup', 'Ваш сценарий Pix')}>
          <div className="pix-route-stop" data-stop="company">
            <span className="pix-route-art" aria-hidden="true">
              <span className="pix-route-line">
                <span key={setupKey} />
              </span>
              <img
                className="pix-route-monogram"
                src="/favicon.svg"
                alt=""
                width="34"
                height="34"
              />
            </span>
            <label>
              {t('Where is your company registered?', 'Где зарегистрирована компания?')}
              <select
                value={entity}
                onChange={(event) => changeSetup({ entity: event.target.value as PixEntity })}
              >
                {pixEntityOptions.map((option) => (
                  <option value={option.id} key={option.id}>
                    {label(option, language)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pix-route-stop" data-stop="settlement">
            <span className="pix-route-art" aria-hidden="true">
              <span className="pix-route-line">
                <span key={setupKey} />
              </span>
              <span className="pix-route-eyelet" />
            </span>
            <label>
              {t('Where should the money arrive?', 'Куда должны приходить деньги?')}
              <select
                value={settlement}
                onChange={(event) =>
                  changeSetup({ settlement: event.target.value as PixSettlement })
                }
              >
                {pixSettlementOptions.map((option) => (
                  <option value={option.id} key={option.id}>
                    {label(option, language)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="pix-route-stop" data-stop="result">
            <span className="pix-route-art" aria-hidden="true">
              <span className="pix-route-eyelet">
                <span key={setupKey} />
              </span>
            </span>
            <div className="pix-fit-match" role="status">
              <strong>{t('Where to start', 'С чего начать')}</strong>
              <span>
                {documented
                  ? t(`Review ${documented}`, `Проверьте ${documented}`)
                  : t(
                      'Ask providers to confirm settlement first',
                      'Сначала уточните схему зачисления у PSP',
                    )}
              </span>
            </div>
          </div>
        </section>

        <section className="pix-fit-evidence" aria-labelledby="pix-fit-evidence-title">
          <div className="pix-fit-evidence-head">
            <h2 id="pix-fit-evidence-title">
              {t('What providers publish', 'Что пишут провайдеры')}
            </h2>
            <p>
              {t('Sources reviewed', 'Источники проверены')} ·{' '}
              <time dateTime={pixEvidenceDate}>{reviewed}</time>
            </p>
          </div>
          <ol className="pix-fit-cards" ref={providerList}>
            {providers.map((provider) => (
              <li key={provider.id} data-fit={provider.fit}>
                <header className="pix-fit-card-head">
                  <h3>{provider.name}</h3>
                  <span className="pix-fit-status" key={provider.fit}>
                    {fitLabels[provider.fit]}
                  </span>
                </header>
                <dl className="pix-fit-facts">
                  <div>
                    <dt>{t('Company', 'Юрлицо')}</dt>
                    <dd>{provider.entity[language]}</dd>
                  </div>
                  <div>
                    <dt>{t('Settlement', 'Зачисление')}</dt>
                    <dd>{provider.settlement[language]}</dd>
                  </div>
                </dl>
                <p className="pix-fit-question">
                  <strong>{t('Ask first', 'Спросите сначала')}</strong>
                  {provider.firstQuestion[language]}
                </p>
                <ul
                  className="pix-fit-sources"
                  aria-label={t('Provider documentation', 'Документация провайдера')}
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
        </section>

        <section className="pix-fit-offer" aria-labelledby="pix-fit-offer-title">
          <div>
            <h2 id="pix-fit-offer-title">
              {t(
                'Get written terms for your company',
                'Получите письменные условия для своей компании',
              )}
            </h2>
            <p>
              {t(
                'We request terms for your legal entity and compare provider replies on the receiving account, currency, timing, fees and reserves. You get the replies and the questions still open. We agree a fixed fee first.',
                'Запрашиваем условия для вашего юрлица и сравниваем ответы по счёту, валюте, срокам зачисления, комиссиям и резервам. Вы получаете ответы и список вопросов, которые ещё открыты. Стоимость согласуем заранее.',
              )}
            </p>
          </div>
          <div className="pix-fit-actions">
            <button
              type="button"
              className="route-primary"
              onClick={openRequest}
              aria-expanded={requestOpen}
              aria-controls="pix-fit-request"
            >
              {t('Request a review quote', 'Узнать стоимость проверки')}
            </button>
            <a
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(brief)}`}
              download={`pix-provider-questions-${language}.txt`}
            >
              {t('Download questions for a PSP', 'Скачать вопросы для PSP')}
            </a>
          </div>
        </section>

        <section
          className="route-quote pix-fit-request"
          id="pix-fit-request"
          ref={requestPanel}
          tabIndex={-1}
          aria-labelledby="pix-fit-request-title"
          hidden={!requestOpen}
        >
          <h2 id="pix-fit-request-title">
            {t('Request a Pix review', 'Запросить проверку подключения')}
          </h2>
          <p>
            {scope} · {entityLabel} · {settlementLabel}
          </p>
          <p>{t('The price request is free.', 'Запрос стоимости бесплатный.')}</p>
          {requestOpen && (
            <RouteQuoteRequest
              route={readPaymentRoute('brazil', 'Pix', 'collections', entity)}
              scope={scope}
              context={context}
              entry="pix-fit-check"
            />
          )}
        </section>
        <nav
          className="pix-fit-related"
          aria-label={t('Payment tools', 'Инструменты для платежей')}
        >
          <NLink to={paymentCostPath}>
            {t('Already have quotes? Compare costs', 'Есть предложения? Сравните комиссии')}
          </NLink>
          <NLink to={paymentRouteLink()}>
            {t('Plan another market', 'Спланировать выход на другой рынок')}
          </NLink>
        </nav>
      </div>
    </article>
  );
}
