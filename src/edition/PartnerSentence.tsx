import { useEffect, useRef } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { NLink } from '../components/NetworkLayout';
import {
  countries,
  label,
  paymentMethodLabel,
  providerFitReviews,
  regions,
  type Language,
} from '../network';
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
import './partner-sentence.css';

// Each word names its question in full, so a screen reader in forms mode keeps the context.
const questions = {
  role: { en: 'You are', ru: 'Кто вы' },
  need: { en: 'Who you are looking for', ru: 'Кого вы ищете' },
  market: { en: 'Market', ru: 'Рынок' },
  method: { en: 'Payment method', ru: 'Способ оплаты' },
};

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
  // The page opens on a still sentence; afterwards a word turns in only when it changes.
  const shown = useRef<Partial<Record<keyof Answer, string>>>({});
  const nodes = useRef<Partial<Record<keyof Answer, HTMLSpanElement | null>>>({});
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { slot, text } of parts) {
      if (!slot) continue;
      const before = shown.current[slot];
      shown.current[slot] = text;
      if (still || before === undefined || before === text) continue;
      nodes.current[slot]?.animate(
        [
          { opacity: 0, transform: 'translateY(0.55em) rotateX(-55deg)', filter: 'blur(3px)' },
          { opacity: 1, transform: 'none', filter: 'none' },
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
  });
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
      ...regions.map((region) => (
        <optgroup key={region.id} label={label(region, language)}>
          {countries
            .filter((market) => market.region === region.id)
            .map((market) => (
              <option key={market.id} value={market.id}>
                {label(market, language)}
              </option>
            ))}
        </optgroup>
      )),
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
        {parts.map(({ slot, text }, index) =>
          slot ? (
            <label
              className="answer-slot"
              key={slot}
              data-slot={slot}
              data-spinning={(spinning && slot === 'market') || undefined}
            >
              <span
                className="answer-word"
                key={text}
                aria-hidden="true"
                ref={(node) => {
                  nodes.current[slot] = node;
                }}
              >
                {text}
              </span>
              <ChevronDown className="answer-caret" aria-hidden="true" />
              <select
                value={answer[slot]}
                disabled={disabled}
                aria-label={questions[slot][language]}
                onChange={(event) => change(slot, event.target.value)}
              >
                {options[slot]}
              </select>
            </label>
          ) : (
            <span key={index}>{text}</span>
          ),
        )}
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
        {text}
        <ArrowUpRight size={16} aria-hidden="true" />
      </NLink>
    </p>
  );
}
