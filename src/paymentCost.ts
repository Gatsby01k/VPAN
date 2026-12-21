const rateScale = 100_000n; // One unit is 0.001 percentage points.
const maxMinor = 999_999_999_999_999n;

function decimalUnits(value: string, digits: number) {
  const match = /^(\d{0,12})(?:[.,](\d+))?$/.exec(value);
  if (!match || (!match[1] && !match[2]) || (match[2]?.length ?? 0) > digits) return null;
  return Number(match[1]) * 10 ** digits + Number((match[2] ?? '').padEnd(digits, '0'));
}

/** A money amount typed in any common style (1,000.50 · 1.000,50 · 1 000,50), in minor units. */
export function amount(value: string, digits: number) {
  let normalized = value.trim().replace(/[ \u00a0\u202f]+/g, ' ');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized)) normalized = normalized.replaceAll(',', '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(normalized)) normalized = normalized.replaceAll('.', '');
  if (/^\d{1,3}( \d{3})+([.,]\d+)?$/.test(normalized)) normalized = normalized.replaceAll(' ', '');
  return decimalUnits(normalized, digits);
}

export function paymentCostBaseline(
  volumeInput: string,
  feesInput: string,
  currencyDigits: number,
) {
  const volume = amount(volumeInput, currencyDigits);
  const fees = amount(feesInput, currencyDigits);
  if (volume === null || volume === 0 || fees === null) return null;
  return {
    volume,
    fees,
    effectiveRate: fees / volume,
    tenthPoint: Math.round(volume / 1000),
  };
}

type Quote = {
  rate: string;
  perPayment: string;
  billedPayments: string;
  monthly: string;
};

export function comparePaymentCost(
  baseline: NonNullable<ReturnType<typeof paymentCostBaseline>>,
  quote: Quote,
  currencyDigits: number,
) {
  const rate = quote.rate.trim() ? decimalUnits(quote.rate.trim(), 3) : undefined;
  const perPayment = amount(quote.perPayment.trim() || '0', currencyDigits);
  const billedPayments = amount(quote.billedPayments.trim() || '0', 0);
  const monthly = amount(quote.monthly.trim() || '0', currencyDigits);
  if (
    rate === null ||
    (rate !== undefined && rate > Number(rateScale)) ||
    perPayment === null ||
    billedPayments === null ||
    (perPayment > 0 && billedPayments === 0) ||
    monthly === null
  )
    return null;

  const volume = BigInt(baseline.volume);
  const current = BigInt(baseline.fees);
  const fixed = BigInt(perPayment) * BigInt(billedPayments) + BigInt(monthly);
  if (fixed > maxMinor) return null;

  const budget = current - fixed;
  // Round the ceiling down so the displayed rate never exceeds the available budget.
  const ceiling = budget < 0n ? null : Number((budget * rateScale) / volume) / Number(rateScale);
  const projected =
    rate === undefined ? null : fixed + (volume * BigInt(rate) + rateScale / 2n) / rateScale;
  if (projected !== null && projected > maxMinor) return null;
  return {
    fixed: Number(fixed),
    ceiling,
    projected: projected === null ? null : Number(projected),
    difference: projected === null ? null : Number(current - projected),
  };
}
