import {
  capabilities,
  countries,
  industries,
  label,
  type Language,
  type scopeFromParams,
} from './network.ts';

/* The cover's sentence: who writes, whom they want to meet, where, and on which local method. It
   becomes the first line of the one message we receive, written in words the shared message
   reader already understands, so the Deal Desk routes it exactly as it routes free text. */

export type AnswerRole = 'merchant' | 'operator' | 'provider' | 'affiliate';
export type AnswerNeed =
  'psp' | 'local' | 'payouts' | 'settlement' | 'merchants' | 'affiliates' | 'liquidity';
export type Answer = { role: AnswerRole; need: AnswerNeed; market: string; method: string };
type Words = { en: string; ru: string };
type Scope = ReturnType<typeof scopeFromParams>;

/** No market picked: the reader asks us to suggest one. Also the wheel's house pocket. */
export const anyMarket = 'house';

export const answerRoles: readonly { id: AnswerRole; name: Words; phrase: Words }[] = [
  {
    id: 'merchant',
    name: { en: 'Merchant', ru: 'Мерчант' },
    phrase: { en: 'a merchant', ru: 'мерчант' },
  },
  // The reader files this one under iGaming, so it reaches the entity check on its own.
  {
    id: 'operator',
    name: { en: 'iGaming operator', ru: 'iGaming-оператор' },
    phrase: { en: 'an iGaming operator', ru: 'iGaming-оператор' },
  },
  { id: 'provider', name: { en: 'PSP', ru: 'PSP' }, phrase: { en: 'a PSP', ru: 'PSP' } },
  {
    id: 'affiliate',
    name: { en: 'Affiliate', ru: 'Аффилиат' },
    phrase: { en: 'an affiliate', ru: 'аффилиат' },
  },
];

// Each need names the capability the shared reader detects in its words.
export const answerNeeds: readonly {
  id: AnswerNeed;
  capability: string;
  name: Words;
  phrase: Words;
}[] = [
  {
    id: 'psp',
    capability: 'psp',
    name: { en: 'PSP', ru: 'PSP' },
    phrase: { en: 'a PSP', ru: 'PSP' },
  },
  {
    id: 'local',
    capability: 'psp',
    name: { en: 'Local payment partner', ru: 'Местный платёжный партнёр' },
    phrase: { en: 'a local payment partner', ru: 'местного платёжного партнёра' },
  },
  {
    id: 'payouts',
    capability: 'payouts',
    name: { en: 'Payout partner', ru: 'Партнёр для выплат' },
    phrase: { en: 'a payout partner', ru: 'партнёра для выплат' },
  },
  {
    id: 'settlement',
    capability: 'settlement',
    name: { en: 'Settlement bank', ru: 'Банк для расчётов' },
    phrase: { en: 'a settlement bank', ru: 'банк для расчётов' },
  },
  {
    id: 'merchants',
    capability: 'merchant-access',
    name: { en: 'Merchant introductions', ru: 'Знакомства с мерчантами' },
    phrase: { en: 'merchant introductions', ru: 'знакомства с мерчантами' },
  },
  {
    id: 'affiliates',
    capability: 'strategic',
    name: { en: 'Affiliate partnerships', ru: 'Партнёрства с аффилиатами' },
    phrase: { en: 'affiliate partnerships', ru: 'партнёрства с аффилиатами' },
  },
  {
    id: 'liquidity',
    capability: 'liquidity',
    name: { en: 'OTC liquidity', ru: 'OTC-ликвидность' },
    phrase: { en: 'OTC liquidity', ru: 'OTC-ликвидность' },
  },
];

/** What each side usually looks for first. */
export const needFor: Record<AnswerRole, AnswerNeed> = {
  merchant: 'psp',
  operator: 'psp',
  provider: 'merchants',
  affiliate: 'psp',
};

export const initialAnswer: Answer = {
  role: 'merchant',
  need: 'psp',
  market: 'brazil',
  method: 'Pix',
};
/** The join page is where providers offer what they have. */
export const joinAnswer: Answer = { ...initialAnswer, role: 'provider', need: 'merchants' };

const inRussian: Record<string, string> = {
  india: 'в Индии',
  indonesia: 'в Индонезии',
  philippines: 'на Филиппинах',
  thailand: 'в Таиланде',
  brazil: 'в Бразилии',
  mexico: 'в Мексике',
  colombia: 'в Колумбии',
  peru: 'в Перу',
  mozambique: 'в Мозамбике',
  kenya: 'в Кении',
  ghana: 'в Гане',
  nigeria: 'в Нигерии',
  tanzania: 'в Танзании',
  uganda: 'в Уганде',
  'south-africa': 'в ЮАР',
};

