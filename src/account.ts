/* The workspace session: a random token from a sign-in by email code. It lives in this browser
   and reaches the server only in a request header, like a thread key. */
import { isThreadKey, rememberThread, savedThreads, type ThreadView } from './threads';
import { timeLimit } from './timeLimit';

export type WorkspaceThread = { key: string; linkedAt?: string; view: ThreadView };
export type Referral = {
  receivedAt: string;
  station: number;
  closed: boolean;
  claim: 'pending' | 'accepted' | 'disputed' | 'rejected';
};
export type Partner = {
  code: string;
  name: string;
  since: string;
  link: string;
  referrals: Referral[];
};
export type Workspace = {
  account: { email: string; since: string };
  threads: WorkspaceThread[];
  unavailable: number;
  partner: Partner | null;
};
export type AccountError = Error & { code?: string; left?: number; wait?: number; status?: number };

const store = 'vladdos-workspace-v1';
export const accountChanged = 'vn:account';
const sessionPattern = /^[A-Za-z0-9_-]{43}$/;

export function savedSession(): { session: string; email: string } | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(store) || 'null');
    if (
      value &&
      typeof value === 'object' &&
      'session' in value &&
      'email' in value &&
      typeof value.session === 'string' &&
      typeof value.email === 'string' &&
      sessionPattern.test(value.session)
    )
      return { session: value.session, email: value.email };
  } catch {
    /* Storage may be disabled. */
  }
  return null;
}

function keep(value: { session: string; email: string } | null) {
  try {
    if (value) localStorage.setItem(store, JSON.stringify(value));
    else localStorage.removeItem(store);
  } catch {
    /* The session then lasts as long as this page. */
  }
  window.dispatchEvent(new Event(accountChanged));
}

async function call<T>(path: string, init: { method?: string; body?: unknown; session?: string }) {
  const response = await fetch('/api/account' + path, {
    method: init.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(init.session ? { 'X-Account-Session': init.session } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    signal: timeLimit(15000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error: AccountError = new Error(
      typeof data.error === 'string' ? data.error : 'Request failed',
    );
    error.status = response.status;
    error.code = typeof data.code === 'string' ? data.code : '';
    if (typeof data.left === 'number') error.left = data.left;
    if (typeof data.wait === 'number') error.wait = data.wait;
    throw error;
  }
  return data as T;
}

export const requestCode = (email: string, language: 'en' | 'ru') =>
  call<{ sent: true; expiresIn: number }>('/code', {
    method: 'POST',
    body: { email, language },
  });

export async function signIn(email: string, code: string) {
  const result = await call<{ session: string; account: { email: string } }>('/session', {
    method: 'POST',
    body: { email, code },
  });
  keep({ session: result.session, email: result.account.email });
  return result;
}

/** Every thread this browser holds joins the account, and every thread the account holds is
 *  remembered here, so the header and the thread page know them on this device too. */
export async function openWorkspace(session: string) {
  const local = savedThreads().map((saved) => saved.key);
  let space = await call<Workspace & { linked?: number }>('', { session });
  const missing = local.filter((key) => !space.threads.some((item) => item.key === key));
  if (missing.length)
    space = await call<Workspace & { linked: number }>('/threads', {
      method: 'POST',
      session,
      body: { keys: missing },
    });
  for (const item of [...space.threads].reverse())
    if (isThreadKey(item.key))
      rememberThread({ reference: item.view.reference, key: item.key, at: item.view.receivedAt });
  return space;
}

export async function signOut() {
  const saved = savedSession();
  keep(null);
  if (saved)
    await call('/sign-out', { method: 'POST', session: saved.session }).catch(() => undefined);
}

export const forgetSession = () => keep(null);

export const becomePartner = (session: string, name: string, code: string) =>
  call<{ partner: Partner }>('/partner', { method: 'POST', session, body: { name, code } });

/** A readable referral code from a name: Latin letters, digits and dashes. */
export function suggestCode(name: string) {
  const latin = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return latin.length >= 3 ? latin : '';
}
