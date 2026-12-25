import taxonomy from '../shared/taxonomy.json' with { type: 'json' };
import marketContext from '../shared/market-context.json' with { type: 'json' };
import mozambique from '../shared/mozambique.json' with { type: 'json' };
import providerFit from '../shared/provider-fit-catalog.json' with { type: 'json' };
import { paymentRfpPath } from './paymentRfp.ts';
export const { regions, industries, capabilities, companyTypes, countries } = taxonomy;
export type Language = 'en' | 'ru';
export const label = (item: { en: string; ru: string } | undefined, language: Language) =>
  item?.[language] || '';
export const paymentMethodLabel = (method: string, language: Language) =>
  language === 'ru' && method === 'Bank transfers' ? 'Банковские переводы' : method;
/* What a market card has room for: the methods people there know by name. Plain bank transfers
   exist everywhere, so they stand alone only where nothing else is listed. */
export function signatureMethods(methods: string[]) {
  const own = methods.filter((method) => method !== 'Bank transfers');
  return own.length ? own : methods;
}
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
/** The market as a place: "in the Philippines", «на Филиппинах». */
export function inMarket(id: string, language: Language) {
  const country = countries.find((market) => market.id === id)!;
  if (language === 'ru') return inRussian[id] ?? 'в ' + country.ru;
  return 'in ' + (id === 'philippines' ? 'the ' : '') + country.en;
}
export const paymentCostPath = '/payment-fee-calculator';
export const providerFitPath = providerFit.path;
export const providerFitReviews = providerFit.reviews;
/** The check of crypto providers: the same page family, without a market of its own. */
export const cryptoFit = providerFit.crypto;
export const providerFitPaths = [
  providerFitPath,
  ...providerFitReviews.map((review) => review.path),
  cryptoFit.path,
];

export function providerFitLink(marketId = '', method?: string) {
  const market = countries.find(({ id }) => id === marketId);
  if (!market) return providerFitPath;
  const review = providerFitReviews.find(
    (item) => item.country === market.id && (method === undefined || item.method === method),
  );
  if (review) return review.path;
  const params = new URLSearchParams({ market: market.id });
  if (method && market.methods.includes(method)) params.set('method', method);
  return providerFitPath + '?' + params.toString();
}

export const publicRoutes = [
  '/',
  '/network',
  '/industries',
  '/markets',
  '/find-a-partner',
  '/join',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/knowledge',
  '/tools',
  paymentCostPath,
  paymentRfpPath,
  ...providerFitPaths,
  ...countries.map((c) => '/markets/' + c.id),
];
/* Search results show about sixty characters of a title, and the site name already appears above
   it there. So the brand shortens, then steps aside, before the page's own words get cut. */
