import type { FitSetup } from './providerFit';

type Say = (en: string, ru: string) => string;
type Market = { en: string; currency: string };

export const settlementQuestion = (
  { en, currency }: Market,
  settlement: FitSetup['settlement'],
  t: Say,
) =>
  ({
    abroad: t(
      `Can you settle ${currency} collections into our overseas account? Confirm the account country, settlement currency, FX cost and schedule.`,
      `Можно ли зачислять платежи в ${currency} на зарубежный счёт? Подтвердите страну счёта, валюту, стоимость конвертации и сроки.`,
    ),
    local: t(
      `Can you settle in ${currency} to our bank account in ${en}? Confirm the account owner and schedule.`,
      `Можно ли зачислять средства в ${currency} на наш местный счёт? Уточните получателя и сроки.`,
    ),
    undecided: t(
      'Which bank accounts and currencies can receive settlement, and when does the settlement clock start?',
      'На какие счета и в каких валютах возможны зачисления? С какого момента считается срок?',
    ),
  })[settlement];

/** The four questions to put to any provider before a contract, for one market and method. */
export const providerQuestions = (
  market: Market,
  method: string,
  { entity, settlement }: FitSetup,
  t: Say,
) => [
  entity === 'foreign'
    ? t(
        'Which entity would sign with our foreign company? Would we need local incorporation or a local account?',
        'Кто подпишет договор с нашим иностранным юрлицом? Понадобится ли местное юрлицо или счёт?',
      )
    : t(
        'Which entity would sign with our local company and what documents are required?',
        'Кто подпишет договор с нашим местным юрлицом и какие документы нужны для подключения?',
      ),
  t(
    `Can you enable ${method || 'the required payment method'} for our business category? Show a live checkout and refund.`,
    `Доступен ли ${method || 'нужный способ оплаты'} для нашей категории бизнеса? Покажите, как проходят оплата и возврат.`,
  ),
  settlementQuestion(market, settlement, t),
  t(
    'Quote processing and settlement fees, FX, minimums and reserves. Include a sample settlement report.',
    'Укажите комиссии за операции и зачисления, конвертацию, минимальные платежи и резервы. Приложите пример отчёта по расчётам.',
  ),
];
