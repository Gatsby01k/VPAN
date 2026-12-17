import { Fragment, type CSSProperties, type ReactNode } from 'react';

/** A running head for each section: its number in the edition and a short label. */
export function Folio({
  n,
  children,
  light = false,
}: {
  n: string;
  children: ReactNode;
  light?: boolean;
}) {
  return (
    <p className="ed-folio" data-light={light || undefined}>
      <span className="ed-folio-n">№ {n}</span>
      <span className="ed-folio-rule" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** Words rise from a baseline mask when the heading first enters the viewport. */
export function Lines({ children }: { children: string }) {
  return (
    <>
      {children.split(' ').map((word, i, words) => (
        <Fragment key={i}>
          <span className="ed-word" style={{ '--i': i } as CSSProperties}>
            <span>{word}</span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </>
  );
}

/** Digits roll into place like a counter on a ledger. The plain value stays readable. */
export function Odometer({ value }: { value: number }) {
  const digits = String(value).split('');
  return (
    <span className="ed-odometer">
      <span className="sr-only">{value}</span>
      {digits.map((digit, i) => (
        <span
          className="ed-odometer-col"
          aria-hidden="true"
          key={i}
          style={{ '--d': Number(digit), '--i': i } as CSSProperties}
        >
          <span>
            {'0123456789'.split('').map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}
