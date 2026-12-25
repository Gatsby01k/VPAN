/* Where a page stands when it opens. A link to a place goes straight there, Back and Forward return
   to where the reader left off, and a page that is still growing is held at that spot until it has
   settled or the reader moves it. One hand does all of this: two at once, one of them gliding,
   used to carry the page a screen or more past the place. */

const store = 'vladdos-places-v1';
const kept = 40;
const gestures = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
let places: Map<string, number> | undefined;
let here = '';
let release: (() => void) | undefined;
// The words can be read before the scripts have come: a page the reader has moved is left alone.
let moved = false;
if (typeof window !== 'undefined')
  for (const type of gestures)
    window.addEventListener(type, () => (moved = true), { once: true, passive: true });

function known() {
  if (places) return places;
  places = new Map();
  try {
    for (const [spot, y] of JSON.parse(sessionStorage.getItem(store) ?? '[]')) places.set(spot, y);
  } catch {
    /* Storage may be disabled: the places of this document are enough. */
  }
  return places;
}

/** Writes down where the reader stands, unless the page is still being brought to its place. */
export function notePlace() {
  if (release || !here) return;
  known().delete(here);
  known().set(here, Math.round(window.scrollY));
}

/** The reader is on another entry of the history: returns where it was left, if it was seen. */
export function enterPlace({ key, pathname, hash }: Record<'key' | 'pathname' | 'hash', string>) {
  release?.();
  here = [key, pathname, hash].join(' ');
  return known().get(here);
}

/** Puts the page at a height or at an element and keeps it there while it grows. */
export function holdPlace(target: number | string) {
  release?.();
  const put = () => {
    if (typeof target === 'number') window.scrollTo({ top: target, behavior: 'instant' });
    else document.getElementById(target)?.scrollIntoView({ behavior: 'instant' });
  };
  const growing = new ResizeObserver(put);
  const hands = new AbortController();
  const settle = () => {
    release?.();
    notePlace();
  };
  const timer = window.setTimeout(settle, 3000);
  release = () => {
    release = undefined;
    growing.disconnect();
    hands.abort();
    window.clearTimeout(timer);
  };
  for (const type of gestures)
    window.addEventListener(type, settle, { passive: true, signal: hands.signal });
  growing.observe(document.body);
  put();
}

/** Brings a page that has just come from the server to its place. */
export function openPlace(left: number | undefined, anchor: string) {
  if (moved) return;
  const [opening] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const again = opening?.type === 'reload' || opening?.type === 'back_forward';
  if (again && left !== undefined) holdPlace(left);
  // The browser has already gone to a place that was in the page as it came.
  else if (anchor && !window.scrollY) holdPlace(anchor);
}

export function startPlaces() {
  const life = new AbortController();
  const { signal } = life;
  history.scrollRestoration = 'manual';
  // The place is read when the page has come to rest or is about to be left, never while it moves:
  // asking for it in the middle of a frame would have the page laid out twice.
  let rest = 0;
  window.addEventListener(
    'scroll',
    () => {
      window.clearTimeout(rest);
      rest = window.setTimeout(notePlace, 140);
    },
    { passive: true, signal },
  );
  for (const type of ['click', 'popstate'])
    window.addEventListener(type, notePlace, { capture: true, signal });
  // The browser itself puts a reloaded page back; it is told so as the page is left.
  window.addEventListener(
    'pagehide',
    () => {
      notePlace();
      history.scrollRestoration = 'auto';
      try {
        sessionStorage.setItem(store, JSON.stringify([...known()].slice(-kept)));
      } catch {
        /* As above. */
      }
    },
    { signal },
  );
  window.addEventListener('pageshow', () => (history.scrollRestoration = 'manual'), { signal });
  // From now on links within the page glide (styles.css). Before, they would fight the opening.
  const arrive = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => (document.documentElement.dataset.arrived = '')),
    );
  if (document.readyState === 'complete') arrive();
  else window.addEventListener('load', arrive, { signal });
  return () => life.abort();
}
