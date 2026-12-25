import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { siteSections } from '../shared/request.mjs';
import {
  companyPlace,
  compareCrypto,
  cryptoEvidence,
  namedPlaces,
  readCryptoSetup,
} from '../src/cryptoFit.ts';
import { countries, cryptoFit, inMarket } from '../src/network.ts';
import { partnerPrograms } from '../growth/outbound.mjs';

const setup = { company: '', sells: 'goods', payout: 'wallet' };
const fits = (change) =>
  Object.fromEntries(
    compareCrypto({ ...setup, ...change }).map(({ id, fit, reason }) => [
      id,
      reason ? fit + ' ' + reason : fit,
    ]),
  );
const page = (route, language) =>
  fs
    .readFileSync(path.join('dist', '__pages', language, route, 'index.html'), 'utf8')
    .replaceAll('<!-- -->', '');

test('the crypto check reads the terms for the country, the payout and the business', () => {
  assert.deepEqual(fits({}), {
    ccpayment: 'documented',
    nowpayments: 'documented',
    oxapay: 'documented',
  });
  assert.deepEqual(fits({ company: 'eu' }), {
    ccpayment: 'documented',
    oxapay: 'documented',
    nowpayments: 'refused country',
  });
  assert.deepEqual(fits({ company: 'hong-kong' }), {
    nowpayments: 'documented',
    ccpayment: 'confirm country',
    oxapay: 'refused country',
  });
  assert.equal(fits({ payout: 'bank' }).oxapay, 'refused payout');
  assert.equal(fits({ sells: 'gaming' }).ccpayment, 'confirm business');
  // The country comes first: a provider that does not take it is not asked about the rest.
  assert.equal(fits({ company: 'us', sells: 'gaming', payout: 'bank' }).oxapay, 'refused country');
});

test('the order comes from the terms, then the name, and a partnership has no part in it', () => {
  const names = (change) => compareCrypto({ ...setup, ...change }).map(({ name }) => name);
  assert.deepEqual(names({}), ['CCPayment', 'NOWPayments', 'OxaPay']);
  assert.deepEqual(names({ payout: 'bank' }), ['CCPayment', 'NOWPayments', 'OxaPay']);
  assert.deepEqual(names({ company: 'eu' }), ['CCPayment', 'OxaPay', 'NOWPayments']);
  // The partners' own list stands in another order.
  assert.deepEqual(
    partnerPrograms.filter(({ needs }) => needs.includes('crypto')).map(({ name }) => name),
    ['OxaPay', 'NOWPayments', 'CCPayment'],
  );
});

test('no provider turns away a company from the site’s own markets, as their pages say', () => {
  for (const { id } of countries)
    for (const [provider, fit] of Object.entries(fits({ company: id })))
      assert.equal(fit, 'documented', provider + ' ' + id);
  for (const { id } of countries)
    for (const language of ['en', 'ru']) {
      const html = page('/markets/' + id, language);
      assert.ok(html.includes('href="' + cryptoFit.path + '?company=' + id), id + language);
      assert.ok(html.replaceAll('\u00a0', ' ').includes(inMarket(id, language) + '.</p>'), id);
    }
});

test('every fact carries a source on the provider’s own site, in both languages', () => {
  const places = [...countries, ...namedPlaces].map(({ id }) => id);
  assert.match(cryptoEvidence.reviewed, /^\d{4}-\d\d-\d\d$/);
  for (const provider of cryptoEvidence.providers) {
    const { id, name, sources } = provider;
    for (const place of [...provider.refuses, ...provider.asks])
      assert.ok(places.includes(place), id + ' ' + place);
    for (const language of ['en', 'ru'])
      for (const field of ['entity', 'settlement', 'games', 'firstQuestion']) {
        assert.ok(provider[field][language].length > 10, id + ' ' + field);
        // Rates and rewards are for the owner to confirm, so none is printed.
        assert.doesNotMatch(provider[field][language], /\d\s?%|[$€]/, id + ' ' + field);
      }
    assert.ok(sources.length >= 2, id);
    for (const source of sources) {
      const { protocol, hostname } = new URL(source.url);
      assert.equal(protocol, 'https:');
      assert.ok(hostname.includes(name.toLowerCase()), source.url);
      assert.ok(source.en && source.ru);
    }
  }
});

test('a link to the check opens the setup it names and ignores what it does not know', () => {
  const read = (query) => readCryptoSetup(new URLSearchParams(query));
  assert.deepEqual(read(''), setup);
  assert.deepEqual(read('company=brazil&sells=gaming&payout=bank'), {
    company: 'brazil',
    sells: 'gaming',
    payout: 'bank',
  });
  assert.deepEqual(read('company=atlantis&sells=all&payout=cash'), setup);
  assert.equal(companyPlace('brazil', 'en'), 'in Brazil');
  assert.equal(companyPlace('uk', 'ru'), 'в Великобритании');
  assert.equal(companyPlace('', 'en'), 'in any country');
});

test('the page is printed in both languages, and offers an account only where there is a link', () => {
  for (const language of ['en', 'ru']) {
    const html = page(cryptoFit.path, language);
    assert.match(html, /CCPayment.*NOWPayments.*OxaPay/s);
    assert.equal(html.match(/data-fit="documented"/g).length, cryptoEvidence.providers.length);
    assert.ok(html.includes('dateTime="' + cryptoEvidence.reviewed + '"'));
    for (const { sources } of cryptoEvidence.providers)
      for (const { url } of sources)
        assert.ok(html.includes('href="' + url.replaceAll('&', '&amp;')), url);
    // The questions, the tools and the first page of the family all lead here.
    for (const route of ['/tools', '/payment-provider-fit'])
      assert.ok(page(route, language).includes('href="' + cryptoFit.path), route);
  }
  // A request from here says so on the desk.
  assert.deepEqual(siteSections['crypto-fit-check'], ['Crypto check', 'Проверка криптоприёма']);
});

test('a partner’s link is named as one, and none is printed for a programme without it', () => {
  const linked = partnerPrograms.filter(({ link }) => link).map(({ id }) => id);
  const files = fs
    .readdirSync(path.join('dist', '__pages'), { recursive: true })
    .filter((file) => file.endsWith('.html'));
  assert.ok(files.length > 70);
  for (const file of files) {
    const html = fs.readFileSync(path.join('dist', '__pages', file), 'utf8');
    for (const [link, id] of html.matchAll(/<a [^>]*data-partner="([^"]*)"[^>]*>/g)) {
      assert.ok(linked.includes(id), file + ' ' + id);
      assert.match(link, /rel="sponsored noopener"/, file);
      assert.match(link, /data-place="[a-z][a-z-]+"/, file);
    }
    assert.equal(/data-partner=/.test(html), /class="reward-note"/.test(html), file);
  }
});
