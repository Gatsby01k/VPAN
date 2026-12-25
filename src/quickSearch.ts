import { countries, cryptoFit, providerFitReviews, regions, signatureMethods } from './network.ts';
import type { Language } from './network.ts';
import { toolPath, toolSuite } from './toolSuite.ts';
import { plain } from './wording.ts';

/* Everything the quick search can open, and how a few typed letters find it. */
export type PlaceKind = 'tool' | 'check' | 'market' | 'region' | 'guide' | 'page';
export interface Place {
  path: string;
  kind: PlaceKind;
  title: string;
  note: string;
  /** What else people type for it: its name in the other language, every method, the old name. */
  words: string;
}

export const placeKinds: Record<PlaceKind, { en: string; ru: string }> = {
  tool: { en: 'Tool', ru: 'Инструмент' },
  check: { en: 'Provider check', ru: 'Проверка PSP' },
  market: { en: 'Market', ru: 'Рынок' },
  region: { en: 'Region', ru: 'Регион' },
  guide: { en: 'Field note', ru: 'Материал' },
  page: { en: 'Page', ru: 'Страница' },
};

const toolWords: Record<(typeof toolSuite)[number]['id'], string> = {
  fees: 'fee calculator commission cost price pricing mdr effective калькулятор комиссия ставка тариф цена стоимость',
  rfp: 'rfp template tender compare quotes proposals offers шаблон тендер сравнить предложения офферы провайдеры',
  fit: 'providers eligibility onboarding entity settlement подключение провайдеры юрлицо требования зачисление',
  route: 'planner launch checklist methods планировщик план запуск чек-лист методы',
  deal: 'affiliate referral commission split payout аффилиат реферал комиссия доля выплата',
  future: 'outlook trends cards agents прогноз тренды карты агенты ии',
};

const pages: [path: string, title: [string, string], note: [string, string], words: string][] = [
  [
    '/join',
    ['Write to us', 'Написать нам'],
    ['Private partnership message', 'Личное сообщение о партнёрстве'],
    'get in touch message request связаться сообщение заявка',
  ],
  [
    '/find-a-partner',
    ['Find a partner', 'Найти партнёра'],
    ['Say who you are looking for', 'Расскажите, кого ищете'],
    'merchant psp affiliate acquirer payouts мерчант аффилиат эквайринг выплаты',
  ],
  [
    '/workspace',
    ['Workspace', 'Кабинет'],
    ['All your requests in one place', 'Все ваши заявки в одном месте'],
    'thread status account login нить статус аккаунт вход',
  ],
  [
    '/network',
    ['How the network works', 'Как работает сеть'],
    ['From a request to an introduction', 'Путь от заявки до знакомства'],
    'process steps introduction процесс этапы знакомство',
  ],
  [
    '/markets',
    ['All markets', 'Все рынки'],
    ['Asia, Latin America, Africa', 'Азия, Латинская Америка, Африка'],
    'countries directory страны каталог',
  ],
  [
    '/industries',
    ['Industries', 'Индустрии'],
    ['Your line of business', 'Ваше направление бизнеса'],
    'igaming forex crypto ecommerce travel отрасли гемблинг форекс крипто магазин',
  ],
  [
    '/knowledge',
    ['Field notes', 'Материалы'],
    ['Guides and checklists', 'Гайды и чек-листы'],
    'articles knowledge blog статьи база знаний блог',
  ],
  [
    '/about',
    ['About us', 'О нас'],
    ['Our principles', 'Наши принципы'],
    'company команда компания',
  ],
  [
    '/contact',
    ['Contact', 'Контакты'],
    ['Telegram, email, community', 'Telegram, почта, сообщество'],
    'support поддержка email',
  ],
];