export const titleLimit = 60;
export function brandTitle(title: string) {
  for (const brand of [' — VlaDDoS Network', ' — VlaDDoS']) {
    if (title.length + brand.length <= titleLimit) return title + brand;
  }
  return title;
}
export function networkMeta(path: string, language: Language = 'en') {
  path = path.replace(/\/+$/, '') || '/';
  const ru = language === 'ru';
  const titles: Record<string, [string, string]> = {
    '/': ['B2B Payment Partner Sourcing', 'Поиск платёжных партнёров для бизнеса'],
    '/network': ['How the network works', 'Как работает сеть'],
    '/industries': ['Payment Partnerships by Industry', 'Платёжные партнёрства по отраслям'],
    '/markets': ['Local Payment Markets and Methods', 'Рынки и локальные методы оплаты'],
    '/find-a-partner': [
      'Find a Local Payment Provider or PSP',
      'Поиск локального платёжного провайдера (PSP)',
    ],
    '/join': ['Join the Payment Partner Network', 'Стать партнёром платёжной сети'],
    '/contact': ['Start a conversation', 'Начать разговор'],
    '/about': ['About Our Payment Partner Network', 'О сети платёжных партнёрств'],
    '/privacy': ['Privacy', 'Конфиденциальность'],
    '/terms': ['Terms of introduction', 'Условия знакомства'],
    '/knowledge': ['Payment Operations Guides and Checklists', 'Гайды и чек-листы по платежам'],
    '/tools': [
      'Free Payment Partner Tools: Fees, PSP Checks, Routes',
      'Бесплатные инструменты: комиссии, проверка PSP, маршруты',
    ],
    [paymentCostPath]: [
      'PSP Fee Calculator and Break-Even Rate',
      'Калькулятор комиссий PSP и предельной ставки',
    ],
    [providerFitPath]: [
      'Payment Provider Eligibility Check',
      'Проверка подключения к платёжным провайдерам',
    ],
    [paymentRfpPath]: [
      'Payment Provider RFP Template & PSP Scorecard',
      'Шаблон RFP и таблица оценки PSP',
    ],
    '/admin': ['Deal Desk', 'Deal Desk'],
    '/thread': ['Your thread', 'Ваша нить'],
    '/workspace': ['Workspace', 'Кабинет'],
  };
  const fitReview = [...providerFitReviews, cryptoFit].find((review) => review.path === path);
  const country = countries.find((c) => path === '/markets/' + c.id);
  const context = country && marketContext[country.id as keyof typeof marketContext];
  const guide = context && 'merchantGuide' in context ? context.merchantGuide : undefined;
  const methods = country && signatureMethods(country.methods).join(', ');
  const countryTitle =
    path === mozambique.path
      ? mozambique.title[language]
      : guide
        ? ru
          ? guide.titleRu
          : guide.title
        : country &&
          (ru
            ? `Как платят ${inMarket(country.id, language)}: ${methods}`
            : `${country.en} Payment Methods: ${methods}`);
  return {
    countryName: country && label(country, language),
    title: brandTitle(
      countryTitle ||
        fitReview?.title[language] ||
        titles[path]?.[ru ? 1 : 0] ||
        (ru ? 'Страница не найдена' : 'Page not found'),
    ),
    description:
      path === mozambique.path
        ? mozambique.description[language]
        : guide
          ? ru
            ? guide.descriptionRu
            : guide.description
          : country
            ? ru
              ? `${methods} ${inMarket(country.id, language)}: лимиты, часы работы и операторы, у каждого факта есть источник. Вопросы провайдеру и расчёты в ${country.currency}.`
              : `${methods} ${inMarket(country.id, language)}: limits, hours and who runs each system, with a source for every fact. Questions for providers and ${country.currency} settlement.`
            : fitReview?.description[language] ||
              {
                '/': ru
                  ? 'Найдите платёжного партнёра в Азии, Латинской Америке и Африке. Сравните требования PSP, рассчитайте комиссию и запросите знакомство.'
                  : 'Find payment partners in Asia, Latin America and Africa. Compare PSP onboarding requirements, model affiliate commissions and request a private introduction.',
                '/find-a-partner': ru
                  ? 'Подбор платёжных провайдеров в Азии, Латинской Америке и Африке. Укажите рынок и нужные методы приёма или выплат в личном сообщении.'
                  : 'Source a local payment service provider for acceptance or payouts in Asia, Latin America and Africa. Share your market and requirements in a private message.',
                '/join': ru
                  ? 'Представьте компанию, рынки и возможности. Deal Desk проверяет предложения до передачи потенциальным партнёрам.'
                  : 'Introduce your company, markets and capabilities. The Deal Desk qualifies every offer before sharing it with prospective partners.',
                '/network': ru
                  ? 'От задачи или предложения к проверке, согласованному знакомству и подтверждённому коммерческому результату. Понятные условия до знакомства.'
                  : 'From demand or supply to qualification, consented introductions and evidenced commercial outcomes. Commercial terms agreed before an introduction.',
                '/industries': ru
                  ? 'Payments и Fintech, iGaming и беттинг, обмен и OTC, цифровая коммерция и другие B2B-задачи. Выберите контекст партнёрства.'
                  : 'Payments & Fintech, iGaming & Betting, Exchange & OTC, Digital Commerce and other B2B opportunities. Choose the context for your partnership.',
                '/markets': ru
                  ? 'Азия, Латинская Америка и Африка: страны, валюты, локальная платёжная инфраструктура и прозрачный статус исследования.'
                  : 'Asia, Latin America and Africa: countries, currencies, local payment infrastructure and transparent research status.',
                '/about': ru
                  ? 'VlaDDoS Network: независимая практика B2B-партнёрств и формирования сделок. Локальная экспертиза, проверка и конфиденциальность.'
                  : 'VlaDDoS Network: an independent B2B partnership and deal origination practice built on local expertise, qualification and discretion.',
                '/contact': ru
                  ? 'Обсудите B2B-задачу или предложение с VlaDDoS Network. Сообщение на сайте, личный Telegram, прямой email и публичное сообщество.'
                  : 'Discuss a B2B need or offer with VlaDDoS Network. A private message, private Telegram chat, business email and public community.',
                '/knowledge': ru
                  ? 'Гайды для команд платежей: как выбрать PSP, сверить платежи и расчёты и подготовить запрос для локального партнёра.'
                  : 'Guides for payments teams on evaluating a PSP, reconciling transactions and settlements, and preparing a request for a local partner.',
                '/tools': ru
                  ? 'Рассчитайте партнёрскую комиссию, проверьте, какие PSP подпишут договор с вашей компанией, спланируйте маршрут платежей и отправьте результат одним сообщением.'
                  : 'Model a referral fee, check which PSPs can sign with your company, plan a payment route and send the result in one message.',
                '/privacy': ru
                  ? 'Какие данные VlaDDoS Network получает из сообщений о партнёрстве, зачем, где они хранятся и чем отправка через Telegram отличается от сообщения на сайте.'
                  : 'What VlaDDoS Network receives in a partnership message, why, where it is stored, and how sending through Telegram differs from a message on the site.',
                '/terms': ru
                  ? 'Условия обращений и знакомств VlaDDoS Network: что делает сеть, чего не делает, как рассматриваются запросы и когда нужно отдельное письменное соглашение.'
                  : 'Terms for requests and introductions: what VlaDDoS Network does and does not do, how requests are reviewed and when a written agreement is needed.',
                [paymentCostPath]: ru
                  ? 'Рассчитайте эффективную комиссию по выписке, сравните стоимость двух тарифов и узнайте предельную ставку для альтернативного платёжного провайдера.'
                  : 'Calculate your effective payment processing rate from a statement. Compare a PSP quote on the same volume and find the break-even percentage.',
                [providerFitPath]: ru
                  ? 'Выберите рынок, метод, юрлицо и счёт. Узнайте, какие схемы подключения описаны провайдерами, и запросите письменную проверку условий.'
                  : 'Choose a market, payment method, entity and receiving account. Check published provider models and request written terms for your company.',
                [paymentRfpPath]: ru
                  ? 'Скачайте шаблон запроса предложения под ваш рынок. Сравните два PSP по приёму, выплатам, расчётам, комиссиям и отчётности.'
                  : 'Download a payment provider RFP for your market. Compare two PSP proposals on local methods, settlement, fees and reconciliation using an evidence scorecard.',
              }[path] ||
              (ru
                ? 'Независимая международная B2B-сеть: поиск партнёров, локальная экспертиза и квалифицированные знакомства в Азии, Латинской Америке и Африке.'
                : 'Independent international B2B partner sourcing, local expertise and qualified introductions across Asia, Latin America and Africa.'),
    noindex: !publicRoutes.includes(path),
  };
}

