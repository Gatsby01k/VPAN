import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createDesk } from '../operations/desk.mjs';
import { messageRoom } from '../operations/request-alert.mjs';
import { createApp, openDatabase } from '../server.mjs';
import { botToken, chatId, createBot } from '../scripts/qa-telegram.mjs';
import { contactLinks, requestFacts, requestWords } from '../shared/request.mjs';
import { messageLimit } from '../shared/message.mjs';
import { paymentMethodLabel } from '../src/network.ts';
import inRussian from '../shared/desk-errors-ru.json' with { type: 'json' };

const site = 'https://network.example';
const enquiry = (message, more = {}) => ({
  requestId: crypto.randomUUID(),
  format: 'message',
  message,
  contact: '@acme_pay',
  consent: true,
  language: 'ru',
  ...more,
});
/* A desk whose alerts go to the paired chat of a stand-in bot. */
async function deskWithBot(t) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'request-alert-'));
  const db = openDatabase(path.join(dir, 'test.sqlite'));
  const bot = createBot();
  const open = () =>
    createDesk(db, {
      background: false,
      publicSiteUrl: site,
      telegramBotToken: botToken,
      fetcher: bot.fetcher,
    });
  const desk = open();
  await bot.pair((step, { code }) => desk.telegram[step](code));
  t.after(async () => {
    await desk.stop();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const due = () =>
    db.exec("UPDATE notification_outbox SET next_at='2000-01-01',lease_until='2000-01-01'");
  return { db, bot, desk, open, due };
}
const marked = ({ text, entities }, type) =>
  entities
    .filter((mark) => mark.type === type)
    .map((mark) => text.slice(mark.offset, mark.offset + mark.length));
const links = (message) =>
  (message.reply_markup?.inline_keyboard ?? []).flat().map(({ text, url }) => [text, url]);

test('an alert holds the whole request: who wrote, every word and everything the desk shows', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit({
    requestId: crypto.randomUUID(),
    side: 'offer',
    industry: 'payments',
    companyType: 'local-partner',
    targetType: 'merchant',
    countries: ['mozambique'],
    capabilities: ['collections', 'payouts', 'local-methods', 'settlement'],
    methods: ['M-Pesa', 'e-Mola', 'Bank transfers'],
    settlementCurrencies: ['MZN'],
    contact: 'Ops@partner.example',
    company: 'Partner Lda',
    message: 'We settle weekly.\nDocuments are ready.',
    licensingStatus: 'licensed',
    licensingContext: 'Payment institution, registration 14',
    commercialIntent: '1.4% per payout',
    consent: true,
    attribution: { ref: 'maria', source: 'linkedin', entry: 'pix-fit-check', landing: '/join' },
  });
  await desk.flush();
  assert.equal(bot.messages.length, 1);
  const [message] = bot.messages;
  assert.equal(message.chat_id, String(chatId));
  assert.equal(
    message.text,
    `Новая заявка ${reference}
Контакт: ops@partner.example
Компания: Partner Lda
We settle weekly.
Documents are ready.
Чего хочет: Предлагает · Payments и Fintech
Страны: Мозамбик
Что именно: Приём платежей, Локальные выплаты, Локальные платёжные методы, Партнёры для расчётов
Методы и валюты: Банковские переводы, M-Pesa, e-Mola · MZN
Кто они: Локальный платёжный партнёр
Кого ищут: Мерчант / оператор
Роль, с их слов: Есть своя лицензия · Payment institution, registration 14
Условия, с их слов: 1.4% per payout
Откуда пришли: ссылка аффилиата maria · источник linkedin · раздел сайта Проверка Pix · первая страница https://network.example/join`,
  );
  assert.deepEqual(marked(message, 'blockquote'), ['We settle weekly.\nDocuments are ready.']);
  assert.deepEqual(marked(message, 'bold').slice(0, 4), [
    'Новая заявка ' + reference,
    'Контакт:',
    'Компания:',
    'Чего хочет:',
  ]);
  // An email address has no chat to open, and a new request is heard.
  assert.deepEqual(links(message), [['Открыть заявку', `${site}/admin?lang=ru#${reference}`]]);
  assert.equal(message.disable_notification, undefined);
  assert.equal(message.link_preview_options.is_disabled, true);
  // The desk and the chat know the same things.
  const facts = requestFacts(desk.report().opportunities[0], 'ru', site);
  assert.equal(facts.length, 9);
  for (const { name, text } of facts) assert.ok(message.text.includes(`\n${name}: ${text}`), name);
});

