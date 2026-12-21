import { amount } from './paymentCost.ts';

/* A fee audit: one month of payments as the statement shows it, and what each offer would cost on
   the very same month. Money is in minor units of one currency. Besides the fees, a provider can
   hold cash back: a rolling reserve, and payments still on their way to the account. Both are shown
   as a balance; with a cost of money entered they also become a monthly cost. */

export type StatementFields = {
  volume: string;
  payments: string;
  fees: string;
  refunds: string;
  disputes: string;
  reserve: string;
  reserveDays: string;
  settlementDays: string;
};
export type OfferFields = {
  name: string;
  rate: string;
  perPayment: string;
  monthly: string;
  refundFee: string;
  disputeFee: string;
  reserve: string;
  reserveDays: string;
  settlementDays: string;
};
export type FieldProblem = 'invalid' | 'needsPayments' | 'needsRefunds' | 'needsDisputes';

export const emptyStatement: StatementFields = {
  volume: '',
  payments: '',
  fees: '',
  refunds: '',
  disputes: '',
  reserve: '',
  reserveDays: '',
  settlementDays: '',
};
export const emptyOffer: OfferFields = {
  name: '',
  rate: '',
  perPayment: '',
  monthly: '',
  refundFee: '',
  disputeFee: '',
  reserve: '',
  reserveDays: '',
  settlementDays: '',
};

const DAYS = 30;

/** A percentage or a rate such as 2.8 or 2,8. Undefined when blank, null when not a number. */
export function decimal(value: string, max: number) {
  const text = value.trim().replace(',', '.');
  if (!text) return undefined;
  if (!/^\d{1,9}(\.\d{1,4})?$/.test(text)) return null;
  const number = Number(text);
  return number <= max ? number : null;
}

function reader<K extends string>(fields: Record<K, string>, digits: number) {
  const problems: Partial<Record<K, FieldProblem>> = {};
  const fail = (key: K) => {
    problems[key] = 'invalid';
    return undefined;
  };
  return {
    problems,
    money(key: K) {
      if (!fields[key].trim()) return undefined;
      return amount(fields[key], digits) ?? fail(key);
    },
    whole(key: K, max: number) {
      if (!fields[key].trim()) return undefined;
      const number = amount(fields[key], 0);
      return number === null || number > max ? fail(key) : number;
    },
    share(key: K, max: number) {
      const number = decimal(fields[key], max);
      return number === null ? fail(key) : number;
    },
  };
}

export type Statement = {
  volume: number;
  fees: number;
  payments?: number;
  refunds?: number;
  disputes?: number;
  reserve: number;
  reserveDays: number;
  settlementDays: number;
};

export function readStatement(fields: StatementFields, digits: number) {
  const read = reader(fields, digits);
  const volume = read.money('volume');
  const fees = read.money('fees');
  const payments = read.whole('payments', 1e12);
  const refunds = read.whole('refunds', 1e12);
  const disputes = read.whole('disputes', 1e12);
  const reserve = read.share('reserve', 100) ?? 0;
  const reserveDays = read.whole('reserveDays', 3650) ?? 0;
  const settlementDays = read.whole('settlementDays', 365) ?? 0;
  const { problems } = read;
  if (volume === 0) problems.volume = 'invalid';
  if (payments === 0 && volume) problems.payments = 'invalid';
  if (payments !== undefined && disputes !== undefined && disputes > payments)
    problems.disputes = 'invalid';
  const statement: Statement | null =
    volume && fees !== undefined && !Object.keys(problems).length
      ? { volume, fees, payments, refunds, disputes, reserve, reserveDays, settlementDays }
      : null;
  return { statement, problems };
}

export type Offer = {
  name: string;
  rate: number;
  perPayment: number;
  monthly: number;
  refundFee: number;
  disputeFee: number;
  reserve: number;
  reserveDays: number;
  settlementDays: number;
};

