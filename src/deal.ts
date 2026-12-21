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

export const initialHorizon = { months: '12', growth: '0' };

/** What a recurring fee pays each partner over the term agreed in writing: month by month the
    network's fee grows by the monthly rate given, and each share rounds down on its own. */
export function horizon(terms: typeof initialTerms, plan: typeof initialHorizon) {
  const gross = hundredths(terms.gross);
  const affiliate = hundredths(terms.affiliate);
  const sub = hundredths(terms.subPartner);
  const months = /^\d{1,2}$/.test(plan.months.trim()) ? Number(plan.months) : NaN;
  const growthText = plan.growth.trim().replace(',', '.');
  const growth = /^-?\d{1,2}(\.\d)?$/.test(growthText) ? Number(growthText) : NaN;
  if (!gross || affiliate === null || sub === null || affiliate > 10000 || sub > 10000)
    return { error: 'terms' } as const;
  if (affiliate + sub > 10000) return { error: 'terms' } as const;
  if (!(months >= 1 && months <= 36)) return { error: 'months' } as const;
  if (!(growth >= -20 && growth <= 50)) return { error: 'growth' } as const;
  const rows = Array.from({ length: months }, (_, index) => {
    const fee = Math.round(gross * (1 + growth / 100) ** index);
    return {
      month: index + 1,
      fee,
      partner: feeShare(fee, affiliate),
      subPartner: feeShare(fee, sub),
    };
  });
  const sum = (key: 'fee' | 'partner' | 'subPartner') =>
    rows.reduce((total, row) => total + row[key], 0);
  return { rows, fee: sum('fee'), partner: sum('partner'), subPartner: sum('subPartner') };
}
