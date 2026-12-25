import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { lineWidth } from './letters';
import { useLivingPlate } from './living-plate';
import { clothOf } from './plate-cloth';

/* The inner pages open like the workspace: a drawn plate across the page, the boy on the cloth to
   the left and the page's title set on the paper to the right. On a phone held upright the paper
   holds no column: the plate becomes a frame on the scene and the title follows it. On scroll the
   plate comes closer while the title leaves faster, so the two read as two planes. */
const phone = '(max-width: 759px)';
const plate = (art: string, width?: 800 | 1100) =>
  `/assets/pages/${art}${width ? '-' + width : ''}.webp`;

/* The title runs as large as the paper allows. Two short phrases stand on two whole lines, set a
   little smaller for it; a longer title breaks between its words, and the widest word has to fit. */
const longest = 7.9;
function titleWidth(...parts: ReactNode[]) {
  const phrases = parts.filter((part) => typeof part === 'string');
  // Next to the estimate Bodoni runs a little wider, Cormorant narrower.
  const face = phrases.some((phrase) => /[а-яё]/i.test(phrase)) ? 0.96 : 1.07;
  const widest = (lines: string[]) => face * Math.max(0, ...lines.map(lineWidth));
  const whole = widest(phrases);
  // A word held to its neighbour by a no-break space counts with it.
  return whole <= longest ? whole : widest(phrases.flatMap((phrase) => phrase.split(/[ \n]+/)));
}

/** Moves the two planes in a browser that cannot do it by itself: elsewhere they follow the scroll
    in pages.css, and the page's own thread has nothing to do. */
function usePush<T extends HTMLElement>() {
  const node = useRef<T>(null);
  useEffect(() => {
    const cover = node.current;
    if (!cover || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (CSS.supports('animation-timeline: view()')) return;
    let frame = 0;
    const push = () => {
      frame = 0;
      const box = cover.getBoundingClientRect();
      const value = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height))).toFixed(3);
      // Told to the moving parts alone: said to the cover, it would restyle every field on it.
      for (const plane of cover.querySelectorAll<HTMLElement>('img, canvas, .pg-cover-page'))
        plane.style.setProperty('--push', value);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(push);
    };
    push();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return node;
}

export function PageCover({
  art,
  folio,
  title,
  accent,
  lead,
  children,
  paper,
}: {
  /** A plate in /assets/pages; without one the title stands on the bare cloth. */
  art?: string;
  folio: ReactNode;
  title: ReactNode;
  accent?: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
  /** Where the plate's clean paper begins, as a share of its width. */
  paper?: number;
}) {
  const cover = usePush<HTMLElement>();
  const image = useRef<HTMLImageElement>(null);
  useLivingPlate(image, art);
  const line = titleWidth(title, accent);
  const style = {
    ...(paper && { '--pg-paper': `${paper}vw` }),
    ...(line && { '--pg-line': line.toFixed(2) }),
    ...(art && clothOf(art)),
  } as CSSProperties;
  return (
    <header
      ref={cover}
      className={art ? 'pg-cover' : 'pg-cover pg-cover-plain'}
      style={style}
      data-plate={art}
    >
      {art && (
        <div className="pg-cover-art" aria-hidden="true" data-page-art="">
          <div className="pg-cover-plate">
            <picture>
              <source
                media={phone}
                srcSet={`${plate(art, 800)} 800w, ${plate(art, 1100)} 1100w`}
                sizes="143vw"
              />
              <img
                ref={image}
                src={plate(art)}
                srcSet={`${plate(art, 1100)} 1100w, ${plate(art)} 1536w`}
                sizes="100vw"
                width={1536}
                height={1024}
                alt=""
                fetchPriority="high"
                decoding="async"
              />
            </picture>
          </div>
          <div className="pg-cover-foot">
            <i className="torn" data-at="foot" />
          </div>
        </div>
      )}
      {!art && (
        <>
          <i className="brush" data-shape="a" aria-hidden="true" />
          <i className="torn" data-at="foot" aria-hidden="true" />
        </>
      )}
      <div className="pg-cover-page">
        <p className="pg-dateline">{folio}</p>
        <h1 className="pg-masthead">
          {title}
          {accent && (
            <>
              {' '}
              <em>{accent}</em>
            </>
          )}
        </h1>
        {lead && <p className="pg-lead">{lead}</p>}
        {children && <div className="pg-actions">{children}</div>}
      </div>
    </header>
  );
}

/* A chapter opens with its number large in the margin, a short label under it, and the title. */
export function ChapterHead({
  n,
  label,
  title,
  accent,
  lead,
  id,
  children,
}: {
  n: string;
  label: ReactNode;
  title: ReactNode;
  accent?: ReactNode;
  lead?: ReactNode;
  id?: string;
  /** What to do about it: buttons and links in the title's own column. */
  children?: ReactNode;
}) {
  return (
    <div className="pg-head">
      <p className="pg-folio">
        <i>{n}</i>
        <span>{label}</span>
      </p>
      <h2 id={id}>
        {title}
        {accent && (
          <>
            {' '}
            <em>{accent}</em>
          </>
        )}
      </h2>
      {lead && <p className="pg-head-lead">{lead}</p>}
      {children && <div className="pg-actions">{children}</div>}
    </div>
  );
}
