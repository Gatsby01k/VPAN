import taxonomy from './taxonomy.json' with { type: 'json' };

export const messageLimit = 4500;
// A pattern that knows the letters of every alphabet is slow to build, and there is one for each
// market and method. It is built when one of its own words turns up in a text, not before.
const whole = (id, words, source) => {
  const low = words.map((word) => word.toLowerCase());
  let pattern;
  return [
    id,
    {
      test(text, lowered) {
        if (!low.some((word) => lowered.includes(word))) return false;
        pattern ??= new RegExp('(?:^|[^\\p{L}])(?:' + source + ')(?!\\p{L})', 'iu');
        return pattern.test(text);
      },
    },
  ];
};
const otherNames = {
  mexico: ['México', 'Mexican', 'Мехико'],
  brazil: ['Brasil', 'Brazilian'],
  mozambique: ['Moçambique'],
};
const markets = taxonomy.countries.map(({ id, en, ru, currency }) => {
  const stem = ru.replace(/ия$/u, 'и').replace(/а$/u, '').replace(/ы$/u, '');
  const names = [en, currency, ...(otherNames[id] ?? [])];
  return whole(
    id,
    [stem, ...names],
    [stem + '(?:я|и|ю|й|ей|а|е|у|ы|ах|ам|ом|ск[а-яё]*)?', ...names].join('|'),
  );
});
const topics = [
  ['igaming', /\bi?gaming\b|\bbetting\b|casino|казино|беттинг|ставок|apostas/iu],
  ['exchange', /\botc\b|\busdt\b|crypto|exchange|ликвидност|обмен|крипт|câmbio/iu],
  [
    'payments',
    /\bpsps?\b|pay(?:ment|out)|fintech|плат[её]ж|оплат|выплат|провайдер|pagamento|cobrança/iu,
  ],
  ['commerce', /commerce|online store|marketplace|магазин|маркетплейс|comércio/iu],
];
const services = [
  [
    'collections',
    /collect(?:ion|ing)|accept(?:ance|ing)? payments?|pay[ -]?ins?|deposit|при[её]м|принима|депозит|cobrança|receber/iu,
  ],
  ['payouts', /pay[ -]?outs?|withdraw|выплат|вывод|levantamento/iu],
  [
    'psp',
    /\bpsps?\b|payment (?:partner|provider|aggregator)|провайдер|плат[её]жн[а-я]* партн|fornecedor de pagamentos/iu,
  ],
  ['settlement', /settle|расч[её]т|liquidação/iu],
  ['liquidity', /liquidity|\botc\b|ликвидност|liquidez/iu],
  ['market-entry', /market entry|expansion|launch|выход на рынок|запуск|expansão/iu],
  ['merchant-access', /merchant (?:access|introductions)|introduce merchants|знакомств.+мерчант/iu],
  [
    'strategic',
    /partnership|advertiser|distribution|дистрибуци|партн[её]рств|рекламодател|parceria/iu,
  ],
];
const detect = (rules, text) => {
  const lowered = text.toLowerCase();
  return rules.filter(([, pattern]) => pattern.test(text, lowered)).map(([id]) => id);
};
const methodNames = new Set(taxonomy.countries.flatMap((c) => c.methods));
const methods = [...methodNames].map((m) =>
  whole(m, [m], m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
);
// Schemes that run in one country only, so the name of the method names the market too.
const national = new Set(
  (
    'UPI,IMPS,NEFT,QRIS,BI-FAST,QR Ph,PESONet,PromptPay,Pix,SPEI,PSE,Bre-B,Yape,Plin,e-Mola,' +
    'PesaLink,GhIPSS Instant Pay,NQR,PayShap'
  ).split(','),
);
const wants =
  /\b(?:looking for|seek(?:ing)?|need(?:s)?|searching for|want to|looking to|procuro|procuramos|precisamos)\b|ищ[уе]|нуж(?:ен|н)|интересует|хотим/iu;
const provides =
  /\b(?:we (?:can |are )?(?:offer|provide|support|process|a psp)|i (?:offer|handle|run)|local (?:master )?agent|cash network|oferecemos)\b|предлага|предоставля|обеспечива|проводим|мы (?:psp|агрегатор|провайдер)/iu;

// Hints only. Never infer permission, eligibility, regulatory status or actual volume.
export function readMessage(message) {
  const text = message
    .normalize('NFC')
    .replace(/\S*@\S+|https?:\/\/\S+/giu, ' ')
    .replace(/\s+/gu, ' ');
  // A fee in BRL, KES or INR can relate to a referral in a different market.
  const geography = text.replace(
    /(?:gross VlaDDoS fee of [A-Z]{3}|комиссии VlaDDoS [0-9., ]+ [A-Z]{3} до распределения)/giu,
    ' ',
  );
  const countries = detect(markets, geography);
  const found = detect(methods, text);
  if (
    !found.includes('Bank transfers') &&
    /банковск(?:ий|ие|их) перевод(?:ы|ов)?(?![\p{L}])/iu.test(text)
  )
    found.push('Bank transfers');
  if (!countries.length)
    for (const method of found.filter((name) => national.has(name))) {
      const place = taxonomy.countries.find((c) => c.methods.includes(method));
      if (place && !countries.includes(place.id)) countries.push(place.id);
    }
  const local = taxonomy.countries.filter((c) => countries.includes(c.id));
  const matched = found.filter((m) => local.some((c) => c.methods.includes(m)));
  const industries = detect(topics, text);
  if (found.length && !industries.includes('payments')) industries.push('payments');
  const capabilities = detect(services, text);
  if (matched.length) capabilities.push('local-methods');
  const demand = wants.test(text);
  const supply = provides.test(text);
  const direction =
    demand && supply ? 'mixed' : demand ? 'request' : supply ? 'proposal' : 'unknown';
  const sensitive =
    industries.includes('igaming') ||
    industries.includes('exchange') ||
    /\bcash\b|наличн|dinheiro vivo/iu.test(text);
  const missing = !countries.length ? 'market' : !capabilities.length ? 'goal' : '';
  const question =
    sensitive &&
    !/legal entity|registered (?:as|company)|юрлиц|юридическ|entidade legal/iu.test(text)
      ? 'entity'
      : missing;
  const route = sensitive ? 'check' : missing ? 'context' : 'review';
  const side =
    missing || sensitive || demand === supply || countries.length > 1
      ? 'unclassified'
      : demand
        ? 'need'
        : 'offer';
  return {
    side,
    industry: industries[0] || 'other',
    countries,
    capabilities,
    methods: matched,
    intake: { industries, direction, route, question },
  };
}

// Group an explicitly numbered list, keeping the source words and order.
// This never creates extra CRM records or turns separate items into matches.
export function listedRequests(message) {
  const groups = message
    .replace(/\\([.\)])/g, '$1')
    .split(/(?:^|\n)\s*\d{1,2}[.)]\s+/u)
    .slice(1);
  return groups.length < 2
    ? []
    : groups
        .slice(0, 8)
        .map((group) =>
          group
            .split(/\n\s*\n/u)[0]
            .replace(/\s+/gu, ' ')
            .trim()
            .slice(0, 260),
        )
        .filter(Boolean);
}