const legacyIndustries: Record<string, string> = {
  iGaming: 'igaming',
  Exchange: 'exchange',
  'e-commerce': 'commerce',
  other: 'other',
};
export function scopeFromParams(params: URLSearchParams) {
  const requested = [
    ...new Set(
      ['country', 'market', 'markets']
        .flatMap((k) => (params.get(k) || '').split(','))
        .filter(Boolean),
    ),
  ];
  const selected = requested
    .flatMap((id) => {
      const c = countries.find((c) => c.id === id);
      return c ? [c] : [];
    })
    .slice(0, 15);
  const industry = industries.some((i) => i.id === params.get('industry'))
    ? params.get('industry')!
    : legacyIndustries[params.get('category') || ''] || '';
  return {
    industry,
    companyType:
      companyTypes.find((c) => c.id === params.get('companyType'))?.id ||
      {
        provider: 'psp',
        regional: 'local-partner',
        affiliate: 'affiliate',
        team: 'strategic',
        merchant: 'merchant',
      }[params.get('role') || ''] ||
      '',
    targetType: companyTypes.find((c) => c.id === params.get('targetType'))?.id || '',
    region: selected[0]?.region || regions.find((r) => r.id === params.get('region'))?.id || '',
    countries: selected.map((c) => c.id),
    capabilities: [
      ...new Set(
        (params.get('capabilities') || '')
          .split(',')
          .filter((id) => capabilities.some((c) => c.id === id)),
      ),
    ],
    methods: (params.get('methods') || '').split(',').flatMap((raw) => {
      const method = selected
        .flatMap((c) => c.methods)
        .find((m) => m.toLowerCase() === raw.trim().toLowerCase());
      return method ? [method] : [];
    }),
  };
}
export function scopeFromLegacy(draft: Record<string, unknown>) {
  const params = new URLSearchParams();
  const names = Array.isArray(draft.markets) ? draft.markets : [];
  params.set(
    'markets',
    names
      .flatMap((name) => {
        const c = countries.find((c) => c.en === name || c.id === name);
        return c ? [c.id] : [];
      })
      .join(','),
  );
  for (const key of ['category', 'methods', 'region'])
    if (typeof draft[key] === 'string') params.set(key, draft[key]);
  return scopeFromParams(params);
}
