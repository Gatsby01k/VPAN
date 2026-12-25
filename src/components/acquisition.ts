const KEY = 'vladdos-acquisition-v1';
export interface Attribution {
  source?: string;
  medium?: string;
  campaign?: string;
  ref?: string;
  landing?: string;
  referrer?: string;
  entry?: 'payment-atlas';
}
let attribution: Attribution | undefined;
/** True from the first page of a visit until that page has been counted. */
let arriving = false;
export function allowsAttribution() {
  return (
    typeof window !== 'undefined' &&
    navigator.doNotTrack !== '1' &&
    !(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  );
}
export function acquisition(): Attribution {
  if (!allowsAttribution()) return {};
  if (attribution) return attribution;
  const params = new URLSearchParams(window.location.search);
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (
      saved &&
      saved.version === 1 &&
      saved.value &&
      typeof saved.value === 'object' &&
      !Array.isArray(saved.value)
    ) {
      // First touch is immutable within this browser session, including across explicit campaign links.
      const clean: Attribution = {};
      for (const key of ['source', 'medium', 'campaign', 'ref'] as const)
        if (
          typeof saved.value[key] === 'string' &&
          /^[\p{L}\p{N} ._-]{1,100}$/u.test(saved.value[key])
        )
          clean[key] = saved.value[key];
      if (
        typeof saved.value.landing === 'string' &&
        /^\/(?:[a-z0-9-]+\/?)*$/.test(saved.value.landing)
      )
        clean.landing = saved.value.landing.slice(0, 180);
      if (
        typeof saved.value.referrer === 'string' &&
        /^[a-z0-9.-]{1,120}$/i.test(saved.value.referrer)
      )
        clean.referrer = saved.value.referrer;
      return (attribution = clean);
    }
  } catch {
    /* Attribution is optional. */
  }
  const value: Attribution = {};
  for (const [key, query] of [
    ['source', 'utm_source'],
    ['medium', 'utm_medium'],
    ['campaign', 'utm_campaign'],
    ['ref', 'ref'],
  ] as const) {
    const entry = params.get(query) || '';
    if (/^[\p{L}\p{N} ._-]{1,100}$/u.test(entry)) value[key] = entry;
  }
  if (/^\/(?:[a-z0-9-]+\/?)*$/.test(window.location.pathname))
    value.landing = window.location.pathname.slice(0, 180);
  try {
    const referrer = new URL(document.referrer);
    if (referrer.origin !== window.location.origin)
      value.referrer = referrer.hostname.slice(0, 120);
  } catch {
    /* Direct entry. */
  }
  attribution = value;
  arriving = true;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ version: 1, value }));
  } catch {
    /* An in-memory source still reaches the application. */
  }
  return value;
}
/** Counts one thing on this page, for a reader who has not asked to be left out. */
function count(route: 'events' | 'clicks', what: Record<string, unknown>) {
  if (!allowsAttribution()) return;
  void fetch('/api/' + route, {
    method: 'POST',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...what, attribution: acquisition() }),
  }).catch(() => {});
}
export function recordPage(path: string) {
  acquisition();
  count('events', { path, visit: arriving || undefined });
  arriving = false;
}
/* Links out of the site stay plain links. One listener counts each press on them, by the main
   button, the middle one or a key: a partner's offer by its name and place, any other by the
   address it leads to. */
export function countOutbound() {
  const press = (event: MouseEvent) => {
    if (event.button > 1 || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href^="http"]');
    if (!link || link.origin === window.location.origin) return;
    const { partner, place } = link.dataset;
    count('clicks', {
      path: window.location.pathname,
      ...(partner ? { program: partner, place } : { url: link.getAttribute('href') }),
    });
  };
  document.addEventListener('click', press);
  document.addEventListener('auxclick', press);
  return () => {
    document.removeEventListener('click', press);
    document.removeEventListener('auxclick', press);
  };
}
