import { canReleaseShare, feeShare } from '../shared/commission.mjs';

export const currencies = ['USD', 'EUR', 'GBP', 'BRL', 'INR', 'KES'] as const;
export const initialTerms = {
  gross: '10000',
  currency: 'USD',
  affiliate: '25',
  subPartner: '10',
};
export const conditions = ['collected', 'activated', 'accepted', 'holdElapsed'] as const;
export type Conditions = Record<(typeof conditions)[number], boolean>;
export const cleared: Conditions = {
  collected: true,
  activated: true,
  accepted: true,
  holdElapsed: true,
};

// All supported currencies have two fractional digits. Never guess at thousands separators.
function hundredths(raw: string) {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(raw.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0')) : null;
}

export function statement(terms: typeof initialTerms, gates: Conditions) {
  const gross = hundredths(terms.gross);
  const affiliate = hundredths(terms.affiliate);
  const sub = hundredths(terms.subPartner);
  if (!gross) return { error: 'amount' } as const;
  if (affiliate === null || sub === null || affiliate > 10000 || sub > 10000)
    return { error: 'rate' } as const;
  if (affiliate + sub > 10000) return { error: 'cap' } as const;
  const partner = feeShare(gross, affiliate);
  const subPartner = feeShare(gross, sub);
  const earned = partner + subPartner;
  const payable = canReleaseShare(gates) ? earned : 0;
  return {
    gross,
    partner,
    subPartner,
    network: gross - earned,
    earned,
    payable,
    held: earned - payable,
    blocked: conditions.filter((gate) => !gates[gate]),
  };
}
