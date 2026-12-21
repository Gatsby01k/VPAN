import assert from 'node:assert/strict';
import test from 'node:test';
import {
  defaultWeights,
  emptyProvider,
  emptyScorecard,
  rankProviders,
  readScorecard,
  scoreProvider,
  writeScorecard,
} from '../src/paymentRfp.ts';

const known = {
  country: (id) => id === 'brazil',
  method: (country, method) => country === 'brazil' && method === 'Pix',
};

test('evidence earns a criterion in full, a claim in the quote half, an open answer nothing', () => {
  const sheet = emptyProvider();
  assert.equal(scoreProvider(defaultWeights, sheet).score, 0);
  sheet.states = { flow: 'evidenced', settlement: 'evidenced', reporting: 'promised' };
  // Six criteria of weight 2: 2 + 2 + 1 earned of 12.
  const scored = scoreProvider(defaultWeights, sheet);
  assert.equal(scored.score, 5 / 12);
  assert.deepEqual(scored.counts, { pending: 3, promised: 1, evidenced: 2, gap: 0 });
  assert.equal(scored.next, 'eligibility');
});

test('the next request is the heaviest open criterion, an unanswered one before a claim', () => {
  const weights = { ...defaultWeights, fees: 3, reporting: 3 };
  const sheet = { ...emptyProvider(), states: { fees: 'promised' } };
  assert.equal(scoreProvider(weights, sheet).next, 'reporting');
  sheet.states.reporting = 'evidenced';
  assert.equal(scoreProvider(weights, sheet).next, 'fees');
});

test('an unmet must-have ranks a provider last whatever its score; the lower price ranks higher', () => {
  const card = emptyScorecard();
  card.weights = { ...defaultWeights, eligibility: 3 };
  card.providers = [
    { ...emptyProvider(), states: { eligibility: 'gap', flow: 'evidenced', fees: 'evidenced' } },
    { ...emptyProvider(), states: { flow: 'promised' }, cost: '12 750' },
    { ...emptyProvider(), states: { fees: 'promised' }, cost: '10 600' },
  ];
  const ranked = rankProviders(card);
  assert.deepEqual(
    ranked.map(({ index }) => index),
    [2, 1, 0],
  );
  assert.deepEqual(ranked[2].blockers, ['eligibility']);
  assert.equal(ranked[0].cost, 1_060_000);
  // An unmet requirement of lower weight costs points but blocks nothing.
  card.weights.eligibility = 2;
  assert.deepEqual(rankProviders(card)[0].index, 0);
});

test('a scorecard survives a link round trip and nothing unexpected gets in', () => {
  const card = emptyScorecard();
  card.country = 'brazil';
  card.method = 'Pix';
  card.weights.reporting = 3;
  card.providers[0] = {
    name: 'Acme Pay',
    states: { flow: 'evidenced', reporting: 'gap' },
    notes: { flow: 'Sandbox test, 12 Dec' },
    cost: '12 750',
  };
  const link = writeScorecard(card);
  assert.deepEqual(readScorecard('#' + link, known), card);
  // Unknown markets, broken states and marked-up notes are dropped rather than trusted.
  const tampered = new URLSearchParams(link);
  tampered.set('c', 'atlantis');
  tampered.set('p1.flow', '<script>');
  tampered.set('p2.s', 'zzzzzz');
  const read = readScorecard(tampered.toString(), known);
  assert.equal(read.country, '');
  assert.equal(read.method, '');
  assert.equal(read.providers.length, 1);
  assert.equal(read.providers[0].notes.flow, undefined);
  assert.equal(readScorecard('#rfp-compare', known), null);
});

test('once prices are in, the lowest cost earns the price weight in full and the others in proportion', () => {
  const card = emptyScorecard();
  card.providers = [
    { ...emptyProvider(), states: { flow: 'evidenced' }, cost: '10 000' },
    { ...emptyProvider(), states: { flow: 'evidenced' }, cost: '12 500' },
    { ...emptyProvider(), states: { flow: 'evidenced' } },
  ];
  const ranked = rankProviders(card);
  // Six criteria and the price at weight 2: 2 for the evidence plus 2 × lowest ÷ own cost, of 14.
  assert.deepEqual(
    ranked.map(({ index }) => index),
    [0, 1, 2],
  );
  assert.equal(ranked[0].score, 4 / 14);
  assert.equal(ranked[1].score, (2 + 2 * 0.8) / 14);
  assert.equal(ranked[2].score, 2 / 14);
  assert.equal(ranked[1].price, 0.8);
  // Without any price the price row stays out of the score.
  card.providers.forEach((sheet) => (sheet.cost = ''));
  assert.equal(rankProviders(card)[0].score, 2 / 12);
  assert.equal(rankProviders(card)[0].price, undefined);
});