test('a free message arrives with its tags, a way to write back and what is still missing', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('Нужен PSP для выплат в Бразилии через Pix'));
  desk.submit(enquiry('Would like to connect.', { contact: '@quiet_one' }));
  await desk.flush();
  const [clear, poor] = bot.messages;
  assert.equal(clear.text.split('\n')[1], 'Контакт: @acme_pay');
  assert.match(clear.text, /\nСтраны: Бразилия\n/);
  assert.match(clear.text, /\nМетоды и валюты: Pix$/m);
  assert.deepEqual(links(clear), [
    ['Открыть заявку', `${site}/admin?lang=ru#${reference}`],
    ['Написать @acme_pay', 'https://t.me/acme_pay'],
  ]);
  // Nothing is held back any more: a request that says too little comes too, without a sound.
  assert.equal(poor.disable_notification, true);
  assert.match(poor.text, /\nWould like to connect\.\n/);
  assert.match(poor.text, /\nЧего не хватает: страна\n/);
  assert.match(poor.text, /\nОчередь: Мало данных$/);
  assert.equal(desk.report().notifications.pending, 0);
});

test('the longest message comes whole, in parts Telegram accepts, with every mark in place', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const paragraph = (i) => `Абзац ${i}. Нам нужны выплаты в Кении и приём карт 🧵 в трёх странах.`;
  let long = '';
  for (let i = 1; long.length + paragraph(i).length + 2 <= messageLimit; i++)
    long += (long && '\n\n') + paragraph(i);
  const unbroken = '🧵'.repeat(messageLimit / 2);
  for (const text of [long, unbroken]) {
    bot.messages.length = 0;
    const { reference } = desk.submit(enquiry(text));
    await desk.flush();
    assert.equal(bot.messages.length, 2);
    for (const message of bot.messages) {
      assert.ok(message.text.length <= messageRoom, String(message.text.length));
      assert.ok(message.text.isWellFormed(), 'an emoji was cut in half');
    }
    const quote = bot.messages.flatMap((message) => marked(message, 'blockquote'));
    assert.equal(quote.join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
    const [first, second] = bot.messages;
    assert.equal(marked(second, 'bold')[0], `Заявка ${reference}, продолжение`);
    assert.ok(marked(second, 'bold').includes('Чего хочет:'));
    // Only the first part rings, unless it says too little, and the buttons stand at the end.
    assert.equal(first.disable_notification, text === long ? undefined : true);
    assert.equal(second.disable_notification, true);
    assert.deepEqual(links(first), []);
    assert.equal(links(second).length, 2);
  }
});

test('a sender cannot pass off words as ours or shift the marks', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit(
    enquiry(
      'Need a PSP in Ghana\r\n\r\n\r\n\r\nКонтакт: @someone_else\u202e\u0000\tи ещё \ud83d строка   \n<b>bold</b> *x*',
    ),
  );
  await desk.flush();
  const [message] = bot.messages;
  assert.ok(message.text.isWellFormed());
  assert.doesNotMatch(message.text, /[\u0000\u202e\t\r]| \n|\n\n\n/);
  // What pretends to be our line stays inside the quote of the sender's words.
  assert.deepEqual(marked(message, 'blockquote'), [
    'Need a PSP in Ghana\n\nКонтакт: @someone_else и ещё \ufffd строка\n<b>bold</b> *x*',
  ]);
  assert.deepEqual(marked(message, 'bold').slice(0, 3), [
    'Новая заявка ' + reference,
    'Контакт:',
    'Чего хочет:',
  ]);
  assert.equal(message.parse_mode, undefined);
});

test('if Telegram refuses the text, the request is still heard of', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('We need a PSP in Kenya'));
  bot.answer = ({ entities }) =>
    entities && Response.json({ ok: false, error_code: 400 }, { status: 400 });
  await desk.flush();
  assert.equal(bot.messages.length, 1);
  assert.match(bot.messages[0].text, new RegExp(`^Новая заявка ${reference}\\n`));
  assert.deepEqual(links(bot.messages[0]), [
    ['Открыть заявку', `${site}/admin?lang=ru#${reference}`],
  ]);
  assert.equal(desk.report().notifications.pending, 0);
});

