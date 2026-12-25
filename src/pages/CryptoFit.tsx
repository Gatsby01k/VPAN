import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Onward, Sign } from '../components/Ink';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import {
  companyPlace,
  compareCrypto,
  cryptoEvidence,
  namedPlaces,
  readCryptoSetup,
  type CryptoReason,
  type CryptoSetup,
} from '../cryptoFit';
import { csvText, saveCsv } from '../csv';
import { FitCards } from '../edition/FitCards';
import { MarketOptions } from '../edition/MarketOptions';
import { NextSteps } from '../edition/NextSteps';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { offeredPrograms, PartnerLink, RewardNote } from '../edition/PartnerOffer';
import { SentenceSlot } from '../edition/SentenceSlot';
import { WrittenCheck } from '../edition/WrittenCheck';
import { useLocale } from '../locale';
import { cryptoFit, label, paymentCostPath, providerFitPath } from '../network';
import {
  emptyProvider,
  emptyScorecard,
  maxProviders,
  paymentRfpPath,
  writeScorecard,
} from '../paymentRfp';
import { counted, longDate } from '../wording';
import './provider-fit.css';

/* Who takes cryptocurrency for this company: the same check as for a local method, without a
   country of its own. The three providers are also partners of the site, so a card can carry a way
   to open an account; the order comes from the terms alone (cryptoFit.ts). */
