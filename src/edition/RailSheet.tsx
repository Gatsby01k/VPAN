import type { CSSProperties } from 'react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { inMarket, type Language } from '../network';
import { longDate } from '../wording';
import { FeeTerms } from './FeeTerms';
import { Kept } from './Kept';
import { ChapterHead } from './PageCover';
import { railSheets, railsReviewed, say, type RailKind } from './railData';
import { SourceLink } from './SourceLink';
import './rails.css';

/* How a market pays: its largest system as one number, then every method a merchant will be asked
   about, with the limit, the hours and the operator. Each fact carries the page it was read on. */

// Drawn on a 48-unit square: what the payer does, not a brand.
const kinds: Record<RailKind, { en: string; ru: string; mark: string }> = {
  instant: {
    en: 'Instant transfer',
    ru: 'Мгновенный перевод',
    mark: 'M4 15h11M2 23h8M14 32a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm0 0c14 0 12-15 28-15m-7-6 8 6-6 8',
  },
  qr: {
    en: 'QR payment',
    ru: 'Оплата по QR',
    mark: 'M6 6h13v13H6Zm23 0h13v13H29ZM6 29h13v13H6Zm5-18h3v3h-3Zm23 0h3v3h-3ZM11 34h3v3h-3Zm18-5h6v6h-6Zm13 0v6m0 6v1h-6m-7 0v-1',
  },
  wallet: {
    en: 'Mobile wallet',
    ru: 'Мобильный кошелёк',
    mark: 'M15 4h18a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4Zm6 34h6m4-18a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-7-3v6',
  },
  batch: {
    en: 'Transfer in batches',
    ru: 'Перевод пакетами',
    mark: 'm6 14 18-9 18 9-18 9Zm0 10 18 9 18-9M6 34l18 9 18-9',
  },
  bank: {
    en: 'Payment from a bank account',
    ru: 'Оплата с банковского счёта',
    mark: 'M5 18 24 7l19 11ZM10 23v13m9-13v13m10-13v13m9-13v13M5 41h38',
  },
  recurring: {
    en: 'Recurring charge',
    ru: 'Регулярное списание',
    mark: 'M8 22a16 16 0 0 1 29-7l4 5m0-11v11H30m10 6a16 16 0 0 1-29 7l-4-5m0 11V28h11',
  },
};

function monthName(value: string, language: Language) {
  const [year, month] = value.split('-');
  if (!month) return year;
  const name = new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
  return name[0].toUpperCase() + name.slice(1) + '\u00a0' + year;
}

export function RailFigure({ market }: { market: string }) {
  const { language } = useLocale();
  const figure = railSheets[market]?.figure;
  if (!figure) return null;
  const number = say(figure.n, language);
  return (
    <div className="rail-figure" style={{ '--n': number.length } as CSSProperties}>
      <div>
        <strong>{number}</strong>
        <p>
          <Kept>{say(figure.what, language)}</Kept>
          <SourceLink source={figure.source} />
        </p>
      </div>
    </div>
  );
}

export function RailSheet({
  market,
  neighbours,
}: {
  market: string;
  neighbours: { id: string; name: string }[];
}) {
  const { t, language } = useLocale();
  const sheet = railSheets[market];
  if (!sheet) return null;
  const place = inMarket(market, language);
  const checked = longDate(railsReviewed, language);
  return (
    <section className="pg-band rails" aria-labelledby="country-rails">
      <ChapterHead
        n="01"
        label={t('Payment methods', 'Методы оплаты')}
        id="country-rails"
        title={t('How', 'Как платят')}
        accent={t(`${place.replace(/^in /, '')} pays.`, `${place}.`)}
        lead={t(
          `Limits, hours and who runs each system. Checked at the source on ${checked}.`,
          `Лимиты, часы работы и кто управляет каждой системой. Сверено с источниками ${checked}.`,
        )}
      />
      <ol className="rails-list">
        {sheet.rails.map((rail) => {
          const facts = [
            [t('Limit', 'Лимит'), rail.limit && <Kept>{say(rail.limit, language)}</Kept>],
            [t('Merchant fee', 'Комиссия'), rail.fee && <FeeTerms fee={rail.fee} />],
            [t('Hours', 'Часы работы'), rail.hours && <Kept>{say(rail.hours, language)}</Kept>],
            [t('Launched', 'Запуск'), rail.since && monthName(rail.since, language)],
            [t('Run by', 'Управляет'), <Kept>{say(rail.by, language)}</Kept>],
            [
              t('Payment ID', 'Номер платежа'),
              rail.trace && (
                <>
                  <b>{rail.trace.id}</b>
                  {rail.trace.form && <Kept>{', ' + say(rail.trace.form, language)}</Kept>}
                </>
              ),
            ],
          ].filter(([, value]) => value);
          return (
            <li key={rail.method} className="rail">
              <div className="rail-name">
                <h3>{rail.method}</h3>
                <p className="rail-kind">
                  <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                    <path d={kinds[rail.kind].mark} />
                  </svg>
                  {kinds[rail.kind][language]}
                </p>
              </div>
              <div className="rail-how">
                <p>
                  <Kept>{say(rail.pay, language)}</Kept>
                </p>
                <ul aria-label={t('Sources', 'Источники')}>
                  {[
                    ...rail.sources,
                    ...(rail.fee?.sources ?? []),
                    ...(rail.trace ? [rail.trace.source] : []),
                  ].map((source) => (
                    <li key={source.name}>
                      <SourceLink source={source} />
                    </li>
                  ))}
                </ul>
              </div>
              <dl className="rail-facts">
                {facts.map(([name, value]) => (
                  <div key={name as string}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ol>
      <div className="rails-foot">
        <p className="pg-note">
          <b>{t('Market research.', 'Исследование рынка.')}</b>{' '}
          {t(
            'Regulators and operators come first, the press only where they publish nothing we could open. Your own limit comes from the provider.',
            'Сначала регуляторы и операторы, пресса только там, где они ничего не публикуют в открытом доступе. Ваш лимит назовёт провайдер.',
          )}
        </p>
        <nav aria-label={t('Compare markets in this region', 'Сравните рынки региона')}>
          <span>{t('Next door', 'Рядом')}</span>
          {neighbours.map(({ id, name }) => (
            <Link key={id} className="country-method-link" to={'/markets/' + id}>
              {name}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
