import { timeLimit } from './timeLimit';

/* A requester's threads, remembered in this browser. The key alone opens a thread: it lives
   here and in the private link, and reaches the server only in a request header. */
export type SavedThread = { reference: string; key: string; at: string };

export type ThreadStation = 'tied' | 'read' | 'confirmed' | 'introduced' | 'sealed';
export type ThreadView = {
  reference: string;
  state: 'open' | 'closed';
  station: number;
  stations: { id: ThreadStation; at: string | null }[];
  receivedAt: string;
  closedAt: string | null;
  brief: {
    side: string;
    industry: string;
    companyType: string;
    countries: string[];
    methods: string[];
    capabilities: string[];
  };
  ask: string;
};

const store = 'vladdos-threads-v1';
const limit = 12;
export const threadsChanged = 'vn:threads';
export const isThreadKey = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);

/** 32 random bytes in base64url. The server keeps only a digest of it. */
export function newThreadKey() {
  let text = '';
  for (const byte of crypto.getRandomValues(new Uint8Array(32))) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function savedThreads(): SavedThread[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(store) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is SavedThread =>
          !!entry &&
          isThreadKey(entry.key) &&
          typeof entry.reference === 'string' &&
          typeof entry.at === 'string',
      )
      .slice(0, limit);
  } catch {
    return [];
  }
}

function write(list: SavedThread[]) {
  try {
    if (list.length) localStorage.setItem(store, JSON.stringify(list.slice(0, limit)));
    else localStorage.removeItem(store);
  } catch {
    // Storage may be disabled; the private link still opens the thread.
  }
  window.dispatchEvent(new Event(threadsChanged));
}

export function rememberThread(entry: SavedThread) {
  const known = savedThreads();
  if (known.some((saved) => saved.key === entry.key && saved.reference === entry.reference)) return;
  write([entry, ...known.filter((saved) => saved.key !== entry.key)]);
}

export function forgetThread(key: string) {
  write(savedThreads().filter((saved) => saved.key !== key));
}

/** The private link: the key rides in the fragment, which browsers never send to a server. */
export const threadPath = (key: string) => '/thread#' + key;

export async function loadThread(key: string, signal?: AbortSignal) {
  const response = await fetch('/api/thread', {
    headers: { 'X-Thread-Key': key },
    cache: 'no-store',
    signal: timeLimit(12000, signal),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Thread unavailable');
  const view = (await response.json()) as ThreadView;
  if (!/^VN-\d{4}-[A-F0-9]{10}$/.test(view?.reference || '') || !Array.isArray(view.stations))
    throw new Error('Thread unavailable');
  return view;
}
