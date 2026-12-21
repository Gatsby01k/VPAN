import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { contactIn } from '../src/opportunitySubmission.ts';
import { timeLimit } from '../src/timeLimit.ts';
import { keptParts } from '../src/wording.ts';

const ended = (signal) =>
  new Promise((resolve) => {
    if (signal.aborted) resolve(signal.reason);
    signal.addEventListener('abort', () => resolve(signal.reason));
  });

test('a request ends in time in a browser without AbortSignal.any and AbortSignal.timeout', async (t) => {
  const { any, timeout } = AbortSignal;
  delete AbortSignal.any;
  delete AbortSignal.timeout;
  t.after(() => Object.assign(AbortSignal, { any, timeout }));
  assert.equal((await ended(timeLimit(5))).name, 'TimeoutError');

  const page = new AbortController();
  const signal = timeLimit(60000, page.signal);
  assert.equal(signal.aborted, false);
  page.abort(new Error('left the page'));
  assert.equal((await ended(signal)).message, 'left the page');
  // The page was left before the request began.
  assert.equal(timeLimit(60000, page.signal).aborted, true);
});

test('the one contact a message names is found, several or none are not', () => {
  for (const [message, contact] of [
    ['Reply to anna.k+psp@example.co.uk, please', 'anna.k+psp@example.co.uk'],
    ['@merchant_kenya', '@merchant_kenya'],
    ['Мой телеграм (@merchant_kenya).', '@merchant_kenya'],
    ['anna@example.com or @merchant_kenya', ''],
    ['anna@example.com,boris@example.com', ''],
    ['A 5% fee @ 30 days', ''],
    ['почта@example', ''],
    ['x'.repeat(180) + '@example.com', ''],
    ['', ''],
  ])
    assert.equal(contactIn(message), contact, message);
});

test('a name with a hyphen is told from the text around it', () => {
  for (const [text, parts] of [
    ['M-Pesa in Kenya', ['', 'M-Pesa', ' in Kenya']],
    ['Оплата по QR-коду и e-Mola', ['Оплата по ', 'QR-коду', ' и ', 'e-Mola', '']],
    ['an 18-digit number', ['an ', '18-digit', ' number']],
    ['real-time payouts', ['real-time payouts']],
  ])
    assert.deepEqual(keptParts(text), parts);
});

// One pattern a browser cannot read keeps the whole file from running, so nothing on the page works.
test('the shipped scripts use nothing that Safari 16 lacks', () => {
  const folder = new URL('../dist/assets/', import.meta.url);
  const scripts = fs.readdirSync(folder).filter((name) => /\.m?js$/.test(name));
  assert.ok(scripts.length > 10);
  for (const name of scripts) {
    const code = fs.readFileSync(new URL(name, folder), 'utf8');
    for (const missing of ['(?<=', '(?<!', 'AbortSignal.any', 'URL.canParse', 'Object.groupBy'])
      assert.equal(code.includes(missing), false, name + ' uses ' + missing);
  }
});
