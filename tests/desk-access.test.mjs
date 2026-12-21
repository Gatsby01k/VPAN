import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import Database from 'libsql';
import { accessLimits, createDeskAccess } from '../operations/desk-access.mjs';
import { createManagedService } from '../operations/managed.mjs';
import { createApp } from '../server.mjs';
import { botToken, chatId, createBot } from '../scripts/qa-telegram.mjs';
import { readEntry } from '../src/deskSession.ts';

const key = 'desk-access-test-operations-key-2026';
const site = 'https://network.example';
const button = (message) => message.reply_markup.inline_keyboard[0][0];
const codeIn = (message) => readEntry(new URL(button(message).url).hash).code;
const caller =
  (base, origin = site) =>
  async (route, { method = 'GET', body, credential, from = origin } = {}) => {
    const response = await fetch(base + route, {
      method,
      headers: {
        Origin: from,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(credential ? { Authorization: 'Bearer ' + credential } : {}),
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, text: await response.text() };
  };
const sent = (data) => JSON.parse(data.text);

async function deskWithBot(t, { paired = true, ...options } = {}) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'desk-access-'));
  const bot = createBot();
  const app = createApp({
    dbPath: path.join(dir, 'test.sqlite'),
    adminToken: key,
    allowedOrigin: site,
    publicSiteUrl: site,
    deskOptions: { telegramBotToken: botToken, fetcher: bot.fetcher },
    ...options,
  });
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => app.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const call = caller('http://127.0.0.1:' + app.address().port);
  const pair = () =>
    bot.pair(async (step, body) =>
      sent(
        await call('/api/admin/desk/notifications/telegram/' + step, {
          method: 'POST',
          credential: key,
          body,
        }),
      ),
    );
  if (paired) await pair();
  return { bot, call, pair, dbPath: path.join(dir, 'test.sqlite') };
}

test('a code goes to the paired chat alone and opens the desk once, without the key', async (t) => {
  const { bot, call, dbPath } = await deskWithBot(t);
  const asked = await call('/api/admin/desk/enter/code', {
    method: 'POST',
    body: { language: 'ru', request: 'VN-2026-1D9C61608C' },
  });
  assert.deepEqual([asked.status, asked.text], [200, '{"sent":true}']);
  assert.equal(bot.messages.length, 1);
  const [message] = bot.messages;
  assert.equal(message.chat_id, String(chatId));
  assert.equal(message.disable_notification, true);
  const code = codeIn(message);
  assert.match(code, /^\d{12}$/);
  assert.equal(
    button(message).url,
    `${site}/admin?lang=ru#enter=${code}&request=VN-2026-1D9C61608C`,
  );
  const digits = message.entities.find(({ type }) => type === 'code');
  const shown = message.text.slice(digits.offset, digits.offset + digits.length);
  assert.equal(shown.replaceAll(' ', ''), code);

  const wrong = await call('/api/admin/desk/enter', { method: 'POST', body: { code: '1' } });
  assert.equal(wrong.status, 410);
  // Typed by hand on another device, spaces and all.
  const entered = await call('/api/admin/desk/enter', { method: 'POST', body: { code: shown } });
  assert.equal(entered.status, 201);
  const { session } = sent(entered);
  const again = await call('/api/admin/desk/enter', { method: 'POST', body: { code } });
  assert.equal(again.status, 410);

  // The session opens what the key opens, and the key still does.
  for (const credential of [session, key])
    for (const route of ['/api/admin/desk', '/api/admin/applications'])
      assert.equal((await call(route, { credential })).status, 200, route);
  for (const credential of ['', code, session.slice(0, -1), session + 'A', 'x'.repeat(43)])
    for (const route of ['/api/admin/desk', '/api/admin/applications'])
      assert.equal((await call(route, { credential })).status, 401, route);

  // Neither the code nor the session is written down on the server.
  const db = new DatabaseSync(dbPath, { readOnly: true });
  t.after(() => db.close());
  const stored = JSON.stringify([
    db.prepare('SELECT * FROM desk_codes').all(),
    db.prepare('SELECT * FROM desk_sessions').all(),
  ]);
  assert.ok(stored.length > 100);
  assert.ok(!stored.includes(code) && !stored.includes(session));
});

