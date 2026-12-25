import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { bound } from '../wording';
import { useLocale } from '../locale';
import { Kept } from './Kept';
import '../pages/provider-fit.css';

/* The providers of a check, hung on the thread: it holds only the ones whose published model
   matches the reader's sentence. */
export type FitCard = {
  id: string;
  name: string;
  /** How well the published model fits; it ties the tag, leaves it loose or strikes it out. */
  fit: 'documented' | 'confirm' | 'local-entity-required' | 'refused';
  status: string;
  facts: { term: string; text: string }[];
  question: string;
  sources: { url: string; name: string }[];
  action?: ReactNode;
};

/* Tags change places when the setup changes; each slides from where it hung. */
function useShuffle(order: string) {
  const list = useRef<HTMLOListElement>(null);
  const hung = useRef<{ width: number; at: Map<Element, { x: number; y: number }> }>(undefined);
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const at = new Map(
      Array.from(node.children as HTMLCollectionOf<HTMLElement>, (tag) => [
        tag as Element,
        { x: tag.offsetLeft, y: tag.offsetTop },
      ]),
    );
    const before = hung.current;
    hung.current = { width: node.offsetWidth, at };
    if (
      before?.width !== node.offsetWidth ||
      !matchMedia('(prefers-reduced-motion: no-preference)').matches
    )
      return;
    const moves = Array.from(at).flatMap(([tag, { x, y }]) => {
      const was = before.at.get(tag);
      const from = was && { x: was.x - x, y: was.y - y };
      return from && Math.abs(from.x) + Math.abs(from.y) > 1 && 'animate' in tag
        ? tag.animate([{ translate: `${from.x}px ${from.y}px` }, { translate: 'none' }], {
            duration: 420,
            easing: 'cubic-bezier(.22, 1, .36, 1)',
          })
        : [];
    });
    return () => moves.forEach((move) => move.cancel());
  }, [order]);
  return list;
}

export function FitCards({ cards }: { cards: FitCard[] }) {
  const { t } = useLocale();
  const tags = useShuffle(cards.map(({ id, fit }) => id + fit).join());
  return (
    <ol
      className="fit-cards"
      ref={tags}
      data-long={cards.some(({ name }) => name.length > 9) || undefined}
      data-actions={cards.some(({ action }) => action) || undefined}
    >
      {cards.map((card) => (
        <li key={card.id} data-fit={card.fit}>
          <article aria-labelledby={'fit-' + card.id}>
            <h3 id={'fit-' + card.id}>{card.name}</h3>
            <p className="fit-status" key={card.status}>
              {card.status}
            </p>
            <dl className="fit-facts">
              {card.facts.map(({ term, text }) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>
                    <Kept>{bound(text)}</Kept>
                  </dd>
                </div>
              ))}
            </dl>
            <p className="fit-question">
              <strong>{t('Ask first', 'Спросите сначала')}</strong>
              <span>
                <Kept>{bound(card.question)}</Kept>
              </span>
            </p>
            {card.action}
            <ul className="fit-sources" aria-label={t('Provider sources', 'Источники провайдера')}>
              {card.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {bound(source.name)}
                  </a>
                </li>
              ))}
            </ul>
          </article>
        </li>
      ))}
    </ol>
  );
}
