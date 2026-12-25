import type { Language } from '../network';
import { bound } from '../wording';
import paymentRails from '../../shared/payment-rails.json';

/* The payment systems of each market as the site read them at the source: shared/payment-rails.json
   with the words and dates put the way a page shows them. */
export type Words = string | { en: string; ru: string };
export type Source = { name: string; url?: string; press?: string };
export type RailKind = 'instant' | 'qr' | 'wallet' | 'batch' | 'bank' | 'recurring';
/** The number that finds one payment in this system: what to ask the payer for. */
export type Trace = { id: string; form?: Words; where: Words; source: Source };
/** What the system itself charges the merchant. A fee is announced, put on hold and started between
    two readings of the sheet, so it keeps its own sources and the day they were read. */
export type Fee = { terms: Words; checked: string; sources: Source[] };
export type Rail = {
  method: string;
  kind: RailKind;
  by: Words;
  pay: Words;
  limit?: Words;
  fee?: Fee;
  hours?: Words;
  since?: string;
  trace?: Trace;
  sources: Source[];
};
type Sheet = { money: Words; figure: { n: Words; what: Words; source: Source }; rails: Rail[] };

export const railSheets = paymentRails.countries as Record<string, Sheet | undefined>;
export const railsReviewed = paymentRails.reviewed;

/** Keeps an amount on one line: its digit groups, its scale and its currency. */
const bind = (text: string) =>
  text.replace(
    /(\d|\b[A-Z]{3}) (?=\d|[A-Z]{3}\b|млн|млрд|трлн|million|bn\b|tn\b|m\b)/g,
    '$1\u00a0',
  );
export const say = (words: Words, language: Language) => {
  const text = bind(typeof words === 'string' ? words : words[language]);
  return language === 'ru' ? bound(text) : text;
};

/** The methods people name when asked how they pay here. */
export const railNames = (market: string) =>
  (railSheets[market]?.rails ?? []).map(({ method }) => method).join(', ');

/** What a method charges the merchant in this market, where the site has read it. */
export const railFee = (market: string, method: string) =>
  railSheets[market]?.rails.find((rail) => rail.method === method)?.fee;