test('leaving ends this sign-in or all the others', async (t) => {
  const { bot, call, dbPath } = await deskWithBot(t);
  const db = new DatabaseSync(dbPath);
  t.after(() => db.close());
  const enter = async () => {
    // Half a minute has passed since the last code.
    db.exec('UPDATE desk_codes SET sent_at=sent_at-31000');
    await call('/api/admin/desk/enter/code', { method: 'POST', body: {} });
    const body = { code: codeIn(bot.messages.at(-1)) };
    return sent(await call('/api/admin/desk/enter', { method: 'POST', body })).session;
  };
  const leave = (credential, body = {}) =>
    call('/api/admin/desk/leave', { method: 'POST', credential, body });
  const others = async (credential) =>
    sent(await call('/api/admin/desk', { credential })).otherSessions;
  const [phone, office, home] = [await enter(), await enter(), await enter()];
  assert.equal(await others(phone), 2);
  assert.equal(await others(key), 3);
  assert.equal((await leave(phone)).status, 200);
  assert.equal((await call('/api/admin/desk', { credential: phone })).status, 401);
  assert.equal(await others(office), 1);
  assert.equal((await leave(office, { others: true })).status, 200);
  assert.equal((await call('/api/admin/desk', { credential: home })).status, 401);
  assert.equal(await others(office), 0);
  assert.equal((await leave('')).status, 401);
});

