import crypto from 'node:crypto';

/* The workspace behind a sent request: accounts for the people who send requests and for the
   partners who bring them.
   - Sign-in is a six-digit code sent to an email address. There is no password.
   - The session is a random token the browser keeps and presents in a header. The server keeps
     only its digest; it never travels in a cookie or in an address.
   - An account holds the threads its owner tied. Their keys are sealed with a server secret, so a
     database reader still cannot open anyone's thread, while a signed-in owner can open them on
     any device.
   - A partner account owns one referral code in the commercial ledger. A code is evidence of where
     a request came from, never an entitlement: attribution is decided on the desk. */

export const accountLimits = {
  codeLife: 10 * 60 * 1000,
  codeTries: 5,
  codeSends: 5,
  sendWindow: 60 * 60 * 1000,
  resendAfter: 30 * 1000,
  sessionLife: 30 * 24 * 60 * 60 * 1000,
  threads: 60,
  referrals: 50,
};
const fail = (message, status = 422, code = '', more = {}) =>
  Object.assign(new Error(message), { status, code, ...more });
const digest = (value) => crypto.createHash('sha256').update(value).digest('hex');
const iso = (ms) => new Date(ms).toISOString();
const emailPattern = /^[^\s@]{1,64}@[^\s@]{1,180}\.[^\s@.]{2,24}$/;
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const partnerPattern = /^[a-z0-9][a-z0-9_-]{2,59}$/;
// Kept in step with the desk's own stations (operations/desk.mjs).
const stationOfStatus = { review: 2, qualified: 3, discussion: 4, agreed: 5 };
const normalEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

const letters = {
  en: (code, site) => ({
    subject: `${code} is your VlaDDoS Network code`,
    text: `Your sign-in code: ${code}\n\nIt works for 10 minutes. If you did not ask to sign in, delete this email: nobody gets into your workspace without the code.\n\nVlaDDoS Network\n${site}/workspace`,
    intro: 'Your sign-in code',
    note: 'It works for 10 minutes. If you did not ask to sign in, delete this email: nobody gets into your workspace without the code.',
    link: site + '/workspace',
  }),
  ru: (code, site) => ({
    subject: `${code} — код входа в VlaDDoS Network`,
    text: `Ваш код входа: ${code}\n\nОн действует 10 минут. Если вы не запрашивали вход, удалите письмо: без кода в кабинет никто не попадёт.\n\nVlaDDoS Network\n${site}/workspace?lang=ru`,
    intro: 'Ваш код входа',
    note: 'Он действует 10 минут. Если вы не запрашивали вход, удалите письмо: без кода в кабинет никто не попадёт.',
    link: site + '/workspace?lang=ru',
  }),
};
// Plain markup every mail client renders: the code is the letter.
const letterHtml = ({ intro, note, link }, code) =>
  `<!doctype html><html><body style="margin:0;background:#f4e8d4;color:#241d19;font-family:Georgia,'Times New Roman',serif"><div style="max-width:480px;margin:0 auto;padding:40px 28px"><p style="margin:0 0 8px;font-size:15px;letter-spacing:.04em">VlaDDoS Network</p><p style="margin:28px 0 6px;font-size:17px">${intro}</p><p style="margin:0;font:600 44px/1.1 'Courier New',monospace;letter-spacing:.18em;color:#d81b6a">${code}</p><p style="margin:22px 0 0;font-size:15px;line-height:1.5">${note}</p><p style="margin:28px 0 0;font-size:14px"><a href="${link}" style="color:#241d19">${link.replace(/^https?:\/\//, '')}</a></p></div></body></html>`;

const atomic = (db, fn) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      error.rollbackFailed = true;
    }
    error.operation ||= 'account-transaction';
    throw error;
  }
};