/** An offer is read against the statement: a blank reserve or settlement keeps today's terms. */
export function readOffer(fields: OfferFields, digits: number, statement: Statement) {
  const read = reader(fields, digits);
  const rate = read.share('rate', 100);
  const perPayment = read.money('perPayment') ?? 0;
  const monthly = read.money('monthly') ?? 0;
  const refundFee = read.money('refundFee') ?? 0;
  const disputeFee = read.money('disputeFee') ?? 0;
  const reserve = read.share('reserve', 100);
  const reserveDays = read.whole('reserveDays', 3650);
  const settlementDays = read.whole('settlementDays', 365);
  const { problems } = read;
  if (perPayment > 0 && statement.payments === undefined) problems.perPayment = 'needsPayments';
  if (refundFee > 0 && statement.refunds === undefined) problems.refundFee = 'needsRefunds';
  if (disputeFee > 0 && statement.disputes === undefined) problems.disputeFee = 'needsDisputes';
  const offer: Offer | null =
    rate !== undefined && !Object.keys(problems).length
      ? {
          name: fields.name.trim(),
          rate,
          perPayment,
          monthly,
          refundFee,
          disputeFee,
          reserve: reserve ?? statement.reserve,
          reserveDays: reserveDays ?? statement.reserveDays,
          settlementDays: settlementDays ?? statement.settlementDays,
        }
      : null;
  return { offer, problems };
}

/** Cash a provider holds on average: the reserve balance and the payments not yet settled. */
function held(volume: number, reserve: number, reserveDays: number, settlementDays: number) {
  const daily = volume / DAYS;
  return {
    reserveHeld: (daily * reserveDays * reserve) / 100,
    inTransit: daily * settlementDays,
  };
}
function costOfCash(balance: number, capital: number | undefined) {
  return capital === undefined ? null : (balance * capital) / 100 / 12;
}

export function auditStatement(statement: Statement, capital?: number) {
  const { volume, fees, payments, disputes } = statement;
  const cash = held(volume, statement.reserve, statement.reserveDays, statement.settlementDays);
  const capitalCost = costOfCash(cash.reserveHeld + cash.inTransit, capital);
  const total = fees + (capitalCost ?? 0);
  return {
    billed: fees,
    ...cash,
    capitalCost,
    total,
    effective: fees / volume,
    allIn: total / volume,
    averagePayment: payments ? volume / payments : null,
    feePerPayment: payments ? fees / payments : null,
    disputeRatio: payments && disputes !== undefined ? disputes / payments : null,
    /** What 0.1 percentage points of the rate are worth in a month. */
    tenthPoint: volume / 1000,
    /** What one more day before settlement keeps from the account. */
    settlementDay: volume / DAYS,
  };
}
export type StatementAudit = ReturnType<typeof auditStatement>;

export function auditOffer(statement: Statement, offer: Offer, capital?: number) {
  const { volume, payments = 0, refunds = 0, disputes = 0 } = statement;
  const processing = (volume * offer.rate) / 100;
  const perPayments = offer.perPayment * payments;
  const refundFees = offer.refundFee * refunds;
  const disputeFees = offer.disputeFee * disputes;
  const billed = processing + perPayments + offer.monthly + refundFees + disputeFees;
  const cash = held(volume, offer.reserve, offer.reserveDays, offer.settlementDays);
  const capitalCost = costOfCash(cash.reserveHeld + cash.inTransit, capital);
  const total = billed + (capitalCost ?? 0);
  return {
    processing,
    perPayments,
    monthly: offer.monthly,
    refundFees,
    disputeFees,
    billed,
    ...cash,
    capitalCost,
    total,
    effective: billed / volume,
    allIn: total / volume,
  };
}
export type OfferAudit = ReturnType<typeof auditOffer>;

/** Offers ranked by their full monthly cost, each against today. */
export function rankOffers(statement: Statement, today: StatementAudit, audits: OfferAudit[]) {
  return audits
    .map((audit, index) => {
      const monthly = today.total - audit.total;
      // The percentage at which this offer, with its other charges, costs what today costs.
      const room = today.total - (audit.total - audit.processing);
      return {
        index,
        audit,
        monthly,
        yearly: monthly * 12,
        breakEven: room < 0 ? null : room / statement.volume,
      };
    })
    .sort((a, b) => a.audit.total - b.audit.total);
}
export type RankedOffer = ReturnType<typeof rankOffers>[number];

/* What to raise with a provider. Each lever carries what it is worth in a month: a fee as billed,
   and cash held back at the entered cost of money (nothing without one, though its balance still
   shows). The rate lever always closes the list, as the yardstick for the others. */
