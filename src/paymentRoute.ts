import { countries, type Language } from './network.ts';
import { rfpFlows } from './paymentRfp.ts';
import { bound } from './wording.ts';

export const paymentRouteId = 'forge';

export const registrationOptions = [
  { id: 'unknown', en: 'Still deciding', ru: 'Ещё уточняю' },
  { id: 'local', en: 'In this market', ru: 'В этой стране' },
  { id: 'foreign', en: 'Abroad', ru: 'За рубежом' },
] as const;

type Flow = (typeof rfpFlows)[number]['id'];
type Registration = (typeof registrationOptions)[number]['id'];
type Country = (typeof countries)[number];

export type PaymentRoute = {
  countryId: string;
  method: string;
  flow: Flow;
  registration: Registration;
};

export function readPaymentRoute(
  countryId = '',
  method = '',
  flow = '',
  registration = '',
): PaymentRoute {
  const country = countries.find((entry) => entry.id === countryId);
  return {
    countryId: country?.id ?? '',
    method: country?.methods.includes(method) ? method : '',
    flow: rfpFlows.find((entry) => entry.id === flow)?.id ?? 'collections',
    registration: registrationOptions.find((entry) => entry.id === registration)?.id ?? 'unknown',
  };
}

export function paymentRouteLink(
  countryId = '',
  method = '',
  entry = '',
  flow: Flow = 'collections',
) {
  const route = readPaymentRoute(countryId, method, flow);
  const params = new URLSearchParams();
  if (route.countryId) params.set('routeMarket', route.countryId);
  if (route.method) params.set('routeMethod', route.method);
  if (route.flow !== 'collections') params.set('routeFlow', route.flow);
  if (entry === 'payment-atlas') params.set('entry', entry);
  return `/tools${params.size ? '?' + params : ''}#${paymentRouteId}`;
}

export function routeCapabilities(flow: Flow) {
  return flow === 'both' ? ['collections', 'payouts'] : [flow];
}

export function routeChecks(route: PaymentRoute, country: Country, language: Language) {
  const t = (en: string, ru: string) => (language === 'ru' ? bound(ru) : en);
  const scopes = {
    collections: t(
      'Ask for a checkout test. Match a successful payment and a refund to an order and its transaction references.',
      'Запросите тест оплаты. Свяжите успешный платёж и возврат с заказом и идентификаторами операций.',
    ),
    payouts: t(
      'Ask for a payout test. Check which beneficiaries are supported and how the provider handles a pending or rejected payout before you retry it.',
      'Запросите тест выплаты. Уточните, кто может получать деньги и как проверять зависшую или отклонённую выплату перед повтором.',
    ),
    both: t(
      'Request separate demonstrations for checkout and payouts. Ask which entity handles each flow and how both appear in the reports.',
      'Запросите отдельные демонстрации приёма и выплат. Уточните, кто отвечает за каждый поток и как оба отражаются в отчётах.',
    ),
  };
  const entities = {
    local: t(
      'Ask the provider to confirm your business category, local legal entity and settlement account in writing.',
      'Попросите провайдера письменно подтвердить работу с вашей категорией бизнеса, местным юрлицом и счётом для расчётов.',
    ),
    foreign: t(
      `Ask whether your foreign entity can contract directly, who receives ${country.currency}, and who handles conversion or transfer abroad.`,
      `Уточните, может ли иностранное юрлицо заключить договор напрямую, кто получает ${country.currency} и кто отвечает за конвертацию или перевод за рубеж.`,
    ),
    unknown: t(
      'Compare which entities the provider can onboard and what account each setup requires before choosing a contracting structure.',
      'Сравните, какие юрлица провайдер подключает и какой счёт нужен для каждого варианта, прежде чем выбирать сторону договора.',
    ),
  };
  return [
    {
      title: t('Confirm the contracting entity', 'Подтвердите, кто заключает договор'),
      text: entities[route.registration],
    },
    {
      title: t('Ask for a test of your flow', 'Запросите тест вашего сценария'),
      text: scopes[route.flow],
    },
    {
      title: t('Trace the funds to the account', 'Проследите деньги до счёта'),
      text: t(
        `Request a ${country.currency} example showing the gross amount, deductions, payout reference and final bank or wallet credit. Compare the timings and fees.`,
        `Запросите пример в ${country.currency} с исходной суммой, удержаниями, референсом выплаты и зачислением на счёт или кошелёк. Сравните сроки и комиссии.`,
      ),
    },
  ];
}
