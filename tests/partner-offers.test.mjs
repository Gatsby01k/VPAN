import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readMessage } from '../shared/message.mjs';
import { partnerPrograms } from '../growth/outbound.mjs';
import { partnerOffer, requestReader } from '../src/partnerOffers.ts';
import { countries, industries } from '../src/network.ts';
import { answerSentence, companyOf, initialAnswer, needFor } from '../src/partnerSentence.ts';

const needs = ['crypto', 'disputes', 'identity', 'routing', 'tracking', 'cards', 'local'];
/** The list as it stands once the owner has the links of these programmes, or of all of them. */
const linked = (...ids) =>
  partnerPrograms.map((program) => ({
    ...program,
    link: !ids.length || ids.includes(program.id) ? 'https://partner.example/' + program.id : '',
  }));
const offered = (reader, programs = linked()) => partnerOffer(reader, programs)?.id;

test('every programme says whom it suits, where that was read and when, in both languages', () => {
  const ids = partnerPrograms.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const program of partnerPrograms) {
    const { id, name } = program;
    assert.match(id, /^[a-z][a-z-]{1,39}$/);
    assert.ok(program.needs.length && program.needs.every((need) => needs.includes(need)), id);
    assert.ok(
      program.markets.every((market) => countries.some((c) => c.id === market)),
      id,
    );
    assert.ok(
      program.notFor.every((item) => industries.some((i) => i.id === item)),
      id,
    );
    for (const language of ['en', 'ru']) {
      assert.ok(program.suits[language].length > 10, id);
      // The name is set apart in the sentence, so it stands there exactly once.
      assert.equal(program.text[language].split(name).length, 2, id);
      assert.ok(program.action[language].includes(name), id);
    }
    for (const address of [program.source, program.terms])
      assert.equal(new URL(address).protocol, 'https:', id);
    assert.match(program.checked, /^\d{4}-\d\d-\d\d$/);
    // A link is either not there yet or a whole address.
    if (program.link) assert.equal(new URL(program.link).protocol, 'https:', id);
    // What a programme pays is between it and the owner.
    assert.doesNotMatch(JSON.stringify([program.text, program.action, program.suits]), /[%$€]/);
  }
  for (const need of needs)
    assert.ok(
      partnerPrograms.some((program) => program.needs.includes(need)),
      need,
    );
});

test('nothing is offered until a programme has a link', () => {
  const none = partnerPrograms.map((program) => ({ ...program, link: '' }));
  for (const need of needs)
    assert.equal(offered({ needs: [need], markets: ['philippines'] }, none), undefined);
});

test('each result gets the one offer that answers it', () => {
  assert.equal(offered({ needs: ['disputes'] }), 'chargeback');
  assert.equal(offered({ needs: ['identity'] }), 'didit');
  assert.equal(offered({ needs: ['routing'] }), 'akurateco');
  // The deal simulator: a tracker first, company cards where there is no link to one.
  const deal = { needs: ['tracking', 'cards'] };
  assert.equal(offered(deal), 'redtrack');
  assert.equal(offered(deal, linked('wallester', 'didit')), 'wallester');
  // Country pages: the Philippines have a checkout of their own, the other markets of Asia an
  // account in several currencies, the rest nothing yet.
  const country = (id, programs) => offered({ needs: ['local'], markets: [id] }, programs);
  assert.equal(country('philippines'), 'hitpay');
  assert.equal(country('philippines', linked('airwallex')), 'airwallex');
  for (const { id, region } of countries.filter((c) => c.id !== 'philippines'))
    assert.equal(country(id), region === 'asia' ? 'airwallex' : undefined, id);
  // A need without a programme gives way to the next one.
  assert.equal(offered({ needs: ['local', 'crypto'], markets: ['brazil'] }), 'oxapay');
  assert.equal(offered({ needs: [] }), undefined);
});

test('a business is never sent to a programme that does not take it', () => {
  const request = (industry) => ({
    needs: ['local', 'crypto'],
    markets: ['philippines'],
    industry,
  });
  assert.equal(offered(request('commerce')), 'hitpay');
  assert.equal(offered(request('igaming')), 'oxapay');
  // Even when the only links are to programmes that refuse it.
  assert.equal(offered(request('igaming'), linked('hitpay', 'airwallex', 'ccpayment')), undefined);
  assert.equal(offered(request('exchange'), linked('hitpay', 'airwallex')), undefined);
});

test('a request is offered what the company behind it could use', () => {
  const wants = (request) => requestReader(request).needs;
  assert.deepEqual(wants({ companyType: 'affiliate' }), ['tracking']);
  assert.deepEqual(wants({ companyType: 'psp', industry: 'payments' }), ['routing', 'identity']);
  assert.deepEqual(wants({ side: 'offer', industry: 'payments' }), ['routing', 'identity']);
  assert.deepEqual(wants({ industry: 'exchange' }), ['identity']);
  assert.deepEqual(wants({ industry: 'igaming' }), ['local', 'crypto']);
  assert.deepEqual(wants({ capabilities: ['psp'] }), ['local', 'crypto']);
  // Nothing to go by, nothing to offer.
  assert.deepEqual(wants({}), []);
  assert.deepEqual(wants({ industry: 'other', capabilities: ['strategic'] }), []);
});

test('the sentence on the cover leads each of its four senders to their own offer', () => {
  const expected = {
    merchant: 'hitpay',
    operator: 'oxapay',
    provider: 'akurateco',
    affiliate: 'redtrack',
  };
  for (const [role, id] of Object.entries(expected))
    for (const language of ['en', 'ru']) {
      const answer = { ...initialAnswer, role, need: needFor[role], market: 'philippines' };
      const message = readMessage(answerSentence({ ...answer, method: 'GCash' }, language));
      const receipt = requestReader({ ...message, companyType: companyOf[role] });
      assert.equal(offered(receipt), id, role + ' ' + language);
      // The request's own page knows only what the desk has filed: an affiliate who wants a
      // provider reads there as anyone who wants to be paid.
      const page = offered(requestReader(message));
      assert.equal(page, role === 'affiliate' ? 'hitpay' : id, role + ' ' + language);
    }
});

test('a partnership never reaches a comparison of providers', () => {
  const read = (file) => fs.readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
  for (const file of ['providerFit.ts', 'cryptoFit.ts'])
    assert.doesNotMatch(
      read(file),
      /partner-?(?:programs|offers)|offeredPrograms|__PARTNERS__/i,
      file,
    );
});

test('the pages carry only the programmes that can be offered', () => {
  const folder = path.join('dist', 'assets');
  // The owner's desk lists them all, in a script of its own.
  const scripts = fs
    .readdirSync(folder)
    .filter((file) => /\.m?js$/.test(file) && !file.startsWith('TrafficDesk-'));
  assert.ok(scripts.length > 20);
  const code = scripts.map((file) => fs.readFileSync(path.join(folder, file), 'utf8')).join('\n');
  for (const { id, action, link } of partnerPrograms)
    assert.equal(code.includes(action.en), link !== '', id);
});
