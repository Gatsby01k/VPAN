import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

/* The inner pages open like the workspace: a drawn plate across the page, the boy on the cloth to
   the left and the page's title set on the paper to the right. Below the width where the paper
   holds a column, the plate becomes a frame on the scene and the title follows it. On scroll the
   plate comes closer while the title leaves faster, so the two read as two planes. */
const phone = '(max-width: 759px)';
const plate = (art: string, width?: 800 | 1100) =>
  `/assets/pages/${art}${width ? '-' + width : ''}.webp`;

/* The title runs as large as the paper allows, yet its widest word still has to fit the column.
   A rough width for each letter, in em, is enough: the stylesheet scales it for each face. */
const narrowLetters = /[fijlrtIJ.,:;!?'’()«»\-іїІЇ\u00a0]/;
const wideLetters = /[mwMWшщжмюыфШЩЖМЮЫФ]/;
const capitalLetters = /[A-ZА-ЯЁ]/;

function widestWord(...parts: ReactNode[]) {
  let widest = 0;
  for (const part of parts) {
    if (typeof part !== 'string') continue;
    // A word held to its neighbour by a no-break space counts with it.
    for (const word of part.split(/[ \n]+/)) {
      let em = 0;
      for (const letter of word) {
        if (narrowLetters.test(letter)) em += 0.3;
        else if (wideLetters.test(letter)) em += 0.78;
        else em += capitalLetters.test(letter) ? 0.66 : 0.5;
      }
      widest = Math.max(widest, em);
    }
  }
  return widest;
}

function usePush<T extends HTMLElement>() {
  const node = useRef<T>(null);
  useEffect(() => {
    const cover = node.current;
    if (!cover || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const push = () => {
      frame = 0;
      const box = cover.getBoundingClientRect();
      const value = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height)));
      cover.style.setProperty('--push', value.toFixed(3));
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
  /** A plate in /assets/pages; without one the cover is set on paper alone. */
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
  const word = widestWord(title, accent);
  const style = {
    ...(paper && { '--pg-paper': `${paper}vw` }),
    ...(word && { '--pg-word': word.toFixed(2) }),
  } as CSSProperties;
  return (
    <header
      ref={cover}
      className={art ? 'pg-cover' : 'pg-cover pg-cover-plain'}
      style={style}
      data-plate={art}
    >
      {art && (
        <div className="pg-cover-art" aria-hidden="true">
          <picture>
            <source
              media={phone}
              srcSet={`${plate(art, 800)} 800w, ${plate(art, 1100)} 1100w`}
              sizes="143vw"
            />
            <img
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
