import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  agreementTitle,
  amount,
  day,
  eventLine,
  historyLine,
  introductionTitle,
  ledgerLine,
  month,
  percent,
  problem,
  readShare,
  readSum,
  recentMonths,
  requestTitle,
  taskReason,
  taskTitle,
  toBasisPoints,
  toMinor,
  word,
} from '../src/desk.ts';
import inRussian from '../shared/desk-errors-ru.json' with { type: 'json' };

const plain = (text) => text.replace(/[\u00a0\u202f]/g, ' ');

test('an ordinary sum becomes whole minor units of its own currency', () => {
  assert.equal(toMinor('1250.50', 'USD'), 125050);
  assert.equal(toMinor('1 250,5', 'USD'), 125050);
  assert.equal(toMinor('1\u00a0250,50', 'USD'), 125050);
  assert.equal(toMinor('100', 'USD'), 10000);
  assert.equal(toMinor('100', 'JPY'), 100);
  assert.equal(toMinor('1.234', 'KWD'), 1234);
  // Sums that would lose or invent digits in floating point.
  assert.equal(toMinor('1.10', 'USD'), 110);
  assert.equal(toMinor('4503599627370.49', 'USD'), 450359962737049);
});

test('a sum that could be read two ways is refused, never guessed', () => {
  for (const text of [
    '1,250',
    '1.250',
    '1,250.50',
    '1.005',
    '-5',
    '0',
    '0.00',
    '',
    ' ',
    'abc',
    '5 USD',
    '1e3',
  ])
    assert.equal(toMinor(text, 'USD'), null, text);
  assert.equal(toMinor('100.5', 'JPY'), null);
  assert.equal(toMinor('99999999999999999', 'USD'), null);
});

test('a recorded sum reads back as the sum that was typed', () => {
  for (const [text, currency] of [
    ['1250.50', 'USD'],
    ['7', 'JPY'],
    ['0.01', 'EUR'],
    ['125000.05', 'BRL'],
  ]) {
    const shown = plain(amount(toMinor(text, currency), currency, 'en')).replace(
      currency + ' ',
      '',
    );
    assert.equal(toMinor(shown.replaceAll(',', ''), currency), toMinor(text, currency));
    const ru = plain(amount(toMinor(text, currency), currency, 'ru')).replace(' ' + currency, '');
    assert.equal(toMinor(ru, currency), toMinor(text, currency));
  }
  assert.equal(plain(amount(12500050, 'USD', 'ru')), '125 000,50 USD');
  assert.equal(plain(amount(12500050, 'USD', 'en')), 'USD 125,000.50');
});

test('a share is typed in percent and kept in basis points', () => {
  assert.equal(toBasisPoints('30'), 3000);
  assert.equal(toBasisPoints('33,33'), 3333);
  assert.equal(toBasisPoints('0.5 %'), 50);
  assert.equal(toBasisPoints('100'), 10000);
  for (const text of ['0', '100.01', '101', '3000', '-1', '1.234', '', 'ten'])
    assert.equal(toBasisPoints(text), null, text);
  assert.equal(plain(percent(3333, 'ru')), '33,33 %');
  assert.equal(percent(3000, 'en'), '30%');
});

test('dates and months read in the language of the desk', () => {
  assert.equal(day('2026-12-21', 'ru'), '21.12.2026');
  assert.equal(day('2026-12-21', 'en'), '21 Dec 2026');
  assert.equal(day('2026-12-21T23:59:00.000Z', 'ru'), '21.12.2026');
  assert.equal(day('', 'ru'), '');
  assert.equal(plain(month('2026-12', 'ru')), 'декабрь 2026');
  assert.equal(month('2026-12', 'en'), 'December 2026');
});

