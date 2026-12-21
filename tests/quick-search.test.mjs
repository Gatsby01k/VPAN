import assert from 'node:assert/strict';
import test from 'node:test';
import { countries } from '../src/network.ts';
import { findPlaces, foundPart, quickPlaces } from '../src/quickSearch.ts';
import { toolSuite } from '../src/toolSuite.ts';

const guides = [
  {
    slug: 'payment-partner-evaluation',
    title: 'How to evaluate a payment partner',
    titleRu: 'Как оценить платёжного партнёра',
  },
];
const en = quickPlaces('en', guides);
const ru = quickPlaces('ru', guides);
const first = (places, query, n = 1) =>
  findPlaces(places, query)
    .slice(0, n)
    .map((place) => place.path);

test('the search opens every market, tool and guide, each once', () => {
  for (const places of [en, ru]) {
    const paths = places.map((place) => place.path);
    assert.equal(new Set(paths).size, paths.length);
    for (const market of countries) assert.ok(paths.includes('/markets/' + market.id));
    assert.equal(places.filter((place) => place.kind === 'tool').length, toolSuite.length);
    assert.ok(paths.includes('/knowledge/payment-partner-evaluation'));
    assert.deepEqual(findPlaces(places, '  '), places);
    for (const place of places) assert.ok(place.title && place.note, place.path);
  }
});

test('a market is found by its name in either language, its currency and its methods', () => {
  for (const [query, path] of [
    ['kenya', '/markets/kenya'],
    ['Кения', '/markets/kenya'],
    ['QRIS', '/markets/indonesia'],
    ['thb', '/markets/thailand'],
    ['mexico', '/markets/mexico'],
    ['México', '/markets/mexico'],
  ])
    for (const places of [en, ru])
      assert.ok(first(places, query, 2).includes(path), query + ' → ' + first(places, query, 2));
  // The provider check of a method comes before the market it works in.
  assert.deepEqual(first(en, 'pix', 2), ['/pix-provider-fit', '/markets/brazil']);
  assert.equal(first(en, 'mpesa kenya')[0], '/payment-provider-fit/kenya-mpesa');
});

test('a tool is found by what people call it', () => {
  for (const [places, query, path] of [
    [en, 'fees', '/payment-fee-calculator'],
    [en, 'calculator', '/payment-fee-calculator'],
    [en, 'rfp template', '/payment-provider-rfp'],
    [en, 'affiliate commission', '/tools#deal'],
    [ru, 'комиссия', '/payment-fee-calculator'],
    [ru, 'тариф', '/payment-fee-calculator'],
    [ru, 'сравнить предложения', '/payment-provider-rfp'],
    [ru, 'подключение', '/payment-provider-fit'],
    [ru, 'маршрут', '/tools#forge'],
  ])
    assert.equal(first(places, query)[0], path, query);
  assert.deepEqual(findPlaces(en, 'zzzz'), []);
  assert.deepEqual(findPlaces(en, 'kenya zzzz'), []);
});

test('the letters that matched are marked in the title', () => {
  const marked = (title, query) => {
    const part = foundPart(title, query);
    return part && title.slice(...part);
  };
  assert.equal(marked('Brazil · Pix', 'pix'), 'Pix');
  assert.equal(marked('Аудит\u00a0комиссий', 'комиссия'), 'комисс');
  assert.equal(marked('Платёжный маршрут', 'платеж'), 'Платёж');
  assert.equal(marked('México', 'mexi'), 'Méxi');
  assert.equal(marked('Fee audit', 'calculator'), undefined);
});