export type Lever =
  | { id: 'rate'; monthly: number; value: number }
  | {
      id: 'perPayment';
      monthly: number;
      value: number;
      share: number;
      fee: number;
      averagePayment: number;
    }
  | { id: 'reserve'; monthly: number; value: number; monthOfHold: number }
  | { id: 'settlement'; monthly: number; value: number; perDay: number }
  | { id: 'disputes'; monthly: number; value: number; count: number }
  | { id: 'refunds'; monthly: number; value: number; count: number };

/** Read from the cheapest offer if there is one, otherwise from today's statement. */
export function leversFor(
  statement: Statement,
  today: StatementAudit,
  best?: { offer: Offer; audit: OfferAudit },
  capital?: number,
) {
  const reserve = best?.offer.reserve ?? statement.reserve;
  const reserveDays = best?.offer.reserveDays ?? statement.reserveDays;
  const settlementDays = best?.offer.settlementDays ?? statement.settlementDays;
  const cash = held(statement.volume, reserve, reserveDays, settlementDays);
  const levers: Lever[] = [];
  if (best && best.audit.perPayments > 0 && today.averagePayment) {
    const share = best.audit.perPayments / best.audit.billed;
    if (share >= 0.2)
      levers.push({
        id: 'perPayment',
        monthly: best.audit.perPayments,
        value: best.audit.perPayments,
        share,
        fee: best.offer.perPayment,
        averagePayment: today.averagePayment,
      });
  }
  if (cash.reserveHeld > 0)
    levers.push({
      id: 'reserve',
      monthly: costOfCash(cash.reserveHeld, capital) ?? 0,
      value: cash.reserveHeld,
      monthOfHold: (statement.volume * reserve) / 100,
    });
  if (settlementDays >= 2)
    levers.push({
      id: 'settlement',
      monthly: costOfCash(cash.inTransit, capital) ?? 0,
      value: cash.inTransit,
      perDay: today.settlementDay,
    });
  if (best && best.audit.disputeFees > 0)
    levers.push({
      id: 'disputes',
      monthly: best.audit.disputeFees,
      value: best.audit.disputeFees,
      count: statement.disputes ?? 0,
    });
  if (best && best.audit.refundFees > 0)
    levers.push({
      id: 'refunds',
      monthly: best.audit.refundFees,
      value: best.audit.refundFees,
      count: statement.refunds ?? 0,
    });
  const rate: Lever = { id: 'rate', monthly: today.tenthPoint, value: today.tenthPoint };
  return [...levers.sort((a, b) => b.monthly - a.monthly).slice(0, 3), rate];
}

/* A calculation travels as a link. Its figures sit in the fragment, which browsers never send to
   a server, so no access log or analytics tool ever sees a merchant's volumes. */
const statementKeys = Object.keys(emptyStatement) as (keyof StatementFields)[];
const offerKeys = Object.keys(emptyOffer) as (keyof OfferFields)[];
const figure = /^[\d .,'\u00a0\u202f]{1,36}$/;
const label = /^[^\n\r<>]{1,40}$/;

export function writeAuditLink(
  currency: string,
  statement: StatementFields,
  offers: OfferFields[],
  capital: string,
) {
  const params = new URLSearchParams({ currency });
  for (const key of statementKeys)
    if (statement[key].trim()) params.set(key, statement[key].trim());
  if (capital.trim()) params.set('capital', capital.trim());
  offers.forEach((offer, index) => {
    for (const key of offerKeys)
      if (offer[key].trim()) params.set('o' + (index + 1) + '.' + key, offer[key].trim());
  });
  return params.toString();
}

export function readAuditLink(hash: string, currencies: string[]) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const take = (key: string, pattern = figure) => {
    const value = params.get(key)?.trim() ?? '';
    return pattern.test(value) ? value : '';
  };
  const code = params.get('currency')?.trim().toUpperCase() ?? '';
  const statement = { ...emptyStatement };
  for (const key of statementKeys) statement[key] = take(key);
  const offers: OfferFields[] = [];
  for (let n = 1; n <= 3; n++) {
    const offer = { ...emptyOffer };
    for (const key of offerKeys)
      offer[key] = take('o' + n + '.' + key, key === 'name' ? label : figure);
    if (Object.values(offer).some(Boolean)) offers.push(offer);
  }
  // Links made before the audit carried one quoted rate.
  if (!offers.length && take('rate')) offers.push({ ...emptyOffer, rate: take('rate') });
  return {
    currency: currencies.includes(code) ? code : '',
    statement,
    offers,
    capital: take('capital'),
  };
}
