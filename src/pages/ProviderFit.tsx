import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Onward, Sign } from '../components/Ink';
import { NLink } from '../components/NetworkLayout';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import { FitCards } from '../edition/FitCards';
import { Kept } from '../edition/Kept';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { TornEdges } from '../edition/TornEdges';
import { MarketOptions } from '../edition/MarketOptions';
import { NextSteps } from '../edition/NextSteps';
import { PartnerOffer } from '../edition/PartnerOffer';
import { CheckTags } from '../edition/ProofTags';
import { FeeTerms } from '../edition/FeeTerms';
import { railFee, railNames } from '../edition/railData';
import { SentenceSlot } from '../edition/SentenceSlot';
import { WrittenCheck } from '../edition/WrittenCheck';
import { useLocale } from '../locale';
import {
  countries,
  cryptoFit,
  inMarket,
  label,
  paymentCostPath,
  paymentMethodLabel,
  providerFitLink,
  providerFitReviews,
} from '../network';
import { paymentRouteLink, readPaymentRoute } from '../paymentRoute';
import { compareProviders, providerEvidence, readFitSetup, type FitSetup } from '../providerFit';
import { providerQuestions } from '../providerQuestions';
import {
  emptyProvider,
  emptyScorecard,
  maxProviders,
  paymentRfpPath,
  writeScorecard,
} from '../paymentRfp';
import { csvText, saveCsv } from '../csv';
import { counted, longDate } from '../wording';
import './provider-fit.css';

