import { arrow, icons, plus } from './ink-paths';
import './ink.css';

/* The site's small signs, all drawn by one pen (scripts/draw-icons.mjs). They take the colour of
   the words they stand by; --sign sets their size: 17px beside a label unless a style says more. */
const frame = { viewBox: '0 0 24 24', 'aria-hidden': true, focusable: false } as const;

/** Where a link leads: on to another page, down or up this one, back to the last, out of the site. */
type Way = 'on' | 'down' | 'up' | 'back' | 'out';
export function Arrow({ way = 'on' }: { way?: Way }) {
  return (
    <svg className="ink ink-arrow" data-way={way} {...frame}>
      <path d={arrow[0]} />
      <path d={arrow[1]} />
    </svg>
  );
}

/** The words of a link that may run over two lines, with the arrow held to the last of them. */
export function Onward({ words, way }: { words: string; way?: Way }) {
  const last = words.lastIndexOf(' ') + 1;
  return (
    <>
      {words.slice(0, last)}
      <span className="ink-last">
        {words.slice(last)}
        <Arrow way={way} />
      </span>
    </>
  );
}

export function Sign({ name }: { name: keyof typeof icons }) {
  return (
    <svg className="ink" data-sign={name} {...frame}>
      <path d={icons[name]} />
    </svg>
  );
}

/** A plus: it adds something, or opens a disclosure and then lays its upright down. */
export function Plus() {
  return (
    <svg className="ink ink-plus" {...frame}>
      <path d={plus[0]} />
      <path d={plus[1]} />
    </svg>
  );
}

/** One of the six tools, by the thing the boy holds on its cover. */
export type Tool = 'scales' | 'letter' | 'key' | 'world' | 'clasp' | 'book';
export function ToolSign({ name }: { name: Tool }) {
  return (
    <svg className="tool-sign" {...frame}>
      <use href={'/assets/tools.svg#' + name} />
    </svg>
  );
}
