/* The desk session: a random token the server gives for a one-time code from the operator's
   Telegram chat. It lives in this browser and reaches the server only in a request header, where
   the operations key goes. The key itself is never kept. */
const store = 'vladdos-desk-v1';

export function savedSession() {
  try {
    const session = localStorage.getItem(store) ?? '';
    return /^[A-Za-z0-9_-]{43}$/.test(session) ? session : '';
  } catch {
    return '';
  }
}

export function keepSession(session: string) {
  try {
    if (session) localStorage.setItem(store, session);
    else localStorage.removeItem(store);
  } catch {
    /* The session then lasts as long as this page. */
  }
}

/* What an address asks for. The button beside a code leads to /admin#enter=CODE&request=REFERENCE,
   the one under an alert to /admin#REFERENCE. */
export function readEntry(hash: string) {
  const given = new URLSearchParams(hash.slice(1));
  const code = given.get('enter');
  return { code: code ?? '', wanted: code === null ? hash.slice(1) : (given.get('request') ?? '') };
}
