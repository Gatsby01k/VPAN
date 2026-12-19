import { useEffect, useLayoutEffect, useRef } from 'react';
import { ThreadPoint } from './PageThread';

/** Whether the page thread can take this tag: its cord must be above the page here, between
 *  the eyelet it leaves by and the next one it dives into. */
function withinReach(node: HTMLElement) {
  const home = node.closest('[data-page-thread]');
  if (!home) return false;
  let above = false;
  for (const point of home.querySelectorAll<HTMLElement>('[data-thread]')) {
    if (node.contains(point)) return above;
    if (!point.getClientRects().length) continue;
    const kind = point.dataset.thread;
    if (kind === 'origin' || kind === 'rise') above = true;
    else if (kind !== 'pass') above = false;
  }
  return false;
}

/** The brass tag a sent request hangs on. Painted for the eye only: the reference it carries
 *  is always printed as text beside it. Where the page's own thread runs past, it is sewn into
 *  the tag's grommet; anywhere else the tag is lowered on a loop of the same cord. */
export function ThreadTag({ reference, caption }: { reference: string; caption: string }) {
  const root = useRef<HTMLDivElement>(null);
  // Settled before the first paint, so the receipt never shifts under the tag.
  useLayoutEffect(() => {
    const node = root.current;
    node?.toggleAttribute('data-hung', withinReach(node));
  }, []);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let engine: { destroy(): void } | undefined;
    let gone = false;
    // The painter is fetched only once a tag is needed, and never runs on the server.
    void import('./thread-tag').then(({ mountThreadTag }) => {
      if (!gone) engine = mountThreadTag(node, { reference, caption });
    });
    return () => {
      gone = true;
      engine?.destroy();
    };
  }, [reference, caption]);
  return (
    <div className="thread-tag" ref={root} aria-hidden="true">
      <canvas />
      <ThreadPoint kind="dive" bare />
    </div>
  );
}

/** A request's day as the tag carries it: 19 Dec 2026. */
export const tagDay = (iso: string, language: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'ru' ? 'ru' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
    .format(date)
    .replace(/\s*г\.$/, '');
};
