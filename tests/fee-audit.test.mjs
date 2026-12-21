import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditOffer,
  auditStatement,
  emptyOffer,
  emptyStatement,
  leversFor,
  rankOffers,
  readAuditLink,
  readOffer,
  readStatement,
  writeAuditLink,
} from '../src/feeAudit.ts';

const month = {
  ...emptyStatement,
  volume: '300 000',
  payments: '6000',
  fees: '11 400',
  refunds: '120',
  disputes: '30',
  reserve: '10',
  reserveDays: '180',
  settlementDays: '3',
};

test('a statement reads in any number style and shows the cash a provider holds back', () => {
  const { statement, problems } = readStatement(month, 2);
  assert.deepEqual(problems, {});
  assert.equal(statement.volume, 30_000_000);
  assert.equal(statement.payments, 6000);
  const today = auditStatement(statement, 12);
  assert.equal(today.effective, 0.038);
  assert.equal(today.averagePayment, 5000); // 50.00 in minor units
  assert.equal(today.feePerPayment, 190);
  assert.equal(today.disputeRatio, 0.005);
  // 10% of a day's volume held for 180 days, and three days of volume on its way.
  assert.equal(today.reserveHeld, 1_000_000 * 180 * 0.1);
  assert.equal(today.inTransit, 3_000_000);
  // 12% a year on the 210,000.00 held is 2,100.00 a month.
  assert.equal(Math.round(today.capitalCost), 210_000);
  assert.equal(today.total, 1_140_000 + today.capitalCost);
  assert.equal(today.tenthPoint, 30_000);
  // Without a cost of money the cash is still shown, but costs nothing in the total.
  const plain = auditStatement(statement);
  assert.equal(plain.capitalCost, null);
  assert.equal(plain.total, 1_140_000);
});

test('a statement points at the field that does not add up', () => {
  assert.deepEqual(readStatement({ ...month, volume: '0' }, 2).problems, { volume: 'invalid' });
  assert.deepEqual(readStatement({ ...month, disputes: '7000' }, 2).problems, {
    disputes: 'invalid',
  });
  assert.deepEqual(readStatement({ ...month, reserve: '120' }, 2).problems, { reserve: 'invalid' });
  assert.deepEqual(readStatement({ ...month, payments: '12.5' }, 2).problems, {
    payments: 'invalid',
  });
  assert.equal(readStatement({ ...month, fees: '' }, 2).statement, null);
});

test('offers are costed on the same month and ranked by their full cost', () => {
  const { statement } = readStatement(month, 2);
  const today = auditStatement(statement, 12);
  const cheaper = readOffer(
    { ...emptyOffer, name: 'North', rate: '2,9', perPayment: '0.30', monthly: '150' },
    2,
    statement,
  ).offer;
  // Keeps today's reserve and settlement, as those fields are blank.
  assert.equal(cheaper.reserve, 10);
  assert.equal(cheaper.settlementDays, 3);
  const dearer = readOffer(
    {
      ...emptyOffer,
      rate: '3.1',
      disputeFee: '25',
      reserve: '5',
      reserveDays: '90',
      settlementDays: '1',
    },
    2,
    statement,
  ).offer;
  const audits = [dearer, cheaper].map((offer) => auditOffer(statement, offer, 12));
  // 2.9% of 300,000 + 0.30 × 6,000 + 150.
  assert.equal(audits[1].billed, 870_000 + 180_000 + 15_000);
  // Disputes are billed per case; a smaller reserve and faster settlement hold far less cash.
  assert.equal(audits[0].disputeFees, 30 * 2500);
  assert.equal(audits[0].reserveHeld, 1_000_000 * 90 * 0.05);
  const ranked = rankOffers(statement, today, audits);
  assert.deepEqual(
    ranked.map(({ index }) => index),
    audits[0].total < audits[1].total ? [0, 1] : [1, 0],
  );
  const north = ranked.find(({ index }) => index === 1);
  assert.equal(north.monthly, today.total - audits[1].total);
  assert.equal(north.yearly, north.monthly * 12);
  // At the break-even rate the offer costs exactly what today costs.
  const atBreakEven = auditOffer(statement, { ...cheaper, rate: north.breakEven * 100 }, 12);
  assert.ok(Math.abs(atBreakEven.total - today.total) < 1e-6);
});

test('an offer asks for the counts its fees are billed on', () => {
  const { statement } = readStatement({ ...month, payments: '', refunds: '', disputes: '' }, 2);
  const { offer, problems } = readOffer(
    { ...emptyOffer, rate: '2.5', perPayment: '0.25', refundFee: '1', disputeFee: '20' },
    2,
    statement,
  );
  assert.equal(offer, null);
  assert.deepEqual(problems, {
    perPayment: 'needsPayments',
    refundFee: 'needsRefunds',
    disputeFee: 'needsDisputes',
  });
  assert.equal(readOffer({ ...emptyOffer }, 2, statement).offer, null);
});

test('the levers come largest first and the rate lever always closes the list', () => {
  const { statement } = readStatement(month, 2);
  const today = auditStatement(statement, 12);
  const offer = readOffer(
    { ...emptyOffer, rate: '1.2', perPayment: '0.6', disputeFee: '25' },
    2,
    statement,
  ).offer;
  const audit = auditOffer(statement, offer, 12);
  const levers = leversFor(statement, today, { offer, audit }, 12);
  // 3,600.00 in payment fees, 1,800.00 a month for the reserve held, 750.00 in dispute fees; the
  // three days in transit (300.00) drop out, and the rate lever closes the list.
  assert.deepEqual(
    levers.map(({ id }) => id),
    ['perPayment', 'reserve', 'disputes', 'rate'],
  );
  assert.ok(levers[0].monthly >= levers[1].monthly && levers[1].monthly >= levers[2].monthly);
  // Without a cost of money the cash levers still show, after the fees.
  assert.deepEqual(
    leversFor(statement, today, { offer, audit }).map(({ id }) => id),
    ['perPayment', 'disputes', 'reserve', 'rate'],
  );
  assert.deepEqual(
    leversFor({ ...statement, reserve: 0, settlementDays: 1 }, today).map(({ id }) => id),
    ['rate'],
  );
});

test('a shared link carries the whole audit in the fragment and nothing else', () => {
  const offers = [
    { ...emptyOffer, name: 'North <b>', rate: '2.9', perPayment: '0.30' },
    { ...emptyOffer, rate: '3.1', reserve: '5' },
  ];
  const link = writeAuditLink('BRL', month, offers, '12');
  const back = readAuditLink('#' + link, ['BRL', 'USD']);
  assert.equal(back.currency, 'BRL');
  assert.deepEqual(back.statement, month);
  assert.equal(back.capital, '12');
  assert.equal(back.offers.length, 2);
  assert.equal(back.offers[0].name, '', 'markup never comes back from a link');
  assert.equal(back.offers[1].reserve, '5');
  // An old link with one quoted rate still opens as an offer.
  const old = readAuditLink('#currency=USD&volume=100000&fees=3800&rate=2.8', ['USD']);
  assert.equal(old.offers[0].rate, '2.8');
  assert.equal(readAuditLink('#volume=javascript:alert(1)', ['USD']).statement.volume, '');
});