export default function CryptoFit() {
  const { t, language } = useLocale();
  const location = useLocation();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  // The static page is shared by URLs with different scenarios.
  useEffect(() => setReady(true), []);
  const params = new URLSearchParams(ready ? location.search : '');
  const setup = readCryptoSetup(params);
  const { company, sells, payout } = setup;
  const providers = compareCrypto(setup);
  const matching = providers.filter(({ fit }) => fit === 'documented');
  const place = companyPlace(company, language);

  const change = (next: Partial<CryptoSetup>) => {
    const standard: CryptoSetup = { company: '', sells: 'goods', payout: 'wallet' };
    for (const [key, value] of Object.entries({ ...setup, ...next }))
      if (value === standard[key as keyof CryptoSetup]) params.delete(key);
      else params.set(key, value);
    navigate({ search: params.toString() }, { replace: true });
  };

  const inTheWay: Record<CryptoReason, string> = {
    country: t('Does not take your country', 'Не берёт вашу страну'),
    payout: t('Pays out to a wallet only', 'Выводит только на кошелёк'),
    business: t('Approves casinos case by case', 'Казино — после одобрения'),
  };
  const status = ({ fit, reason }: (typeof providers)[number]) =>
    fit === 'documented'
      ? t('Published model', 'Схема опубликована')
      : fit === 'confirm' && reason === 'country'
        ? t('Ask about your country', 'Уточнить про вашу страну')
        : inTheWay[reason!];
  const facts = (provider: (typeof providers)[number]) => [
    { term: t('Company', 'Юрлицо'), text: provider.entity[language] },
    { term: t('Settlement', 'Зачисление'), text: provider.settlement[language] },
    { term: t('Games and bets', 'Игры и ставки'), text: provider.games[language] },
  ];

  const scope = t('Cryptocurrency acceptance', 'Приём криптовалюты');
  const context = [
    t('Company registered', 'Компания зарегистрирована') + ' · ' + place,
    t('Sells', 'Продаёт') +
      ' · ' +
      (sells === 'gaming'
        ? t('games and bets', 'игры и ставки')
        : t('goods and services', 'товары и услуги')),
    t('Settlement destination', 'Куда зачислять средства') +
      ' · ' +
      (payout === 'bank'
        ? t('bank account', 'банковский счёт')
        : t('crypto wallet', 'криптокошелёк')),
  ].join('\n');
  const questions = [
    t(
      'Which company signs the contract, and does it take merchants from our country and our line of business?',
      'Какая компания подписывает договор? Берёт ли она мерчантов из нашей страны и с нашим видом бизнеса?',
    ),
    t(
      'What does a payment cost at our volume with every fee in it: acceptance, exchange, network and withdrawal?',
      'Сколько стоит платёж при нашем объёме со всеми сборами: приём, обмен, сеть и вывод?',
    ),
    t(
      'Who carries the change in the rate between the payment and the withdrawal? Can it turn into USDT on arrival?',
      'Кто отвечает за изменение курса между платежом и выводом? Можно ли сразу менять на USDT?',
    ),
    t(
      'Which check can hold our money, for how long, and which documents release it?',
      'Какая проверка может задержать наши деньги, на сколько и какие документы её снимают?',
    ),
  ];
  const brief = [
    scope,
    context,
    '',
    ...questions.map((question, i) => `${i + 1}. ${question}`),
    ...providers.flatMap((provider) => [
      '',
      provider.name + ' · ' + status(provider),
      provider.firstQuestion[language],
      ...provider.sources.map(({ url }) => url),
    ]),
  ].join('\n');
  const saveTable = () =>
    saveCsv(
      csvText(
        [
          [t('Provider check', 'Проверка PSP'), scope],
          [context.replaceAll('\n', ' · ')],
          [
            t('Sources reviewed', 'Источники проверены'),
            longDate(cryptoEvidence.reviewed, language),
          ],
          [],
          [
            t('Provider', 'Провайдер'),
            t('Status for this setup', 'Статус для вашей схемы'),
            ...facts(providers[0]).map(({ term }) => term),
            t('Ask first', 'Спросите сначала'),
            t('Sources', 'Источники'),
          ],
          ...providers.map((provider) => [
            provider.name,
            status(provider),
            ...facts(provider).map(({ text }) => text),
            provider.firstQuestion[language],
            provider.sources.map(({ url }) => url).join(' '),
          ]),
        ],
        language,
      ),
      `crypto-providers-${language}.csv`,
    );

  const scorecard = emptyScorecard();
  scorecard.providers = providers
    .slice(0, maxProviders)
    .map(({ name }) => ({ ...emptyProvider(), name }));
  // An account can be opened where the provider takes the company at all.
  const partner = ({ id, fit }: (typeof providers)[number]) =>
    fit === 'refused' ? undefined : offeredPrograms.find((item) => item.id === id);
  const partners = providers.filter(partner);

  return (
    <div className="provider-fit">
      <PageCover
        art="provider-fit"
        folio={
          <>
            <b>{t('Provider check', 'Проверка PSP')}</b>
            <b>{label(cryptoFit.name, language)}</b>
            <b>
              <time dateTime={cryptoEvidence.reviewed}>
                {longDate(cryptoEvidence.reviewed, language)}
              </time>
            </b>
          </>
        }
        title={t('Which PSP', 'Какой PSP')}
        accent={t('can take crypto for you?', 'примет криптовалюту?')}
      >
        <div className="fit-setup">
          <p className="answer-sentence">
            {t('I want to accept cryptocurrency for ', 'Хочу принимать криптовалюту за ')}
            <SentenceSlot
              slot="sells"
              name={t('What do you sell?', 'Что вы продаёте?')}
              text={
                sells === 'gaming'
                  ? t('games and bets', 'игры и ставки')
                  : t('goods and services', 'товары и услуги')
              }
              value={sells}
              onChange={(value) => change({ sells: value as CryptoSetup['sells'] })}
              end="."
            >
              <option value="goods">{t('Goods and services', 'Товары и услуги')}</option>
              <option value="gaming">{t('Games and bets', 'Игры и ставки')}</option>
            </SentenceSlot>{' '}
            {t('My company is registered ', 'Компания зарегистрирована ')}
            <SentenceSlot
              slot="market"
              name={t('Where is your company registered?', 'Где зарегистрирована компания?')}
              text={place}
              value={company}
              onChange={(value) => change({ company: value })}
              end={t('', ',')}
            >
              <option value="">{t('Any country', 'Любая страна')}</option>
              <MarketOptions language={language} />
              <optgroup label={t('Elsewhere', 'Другие страны')}>
                {namedPlaces.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name[language]}
                  </option>
                ))}
              </optgroup>
            </SentenceSlot>
            {t(' and should be paid into ', ' деньги должны приходить ')}
            <SentenceSlot
              slot="settlement"
              name={t('Where should the money arrive?', 'Куда должны приходить деньги?')}
              text={
                payout === 'bank'
                  ? t('a bank account', 'на банковский счёт')
                  : t('a crypto wallet', 'на криптокошелёк')
              }
              value={payout}
              onChange={(value) => change({ payout: value as CryptoSetup['payout'] })}
              end="."
            >
              <option value="wallet">{t('Crypto wallet', 'Криптокошелёк')}</option>
              <option value="bank">{t('Bank account', 'Банковский счёт')}</option>
            </SentenceSlot>
          </p>
          <div className="fit-verdict" role="status">
            <p className="fit-verdict-count" key={matching.length}>
              <strong>{matching.length}</strong> {t('of', 'из')} {providers.length}
            </p>
            <p>
              {counted(
                matching.length,
                language,
                ['provider has', 'providers have'],
                ['провайдер описал', 'провайдера описали', 'провайдеров описали'],
              )}{' '}
              {t('published terms for this setup.', 'в условиях вашу схему.')}{' '}
              <a className="pg-link" href="#fit-evidence">
                <Onward
                  words={
                    matching.length && matching.length < providers.length
                      ? t('Start with ', 'Начните с ') +
                        matching.map(({ name }) => name).join(t(' or ', ' или '))
                      : t('See what each one asks for', 'Что требует каждый')
                  }
                  way="down"
                />
              </a>
            </p>
          </div>
        </div>
      </PageCover>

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
            'Read in the providers’ own terms and help pages. The thread holds the ones whose terms match your sentence.',
            'Прочитано в условиях и справке самих провайдеров. На нити держатся те, чьи условия совпадают с вашей фразой.',
          )}
        />
        <FitCards
          cards={providers.map((provider) => {
            const program = partner(provider);
            return {
              id: provider.id,
              name: provider.name,
              fit: provider.fit,
              status: status(provider),
              facts: facts(provider),
              question: provider.firstQuestion[language],
              sources: provider.sources.map((source) => ({
                url: source.url,
                name: label(source, language),
              })),
              action: program && (
                <PartnerLink program={program} place="crypto-check">
                  {t('Open an account', 'Открыть счёт')}
                </PartnerLink>
              ),
            };
          })}
        />
        <div className="pg-span fit-foot">
          {partners.length > 0 && <RewardNote several={partners.length > 1} />}
          <button type="button" className="pg-link" onClick={saveTable}>
            <Sign name="download" />
            {t('Download the table (CSV)', 'Скачать таблицу (CSV)')}
          </button>
        </div>
      </section>

      <WrittenCheck
        scope={scope + ' · ' + context.split('\n')[0].split(' · ')[1]}
        brief={brief}
        file={`crypto-provider-questions-${language}.txt`}
      >
        <RouteQuoteRequest
          entry="crypto-fit-check"
          scope={scope}
          context={context}
          named={company !== ''}
        />
      </WrittenCheck>

      <div className="pg-band fit-next">
        <NextSteps
          steps={[
            {
              to: paymentRfpPath + '#' + writeScorecard(scorecard),
              title: t('Score their replies', 'Оценить их ответы'),
              text: t(
                'One scorecard with these providers already in it.',
                'Таблица оценки, где эти провайдеры уже вписаны.',
              ),
            },
            {
              to: providerFitPath,
              title: t('Check local methods', 'Проверить местные методы'),
              text: t(
                'Who can onboard you for UPI, Pix or M-Pesa.',
                'Кто подключит вас к UPI, Pix или M-Pesa.',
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