test('strangers cannot ask from another site, and a desk without a chat keeps to the key', async (t) => {
  const { bot, call, pair } = await deskWithBot(t, { paired: false });
  const ask = (more) =>
    call('/api/admin/desk/enter/code', { method: 'POST', body: { language: 'en' }, ...more });
  const unpaired = await ask();
  assert.equal(unpaired.status, 409);
  assert.match(sent(unpaired).error, /Use the operations key/);
  await pair();
  for (const route of ['/enter/code', '/enter', '/leave'])
    assert.equal(
      (
        await call('/api/admin/desk' + route, {
          method: 'POST',
          body: {},
          credential: key,
          from: 'https://elsewhere.example',
        })
      ).status,
      403,
      route,
    );
  assert.equal(bot.messages.length, 0);
  assert.equal((await ask()).status, 200);
  assert.match(bot.messages[0].text, /^Sign in to Deal Desk\n/);
  assert.match(button(bot.messages[0]).url, /^https:\/\/network\.example\/admin#enter=\d{12}$/);
  // The next one has to wait, and one address cannot go on asking or guessing for ever.
  assert.equal((await ask()).status, 429);
  let answers = [];
  for (let i = 0; i < 31; i++)
    answers.push(await call('/api/admin/desk/enter', { method: 'POST', body: { code: '0' } }));
  assert.deepEqual([...new Set(answers.map(({ status }) => status))], [410, 429]);
  answers = [];
  for (let i = 0; i < 6; i++) answers.push(sent(await ask()).error);
  assert.match(answers.at(-1), /^Too many requests/);
  assert.equal(bot.messages.length, 1);
});

test('codes and sessions run out, and a new key ends them all', async () => {
  let time = Date.parse('2026-12-21T12:00:00Z');
  const messages = [];
  let trouble = null;
  const telegram = {
    chat: () => String(chatId),
    send: async (_chat, { messages: [message] }) => {
      if (trouble) throw trouble;
      messages.push({ reply_markup: { inline_keyboard: message.buttons } });
    },
  };
  const db = new DatabaseSync(':memory:');
  const open = (operationsKey) =>
    createDeskAccess(db, { key: operationsKey, telegram, site, now: () => time });
  const access = open(key);
  const pass = (ms) => (time += ms);
  const next = async () => {
    await access.sendCode({});
    return { code: codeIn(messages.at(-1)) };
  };

  // A second code leaves the first one alive: the operator may press either.
  const first = await next();
  await assert.rejects(access.sendCode({}), { status: 429, message: /half a minute/ });
  pass(accessLimits.codeWait);
  const second = await next();
  const { session } = access.open(first);
  access.open(second);
  assert.equal(access.allows(session), true);
  pass(accessLimits.codeWait);
  const late = await next();
  pass(accessLimits.codeLife);
  assert.throws(() => access.open(late), { status: 410 });

  // However many addresses ask, the chat gets only so many messages within an hour.
  let count = messages.length;
  for (;;) {
    try {
      pass(accessLimits.codeWait);
      await next();
      count++;
    } catch (error) {
      assert.match(error.message, /Too many codes/);
      break;
    }
  }
  assert.equal(count, messages.length);
  pass(60 * 60 * 1000);

  // A code that surely never arrived opens nothing; one that may have arrived still works.
  const seen = [];
  const random = crypto.randomInt;
  crypto.randomInt = (limit) => (seen.push(random(limit)), seen.at(-1));
  try {
    trouble = Object.assign(new Error('blocked'), { status: 502 });
    await assert.rejects(access.sendCode({}), /blocked/);
    trouble = Object.assign(new Error('no answer'), { status: 502, uncertain: true });
    pass(accessLimits.codeWait);
    await assert.rejects(access.sendCode({}), /no answer/);
  } finally {
    crypto.randomInt = random;
    trouble = null;
  }
  const digits = seen.map((number) => String(number).padStart(12, '0'));
  assert.throws(() => access.open({ code: digits[0] }), { status: 410 });
  assert.ok(access.open({ code: digits[1] }).session);

  const renewed = open('another-operations-key-after-a-leak');
  assert.equal(access.allows(session), true);
  assert.equal(renewed.allows(session), false);
  assert.equal(renewed.others(''), 0);
  pass(accessLimits.codeWait);
  const old = await next();
  assert.throws(() => renewed.open(old), { status: 410 });

  time = Date.parse('2026-12-21T12:00:00Z') + accessLimits.codeWait + accessLimits.sessionLife - 1;
  assert.equal(access.allows(session), true);
  pass(1);
  assert.equal(access.allows(session), false);
  // Without a key there is nothing to stand in for.
  await assert.rejects(open('').sendCode({}), { status: 409 });
  assert.equal(open('').allows(session), false);
  db.close();
});

test('the page reads what an address asks for', () => {
  assert.deepEqual(readEntry('#enter=123456789012&request=VN-2026-1D9C61608C'), {
    code: '123456789012',
    wanted: 'VN-2026-1D9C61608C',
  });
  assert.deepEqual(readEntry('#enter=123456789012'), { code: '123456789012', wanted: '' });
  assert.deepEqual(readEntry('#VN-2026-1D9C61608C'), { code: '', wanted: 'VN-2026-1D9C61608C' });
  assert.deepEqual(readEntry(''), { code: '', wanted: '' });
});

test('on the managed service a whole request reaches the chat, and its button opens the desk', async (t) => {
  const names = ['ADMIN_TOKEN', 'TELEGRAM_BOT_TOKEN', 'PUBLIC_SITE_URL'];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  Object.assign(process.env, {
    ADMIN_TOKEN: key,
    TELEGRAM_BOT_TOKEN: botToken,
    PUBLIC_SITE_URL: site,
  });
  // Telegram is answered here: nothing leaves the machine.
  const bot = createBot();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (url, options) =>
    (String(url).startsWith('https://api.telegram.org/') ? bot.fetcher : realFetch)(url, options);
  const background = [];
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'desk-access-managed-'));
  const service = createManagedService({
    connect: () => new Database(path.join(dir, 'test.sqlite')),
    keepAlive: (job) => background.push(job),
  });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (chunks.length) req.body = JSON.parse(Buffer.concat(chunks).toString());
    await service(req, res, url.pathname, url.searchParams);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await Promise.all(background);
    await service.close();
    globalThis.fetch = realFetch;
    fs.rmSync(dir, { recursive: true, force: true });
    for (const name of names)
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
  });
  const call = caller(`http://127.0.0.1:${server.address().port}`);
  await bot.pair(async (step, body) =>
    sent(
      await call('/api/admin/desk/notifications/telegram/' + step, {
        method: 'POST',
        credential: key,
        body,
      }),
    ),
  );

  // Every step below is a separate invocation with its own connection, as on Vercel.
  const receipt = await call('/api/opportunities', {
    method: 'POST',
    body: {
      requestId: crypto.randomUUID(),
      format: 'message',
      message: 'We are launching in Kenya and need a PSP for M-Pesa collections.',
      contact: 'managed-sender@example.test',
      consent: true,
    },
  });
  assert.equal(receipt.status, 201);
  const { reference } = sent(receipt);
  await Promise.all(background);
  assert.equal(bot.messages.length, 1);
  assert.ok(bot.messages[0].text.startsWith(`Новая заявка ${reference}\nКонтакт: managed-sender@`));
  assert.match(bot.messages[0].text, /\nСтраны: Кения\n/);
  const { wanted } = readEntry(new URL(button(bot.messages[0]).url).hash);
  assert.equal(wanted, reference);

  const asked = await call('/api/admin/desk/enter/code', {
    method: 'POST',
    body: { language: 'ru', request: wanted },
  });
  assert.equal(asked.status, 200, asked.text);
  const entry = readEntry(new URL(button(bot.messages[1]).url).hash);
  assert.equal(entry.wanted, reference);
  const entered = await call('/api/admin/desk/enter', {
    method: 'POST',
    body: { code: entry.code },
  });
  assert.equal(entered.status, 201, entered.text);
  const { session } = sent(entered);
  const report = sent(await call('/api/admin/desk', { credential: session }));
  assert.equal(report.opportunities[0].reference, reference);
  assert.equal(report.otherSessions, 0);
  assert.ok(report.notifications.jobs[0].delivered_at);
  await call('/api/admin/desk/leave', { method: 'POST', credential: session, body: {} });
  assert.equal((await call('/api/admin/desk', { credential: session })).status, 401);
});
