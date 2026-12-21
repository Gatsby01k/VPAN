import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NLink } from './NetworkLayout';
import { Kept } from '../edition/Kept';
import { useLocale } from '../locale';
import { countries, paymentMethodLabel, providerFitReviews, signatureMethods } from '../network';
import { providerEvidence } from '../providerFit';
import marketContext from '../../shared/market-context.json';
import mozambique from '../../shared/mozambique.json';

/* The deck: one playing card per market from the participant's own requests, filled up with
   the corridors whose providers we checked. The face shows the market; the back shows what each
   provider's own documents say about who can sign and where money settles. Nothing on a card
   claims coverage or an introduction. */
type Pair = { en: string; ru: string };
type Line = { name: string; entity: Pair; settlement: Pair };
type Card = {
  id: string;
  currency: string;
  name: Pair;
  methods: string[];
  reviewed: string;
  lines: Line[];
  about: Pair;
  path: string;
  more: Pair;
};
const corridors = ['brazil', 'india', 'kenya', 'mozambique'];
const entityOf = (models: { local: boolean; foreign: boolean }): Pair =>
  models.foreign && models.local
    ? { en: 'Local or foreign entity', ru: 'Местное или иностранное юрлицо' }
    : models.foreign
      ? { en: 'Foreign entity', ru: 'Иностранное юрлицо' }
      : models.local
        ? { en: 'Local entity only', ru: 'Только местное юрлицо' }
        : { en: 'Entity to confirm', ru: 'Юрлицо уточнить' };
// A card holds one line per provider: the first sentence of a longer note; the market page has the rest.
const firstSentence = (text: string) => text.replace(/^(.+?[.!?])\s.*$/s, '$1');
const settlementOf = (models: { local: string | null; foreign: string | null }): Pair =>
  models.foreign === 'abroad'
    ? { en: 'settles abroad', ru: 'зачисление за рубеж' }
    : models.local === 'local'
      ? { en: 'settles locally', ru: 'зачисление в стране' }
      : { en: 'settlement to confirm', ru: 'зачисление уточнить' };

function cardFor(id: string): Card | null {
  const country = countries.find((item) => item.id === id);
  if (!country) return null;
  const context = marketContext[id as keyof typeof marketContext];
  const review = providerFitReviews.find((item) => item.country === id);
  const evidence = review ? providerEvidence[review.id] : undefined;
  const base = {
    id,
    currency: country.currency,
    name: { en: country.en, ru: country.ru },
    methods: country.methods,
    about: { en: context?.en || '', ru: context?.ru || '' },
  };
  if (id === mozambique.path.split('/').pop())
    return {
      ...base,
      reviewed: mozambique.reviewed,
      lines: mozambique.providers.map((provider) => ({
        name: provider.name,
        entity: {
          en: firstSentence(provider.collections.en),
          ru: firstSentence(provider.collections.ru),
        },
        settlement: { en: '', ru: '' },
      })),
      path: mozambique.path,
      more: { en: 'Providers in Mozambique', ru: 'Провайдеры в Мозамбике' },
    };
  if (review && evidence)
    return {
      ...base,
      reviewed: evidence.reviewed,
      lines: evidence.providers.map((provider) => ({
        name: provider.name,
        entity: entityOf(provider.entityModels),
        settlement: settlementOf(provider.settlementModels),
      })),
      path: review.path,
      more: { en: 'Provider review', ru: 'Разбор провайдеров' },
    };
  return {
    ...base,
    reviewed: '',
    lines: [],
    path: '/markets/' + id,
    more: { en: 'About the market', ru: 'О рынке' },
  };
}

export function deckFor(markets: string[], size = 5) {
  const ids = [...new Set([...markets, ...corridors])];
  return ids
    .map(cardFor)
    .filter((card): card is Card => !!card)
    .slice(0, Math.max(size, new Set(markets).size));
}

export function WorkspaceDeck({ markets }: { markets: string[] }) {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(pair.en, pair.ru);
  const [turned, setTurned] = useState<string[]>([]);
  const yours = new Set(markets);
  const day = (iso: string) =>
    iso
      ? new Intl.DateTimeFormat(language === 'ru' ? 'ru' : 'en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(new Date(iso + 'T12:00:00Z'))
      : '';
  return (
    <ol className="ws-deck-cards">
      {deckFor(markets).map((card, index) => {
        const back = turned.includes(card.id);
        const flip = () =>
          setTurned((list) =>
            list.includes(card.id) ? list.filter((id) => id !== card.id) : [...list, card.id],
          );
        return (
          <li
            key={card.id}
            className="ws-card"
            data-turned={back || undefined}
            data-yours={yours.has(card.id) || undefined}
            style={{ '--deal': index } as React.CSSProperties}
          >
            <div className="ws-card-body">
              <section className="ws-card-face" aria-hidden={back}>
                <p className="ws-card-index" aria-hidden="true">
                  <b>{card.currency}</b>
                  <i>V</i>
                </p>
                <p className="ws-card-tag">
                  {yours.has(card.id)
                    ? t('From your request', 'Из вашей заявки')
                    : t('Checked corridor', 'Проверенный коридор')}
                </p>
                <h3>{pick(card.name)}</h3>
                <p className="ws-card-methods">
                  {signatureMethods(card.methods)
                    .map((method) => paymentMethodLabel(method, language))
                    .join('\u00a0· ')}
                </p>
                {card.lines.length > 0 && (
                  <p className="ws-card-providers">
                    <span>{t('Providers checked', 'Проверены')}</span>
                    {card.lines.map((line) => line.name).join(', ')}
                  </p>
                )}
                {card.reviewed && (
                  <p className="ws-card-date">
                    {t('Checked', 'Сверено')} {day(card.reviewed)}
                  </p>
                )}
                <p className="ws-card-index ws-card-index-end" aria-hidden="true">
                  <b>{card.currency}</b>
                  <i>V</i>
                </p>
              </section>
              <section className="ws-card-back" aria-hidden={!back}>
                <h3>{pick(card.name)}</h3>
                {card.lines.length ? (
                  <ul>
                    {card.lines.map((line) => (
                      <li key={line.name}>
                        <strong>{line.name}</strong>
                        <span>
                          <Kept>
                            {[line.entity, line.settlement].map(pick).filter(Boolean).join(', ')}
                          </Kept>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-card-about">
                    <Kept>{pick(card.about)}</Kept>
                  </p>
                )}
                <NLink to={card.path} tabIndex={back ? undefined : -1}>
                  {pick(card.more)}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </NLink>
              </section>
            </div>
            <button
              type="button"
              className="ws-card-turn"
              aria-pressed={back}
              aria-label={
                back
                  ? t(`Show the face of ${card.name.en}`, `Показать лицо карты: ${card.name.ru}`)
                  : t(`Turn ${card.name.en} over`, `Перевернуть карту: ${card.name.ru}`)
              }
              onClick={flip}
            >
              {back ? t('Face up', 'Лицом') : t('Turn over', 'Перевернуть')}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
