import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileSettlement, settlementExample } from '../src/reconciliation.ts';

test('a settlement is checked against both the provider report and the bank independently', () => {
  assert.deepEqual(reconcileSettlement(settlementExample), {
    expected: 92000,
    payoutDifference: 0,
    bankDifference: -500,
  });
  assert.deepEqual(reconcileSettlement({ ...settlementExample, payout: '925', bank: '925' }), {
    expected: 92000,
    payoutDifference: 500,
    bankDifference: 0,
  });
  assert.equal(reconcileSettlement({ ...settlementExample, bank: '' }).bankDifference, null);
  assert.equal(reconcileSettlement({ ...settlementExample, bank: '0' }).bankDifference, -92000);
});

test('decimal amounts in both languages are exact and incomplete values are rejected', () => {
  assert.deepEqual(
    reconcileSettlement({
      gross: '0,30',
      refunds: '0.10',
      fees: '0',
      adjustments: '+0,10',
      payout: '0,3',
      bank: '0.30',
    }),
    { expected: 30, payoutDifference: 0, bankDifference: 0 },
  );
  for (const fees of ['0.001', '-2', '1,234.56', '1e2', ''])
    assert.equal(reconcileSettlement({ ...settlementExample, fees }), null);
});