/* Which provider can take this company on: the setup is one sentence on the cover, and the answer
   stands under it. The providers' own documents follow as tags on the thread (FitCards). */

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
  const evidence = review && providerEvidence[review.id];
  const setup = readFitSetup(params);
  const { entity, settlement } = setup;
  const providers = compareProviders(evidence, setup);
  const matching = providers.filter(({ fit }) => fit === 'documented');
  const checks = __EVIDENCE__.checks.length;
  const methodName = paymentMethodLabel(method, language);
  const questions = market ? providerQuestions(market, methodName, setup, t) : [];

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
  const changeSetup = (change: Partial<FitSetup>) => {
    const next = { ...setup, ...change };
    if (next.entity === 'local') params.set('entity', next.entity);
    else params.delete('entity');
    if (next.settlement !== 'undecided') params.set('settlement', next.settlement);
    else params.delete('settlement');
    navigate({ search: params.toString() }, { replace: true });
  };

  // The number the setup turns up, what it counts, and where to read on.
  const answer = evidence
    ? {
        count: matching.length,
        of: t(`of ${providers.length}`, `из ${providers.length}`),
        text: t(
          'providers with a published model for this setup.',
          'провайдеров с опубликованной схемой для вашего случая.',
        ),
        to: '#fit-evidence',
        link: matching.length
          ? t(
              `Start with ${matching.map(({ name }) => name).join(' or ')}`,
              `Начните с ${matching.map(({ name }) => name).join(' или ')}`,
            )
          : t('What to ask each of them', 'Что спросить у каждого'),
      }
    : market
      ? {
          count: questions.length,
          of: '',
          text: t(
            'questions to settle before a contract. We have not compared providers here yet.',
            'вопроса до договора. Провайдеров здесь мы ещё не сравнивали.',
          ),
          to: '#fit-questions',
          link: t('Read the questions', 'Прочитать вопросы'),
        }
      : {
          count: checks,
          of: '',
          text: t(
            counted(checks, 'en', ['market is', 'markets are'], ['', '', '']) +
              ' already checked at the source.',
            counted(
              checks,
              'ru',
              ['', ''],
              ['рынок уже проверен', 'рынка уже проверены', 'рынков уже проверены'],
            ) + ' по первоисточникам.',
          ),
          to: '#fit-ready',
          link: t('Open a ready check', 'Открыть готовый разбор'),
        };

  return (
    <div className="provider-fit">
      <PageCover
        art="provider-fit"
        folio={
          <>
            <b>{t('Provider check', 'Проверка PSP')}</b>
            {market && <b>{label(market, language)}</b>}
            {evidence && (
              <b>
                <time dateTime={evidence.reviewed}>{longDate(evidence.reviewed, language)}</time>
              </b>
            )}
          </>
        }
        title={t('Which PSP', 'Какой PSP')}
        accent={
          review
            ? t(`can onboard you for ${methodName}?`, `подключит вас к ${methodName}?`)
            : t('can onboard you?', 'подключит ваш бизнес?')
        }
      >
        <div className="fit-setup">
          <p className="answer-sentence">
            {t('I want to accept ', 'Хочу принимать ')}
            {market ? (
              <SentenceSlot
                slot="method"
                name={t('Payment method', 'Способ оплаты')}
                text={methodName || t('local payments', 'местные платежи')}
                value={method}
                onChange={(value) => chooseMarket(market.id, value)}
              >
                <option value="">{t('Still deciding', 'Ещё выбираю')}</option>
                {market.methods.map((value) => (
                  <option key={value} value={value}>
                    {paymentMethodLabel(value, language)}
                  </option>
                ))}
              </SentenceSlot>
            ) : (
              t('payments', 'платежи')
            )}{' '}
            <SentenceSlot
              slot="market"
              name={t('Target market', 'Целевой рынок')}
              text={
                market ? inMarket(market.id, language) : t('in which country?', 'в какой стране?')
              }
              value={market?.id ?? ''}
              onChange={(value) => chooseMarket(value)}
              end={market && '.'}
            >
              <option value="">{t('Choose a country', 'Выберите страну')}</option>
              <MarketOptions language={language} />
            </SentenceSlot>{' '}
            {t('My company is registered ', 'Компания зарегистрирована ')}
            <SentenceSlot
              slot="entity"
              name={t('Where is your company registered?', 'Где зарегистрирована компания?')}
              text={entity === 'local' ? t('there', 'там же') : t('abroad', 'за рубежом')}
              value={entity}
              onChange={(value) => changeSetup({ entity: value as FitSetup['entity'] })}
              end={t('', ',')}
            >
              <option value="foreign">{t('Abroad', 'За рубежом')}</option>
              <option value="local">{t('In this market', 'В этой стране')}</option>
            </SentenceSlot>
            {t(' and should be paid into ', ' деньги должны приходить ')}
            <SentenceSlot
              slot="settlement"
              name={t('Where should the money arrive?', 'Куда должны приходить деньги?')}
              text={
                {
                  undecided: t('any account', 'на любой счёт'),
                  abroad: t('an overseas account', 'на зарубежный счёт'),
                  local: t('a local account', 'на местный счёт'),
                }[settlement]
              }
              value={settlement}
              onChange={(value) => changeSetup({ settlement: value as FitSetup['settlement'] })}
              end="."
            >
              <option value="undecided">{t('Any account', 'Любой счёт')}</option>
              <option value="abroad">{t('Overseas account', 'Счёт за рубежом')}</option>
              <option value="local">{t('Local account', 'Местный счёт')}</option>
            </SentenceSlot>
          </p>
          <div className="fit-verdict" role="status">
            <p className="fit-verdict-count" key={answer.count + answer.of}>
              <strong>{answer.count}</strong> {answer.of}
            </p>
            <p>
              {answer.text}{' '}
              <a className="pg-link" href={answer.to}>
                <Onward words={answer.link} way="down" />
              </a>
            </p>
          </div>
        </div>
      </PageCover>

      {market ? (
        <ProviderReview
          key={market.id + ':' + method}
          market={market}
          method={method}
          reviewId={review?.id}
          reviewed={evidence?.reviewed}
          providers={providers}
          questions={questions}
          setup={setup}
        />
      ) : (
        <section
          className="pg-band pg-cloth fit-ready"
          id="fit-ready"
          aria-labelledby="fit-ready-title"
        >
          <TornEdges />
          <ChapterHead
            n="01"
            label={t('Ready checks', 'Готовые разборы')}
            id="fit-ready-title"
            title={t('Who takes', 'Кто подключает')}
            accent={
              setup.entity === 'local'
                ? t('a local company?', 'местную компанию?')
                : t('a foreign company?', 'иностранную компанию?')
            }
          />
          <CheckTags entity={setup.entity} turned={setup.entity === 'local'} />
          <p className="pg-span fit-crypto">
            <NLink className="pg-link" to={cryptoFit.path}>
              <Onward
                words={t(
                  'Or take cryptocurrency, in any market',
                  'Или принимайте криптовалюту, на любом рынке',
                )}
              />
            </NLink>
          </p>
        </section>
      )}

      <div className="pg-band fit-next">
        <NextSteps
          steps={[
            {
              to: scorecardLink(market, method, providers),
              title: t('Score their replies', 'Оценить их ответы'),
              text: evidence
                ? t(
                    'One scorecard with these providers already in it.',
                    'Таблица оценки, где эти провайдеры уже вписаны.',
                  )
                : t(
                    'One request and one scorecard for up to three.',
                    'Один запрос и одна таблица на трёх провайдеров.',
                  ),
            },
            {
              to: paymentRouteLink(market?.id, method, '', 'payouts'),
              title: t('Plan the payouts', 'Спланировать выплаты'),
              text: t(
                'What to confirm before money leaves.',
                'Что подтвердить до первой отправки.',
              ),
            },
            {
              to: paymentCostPath,
              title: t('Compare the fees', 'Сравнить комиссии'),
              text: t(
                'What a payment costs with every fee in it.',
                'Сколько стоит платёж со всеми сборами.',
              ),
            },
          ]}
        />
      </div>
    </div>
  );
}

type Market = (typeof countries)[number];
type Providers = ReturnType<typeof compareProviders>;

function scorecardLink(market: Market | undefined, method: string, providers: Providers) {
  if (!market) return paymentRfpPath;
  const scorecard = emptyScorecard();
  scorecard.country = market.id;
  scorecard.method = method;
  if (providers.length)
    scorecard.providers = providers
      .slice(0, maxProviders)
      .map((provider) => ({ ...emptyProvider(), name: provider.name }));
  return paymentRfpPath + '#' + writeScorecard(scorecard);
}

