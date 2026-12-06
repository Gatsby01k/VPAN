export const settlementExample = {
  gross: '1000.00',
  refunds: '25.00',
  fees: '40.00',
  adjustments: '-15.00',
  payout: '920.00',
  bank: '915.00',
};

function cents(input: string, signed = false) {
  const parts = /^([+-]?)(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!parts || (!signed && parts[1])) return null;
  const amount = Number(parts[2]) * 100 + Number((parts[3] || '').padEnd(2, '0'));
  return parts[1] === '-' ? -amount : amount;
}

export function reconcileSettlement(amounts: typeof settlementExample) {
  const gross = cents(amounts.gross);
  const refunds = cents(amounts.refunds);
  const fees = cents(amounts.fees);
  const adjustments = cents(amounts.adjustments, true);
  const payout = cents(amounts.payout);
  const bank = amounts.bank.trim() ? cents(amounts.bank) : undefined;
  if (
    gross === null ||
    refunds === null ||
    fees === null ||
    adjustments === null ||
    payout === null ||
    bank === null
  )
    return null;
  const expected = gross - refunds - fees + adjustments;
  return {
    expected,
    payoutDifference: payout - expected,
    bankDifference: bank === undefined ? null : bank - payout,
  };
}
