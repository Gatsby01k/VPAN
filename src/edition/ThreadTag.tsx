import { useEffect, useRef } from 'react';

/** The brass tag a sent request hangs on. Painted for the eye only: the reference it carries
 *  is always printed as text beside it. */
export function ThreadTag({ reference, caption }: { reference: string; caption: string }) {
  const root = useRef<HTMLDivElement>(null);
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
