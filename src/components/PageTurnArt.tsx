import { useEffect } from 'react';
import { stillPage, whenIdle } from '../edition/living-plate';
import './page-turn.css';

const prints = ['/assets/film/bristles.webp', '/assets/vladdos-tag.svg'];

/** One stroke of the brush across the window: pink paint, the black cloth in its middle and the
    network's tag on it. pageTurn.ts draws it over the old page and takes it off the new one. */
export function PageTurnArt() {
  // The first stroke must not wait for its pictures.
  useEffect(() => {
    if (stillPage()) return;
    return whenIdle(() => {
      for (const src of prints) new Image().src = src;
    });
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