function ProviderReview({
  market,
  method,
  reviewId,
  reviewed,
  providers,
  questions,
  setup,
}: {
  market: Market;
  method: string;
  reviewId?: string;
  reviewed?: string;
  providers: Providers;
  questions: string[];
  setup: FitSetup;
}) {
  const { t, language } = useLocale();
  const { entity, settlement } = setup;
  const pix = reviewId === 'brazil-pix';
  const methodName = paymentMethodLabel(method, language);
  const fee = railFee(market.id, method);
  const scope = [label(market, language), methodName, t('Payment acceptance', 'Приём платежей')]
    .filter(Boolean)
    .join(' · ');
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
  const fitLabels = {
    documented: t('Published model', 'Схема опубликована'),
    confirm: t('Confirm this setup', 'Уточнить вашу схему'),
    'local-entity-required': pix
      ? t('Brazilian entity required', 'Требуется юрлицо в Бразилии')
      : t('Local entity required', 'Требуется местное юрлицо'),
  };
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
  // The same review as a table to keep.
  const saveTable = () =>
    saveCsv(
      csvText(
        [
          [t('Provider check', 'Проверка PSP'), scope],
          [context.replace('\n', ' · ')],
          [
            t('Sources reviewed', 'Источники проверены'),
            reviewed ? longDate(reviewed, language) : '',
          ],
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
  // A provider will ask the company how it knows its own customers.
  const offer = <PartnerOffer place="provider-check" needs={['identity']} className="pg-span" />;
  return (
    <>
      {providers.length > 0 ? (
        <section
          className="pg-band fit-evidence"
          id="fit-evidence"
          aria-labelledby="fit-evidence-title"
        >
          <ChapterHead
            n="01"
            label={t('Provider documents', 'Документы провайдеров')}
            id="fit-evidence-title"
            title={t('What they', 'Что они')}
            accent={t('publish.', 'публикуют.')}
            lead={t(
              'Read in the providers’ own documentation. The thread holds the ones whose published model matches your sentence.',
              'Прочитано в документации самих провайдеров. На нити держатся те, чья опубликованная схема совпадает с вашей фразой.',
            )}
          />
          <FitCards
            cards={providers.map((provider) => ({
              id: provider.id,
              name: provider.name,
              fit: provider.fit,
              status: fitLabels[provider.fit],
              facts: [
                { term: t('Company', 'Юрлицо'), text: provider.entity[language] },
                { term: t('Settlement', 'Зачисление'), text: provider.settlement[language] },
              ],
              question: provider.firstQuestion[language],
              sources: provider.sources.map((source) => ({
                url: source.url,
                name: label(source, language),
              })),
            }))}
          />
          {fee && (
            <div className="pg-span fit-fee">
              <dl className="fit-facts">
                <div>
                  <dt>{t(`${methodName} merchant fee`, `Комиссия ${methodName}`)}</dt>
                  <dd>
                    <FeeTerms fee={fee} />
                  </dd>
                </div>
              </dl>
              <ul className="fit-sources" aria-label={t('Fee sources', 'Источники о комиссии')}>
                {fee.sources.map(({ name, url, press }) => (
                  <li key={name}>
                    <a href={url ?? press} target="_blank" rel="noreferrer">
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="pg-span">
            <button type="button" className="pg-link" onClick={saveTable}>
              <Sign name="download" />
              {t('Download the table (CSV)', 'Скачать таблицу (CSV)')}
            </button>
          </p>
          {offer}
        </section>
      ) : (
        <section className="pg-band" id="fit-questions" aria-labelledby="fit-questions-title">
          <ChapterHead
            n="01"
            label={label(market, language)}
            id="fit-questions-title"
            title={t('Ask before', 'Спросите')}
            accent={t('you sign.', 'до договора.')}
          />
          <ol className="fit-asks">
            {questions.map((question) => (
              <li key={question}>
                <Kept>{question}</Kept>
              </li>
            ))}
          </ol>
          <p className="pg-span">
            <NLink className="pg-link" to={'/markets/' + market.id}>
              {t(
                `How ${market.en} pays: ${railNames(market.id)}`,
                `Как платят ${inMarket(market.id, 'ru')}: ${railNames(market.id)}`,
              )}
            </NLink>
          </p>
          {offer}
        </section>
      )}

      <WrittenCheck
        scope={`${scope} · ${entityLabels[entity]} · ${settlementLabels[settlement]}`}
        brief={brief}
        file={`${pix ? 'pix' : market.id}-provider-questions-${language}.txt`}
      >
        <RouteQuoteRequest
          route={readPaymentRoute(market.id, method, 'collections', entity)}
          scope={scope}
          context={context}
          entry={pix ? 'pix-fit-check' : 'provider-fit-check'}
        />
      </WrittenCheck>
    </>
  );
}
