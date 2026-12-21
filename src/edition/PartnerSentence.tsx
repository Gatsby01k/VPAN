import { ArrowUpRight } from 'lucide-react';
import { NLink } from '../components/NetworkLayout';
import { countries, paymentMethodLabel, providerFitReviews, type Language } from '../network';
import { providerEvidence } from '../providerFit';
import {
  anyMarket,
  answerNeeds,
  answerParts,
  answerRoles,
  marketPhrase,
  ruPlural,
  withMarket,
  withRole,
  type Answer,
  type AnswerRole,
} from '../partnerSentence';
import { bound } from '../wording';
import { MarketOptions } from './MarketOptions';
import { SentenceSlot } from './SentenceSlot';
import './partner-sentence.css';

const questions = {
  role: { en: 'You are', ru: 'Кто вы' },
  need: { en: 'Who you are looking for', ru: 'Кого вы ищете' },
  market: { en: 'Market', ru: 'Рынок' },
  method: { en: 'Payment method', ru: 'Способ оплаты' },
};

const openingStop = (text: string) => /^[.,?!]*/.exec(text)?.[0] ?? '';

/* The answer to the cover's question, set in the headline's own face: four words the reader
   turns like the wheel beside it, each a native select laid over the word. */
export function PartnerSentence({
  answer,
  onChange,
  language,
  disabled,
  spinning,
}: {
  answer: Answer;
  onChange: (answer: Answer) => void;
  language: Language;
  disabled?: boolean;
  spinning?: boolean;
}) {
  const country = countries.find(({ id }) => id === answer.market);
  const parts = answerParts(answer, language);
  const options = {
    role: answerRoles.map(({ id, name }) => (
      <option key={id} value={id}>
        {name[language]}
      </option>
    )),
    need: answerNeeds.map(({ id, name }) => (
      <option key={id} value={id}>
        {name[language]}
      </option>
    )),
    market: [
      <option key={anyMarket} value={anyMarket}>
        {language === 'ru' ? 'Подскажите рынок' : 'Suggest a market'}
      </option>,
      <MarketOptions key="markets" language={language} />,
    ],
    method: (country?.methods ?? []).map((method) => (
      <option key={method} value={method}>
        {paymentMethodLabel(method, language)}
      </option>
    )),
  };
  const change = (slot: keyof Answer, value: string) =>
    onChange(
      slot === 'role'
        ? withRole(answer, value as AnswerRole)
        : slot === 'market'
          ? withMarket(answer, value)
          : { ...answer, [slot]: value },
    );
  return (
    <div className="cover-answer">
      <p className="answer-sentence">
        {parts.map(({ slot, text }, index) => {
          // The stop that opens the next words belongs to this one.
          const next = parts[index + 1];
          return slot ? (
            <SentenceSlot
              key={slot}
              slot={slot}
              name={questions[slot][language]}
              text={text}
              value={answer[slot]}
              onChange={(value) => change(slot, value)}
              end={next && !next.slot ? openingStop(next.text) : ''}
              disabled={disabled}
              spinning={spinning && slot === 'market'}
            >
              {options[slot]}
            </SentenceSlot>
          ) : (
            <span key={index}>{index > 0 ? text.slice(openingStop(text).length) : text}</span>
          );
        })}
      </p>
      <AnswerProof answer={answer} language={language} />
    </div>
  );
}

const day = (iso: string, language: Language) =>
  new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(new Date(iso + 'T12:00:00Z'))
    .replace(/\s*г\.$/, '');

/* What we already know about the place the reader picked: a provider review where we have one,
   the market brief where we do not, the whole catalogue while no market is picked. */
function AnswerProof({ answer, language }: { answer: Answer; language: Language }) {
  const ru = language === 'ru';
  const country = countries.find(({ id }) => id === answer.market);
  const review = providerFitReviews.find(
    (item) => item.country === answer.market && item.method === answer.method,
  );
  const evidence = review ? providerEvidence[review.id] : undefined;
  const checked = evidence?.providers.length ?? 0;
  const [to, text] =
    review && evidence && checked
      ? [
          review.path,
          ru
            ? `${answer.method} ${marketPhrase(answer.market, 'ru')}: ${checked} ${ruPlural(checked, ['провайдер проверен', 'провайдера проверены', 'провайдеров проверены'])} ${day(evidence.reviewed, 'ru')}`
            : `${answer.method} ${marketPhrase(answer.market, 'en')}: ${checked} providers checked on ${day(evidence.reviewed, 'en')}`,
        ]
      : country
        ? [
            '/markets/' + country.id,
            ru
              ? `${country.ru}: способы оплаты, провайдеры и источники`
              : `${country.en}: payment methods, providers and sources`,
          ]
        : [
            '/markets',
            ru
              ? `${countries.length} ${ruPlural(countries.length, ['рынок', 'рынка', 'рынков'])}, где мы работаем`
              : `${countries.length} markets we work in`,
          ];
  return (
    <p className="answer-proof">
      <NLink to={to}>
        {ru ? bound(text) : text}
        <ArrowUpRight size={16} aria-hidden="true" />
      </NLink>
    </p>
  );
}
