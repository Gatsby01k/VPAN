/* The edition's motion layer. Everything here is an enhancement over server-rendered,
   fully visible content: nothing is hidden until this module has run, content already in
   view is never re-animated, and reduced motion turns the whole layer off. */

const motionQuery = '(prefers-reduced-motion: reduce)';
const finePointer = '(hover: hover) and (pointer: fine)';
let reveals: IntersectionObserver | null = null;
const waiting = new Set<HTMLElement>();

function inView(element: Element) {
  const box = element.getBoundingClientRect();
  return box.bottom > 0 && box.top < innerHeight && box.width + box.height > 0;
}

function reveal(element: HTMLElement, mode: 'yes' | 'instant') {
  element.dataset.revealed = mode;
  waiting.delete(element);
  reveals?.unobserve(element);
}

/* A fast fling or an anchor jump can carry an element past the viewport between two
   frames, so the observer never sees it intersect. Once scrolling settles, everything at
   or above the fold is shown: on screen with its entrance, above the screen at once. */
function sweep() {
  for (const element of waiting) {
    if (!element.isConnected) {
      waiting.delete(element);
      continue;
    }
    const box = element.getBoundingClientRect();
    if (box.top < innerHeight) reveal(element, box.bottom > 0 ? 'yes' : 'instant');
  }
}

/** Observe every unrevealed `[data-reveal]` element in the document. Safe to call often. */
export function observeReveals() {
  const root = document.documentElement;
  const pending = document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])');
  if (root.dataset.motion !== 'on' || !reveals) {
    pending.forEach((element) => (element.dataset.revealed = 'instant'));
    return;
  }
  pending.forEach((element) => {
    waiting.add(element);
    reveals!.observe(element);
  });
}

function headerState(signal: AbortSignal) {
  const root = document.documentElement;
  let last = scrollY;
  let frame = 0;
  let settle = 0;
  const read = () => {
    frame = 0;
    const y = scrollY;
    root.dataset.scrolled = y > 24 ? 'yes' : 'no';
    if (Math.abs(y - last) > 8) {
      root.dataset.scrollDir = y > last && y > 420 ? 'down' : 'up';
      last = y;
    }
  };
  read();
  addEventListener(
    'scroll',
    () => {
      frame ||= requestAnimationFrame(read);
      clearTimeout(settle);
      settle = window.setTimeout(sweep, 140);
    },
    { passive: true, signal },
  );
  signal.addEventListener('abort', () => clearTimeout(settle));
}

function magnets(signal: AbortSignal) {
  let active: HTMLElement | null = null;
  const release = () => {
    if (active) active.style.transform = '';
    active = null;
  };
  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const target = (event.target as Element | null)?.closest?.<HTMLElement>('[data-magnetic]');
      if (target !== active) release();
      if (!target) return;
      active = target;
      const box = target.getBoundingClientRect();
      const x = event.clientX - (box.left + box.width / 2);
      const y = event.clientY - (box.top + box.height / 2);
      target.style.transform = `translate3d(${x * 0.16}px, ${y * 0.3}px, 0)`;
    },
    { passive: true, signal },
  );
  document.addEventListener('pointerleave', release, { signal });
  addEventListener('blur', release, { signal });
}

/** Start the motion layer once per page load. Returns a disposer. */
export function startEditionMotion() {
  const root = document.documentElement;
  const events = new AbortController();
  headerState(events.signal);
  const reduced = matchMedia(motionQuery).matches;
  if (!reduced && 'IntersectionObserver' in window) {
    // Content already on screen stays exactly as rendered.
    document
      .querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])')
      .forEach((element) => {
        if (inView(element)) element.dataset.revealed = 'instant';
      });
    reveals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) reveal(entry.target as HTMLElement, 'yes');
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    root.dataset.motion = 'on';
    if (matchMedia(finePointer).matches) {
      magnets(events.signal);
    }
  }
  observeReveals();
  // Late content (a route, a language switch, a loaded list) joins the same layer.
  let scan = 0;
  const additions = new MutationObserver(() => {
    scan ||= requestAnimationFrame(() => {
      scan = 0;
      observeReveals();
    });
  });
  additions.observe(document.body, { childList: true, subtree: true });
  return () => {
    additions.disconnect();
    cancelAnimationFrame(scan);
    events.abort();
    reveals?.disconnect();
    reveals = null;
    waiting.clear();
    delete root.dataset.motion;
    document
      .querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])')
      .forEach((element) => (element.dataset.revealed = 'instant'));
  };
}
