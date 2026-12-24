import { useEffect, type RefObject } from 'react';
import type { LivingPlate } from '../stage/plate';

/** The reader asked for a still page, or for a light one. */
export function stillPage() {
  const line = (navigator as { connection?: { saveData?: boolean } }).connection;
  return matchMedia('(prefers-reduced-motion: reduce)').matches || !!line?.saveData;
}

/** Runs the job once the page has loaded and rests; the answer calls it off. */
export function whenIdle(job: () => unknown) {
  let timer = 0;
  let idle = 0;
  const rest = () => {
    if ('requestIdleCallback' in window) idle = requestIdleCallback(() => job(), { timeout: 1500 });
    else timer = setTimeout(job, 250) as unknown as number;
  };
  if (document.readyState === 'complete') rest();
  else addEventListener('load', rest, { once: true });
  return () => {
    removeEventListener('load', rest);
    if (idle) cancelIdleCallback(idle);
    clearTimeout(timer);
  };
}

/** Brings the printed plate of a cover to life. The drawing engine is fetched after the page. */
export function useLivingPlate(
  image: RefObject<HTMLImageElement | null>,
  art?: string,
  reach?: number,
) {
  useEffect(() => {
    const picture = image.current;
    if (!art || !picture || stillPage()) return;
    let gone = false;
    let living: LivingPlate | null = null;
    const cancel = whenIdle(async () => {
      try {
        const { isPlate, playPlate } = await import('../stage/plate');
        if (gone || !isPlate(art)) return;
        living = await playPlate(picture, art, reach);
        if (gone) living?.stop();
      } catch {
        // The printed plate stays.
      }
    });
    return () => {
      gone = true;
      cancel();
      living?.stop();
    };
  }, [art, image, reach]);
}
