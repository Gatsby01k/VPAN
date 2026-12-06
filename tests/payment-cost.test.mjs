import assert from 'node:assert/strict';
import test from 'node:test';
import { comparePaymentCost, paymentCostBaseline } from '../src/paymentCost.ts';

test('two statement totals calculate the rate in either locale without changing the currency scale', () => {
  const expected = { volume: 10000000, fees: 380000, effectiveRate: 0.038, tenthPoint: 10000 };
  assert.deepEqual(paymentCostBaseline('100,000.00', '3,800.00', 2), expected);
  assert.deepEqual(paymentCostBaseline('100 000,00', '3.800,00', 2), expected);
  assert.equal(paymentCostBaseline('1 00 000', '3800', 2), null);
  assert.equal(paymentCostBaseline('0', '0', 2), null);
  assert.equal(paymentCostBaseline('100000', '-3800', 2), null);
  assert.equal(paymentCostBaseline('100000', '0', 2).effectiveRate, 0);
  assert.equal(paymentCostBaseline('1,000,000', '48000', 0).tenthPoint, 1000);
});

test('quote comparison includes fixed fees and rounds the percentage ceiling down', () => {
  const baseline = paymentCostBaseline('100000', '3800', 2);
  const quote = { rate: '2.8', perPayment: '.20', billedPayments: '4,000', monthly: '100' };
  assert.deepEqual(comparePaymentCost(baseline, quote, 2), {
    fixed: 90000,
    ceiling: 0.029,
    projected: 370000,
    difference: 10000,
  });
  assert.equal(comparePaymentCost(baseline, { ...quote, billedPayments: '' }, 2), null);
  assert.equal(comparePaymentCost(baseline, { ...quote, billedPayments: '4000.5' }, 2), null);
  assert.equal(comparePaymentCost(baseline, { ...quote, monthly: '5000' }, 2).ceiling, null);
  assert.equal(comparePaymentCost(baseline, { ...quote, rate: '' }, 2).projected, null);

  const small = paymentCostBaseline('333.33', '12.34', 2);
  assert.equal(
    comparePaymentCost(small, { rate: '', perPayment: '', billedPayments: '', monthly: '' }, 2)
      .ceiling,
    0.03702,
  );
});