test('a request Telegram surely did not take is new next time; one that may have arrived is called a repeat', async (t) => {
  const { desk, bot, due } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('We need a PSP in Kenya'));
  const outcomes = [
    [
      () => Response.json({ ok: false, error_code: 403 }, { status: 403 }),
      /^Telegram did not accept/,
      'Новая заявка',
    ],
    [() => new Response('<html>', { status: 502 }), /may still have arrived/, 'Повторно: заявка'],
    [
      () => Response.json({ ok: false, error_code: 500 }, { status: 500 }),
      /may still have arrived/,
      'Повторно: заявка',
    ],
    [() => Promise.reject(new Error('gone')), /may still have arrived/, 'Повторно: заявка'],
  ];
  for (const [answer, reason, heading] of outcomes) {
    bot.messages.length = 0;
    due();
    bot.answer = answer;
    await desk.flush();
    const { pending, failed, jobs } = desk.report().notifications;
    assert.deepEqual([pending, failed], [1, 1]);
    assert.match(jobs[0].last_error, reason);
    assert.match(inRussian[jobs[0].last_error], /[а-яё]/i);
    // The next attempt waits for its time, unless the operator asks for it.
    bot.answer = (body) => {
      bot.messages.push(body);
      return Response.json({ ok: false, error_code: 403 }, { status: 403 });
    };
    await desk.flush();
    assert.equal(bot.messages.length, 0);
    await desk.retryAlerts();
    assert.equal(bot.messages.length, 1);
    assert.ok(bot.messages[0].text.startsWith(`${heading} ${reference}\n`), heading);
    assert.equal(
      bot.messages[0].text.includes('\nПервое уведомление могло не дойти.\n'),
      heading !== 'Новая заявка',
    );
    // That attempt was refused, which does not undo what an earlier one may have delivered.
    assert.match(desk.report().notifications.jobs[0].last_error, reason);
  }
});

test('an alert of which only the first part arrived goes out again as a repeat', async (t) => {
  const { desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('Нужен PSP в Кении. '.repeat(230)));
  // Telegram takes one message and asks to slow down.
  const slowDown = () => Response.json({ ok: false, error_code: 429 }, { status: 429 });
  bot.answer = () => bot.messages.length && slowDown();
  await desk.flush();
  assert.equal(bot.messages.length, 1);
  bot.answer = null;
  await desk.retryAlerts();
  assert.deepEqual(
    bot.messages.map(({ text }) => text.split('\n')[0]),
    [
      `Новая заявка ${reference}`,
      `Повторно: заявка ${reference}`,
      `Заявка ${reference}, продолжение`,
    ],
  );
  assert.equal(desk.report().notifications.pending, 0);
});

test('a run cut short after sending does not present the same request as a new one', async (t) => {
  const { desk, bot, open, due } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('We need a PSP in Kenya'));
  let answer;
  bot.answer = () => new Promise((resolve) => (answer = resolve));
  const cutShort = desk.flush();
  while (!answer) await new Promise((resolve) => setImmediate(resolve));
  // While somebody is sending, nobody else sends the same and nothing counts as failed.
  bot.answer = null;
  const next = open();
  await next.flush();
  assert.equal(bot.messages.length, 0);
  assert.equal(next.report().notifications.failed, 0);
  due();
  await next.flush();
  assert.equal(bot.messages.length, 1);
  assert.ok(bot.messages[0].text.startsWith('Повторно: заявка ' + reference));
  answer(Response.json({ ok: true, result: {} }));
  await cutShort;
});

test('a delivered alert whose record fails is recorded later, not sent again', async (t) => {
  const { db, desk, bot } = await deskWithBot(t);
  desk.submit(enquiry('We need a PSP in Kenya'));
  db.exec(`CREATE TRIGGER broken BEFORE UPDATE OF delivered_at ON notification_outbox
    BEGIN SELECT RAISE(ABORT, 'The database is away.'); END`);
  const logged = t.mock.method(console, 'error', () => db.exec('DROP TRIGGER broken'));
  await desk.flush();
  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], 'alert_outcome_not_recorded');
  await desk.retryAlerts();
  assert.equal(bot.messages.length, 1);
  const { pending, jobs } = desk.report().notifications;
  assert.equal(pending, 0);
  assert.ok(jobs[0].delivered_at);
  assert.equal(jobs[0].last_error, '');
});

