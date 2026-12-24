import type { Language } from './network';

/* Dates, counted words and line breaks, put the way both languages set them. */
const months = {
  en: 'January February March April May June July August September October November December',
  ru: 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря',
};
/** "21 December 2026" and «21 декабря 2026», on one line. */
export function longDate(value: string, language: Language) {
  const [year, month, day] = value.slice(0, 10).split('-');
  const name = months[language === 'ru' ? 'ru' : 'en'].split(' ')[Number(month) - 1];
  return `${Number(day)}\u00a0${name}\u00a0${year}`;
}

const forms = { one: 0, few: 1, many: 2, other: 2, zero: 2, two: 1 } as const;
/** «1 проверка, 2 проверки, 5 проверок» and "1 check, 5 checks": the word without the number. */
export const counted = (
  count: number,
  language: Language,
  en: [string, string],
  ru: [string, string, string],
) =>
  language === 'ru' ? ru[forms[new Intl.PluralRules('ru').select(count)]] : en[count === 1 ? 0 : 1];

/** A Russian line never ends on a short word: «в Индии», «3 провайдера», «1,5 %», «75 000 USD» and
    a dash with the word before it stay together when the line wraps. An abbreviation such as «ЦБ»
    may end a line. */
export const bound = (text: string) =>
  text
    .replace(
      /(^|[\s(«])((?:(?!(?:бы|же|ли) )[А-ЯЁа-яё][а-яё]? )+)(?=\S|$)/g,
      (_, before: string, words: string) => before + words.replaceAll(' ', '\u00a0'),
    )
    .replace(/(\d) (?=[а-яё%]|\d{3}(?!\d))/gi, '$1\u00a0')
    .replace(/(\d) (?=[A-Z]{3}(?![A-Za-z]))/g, '$1\u00a0')
    .replace(/ (?=(?:бы|же|ли|[—–]) )/g, '\u00a0');

/** The same words for a file, a message or a search box: ordinary spaces, digit groups kept. */
export const plain = (text: string) =>
  text.replace(/(\D)\u00a0|\u00a0(?=\D)/g, (_, before = '') => before + ' ');

/** Names a line break would split: a short part and what its hyphen joins to it, as in M-Pesa,
    e-Mola, QR-код, 18-digit. The text comes back in turn: plain, name, plain, name, plain. */
export function keptParts(text: string) {
  const parts: string[] = [];
  let from = 0;
  // The character before a name is matched, because Safari before 16.4 cannot look back at it.
  for (const hit of text.matchAll(/(^|[^\p{L}\p{N}-])([\p{L}\p{N}]{1,3}-\p{L}[\p{L}\p{N}]*)/gu)) {
    const at = hit.index + hit[1].length;
    parts.push(text.slice(from, at), hit[2]);
    from = at + hit[2].length;
  }
  return [...parts, text.slice(from)];
}
