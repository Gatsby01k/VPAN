import { useEffect } from 'react';
import { stillPage } from '../edition/living-plate';
import './page-turn.css';

const prints = ['/assets/film/bristles.webp', '/assets/vladdos-tag.svg'];

/** One stroke of the brush across the window: pink paint, the black cloth in its middle and the
    network's tag on it. pageTurn.ts draws it over the old page and takes it off the new one. */
export function PageTurnArt() {
  // The first stroke must not wait for its pictures: they set off with the reader's hand, which
  // moves, touches or presses a key before it can open a link.
  useEffect(() => {
    if (stillPage()) return;
    const hand = new AbortController();
    const fetchPrints = () => {
      hand.abort();
      for (const src of prints) new Image().src = src;
    };
    for (const sign of ['pointermove', 'pointerdown', 'keydown', 'scroll'])
      addEventListener(sign, fetchPrints, { passive: true, signal: hand.signal });
    return () => hand.abort();
  }, []);

  return (
    <div className="page-turn" aria-hidden="true" inert>
      <div className="page-turn-stroke">
        <i className="page-turn-paint" />
        <i className="page-turn-cloth" />
        <i className="page-turn-tag" />
      </div>
    </div>
  );
}
