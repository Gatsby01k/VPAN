import taxonomy from './taxonomy.json' with { type: 'json' };

/* What a request says, in the operator's words. The desk and the Telegram alert both read it from
   here, so neither of them knows more than the other. */

// Where on the site a request was written.
export const siteSections = {
  'payment-atlas': ['Markets', 'Рынки'],
  'mozambique-brief': ['Mozambique', 'Мозамбик'],
  'payment-route': ['Payment route', 'Маршрут платежа'],
  'payment-fee-check': ['Fee check', 'Проверка комиссий'],
  'pix-fit-check': ['Pix check', 'Проверка Pix'],
  'provider-fit-check': ['Provider check', 'Проверка провайдеров'],
  'crypto-fit-check': ['Crypto check', 'Проверка криптоприёма'],
};

/* Where each contact of a request can be written to: a Telegram handle or an email address. */
export const contactLinks = (contacts) =>
  String(contacts ?? '')
    .split(/[\s,]+/)
    .flatMap((contact) => {
      if (/^@[a-z]\w{4,31}$/i.test(contact))
        return [{ contact, href: 'https://t.me/' + contact.slice(1) }];
      if (/^[^@]+@[^@]+\.[^@]+$/.test(contact))
        return [
          { contact, href: 'mailto:' + contact.split('@').map(encodeURIComponent).join('@') },
        ];
      return [];
    });

export function requestWords(language) {
  const t = (en, ru) => (language === 'ru' ? ru : en);
  const directions = {
    mixed: t('Several roles', 'Несколько ролей'),
    request: t('Is looking', 'Ищет'),
    proposal: t('Offers', 'Предлагает'),
    unknown: t('Not clear yet', 'Пока неясно'),
  };
  return {
    queues: {
      review: t('To read', 'Разобрать'),
      check: t('Check what they may do', 'Проверить полномочия'),
      context: t('Too little said', 'Мало данных'),
    },
    list: (ids, items) =>
      items
        .filter((item) => Array.isArray(ids) && ids.includes(item.id))
        .map((item) => t(item.en, item.ru))
        .join(', '),
    methods: (names) =>
      (names ?? [])
        .map((name) => (name === 'Bank transfers' ? t(name, 'Банковские переводы') : name))
        .join(', '),
    wants: ({ side, profile: { intake } }) =>
      intake && !intake.classified
        ? directions[intake.direction]
        : side === 'need'
          ? directions.request
          : side === 'offer'
            ? directions.proposal
            : directions.unknown,
  };
}

/* Everything known about a request besides its message and contact: named lines in the order an
   operator reads them. A line with nothing to say is left out. Outside the site its own pages
   need their whole address, so the caller there names the site. */
export function requestFacts(request, language, site = '') {
  const t = (en, ru) => (language === 'ru' ? ru : en);
  const words = requestWords(language);
  const { profile, attribution, industry } = request;
  const { industries, countries, capabilities, companyTypes } = taxonomy;
  const { intake } = profile;
  // The old application form asked who a person was in its own words.
  const applicants = {
    affiliate: t('Affiliate', 'Аффилиат'),
    team: t('Team', 'Команда'),
    provider: t('Payment provider', 'Платёжный провайдер'),
    merchant: t('Merchant', 'Мерчант'),
    regional: t('Regional partner', 'Региональный партнёр'),
  };
  const roles = {
    licensed: t('Holds its own licence', 'Есть своя лицензия'),
    agent: t('Works as an agent', 'Работает как агент'),
    'not-required': t('Says no licence is needed', 'Говорят, что лицензия не нужна'),
    unsure: t('Not sure', 'Не уверены'),
  };
  const services = {
    'psp-fit-review': t('a review of payment providers', 'проверить платёжных провайдеров'),
    'sourcing-quote': t('the price of a search', 'цену подбора'),
  };
  const missing = {
    market: t('the country', 'страна'),
    goal: t('what they need from a partner', 'что нужно от партнёра'),
    entity: t('the legal entity', 'юрлицо для договора'),
  };
  const origins = [
    ['ref', t('affiliate link', 'ссылка аффилиата')],
    ['source', t('source', 'источник')],
    ['medium', t('channel', 'канал')],
    ['campaign', t('campaign', 'кампания')],
    ['entry', t('site section', 'раздел сайта')],
    ['landing', t('first page', 'первая страница')],
    ['referrer', t('from site', 'с сайта')],
  ];
  const origin = (key) => {
    const value = attribution[key];
    if (key === 'entry' && siteSections[value]) return t(...siteSections[value]);
    return key === 'landing' ? site + value : value;
  };
  return [
    [
      'wants',
      t('Wants', 'Чего хочет'),
      [words.wants(request), words.list([industry], industries) || profile.category],
    ],
    [
      'countries',
      t('Countries', 'Страны'),
      [words.list(profile.countries, countries) || profile.markets],
    ],
    [
      'capabilities',
      t('What exactly', 'Что именно'),
      [words.list(profile.capabilities, capabilities)],
    ],
    [
      'methods',
      t('Methods and currencies', 'Методы и валюты'),
      [
        Array.isArray(profile.methods) ? words.methods(profile.methods) : profile.methods,
        profile.settlementCurrencies?.join(', '),
      ],
    ],
    ['name', t('Name', 'Имя'), [profile.name]],
    [
      'company',
      t('Company', 'Кто они'),
      [words.list([profile.companyType], companyTypes), applicants[profile.role]],
    ],
    ['target', t('Looking for', 'Кого ищут'), [words.list([profile.targetType], companyTypes)]],
    [
      'role',
      t('Role, in their words', 'Роль, с их слов'),
      [roles[profile.licensingStatus], profile.licensingContext],
    ],
    ['terms', t('Terms, in their words', 'Условия, с их слов'), [profile.commercialIntent]],
    ['service', t('Asked us for', 'О чём просят нас'), [services[profile.requestedService]]],
    [
      'topics',
      t('Topics in the text, unchecked', 'Темы из текста, без проверки'),
      [words.list(intake?.industries, industries)],
    ],
    [
      'missing',
      t('Still missing', 'Чего не хватает'),
      [!intake?.classified && missing[intake?.question]],
    ],
    [
      'origin',
      t('Came from', 'Откуда пришли'),
      origins.filter(([key]) => attribution?.[key]).map(([key, name]) => `${name} ${origin(key)}`),
    ],
    ['queue', t('Queue', 'Очередь'), [words.queues[intake?.route]]],
  ].flatMap(([id, name, values]) => {
    const text = values.filter(Boolean).join(' · ');
    return text ? [{ id, name, text }] : [];
  });
}
