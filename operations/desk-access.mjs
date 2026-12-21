import crypto from 'node:crypto';

/* The second way into the desk, beside the operations key.
   - The operator asks for a code on the sign-in page. It goes only to the private Telegram chat
     that receives every request: as a button for this device and as digits for another one. It
     works once, for ten minutes, and opens a session in the browser that used it. So whoever
     reads that chat can open the desk.
   - The session is a random token. The browser keeps it and presents it in a header, never in a
     cookie or an address.
   - The server stores digests made with the operations key, so a new key ends every code and
     session given out under the old one. */

export const accessLimits = {
  codeLife: 10 * 60 * 1000,
  codeWait: 30 * 1000,
  codesPerHour: 20,
  sessionLife: 30 * 24 * 60 * 60 * 1000,
};
const hour = 60 * 60 * 1000;
const codeLength = 12;
const fail = (message, status) => Object.assign(new Error(message), { status });

const letters = {
  en: {
    title: 'Sign in to Deal Desk',
    code: 'The button opens the desk here. For another device, the code is ',
    note: 'It works once, within 10 minutes. If you did not ask to sign in, do not press the button and tell nobody the code.',
    button: 'Sign in',
  },
  ru: {
    title: 'Вход в Deal Desk',
    code: 'Кнопка откроет стол здесь. Для другого устройства — код ',
    note: 'Сработает один раз, в течение 10 минут. Если вы не просили вход, не нажимайте кнопку и никому не говорите код.',
    button: 'Войти',
  },
};

export function createDeskAccess(db, { key, telegram, site, initialize = true, now = Date.now }) {
  if (initialize)
    db.exec(`
      CREATE TABLE IF NOT EXISTS desk_codes (digest TEXT PRIMARY KEY, sent_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS desk_sessions (digest TEXT PRIMARY KEY, key_digest TEXT NOT NULL, created_at TEXT NOT NULL, expires_at INTEGER NOT NULL);
    `);
  const digest = (value) => crypto.createHmac('sha256', key).update(value).digest('hex');
  const keyDigest = digest('operations key');

  function message(code, { language, request }) {
    const russian = language !== 'en';
    const letter = letters[russian ? 'ru' : 'en'];
    const digits = code.match(/\d{4}/g).join(' ');
    const before = letter.title + '\n' + letter.code;
    // The request whose alert led here opens after the sign-in. Its number is not a secret.
    const wanted = /^[A-Z0-9][A-Z0-9-]{3,39}$/.test(request) ? '&request=' + request : '';
    // The code stands after the #, so it reaches neither a server log nor a referrer.
    const entry = `/admin${russian ? '?lang=ru' : ''}#enter=${code}${wanted}`;
    return {
      text: before + digits + '\n' + letter.note,
      entities: [
        { type: 'bold', offset: 0, length: letter.title.length },
        { type: 'code', offset: before.length, length: digits.length },
      ],
      buttons: [[{ text: letter.button, url: new URL(entry, site).href }]],
      silent: true,
    };
  }

  async function sendCode(body = {}) {
    const chat = telegram.chat();
    if (!key || !chat)
      throw fail('Telegram is not connected to this desk. Use the operations key.', 409);
    const at = now();
    db.prepare('DELETE FROM desk_codes WHERE sent_at<=?').run(at - hour);
    const recent = db
      .prepare('SELECT COUNT(*) AS count, MAX(sent_at) AS sent_at FROM desk_codes')
      .get();
    if (recent.count && at - recent.sent_at < accessLimits.codeWait)
      throw fail('Wait half a minute before asking for another code.', 429);
    if (recent.count >= accessLimits.codesPerHour)
      throw fail('Too many codes within an hour. Use the operations key or try later.', 429);
    const code = String(crypto.randomInt(10 ** codeLength)).padStart(codeLength, '0');
    db.prepare('INSERT INTO desk_codes(digest,sent_at) VALUES(?,?)').run(digest(code), at);
    try {
      await telegram.send(chat, { messages: [message(code, body)] });
    } catch (error) {
      // A code that surely never arrived must not open anything later.
      if (!error.uncertain) db.prepare('DELETE FROM desk_codes WHERE digest=?').run(digest(code));
      throw error;
    }
    return { sent: true };
  }

  function open(body = {}) {
    const at = now();
    // Checking the code and spending it is one step, so it cannot open two sessions.
    const code = db
      .prepare('DELETE FROM desk_codes WHERE digest=? AND sent_at>?')
      .run(digest(String(body.code ?? '').replace(/\D/g, '')), at - accessLimits.codeLife);
    if (!code.changes)
      throw fail(
        'This code did not work. Check the digits: it works once, within 10 minutes.',
        410,
      );
    const session = crypto.randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM desk_sessions WHERE expires_at<=? OR key_digest<>?').run(at, keyDigest);
    db.prepare(
      'INSERT INTO desk_sessions(digest,key_digest,created_at,expires_at) VALUES(?,?,?,?)',
    ).run(digest(session), keyDigest, new Date(at).toISOString(), at + accessLimits.sessionLife);
    return { session };
  }

  return {
    sendCode,
    open,
    allows: (session) =>
      /^[A-Za-z0-9_-]{43}$/.test(session) &&
      !!db
        .prepare('SELECT 1 FROM desk_sessions WHERE digest=? AND expires_at>?')
        .get(digest(session), now()),
    // Browsers signed in through Telegram, besides the one that asks.
    others: (session) =>
      db
        .prepare(
          'SELECT COUNT(*) AS count FROM desk_sessions WHERE digest<>? AND key_digest=? AND expires_at>?',
        )
        .get(digest(session), keyDigest, now()).count,
    close(session, others) {
      db.prepare(`DELETE FROM desk_sessions WHERE digest${others ? '<>' : '='}?`).run(
        digest(session),
      );
      return { ok: true };
    },
  };
}