export function quickPlaces(
  language: Language,
  guides: { slug: string; title: string; titleRu: string }[] = [],
): Place[] {
  const ru = language === 'ru';
  const both = (item: { en: string; ru: string }) => item.en + ' ' + item.ru;
  return [
    ...toolSuite.map((tool) => ({
      path: toolPath(tool),
      kind: 'tool' as const,
      title: tool.name[language],
      note: tool.line[language],
      words: both(tool.name) + ' ' + toolWords[tool.id],
    })),
    ...providerFitReviews.map(({ country, method, path }) => {
      const market = countries.find(({ id }) => id === country)!;
      return {
        path,
        kind: 'check' as const,
        title: market[language] + ' · ' + method,
        note: ru ? 'Кто заключит договор с вашей компанией' : 'Who can sign with your company',
        words: both(market) + ' ' + market.currency,
      };
    }),
    {
      path: cryptoFit.path,
      kind: 'check' as const,
      title: cryptoFit.name[language],
      note: ru ? 'Кто примет её для вашей компании' : 'Who takes it for your company',
      words:
        both(cryptoFit.name) +
        ' crypto usdt bitcoin btc stablecoin oxapay nowpayments ccpayment крипта крипто биткоин стейблкоин',
    },
    ...pages.map(([path, title, note, words]) => ({
      path,
      kind: 'page' as const,
      title: title[ru ? 1 : 0],
      note: note[ru ? 1 : 0],
      words: title.join(' ') + ' ' + words,
    })),
    ...guides.map((guide) => ({
      path: '/knowledge/' + guide.slug,
      kind: 'guide' as const,
      title: ru ? guide.titleRu : guide.title,
      note: ru ? 'Читать и отмечать по пунктам' : 'Read it and tick off the steps',
      words: guide.title + ' ' + guide.titleRu,
    })),
    ...countries.map((market) => {
      const region = regions.find(({ id }) => id === market.region)!;
      return {
        path: '/markets/' + market.id,
        kind: 'market' as const,
        title: market[language],
        note: [market.currency, ...signatureMethods(market.methods)].join(' · '),
        words: [both(market), both(region), ...market.methods].join(' '),
      };
    }),
    ...regions.map((region) => ({
      path: '/markets?region=' + region.id,
      kind: 'region' as const,
      title: region[language],
      note: countries
        .filter((market) => market.region === region.id)
        .map((market) => market[language])
        .join(', '),
      words: both(region),
    })),
  ];
}

// «é» counts as "e", «ё» as «е» and a no-break space as a space, letter for letter.
const fold = (text: string) =>
  plain(text)
    .replace(/\u00a0/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
// "mpesa" finds M-Pesa.
const tight = (text: string) => fold(text).replace(/[-–]/g, '');
// A Russian ending and an English plural do not matter: «комиссия» finds «Аудит комиссий».
const stem = (word: string) =>
  /[а-я]/.test(word)
    ? word.length > 4
      ? word.replace(/[аеиоуыэюяь]{1,2}$/, '')
      : word
    : word.length > 3
      ? word.replace(/s$/, '')
      : word;
const starts = (text: string, word: string) =>
  text.startsWith(word) || text.includes(' ' + word) || text.includes('(' + word);

/** Every typed word has to be found; a title that starts with it comes first. */
export function findPlaces(places: Place[], query: string) {
  const words = tight(query).split(/\s+/).filter(Boolean).map(stem);
  if (!words.length) return places;
  return places
    .flatMap((place, order) => {
      const title = tight(place.title);
      const rest = tight(place.note + ' ' + place.words);
      let score = 0;
      for (const word of words) {
        const points = title.startsWith(word)
          ? 5
          : starts(title, word)
            ? 4
            : starts(rest, word)
              ? 2
              : title.includes(word) || rest.includes(word)
                ? 1
                : 0;
        if (!points) return [];
        score += points;
      }
      return [{ place, score, order }];
    })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ place }) => place);
}

/** The letters of a title the query found, to underline them. */
export function foundPart(title: string, query: string): [start: number, end: number] | undefined {
  const text = fold(title);
  for (const word of fold(query).split(/\s+/).filter(Boolean))
    for (const part of [word, stem(word)]) {
      const at = text.startsWith(part) ? 0 : text.indexOf(' ' + part) + 1 || text.indexOf(part);
      if (at >= 0 && text.startsWith(part, at)) return [at, at + part.length];
    }
}
