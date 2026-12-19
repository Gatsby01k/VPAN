import { useEffect, useRef } from 'react';

export type ThreadKind = 'origin' | 'pass' | 'dive' | 'rise' | 'end';

/** A point the page thread passes through. Its position is set in CSS for each breakpoint;
    a point that is not displayed is skipped. A `bare` point brings its own grommet. */
export function ThreadPoint({
  kind,
  className = '',
  bare = false,
}: {
  kind: ThreadKind;
  className?: string;
  bare?: boolean;
}) {
  return (
    <i
      className={('thread-at ' + className).trim()}
      data-thread={kind}
      data-thread-eyelet={bare ? 'none' : undefined}
      aria-hidden="true"
    />
  );
}

/** The fuchsia cord leaves the cover through its brass eyelet and leads the reader down the
    page: a needle sews it in as you scroll, it passes under the dark plates, and a passing
    pointer plucks it. Purely decorative, drawn on the client after the page is usable. */
export function PageThread() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = layer.current;
    const home = element?.parentElement;
    if (!element || !home) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import('./page-thread')
      .then(({ mountPageThread }) => {
        if (!cancelled) dispose = mountPageThread(home, element);
      })
      .catch(() => {
        // The page is complete without its thread.
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);
  return <div ref={layer} className="page-thread" aria-hidden="true" />;
}