export function createAccounts(
  db,
  {
    initialize = true,
    mail = null,
    thread,
    commercial,
    secret = '',
    publicSiteUrl = 'https://www.vladdos.com',
    now = Date.now,
  } = {},
) {
  if (initialize)
    db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL, seen_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS account_codes (email TEXT PRIMARY KEY, salt TEXT NOT NULL, digest TEXT NOT NULL, expires_at INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0, sends INTEGER NOT NULL DEFAULT 0, window_until INTEGER NOT NULL, sent_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS account_sessions (digest TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), created_at TEXT NOT NULL, expires_at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS idx_account_sessions_account ON account_sessions(account_id);
      CREATE TABLE IF NOT EXISTS account_threads (account_id TEXT NOT NULL REFERENCES accounts(id), opportunity_id TEXT NOT NULL REFERENCES opportunities(id), sealed_key TEXT NOT NULL, linked_at TEXT NOT NULL, PRIMARY KEY(account_id, opportunity_id));
      CREATE TABLE IF NOT EXISTS account_partners (account_id TEXT PRIMARY KEY REFERENCES accounts(id), affiliate_id TEXT UNIQUE NOT NULL REFERENCES affiliates(id), created_at TEXT NOT NULL);
    `);
  const site = publicSiteUrl.replace(/\/+$/, '');
  // A development server without a configured secret still seals keys, with a fixed local one.
  const sealing = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      secret || 'vladdos-development-workspace',
      'vladdos-network',
      'workspace-thread-keys',
      32,
    ),
  );
  const seal = (value) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', sealing, iv);
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  };
  const unseal = (value) => {
    try {
      const data = Buffer.from(value, 'base64url');
      const decipher = crypto.createDecipheriv('aes-256-gcm', sealing, data.subarray(0, 12));
      decipher.setAuthTag(data.subarray(12, 28));
      const key = Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString(
        'utf8',
      );
      return tokenPattern.test(key) ? key : '';
    } catch {
      return '';
    }
  };

  async function sendCode(body = {}) {
    if (!mail)
      throw fail(
        'Sign-in by email is not connected yet. Your workspace still works in this browser.',
        503,
        'mail-unavailable',
      );
    const email = normalEmail(body.email);
    if (email.length > 254 || !emailPattern.test(email))
      throw fail('Enter a valid email address.', 422, 'email-invalid');
    const language = body.language === 'ru' ? 'ru' : 'en';
    const at = now();
    const prior = db.prepare('SELECT * FROM account_codes WHERE email=?').get(email);
    const sameWindow = prior && prior.window_until > at;
    if (prior && at - prior.sent_at < accountLimits.resendAfter)
      throw fail('Wait half a minute before asking for another code.', 429, 'code-wait', {
        wait: Math.ceil((accountLimits.resendAfter - (at - prior.sent_at)) / 1000),
      });
    if (sameWindow && prior.sends >= accountLimits.codeSends)
      throw fail('Too many codes for this address. Try again in an hour.', 429, 'code-limit');
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    const salt = crypto.randomBytes(16).toString('hex');
    db.prepare(
      `INSERT INTO account_codes(email,salt,digest,expires_at,tries,sends,window_until,sent_at) VALUES(?,?,?,?,0,1,?,?)
       ON CONFLICT(email) DO UPDATE SET salt=excluded.salt, digest=excluded.digest, expires_at=excluded.expires_at, tries=0,
         sends=CASE WHEN account_codes.window_until>excluded.sent_at THEN account_codes.sends+1 ELSE 1 END,
         window_until=CASE WHEN account_codes.window_until>excluded.sent_at THEN account_codes.window_until ELSE excluded.window_until END,
         sent_at=excluded.sent_at`,
    ).run(
      email,
      salt,
      digest(salt + code),
      at + accountLimits.codeLife,
      at + accountLimits.sendWindow,
      at,
    );
    const letter = letters[language](code, site);
    try {
      await mail({
        to: email,
        subject: letter.subject,
        text: letter.text,
        html: letterHtml(letter, code),
        language,
      });
    } catch {
      // A code that never arrived must not open anything later.
      db.prepare('UPDATE account_codes SET expires_at=0 WHERE email=?').run(email);
      throw fail('We could not send the code. Try again in a minute.', 502, 'mail-failed');
    }
    return { sent: true, expiresIn: accountLimits.codeLife / 1000 };
  }

  function signIn(body = {}) {
    const email = normalEmail(body.email);
    const code = String(body.code ?? '').replace(/\s+/g, '');
    if (!emailPattern.test(email) || !/^\d{6}$/.test(code))
      throw fail('Enter the six digits from the email.', 422, 'code-invalid');
    const at = now();
    const row = db.prepare('SELECT * FROM account_codes WHERE email=?').get(email);
    if (!row || row.expires_at <= at)
      throw fail('This code has expired. Ask for a new one.', 410, 'code-expired');
    if (row.tries >= accountLimits.codeTries)
      throw fail('Too many wrong codes. Ask for a new one.', 429, 'code-locked');
    const match = crypto.timingSafeEqual(
      Buffer.from(digest(row.salt + code), 'hex'),
      Buffer.from(row.digest, 'hex'),
    );
    if (!match) {
      db.prepare('UPDATE account_codes SET tries=tries+1 WHERE email=?').run(email);
      const left = accountLimits.codeTries - row.tries - 1;
      if (left <= 0) throw fail('Too many wrong codes. Ask for a new one.', 429, 'code-locked');
      throw fail('That code does not match.', 422, 'code-wrong', { left });
    }
    const session = crypto.randomBytes(32).toString('base64url');
    const account = atomic(db, () => {
      // A code opens one session, once. The row stays to keep counting sends in its hour.
      db.prepare('UPDATE account_codes SET expires_at=0, tries=0 WHERE email=?').run(email);
      let found = db.prepare('SELECT * FROM accounts WHERE email=?').get(email);
      if (!found) {
        found = { id: crypto.randomUUID(), email, created_at: iso(at), seen_at: iso(at) };
        db.prepare('INSERT INTO accounts(id,email,created_at,seen_at) VALUES(?,?,?,?)').run(
          found.id,
          found.email,
          found.created_at,
          found.seen_at,
        );
      } else db.prepare('UPDATE accounts SET seen_at=? WHERE id=?').run(iso(at), found.id);
      db.prepare('DELETE FROM account_sessions WHERE account_id=? AND expires_at<=?').run(
        found.id,
        at,
      );
      db.prepare(
        'INSERT INTO account_sessions(digest,account_id,created_at,expires_at) VALUES(?,?,?,?)',
      ).run(digest(session), found.id, iso(at), at + accountLimits.sessionLife);
      return found;
    });
    return { session, account: { email: account.email, since: account.created_at } };
  }

  function accountOf(session) {
    if (typeof session !== 'string' || !tokenPattern.test(session))
      throw fail('Sign in to open your workspace.', 401, 'signed-out');
    const row = db
      .prepare(
        'SELECT a.*, s.expires_at AS session_expires FROM account_sessions s JOIN accounts a ON a.id=s.account_id WHERE s.digest=?',
      )
      .get(digest(session));
    if (!row || row.session_expires <= now())
      throw fail('Your session has ended. Sign in again.', 401, 'signed-out');
    return row;
  }

  function partnerOf(account) {
    let row = db
      .prepare(
        'SELECT f.* FROM account_partners p JOIN affiliates f ON f.id=p.affiliate_id WHERE p.account_id=?',
      )
      .get(account.id);
    if (!row) {
      // A partner the desk registered under this address before it ever signed in.
      row = db
        .prepare(
          'SELECT f.* FROM affiliates f WHERE lower(f.contact)=? AND NOT EXISTS (SELECT 1 FROM account_partners p WHERE p.affiliate_id=f.id) ORDER BY f.created_at LIMIT 1',
        )
        .get(account.email);
      if (row)
        db.prepare(
          'INSERT OR IGNORE INTO account_partners(account_id,affiliate_id,created_at) VALUES(?,?,?)',
        ).run(account.id, row.id, iso(now()));
    }
    if (!row) return null;
    // Only how far each referred request has moved: never who sent it or what it says.
    const referrals = db
      .prepare(
        `SELECT c.status AS claim, o.status, o.created_at FROM referral_claims c JOIN opportunities o ON o.id=c.opportunity_id
         WHERE c.affiliate_id=? ORDER BY o.created_at DESC LIMIT ?`,
      )
      .all(row.id, accountLimits.referrals)
      .map((item) => {
        const closed = ['closed', 'unsuitable'].includes(item.status);
        return {
          receivedAt: item.created_at,
          station: closed ? 0 : stationOfStatus[item.status] || 1,
          closed,
          claim: ['pending', 'accepted', 'disputed', 'rejected'].includes(item.claim)
            ? item.claim
            : 'pending',
        };
      });
    return {
      code: row.code,
      name: row.name,
      since: row.created_at,
      link: site + '/?ref=' + encodeURIComponent(row.code),
      referrals,
    };
  }

  function workspace(session) {
    const account = accountOf(session);
    const at = now();
    if (at - Date.parse(account.seen_at) > 3600000)
      db.prepare('UPDATE accounts SET seen_at=? WHERE id=?').run(iso(at), account.id);
    const threads = [];
    let unavailable = 0;
    for (const row of db
      .prepare(
        'SELECT * FROM account_threads WHERE account_id=? ORDER BY linked_at DESC, rowid DESC LIMIT ?',
      )
      .all(account.id, accountLimits.threads)) {
      const key = unseal(row.sealed_key);
      let view = null;
      try {
        view = key && thread ? thread(key) : null;
      } catch {
        view = null;
      }
      if (view) threads.push({ key, linkedAt: row.linked_at, view });
      else unavailable++;
    }
    return {
      account: { email: account.email, since: account.created_at },
      threads,
      unavailable,
      partner: partnerOf(account),
    };
  }

  function link(session, body = {}) {
    const account = accountOf(session);
    const keys = [
      ...new Set(
        (Array.isArray(body.keys) ? body.keys : []).filter(
          (key) => typeof key === 'string' && tokenPattern.test(key),
        ),
      ),
    ].slice(0, 24);
    let room =
      accountLimits.threads -
      db.prepare('SELECT COUNT(*) AS count FROM account_threads WHERE account_id=?').get(account.id)
        .count;
    let linked = 0;
    for (const key of keys) {
      if (room <= 0) break;
      const access = db
        .prepare('SELECT opportunity_id FROM thread_access WHERE key_digest=?')
        .get(digest(key));
      if (!access) continue;
      const result = db
        .prepare(
          'INSERT OR IGNORE INTO account_threads(account_id,opportunity_id,sealed_key,linked_at) VALUES(?,?,?,?)',
        )
        .run(account.id, access.opportunity_id, seal(key), iso(now()));
      if (result.changes) {
        linked++;
        room--;
      }
    }
    return { linked, ...workspace(session) };
  }

  function signOut(session) {
    if (typeof session === 'string' && tokenPattern.test(session))
      db.prepare('DELETE FROM account_sessions WHERE digest=?').run(digest(session));
    return { signedOut: true };
  }

  function partner(session, body = {}) {
    const account = accountOf(session);
    const existing = partnerOf(account);
    if (existing) return { partner: existing };
    const name = String(body.name ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 180);
    const code = String(body.code ?? '')
      .trim()
      .toLowerCase();
    if (name.length < 2)
      throw fail('Write the name or company the agreement would be with.', 422, 'name-missing');
    if (!partnerPattern.test(code))
      throw fail(
        'Use 3 to 60 Latin letters, digits, dashes or underscores, starting with a letter or digit.',
        422,
        'code-format',
      );
    if (!commercial) throw fail('The partner programme is not available.', 503, 'unavailable');
    let affiliate;
    try {
      affiliate = commercial.affiliate({
        code,
        name,
        contact: account.email,
        evidence: `Self-registered in the workspace by ${account.email}. Unverified: confirm the payee and sign referral terms before any attribution or payout.`,
      });
    } catch (error) {
      if (error.status === 409) throw fail('This code is taken. Try another.', 409, 'code-taken');
      throw error;
    }
    if (affiliate.contact.toLowerCase() !== account.email)
      throw fail('This code is taken. Try another.', 409, 'code-taken');
    db.prepare(
      'INSERT OR IGNORE INTO account_partners(account_id,affiliate_id,created_at) VALUES(?,?,?)',
    ).run(account.id, affiliate.id, iso(now()));
    const mine = partnerOf(account);
    if (!mine || mine.code !== affiliate.code)
      throw fail('This code is taken. Try another.', 409, 'code-taken');
    return { partner: mine };
  }

  return { sendCode, signIn, workspace, link, signOut, partner, mailReady: !!mail };
}
