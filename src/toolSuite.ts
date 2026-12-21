import { paymentCostPath, providerFitPath } from './network.ts';
import { paymentRfpPath } from './paymentRfp.ts';
import { paymentRouteId } from './paymentRoute.ts';

/* The six tools as one set: what each answers and what it hands back. The menu, the search, the
   footer and the tools page all read their names from here, so a tool is called one thing
   everywhere. Tools that live on the tools page carry the anchor of their section; the others
   have pages of their own. */
export const toolSuite = [
  {
    id: 'fees',
    to: paymentCostPath,
    art: '/assets/pages/fees-800.webp',
    name: { en: 'Fee audit', ru: 'Аудит комиссий' },
    glyph: 'dial',
    line: {
      en: 'Your full rate and break-even',
      ru: 'Полная и предельная ставка',
    },
    question: {
      en: 'What getting paid really costs, with reserves and settlement days',
      ru: 'Сколько на самом деле стоит приём платежей, с резервом и днями до зачисления',
    },
    gives: {
      en: 'Full rate · savings per offer · CSV, PDF, link',
      ru: 'Полная ставка · экономия по офферам · CSV, PDF, ссылка',
    },
  },
  {
    id: 'rfp',
    to: paymentRfpPath,
    art: '/assets/pages/rfp-800.webp',
    name: { en: 'PSP scorecard', ru: 'Карта оценки PSP' },
    glyph: 'ledger',
    line: {
      en: 'One request, replies side by side',
      ru: 'Один запрос, ответы рядом',
    },
    question: {
      en: 'Which provider evidenced its answers, not just promised them',
      ru: 'Какой провайдер подтвердил ответы, а не просто пообещал',
    },
    gives: {
      en: 'RFP template · weighted score · CSV, PDF',
      ru: 'Шаблон RFP · баллы с весами · CSV, PDF',
    },
  },
  {
    id: 'fit',
    to: providerFitPath,
    art: '/assets/pages/provider-fit-800.webp',
    name: { en: 'Provider check', ru: 'Проверка PSP' },
    glyph: 'clasp',
    line: {
      en: 'Who can sign with your company',
      ru: 'Кто заключит договор с вашей компанией',
    },
    question: {
      en: 'Who can contract with your company in the market',
      ru: 'Кто заключит договор с вашей компанией на рынке',
    },
    gives: {
      en: 'Status per provider · primary sources',
      ru: 'Статус по каждому провайдеру · первоисточники',
    },
  },
  {
    id: 'route',
    hash: paymentRouteId,
    art: '/assets/pages/markets-800.webp',
    name: { en: 'Route plan', ru: 'Платёжный маршрут' },
    glyph: 'compass',
    line: {
      en: 'Market, methods and checks in one plan',
      ru: 'Рынок, методы и проверки в одном плане',
    },
    question: {
      en: 'How to open a market: methods, flow and the first call',
      ru: 'Как выйти на рынок: методы, сценарий и первый звонок',
    },
    gives: {
      en: 'Route · questions for the provider',
      ru: 'Маршрут · вопросы провайдеру',
    },
  },
  {
    id: 'deal',
    hash: 'deal',
    art: '/assets/pages/network-800.webp',
    name: { en: 'Deal simulator', ru: 'Расчёт сделки' },
    glyph: 'scale',
    line: {
      en: 'How a referral fee is shared',
      ru: 'Как делится комиссия между партнёрами',
    },
    question: {
      en: 'How an introduction fee is shared, and what it pays over the term',
      ru: 'Как делится вознаграждение и сколько оно даст за срок договора',
    },
    gives: {
      en: 'Split · month by month · text for the message',
      ru: 'Раздел · по месяцам · текст в сообщение',
    },
  },
  {
    id: 'future',
    hash: 'future',
    art: '/assets/pages/knowledge-800.webp',
    name: { en: 'Payments 2030', ru: 'Платежи 2030' },
    glyph: 'globe',
    line: {
      en: 'Cards, local rails, AI agents',
      ru: 'Карты, местные системы, ИИ-агенты',
    },
    question: {
      en: 'Where cards, local rails and AI agents are heading',
      ru: 'Куда движутся карты, местные системы и ИИ-агенты',
    },
    gives: {
      en: 'Outlook by market · sources',
      ru: 'Прогноз по рынкам · источники',
    },
  },
] as const;

export const toolPath = (tool: (typeof toolSuite)[number]) =>
  'hash' in tool ? '/tools#' + tool.hash : tool.to;