test('records are named by the companies in them, not by their ids', () => {
  const report = {
    opportunities: [
      { id: 'a', company_name: 'Northern Lights', profile: { message: 'x' } },
      {
        id: 'b',
        company_name: 'Company not yet supplied',
        profile: {
          message:
            'We run a marketplace and need Pix and boleto collections in Brazil with settlement',
        },
      },
      { id: 'c', company_name: 'Company not yet supplied', profile: {} },
    ],
    introductions: [{ id: 'i', demand_id: 'a', supply_id: 'b' }],
  };
  assert.equal(requestTitle(report.opportunities[0], 'ru'), 'Northern Lights');
  assert.equal(requestTitle(report.opportunities[2], 'ru'), 'Компания не указана');
  const asked = (message) =>
    requestTitle({ company_name: 'Company not yet supplied', profile: { message } }, 'ru');
  assert.equal(
    asked(
      'Я — мерчант и ищу PSP в Индонезии для QRIS. У нас много платежей в месяц и офис в Джакарте',
    ),
    'Я — мерчант и ищу PSP в Индонезии для QRIS. У нас много платежей…',
  );
  assert.equal(
    introductionTitle(report.introductions[0], report, 'en'),
    'Northern Lights ↔ We run a marketplace and need Pix and boleto collections in Brazil with…',
  );
  assert.equal(agreementTitle({ opportunity_id: 'a' }, report, 'en'), 'Northern Lights');
  assert.match(agreementTitle({ introduction_id: 'i' }, report, 'en'), /↔/);
  assert.equal(agreementTitle(undefined, report, 'en'), '—');
});

test('a ledger entry reads as a sentence without ids', () => {
  const line = plain(
    eventLine(
      JSON.stringify({
        payoutId: 'f00d',
        amountMinor: 50000,
        receivedOn: '2026-12-21',
        receipt: 'Bank 7',
      }),
      'ru',
      'USD',
    ),
  );
  assert.equal(line, '500,00 USD · 21.12.2026 · Bank 7');
  assert.equal(
    eventLine(JSON.stringify({ from: 'pending', to: 'accepted', evidence: 'Signed' }), 'ru'),
    'Ждёт решения → Принято · Signed',
  );
  assert.equal(eventLine('plain words', 'en'), 'plain words');
});