export function marketPhrase(id: string, language: Language) {
  const country = countries.find((market) => market.id === id);
  if (!country)
    return language === 'ru' ? 'на рынке, который вы подскажете' : 'in a market you’d suggest';
  if (language === 'ru') return inRussian[id] ?? 'в ' + country.ru;
  return 'in ' + (id === 'philippines' ? 'the ' : '') + country.en;
}

export const methodPhrase = (method: string, language: Language) =>
  method === 'Bank transfers'
    ? language === 'ru'
      ? 'банковских переводов'
      : 'bank transfers'
    : method;

export type AnswerPart = { slot?: keyof Answer; text: string };

/** The sentence in pieces: plain words, and the four words the reader can change. */
export function answerParts(answer: Answer, language: Language): AnswerPart[] {
  const role = answerRoles.find(({ id }) => id === answer.role) ?? answerRoles[0];
  const need = answerNeeds.find(({ id }) => id === answer.need) ?? answerNeeds[0];
  const country = countries.find(({ id }) => id === answer.market);
  const method = country?.methods.includes(answer.method)
    ? methodPhrase(answer.method, language)
    : '';
  const ru = language === 'ru';
  return [
    { text: ru ? 'Я — ' : 'I’m ' },
    { slot: 'role', text: role.phrase[language] },
    { text: ru ? ' и ищу ' : ' looking for ' },
    { slot: 'need', text: need.phrase[language] },
    { text: ' ' },
    { slot: 'market', text: marketPhrase(answer.market, language) },
    ...(method
      ? [{ text: ru ? ' для ' : ' for ' }, { slot: 'method' as const, text: method }]
      : []),
    { text: '.' },
  ];
}

export const answerSentence = (answer: Answer, language: Language) =>
  answerParts(answer, language)
    .map(({ text }) => text)
    .join('');

/** A new market keeps the method when that market has it too, else takes its first one. */
export function withMarket(answer: Answer, id: string): Answer {
  const country = countries.find((market) => market.id === id);
  if (!country) return { ...answer, market: anyMarket, method: '' };
  return {
    ...answer,
    market: country.id,
    method: country.methods.includes(answer.method) ? answer.method : country.methods[0],
  };
}

/** A new role brings its usual need, unless the reader already chose one of their own. */
export const withRole = (answer: Answer, role: AnswerRole): Answer => ({
  ...answer,
  role,
  need: answer.need === needFor[answer.role] ? needFor[role] : answer.need,
});

// Links into the cover name the visitor's own company type, and sometimes the type they want.
const roleForType: Record<string, AnswerRole> = {
  merchant: 'merchant',
  psp: 'provider',
  'local-partner': 'provider',
  otc: 'provider',
  liquidity: 'provider',
  affiliate: 'affiliate',
};
const needForType: Record<string, AnswerNeed> = {
  psp: 'psp',
  'local-partner': 'local',
  otc: 'liquidity',
  liquidity: 'liquidity',
  merchant: 'merchants',
  affiliate: 'affiliates',
};
const needForCapability: [string, AnswerNeed][] = [
  ['payouts', 'payouts'],
  ['settlement', 'settlement'],
  ['liquidity', 'liquidity'],
  ['merchant-access', 'merchants'],
  ['psp', 'psp'],
  ['collections', 'psp'],
  ['local-methods', 'local'],
];

/** A link's scope, read into the sentence; whatever the sentence cannot say stays in `rest`. */
export function answerFromScope(answer: Answer, scope: Scope, language: Language) {
  let next = answer;
  const typed = roleForType[scope.companyType];
  if (typed) {
    const role = typed === 'merchant' && scope.industry === 'igaming' ? 'operator' : typed;
    next = withRole(next, role);
  }
  const need =
    needForType[scope.targetType] ??
    needForCapability.find(([id]) => scope.capabilities.includes(id))?.[1];
  if (need) next = { ...next, need };
  if (scope.countries.length) {
    next = withMarket(next, scope.countries[0]);
    const method = scope.methods.find((name) =>
      countries.find(({ id }) => id === next.market)?.methods.includes(name),
    );
    if (method) next = { ...next, method };
  }
  const said = answerNeeds.find(({ id }) => id === next.need)?.capability;
  const rest = [
    ...countries.filter(({ id }) => scope.countries.slice(1).includes(id)),
    ...industries.filter(
      ({ id }) =>
        id === scope.industry &&
        id !== 'payments' &&
        id !== 'other' &&
        !(id === 'igaming' && next.role === 'operator'),
    ),
    ...capabilities.filter(
      ({ id }) =>
        scope.capabilities.includes(id) && id !== said && !(id === 'collections' && said === 'psp'),
    ),
  ].map((item) => label(item, language));
  return { answer: next, rest: rest.join(' · ') };
}

export function ruPlural(n: number, forms: [string, string, string]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  return forms[
    mod10 === 1 && mod100 !== 11
      ? 0
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 1
        : 2
  ];
}