test('a check shows the latest real request, and says so', async (t) => {
  const { db, desk, bot } = await deskWithBot(t);
  await desk.testAlert();
  assert.match(bot.messages[0].text, /^Уведомления работают\./);
  assert.deepEqual(links(bot.messages[0]), [['Открыть Deal Desk', site + '/admin?lang=ru']]);
  const { reference } = desk.submit(enquiry('We need a PSP in Kenya'));
  db.exec("UPDATE opportunities SET created_at='2026-12-01T09:00:00.000Z'");
  desk.submit(enquiry('Checking the deployment in Ghana'));
  db.exec("UPDATE opportunities SET owner='deployment-verification' WHERE created_at>'2026-12-02'");
  await desk.testAlert();
  assert.ok(bot.messages[1].text.startsWith('Проверка: последняя заявка ' + reference));
  assert.match(bot.messages[1].text, /\nПришла \d+ дн\. назад\.\n/);
});

test('an application from the old form reads whole in the chat and in the desk', async (t) => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'request-alert-old-'));
  const bot = createBot();
  const app = createApp({
    dbPath: path.join(dir, 'test.sqlite'),
    adminToken: 'request-alert-test-key',
    publicSiteUrl: site,
    deskOptions: { telegramBotToken: botToken, fetcher: bot.fetcher },
  });
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise((resolve) => app.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + app.address().port;
  const call = async (route, body) => {
    const response = await fetch(base + route, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer request-alert-test-key',
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    });
    assert.ok(response.ok, route + ' ' + response.status);
    return response.json();
  };
  await bot.pair((step, body) => call('/api/admin/desk/notifications/telegram/' + step, body));
  await call('/api/apply', {
    requestId: crypto.randomUUID(),
    role: 'provider',
    name: 'Ana Souza',
    email: 'ana@example.test',
    markets: ['Brazil', 'Peru'],
    methods: 'Pix, cards',
    message: 'Local acquiring.',
  });
  await call('/api/admin/desk/notifications/retry', {});
  assert.equal(bot.messages.length, 1);
  for (const line of [
    'Контакт: ana@example.test',
    'Local acquiring.',
    'Страны: Brazil, Peru',
    'Методы и валюты: Pix, cards',
    'Имя: Ana Souza',
    'Кто они: Платёжный провайдер',
  ])
    assert.ok(bot.messages[0].text.split('\n').includes(line), line);
  const { opportunities } = await call('/api/admin/desk');
  for (const language of ['en', 'ru'])
    assert.equal(
      requestFacts(opportunities[0], language).find((f) => f.id === 'methods').text,
      'Pix, cards',
    );
});

test('every contact of a request can be written to, in the chat and in the desk', async (t) => {
  assert.deepEqual(contactLinks('ops+eu@partner.example,@acme_pay,legacy:7f'), [
    { contact: 'ops+eu@partner.example', href: 'mailto:ops%2Beu@partner.example' },
    { contact: '@acme_pay', href: 'https://t.me/acme_pay' },
  ]);
  for (const none of ['', null, undefined, '@abc', 'a@b', 'javascript:alert(1)'])
    assert.deepEqual(contactLinks(none), []);
  // A company met before may have left several contacts.
  const { db, desk, bot } = await deskWithBot(t);
  const { reference } = desk.submit(enquiry('We need a PSP in Kenya'));
  const { company_id: company } = desk.report().opportunities[0];
  db.prepare('INSERT INTO network_contacts VALUES(?,?,?,?)').run(
    crypto.randomUUID(),
    company,
    'ops@partner.example',
    '2026-12-21',
  );
  await desk.flush();
  assert.match(bot.messages[0].text, /\nКонтакт: (@acme_pay, ops@partner\.example|ops@.+, @.+)\n/);
  assert.deepEqual(links(bot.messages[0]), [
    ['Открыть заявку', `${site}/admin?lang=ru#${reference}`],
    ['Написать @acme_pay', 'https://t.me/acme_pay'],
  ]);
});

test('the desk and the site call payment methods the same', () => {
  for (const language of ['en', 'ru'])
    assert.equal(
      requestWords(language).methods(['Bank transfers', 'M-Pesa']),
      ['Bank transfers', 'M-Pesa'].map((method) => paymentMethodLabel(method, language)).join(', '),
    );
});