test('the desk has a word in both languages for every code the ledgers write', () => {
  const codes = new Set();
  for (const file of ['operations/desk.mjs', 'operations/commercial.mjs']) {
    const source = fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    for (const [, kind] of source.matchAll(/\bevent\(\s*'([a-z-]+)'/g)) codes.add(kind);
    for (const [, kind] of source.matchAll(/\bevent\(\s*[\w.?| ]+,\s*'([a-z-]+)'/g))
      codes.add(kind);
    for (const [, kind] of source.matchAll(/kind: '([^']+)'/g)) codes.add(kind);
  }
  assert.ok(codes.size > 25, 'found ' + codes.size);
  for (const code of codes) {
    assert.match(word(code, 'ru'), /[а-яё]/i, code);
    assert.notEqual(word(code, 'en'), code, code);
  }
});

test('a sum or a share that cannot be read is explained in the language of the desk', () => {
  assert.equal(readSum('1 250,50', 'USD', 'ru'), 125050);
  assert.equal(readShare('12,5', 'ru'), 1250);
  assert.throws(() => readSum('1,250', 'USD', 'ru'), /Проверьте сумму/);
  assert.throws(() => readSum('1,250', 'USD', 'en'), /Check the sum/);
  assert.throws(() => readShare('3000', 'ru'), /Проверьте долю/);
  assert.throws(() => readShare('', 'en'), /Check the share/);
});

test('the list of months runs back from the current one, over a new year', () => {
  const months = recentMonths('ru', 14, new Date('2027-01-31T23:30:00Z'));
  assert.equal(months.length, 14);
  assert.deepEqual(
    months.slice(0, 3).map((item) => item.id),
    ['2027-01', '2026-12', '2026-11'],
  );
  assert.equal(months.at(-1).id, '2025-12');
  assert.equal(plain(months[1].name), 'декабрь 2026');
});

const report = {
  opportunities: [
    { id: 'need', company_name: 'Harbour', status: 'qualified', follow_up: '', profile: {} },
    { id: 'offer', company_name: 'Aurora', status: 'new', follow_up: '', profile: {} },
    { id: 'due', company_name: 'Kite', status: 'review', follow_up: '2026-12-20', profile: {} },
  ],
  introductions: [{ id: 'intro', demand_id: 'need', supply_id: 'offer' }],
  agreements: [{ id: 'deal', introduction_id: 'intro', currency: 'EUR', model: 'revenue-share' }],
  revenue: [
    { id: 'fee', agreement_id: 'deal', amount_minor: 90000, currency: 'EUR', period: '2026-11' },
  ],
};
const ledger = {
  affiliates: [{ id: 'aff', name: 'Test Introducer' }],
  claims: [{ id: 'claim', affiliate_id: 'aff', opportunity_id: 'need' }],
  allocations: [{ id: 'share', affiliate_id: 'aff', agreement_id: 'deal' }],
  payouts: [{ id: 'payout', allocation_id: 'share', revenue_id: 'fee' }],
  prospects: [{ id: 'lead', company: 'Meridian' }],
  drafts: [{ id: 'letter', prospect_id: 'lead' }],
  obligations: [
    {
      id: 'share',
      name: 'Test Introducer',
      period: '2026-11',
      payable_minor: 1250,
      currency: 'EUR',
    },
  ],
};

test('today’s list names companies and sums, whatever the server calls them', () => {
  const title = (task) => plain(taskTitle({ title: 'x', ...task }, ledger, report, 'ru'));
  assert.equal(title({ id: 'need' }), 'Harbour');
  assert.equal(title({ id: 'claim' }), 'Test Introducer → Harbour');
  assert.equal(title({ id: 'deal' }), 'Harbour ↔ Aurora');
  assert.equal(title({ id: 'deal:2026-11' }), 'Harbour ↔ Aurora · ноябрь 2026');
  assert.equal(title({ id: 'fee' }), 'Harbour ↔ Aurora · ноябрь 2026 · 900,00 EUR');
  assert.equal(
    title({ id: 'share', title: 'Test Introducer / 2026-11' }),
    'Test Introducer · ноябрь 2026 · 12,50 EUR',
  );
  assert.equal(title({ id: 'lead', title: 'Meridian' }), 'Meridian');
});

test('a request that was read waits for a contact, not for another reading', () => {
  const kind = 'qualification / follow-up';
  const reason = (id) => taskReason({ id, kind }, report, 'ru');
  assert.equal(reason('offer'), 'Разобрать заявку');
  assert.equal(reason('due'), 'Разобрать заявку');
  assert.equal(reason('need'), 'Не назначен следующий контакт');
  const late = [{ ...report.opportunities[0], follow_up: '2026-12-20' }];
  assert.equal(taskReason({ id: 'need', kind }, { opportunities: late }, 'ru'), 'Пора связаться');
  assert.equal(
    taskReason({ id: 'fee', kind: 'collect / reconcile' }, report, 'ru'),
    'Получить оплату',
  );
});

test('the money history says who and how much', () => {
  const line = (subject_id, detail) =>
    plain(ledgerLine({ subject_id, detail: JSON.stringify(detail) }, ledger, report, 'ru'));
  assert.equal(
    line('payout', {
      allocationId: 'share',
      revenueId: 'fee',
      amountMinor: 1250,
      paidOn: '2026-12-21',
      receipt: 'Bank 7',
    }),
    'Test Introducer · 12,50 EUR · 21.12.2026 · Bank 7',
  );
  assert.equal(
    line('back', {
      payoutId: 'payout',
      amountMinor: 250,
      receivedOn: '2026-12-21',
      receipt: 'B 8',
    }),
    'Test Introducer · 2,50 EUR · 21.12.2026 · B 8',
  );
  assert.equal(
    line('cost', { agreementId: 'deal', amountMinor: 5000, paidOn: '2026-12-21', receipt: 'B 9' }),
    'Harbour ↔ Aurora · 50,00 EUR · 21.12.2026 · B 9',
  );
  assert.equal(
    line('claim', { from: 'pending', to: 'accepted' }),
    'Test Introducer → Harbour · Ждёт решения → Принято',
  );
  assert.equal(line('share', { agreementId: 'deal', shareBps: 3000 }), 'Test Introducer · 30 %');
  assert.equal(line('intro', { activatedOn: '2026-12-21' }), 'Harbour ↔ Aurora · 21.12.2026');
  assert.equal(
    line('need', { affiliateId: 'aff', status: 'pending' }),
    'Test Introducer → Harbour',
  );
  assert.equal(line('letter', { method: 'ai', prospectId: 'lead' }), 'Meridian · С помощью ИИ');
  assert.equal(
    ledgerLine({ subject_id: 'x', detail: 'plain words' }, ledger, report, 'ru'),
    'plain words',
  );
});

test('a request’s history reads without ids', () => {
  const id = '3f1c2b4a-1111-4222-8333-444455556666';
  const line = (kind, detail) => plain(historyLine({ kind, detail }, 'ru'));
  assert.equal(
    line('introduction-status', `${id}: proposed → introduced — Both agreed by email`),
    'Предложено → Познакомлены · Both agreed by email',
  );
  // News about an introduction that stays at the same stage.
  assert.equal(
    line('introduction-status', `${id}: discussion → discussion — Second call on Monday`),
    'Обсуждение · Second call on Monday',
  );
  assert.equal(
    line('company-merge', `${id} → ${id}: the same legal entity`),
    'the same legal entity',
  );
  assert.equal(line('note', 'Call them on Monday'), 'Call them on Monday');
  assert.equal(line('introduction', 'anything'), '');
  assert.equal(line('legacy-status', 'review'), 'Разбираем');
  const before = {
    status: 'new',
    verification: 'unverified',
    share_consent: 0,
    evidence: '',
    profile: {},
  };
  const after = { ...before, status: 'qualified', verification: 'verified', share_consent: 1 };
  assert.equal(
    line('qualification', JSON.stringify({ before, after })),
    'Этап: Новая → Отобрана · Проверка: Не проверена → Проверена · Можно знакомить: нет → да',
  );
  assert.equal(
    line('qualification', JSON.stringify({ before, after: before })),
    'Сохранено без изменений.',
  );
});

test('a refused save is explained in Russian, whatever the server throws', () => {
  // The public form and the start of the server throw these; the desk never meets them.
  const elsewhere = new Set([
    'Enter a business message within the length limit.',
    'Invalid request ID.',
    'Unable to accept this request.',
    'Invalid thread key.',
    'This request ID belongs to different details.',
    'This thread key is already in use.',
    'Thread not found.',
    'Sourcing migration failed foreign-key verification.',
    'HTTP ',
  ]);
  let checked = 0;
  for (const file of ['desk', 'desk-access', 'commercial', 'research', 'telegram-alerts']) {
    const source = fs.readFileSync(new URL(`../operations/${file}.mjs`, import.meta.url), 'utf8');
    for (const [, , text] of source.matchAll(
      /(?<!console\.)\b(?:fail|error|Error)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gs,
    )) {
      if (elsewhere.has(text)) continue;
      checked++;
      assert.match(inRussian[text] ?? '', /[а-яё]/i, `${file}.mjs: «${text}» has no Russian line`);
    }
  }
  assert.ok(checked > 100, 'found ' + checked);
  // The server's own limit, and what the list of alerts keeps about a failed delivery.
  for (const text of [
    'Too many requests. Please try again later.',
    'Delivery unavailable; retry scheduled.',
  ])
    assert.match(inRussian[text], /[а-яё]/i, text);
  assert.equal(problem(new Error('Unauthorized'), 'ru'), inRussian.Unauthorized);
  assert.equal(problem(new Error('Unauthorized'), 'en'), 'This key does not open the desk.');
  assert.match(problem(new TypeError('Failed to fetch'), 'ru'), /Сервер не ответил/);
  assert.match(problem(new TypeError('Failed to fetch'), 'en'), /did not answer/);
  // Something new and untranslated is still shown, not swallowed.
  assert.equal(problem(new Error('Something new.'), 'ru'), 'Something new.');
});
