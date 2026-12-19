import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.mjs';

// The workspace: a sign-in by a code from an email, the threads an account holds and its
// partner code. Mail is captured in memory; nothing leaves the machine.
const token = 'accounts-test-operator-key-2026-long';
const origin = 'https://network.example';
const json = { 'Content-Type': 'application/json', Origin: origin };
const key = () => crypto.randomBytes(32).toString('base64url');

async function fixture(t, { mail } = {}) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'vladdos-accounts-'));
  const letters = [];
  const dbPath = path.join(dir, 'partners.sqlite');
  // The workspace's own clock, so a test can let the resend pause pass.
  const clock = { now: Date.now() };
  const server = createApp({
    dbPath,
    adminToken: token,
    allowedOrigin: origin,
    publicSiteUrl: origin,
    accountOptions: {
      now: () => clock.now,
      mail:
        mail === undefined
          ? async (letter) => {
              letters.push(letter);
            }
          : mail,
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const call = async (url, { method = 'GET', body, session, headers = {} } = {}) => {
    const response = await fetch(base + url, {
      method,
      headers: {
        ...json,
        ...(session ? { 'X-Account-Session': session } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return {
      status: response.status,
      cache: response.headers.get('cache-control'),
      data: await response.json().catch(() => ({})),
    };
  };
  const codeOf = (email) => {
    const letter = letters.findLast((item) => item.to === email);
    return letter && /(\d{6})/.exec(letter.subject)[1];
  };
  const signIn = async (email) => {
    clock.now += 31000;
    const sent = await call('/api/account/code', { method: 'POST', body: { email } });
    assert.equal(sent.status, 200, JSON.stringify(sent.data));
    const signed = await call('/api/account/session', {
      method: 'POST',
      body: { email, code: codeOf(email) },
    });
    assert.equal(signed.status, 201, JSON.stringify(signed.data));
    return signed.data.session;
  };
  const send = async (more = {}) =>
    call('/api/opportunities', {
      method: 'POST',
      body: {
        requestId: crypto.randomUUID(),
        format: 'message',
        message: 'We are launching in Kenya and need a PSP for M-Pesa collections.',
        contact: crypto.randomUUID() + '@example.com',
        language: 'en',
        consent: true,
        ...more,
      },
    });
  const admin = (url, method = 'GET', body) =>
    call(url, { method, body, headers: { Authorization: 'Bearer ' + token } });
  return { base, call, letters, codeOf, signIn, send, admin, dbPath, clock };
}

test('a code from the email opens a workspace, and the session is the only key to it', async (t) => {
  const f = await fixture(t);
  const sent = await f.call('/api/account/code', {
    method: 'POST',
    body: { email: '  Founder@Example.com ', language: 'ru' },
  });
  assert.equal(sent.status, 200);
  assert.equal(sent.cache, 'no-store');
  assert.deepEqual(sent.data, { sent: true, expiresIn: 600 });
  assert.equal(f.letters.length, 1);
  const [letter] = f.letters;
  assert.equal(letter.to, 'founder@example.com');
  assert.match(letter.subject, /^\d{6} — код входа/);
  assert.match(letter.text, /10 минут/);
  assert.match(letter.html, new RegExp(f.codeOf('founder@example.com')));

  const wrong = await f.call('/api/account/session', {
    method: 'POST',
    body: {
      email: 'founder@example.com',
      code: String((Number(f.codeOf('founder@example.com')) + 1) % 1000000).padStart(6, '0'),
    },
  });
  assert.equal(wrong.status, 422);
  assert.equal(wrong.data.code, 'code-wrong');
  assert.equal(wrong.data.left, 4);

  const signed = await f.call('/api/account/session', {
    method: 'POST',
    body: { email: 'FOUNDER@example.com', code: f.codeOf('founder@example.com') },
  });
  assert.equal(signed.status, 201);
  assert.match(signed.data.session, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(signed.data.account.email, 'founder@example.com');

  // The same code never opens a second session.
  const again = await f.call('/api/account/session', {
    method: 'POST',
    body: { email: 'founder@example.com', code: f.codeOf('founder@example.com') },
  });
  assert.equal(again.status, 410);
  assert.equal(again.data.code, 'code-expired');

  const missing = await f.call('/api/account');
  assert.equal(missing.status, 401);
  assert.equal(missing.data.code, 'signed-out');
  const forged = await f.call('/api/account', { session: key() });
  assert.equal(forged.status, 401);

  const space = await f.call('/api/account', { session: signed.data.session });
  assert.equal(space.status, 200);
  assert.equal(space.cache, 'no-store');
  assert.equal(space.data.account.email, 'founder@example.com');
  assert.deepEqual(space.data.threads, []);
  assert.equal(space.data.partner, null);

  // The database keeps only a digest of the session.
  const db = new DatabaseSync(f.dbPath);
  const stored = db.prepare('SELECT digest FROM account_sessions').all();
  db.close();
  assert.equal(stored.length, 1);
  assert.notEqual(stored[0].digest, signed.data.session);

  const out = await f.call('/api/account/sign-out', {
    method: 'POST',
    session: signed.data.session,
  });
  assert.equal(out.status, 200);
  assert.equal((await f.call('/api/account', { session: signed.data.session })).status, 401);
});

test('wrong codes lock the code, and codes are rationed per address', async (t) => {
  const f = await fixture(t);
  const email = 'ops@example.com';
  await f.call('/api/account/code', { method: 'POST', body: { email } });
  const right = f.codeOf(email);
  const wrongCode = String((Number(right) + 7) % 1000000).padStart(6, '0');
  for (let i = 4; i >= 1; i--) {
    const miss = await f.call('/api/account/session', {
      method: 'POST',
      body: { email, code: wrongCode },
    });
    assert.equal(miss.data.left, i);
  }
  const locked = await f.call('/api/account/session', {
    method: 'POST',
    body: { email, code: wrongCode },
  });
  assert.equal(locked.status, 429);
  assert.equal(locked.data.code, 'code-locked');
  const late = await f.call('/api/account/session', {
    method: 'POST',
    body: { email, code: right },
  });
  assert.equal(late.status, 429, 'the right code no longer opens a locked one');

  const soon = await f.call('/api/account/code', { method: 'POST', body: { email } });
  assert.equal(soon.status, 429);
  assert.equal(soon.data.code, 'code-wait');
  assert.ok(soon.data.wait > 0 && soon.data.wait <= 30);

  const invalid = await f.call('/api/account/code', {
    method: 'POST',
    body: { email: 'not-an-address' },
  });
  assert.equal(invalid.status, 422);
  assert.equal(invalid.data.code, 'email-invalid');

  const elsewhere = await f.call('/api/account/code', {
    method: 'POST',
    body: { email: 'x@example.com' },
    headers: { Origin: 'https://elsewhere.example' },
  });
  assert.equal(elsewhere.status, 403);
});

test('without a mail provider the workspace says sign-in is unavailable', async (t) => {
  const f = await fixture(t, { mail: null });
  const sent = await f.call('/api/account/code', {
    method: 'POST',
    body: { email: 'a@example.com' },
  });
  assert.equal(sent.status, 503);
  assert.equal(sent.data.code, 'mail-unavailable');
});

test('a failed delivery never leaves a working code behind', async (t) => {
  let fail = true;
  const letters = [];
  const f = await fixture(t, {
    mail: async (letter) => {
      if (fail) throw new Error('provider down');
      letters.push(letter);
    },
  });
  const sent = await f.call('/api/account/code', {
    method: 'POST',
    body: { email: 'b@example.com' },
  });
  assert.equal(sent.status, 502);
  assert.equal(sent.data.code, 'mail-failed');
  const db = new DatabaseSync(f.dbPath);
  const row = db.prepare('SELECT expires_at FROM account_codes WHERE email=?').get('b@example.com');
  db.close();
  assert.equal(row.expires_at, 0);
  fail = false;
});

test('an account holds the threads it tied, on any device, with their keys sealed', async (t) => {
  const f = await fixture(t);
  const first = key();
  const second = key();
  const sentA = await f.send({ threadKey: first });
  const sentB = await f.send({
    threadKey: second,
    message: 'We need Pix collections in Brazil for a marketplace.',
  });
  assert.equal(sentA.status, 201);
  assert.equal(sentB.status, 201);

  const session = await f.signIn('owner@example.com');
  const linked = await f.call('/api/account/threads', {
    method: 'POST',
    session,
    body: { keys: [first, second, first, key(), 'not-a-key'] },
  });
  assert.equal(linked.status, 200);
  assert.equal(linked.data.linked, 2);
  assert.deepEqual(
    linked.data.threads.map((item) => item.view.reference).sort(),
    [sentA.data.reference, sentB.data.reference].sort(),
  );
  const thread = linked.data.threads.find((item) => item.key === first);
  assert.equal(thread.view.station, 1);
  assert.deepEqual(thread.view.brief.countries, ['kenya']);

  // Linking again changes nothing.
  const twice = await f.call('/api/account/threads', {
    method: 'POST',
    session,
    body: { keys: [first] },
  });
  assert.equal(twice.data.linked, 0);
  assert.equal(twice.data.threads.length, 2);

  // A second device signs in with a new code and finds the same threads and keys.
  const elsewhere = await f.signIn('owner@example.com');
  assert.notEqual(elsewhere, session);
  const space = await f.call('/api/account', { session: elsewhere });
  assert.deepEqual(space.data.threads.map((item) => item.key).sort(), [first, second].sort());

  // The stored keys are sealed: the database alone opens no thread.
  const db = new DatabaseSync(f.dbPath);
  const sealed = db
    .prepare('SELECT sealed_key FROM account_threads')
    .all()
    .map((row) => row.sealed_key);
  db.close();
  assert.equal(sealed.length, 2);
  for (const value of sealed) {
    assert.ok(!value.includes(first) && !value.includes(second));
    assert.ok(!Buffer.from(value, 'base64url').toString('utf8').includes(first));
  }

  // Another account cannot read them without holding the keys itself.
  const stranger = await f.signIn('stranger@example.com');
  const theirs = await f.call('/api/account', { session: stranger });
  assert.deepEqual(theirs.data.threads, []);
});

test('a partner gets a referral link, and sees only how far referred requests moved', async (t) => {
  const f = await fixture(t);
  const session = await f.signIn('partner@example.com');
  const bad = await f.call('/api/account/partner', {
    method: 'POST',
    session,
    body: { name: 'Lagos Pay Partners', code: 'No Spaces!' },
  });
  assert.equal(bad.status, 422);
  assert.equal(bad.data.code, 'code-format');
  const unnamed = await f.call('/api/account/partner', {
    method: 'POST',
    session,
    body: { name: ' ', code: 'lagos-pay' },
  });
  assert.equal(unnamed.data.code, 'name-missing');

  const made = await f.call('/api/account/partner', {
    method: 'POST',
    session,
    body: { name: 'Lagos Pay Partners', code: 'Lagos-Pay' },
  });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  assert.equal(made.data.partner.code, 'lagos-pay');
  assert.equal(made.data.partner.link, origin + '/?ref=lagos-pay');
  assert.deepEqual(made.data.partner.referrals, []);

  // The code is the desk's own affiliate record, marked as unverified self-registration.
  const desk = await f.admin('/api/admin/desk');
  const affiliates = desk.data.commercial?.affiliates || [];
  const record = affiliates.find((item) => item.code === 'lagos-pay');
  assert.ok(record, 'the desk lists the new partner');
  assert.match(record.evidence, /Self-registered in the workspace/);

  // A second account cannot take the same code.
  const other = await f.signIn('someone@example.com');
  const taken = await f.call('/api/account/partner', {
    method: 'POST',
    session: other,
    body: { name: 'Someone Else', code: 'lagos-pay' },
  });
  assert.equal(taken.status, 409);
  assert.equal(taken.data.code, 'code-taken');

  // A request that arrives through the link is recorded as an unverified referral.
  const referred = await f.send({ attribution: { source: 'website', ref: 'lagos-pay' } });
  assert.equal(referred.status, 201);
  const space = await f.call('/api/account', { session });
  assert.equal(space.data.partner.referrals.length, 1);
  const [referral] = space.data.partner.referrals;
  assert.deepEqual(Object.keys(referral).sort(), ['claim', 'closed', 'receivedAt', 'station']);
  assert.equal(referral.claim, 'pending');
  assert.equal(referral.station, 1);
  assert.equal(JSON.stringify(space.data.partner).includes(referred.data.reference), false);

  // Asking twice returns the same partner.
  const twice = await f.call('/api/account/partner', {
    method: 'POST',
    session,
    body: { name: 'Other name', code: 'other-code' },
  });
  assert.equal(twice.data.partner.code, 'lagos-pay');
});

test('a partner the desk registered finds the code on first sign-in', async (t) => {
  const f = await fixture(t);
  const registered = await f.admin('/api/admin/desk/commercial/affiliates', 'POST', {
    code: 'nairobi-ops',
    name: 'Nairobi Ops Ltd',
    contact: 'Desk@Nairobi.example',
    evidence: 'Signed referral terms on file for Nairobi Ops Ltd.',
  });
  assert.equal(registered.status, 201, JSON.stringify(registered.data));
  const session = await f.signIn('desk@nairobi.example');
  const space = await f.call('/api/account', { session });
  assert.equal(space.data.partner.code, 'nairobi-ops');
  assert.equal(space.data.partner.name, 'Nairobi Ops Ltd');
});
