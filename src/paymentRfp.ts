import { amount } from './paymentCost.ts';

export const paymentRfpPath = '/payment-provider-rfp';
export const rfpTitle = {
  en: 'Payment provider RFP template',
  ru: 'Шаблон RFP для платёжного провайдера',
};

export const rfpFlows = [
  { id: 'collections', en: 'Payment acceptance', ru: 'Приём платежей' },
  { id: 'payouts', en: 'Payouts', ru: 'Выплаты' },
  { id: 'both', en: 'Acceptance and payouts', ru: 'Приём и выплаты' },
] as const;

export const rfpChecks = [
  {
    id: 'eligibility',
    title: { en: 'Merchant eligibility and contracting', ru: 'Допуск мерчанта и договор' },
    question: {
      en: 'Name the legal entity that will contract with us, the entity that handles the funds, and any acquiring partner. Confirm our business category, merchant entity and target market in writing.',
      ru: 'Назовите сторону договора, организацию, которая работает со средствами, и банк-эквайер, если он участвует. Подтвердите письменно, что готовы работать с нашим юрлицом, категорией бизнеса и рынком.',
    },
  },
  {
    id: 'flow',
    title: { en: 'Local method and payment flow', ru: 'Локальный метод и сценарий платежа' },
    question: {
      en: 'Show our requested flow and method in a test environment. Include success, a pending or unavailable final status, and the recovery path. For payouts, show how you check status before retrying.',
      ru: 'Покажите нужный сценарий и метод в тестовой среде. Разберите успешную операцию, задержку итогового статуса и восстановление. Для выплат покажите, как проверить статус перед повтором.',
    },
  },
  {
    id: 'settlement',
    title: { en: 'Settlement and currency conversion', ru: 'Расчёты и конвертация' },
    question: {
      en: 'List the settlement currencies, account requirements, timing, cut-offs and reserves. Show one example from successful payment to bank deposit, including the conversion rate and deductions where applicable.',
      ru: 'Укажите валюты расчётов, требования к счёту, сроки, время отсечения и резервы. Покажите пример от успешной операции до зачисления в банк, включая курс и удержания, если они применяются.',
    },
  },
  {
    id: 'fees',
    title: { en: 'Full cost on a common scenario', ru: 'Полная стоимость на одном сценарии' },
    question: {
      en: 'Quote the same month of volumes and payment mix. Separate setup, recurring, processing, refund, payout and FX charges. State the thresholds or commitments that would change the quote.',
      ru: 'Рассчитайте стоимость для указанного месяца с тем же объёмом и набором методов. Разделите подключение, регулярные платежи, обработку, возвраты, выплаты и конвертацию. Укажите, какие пороги или обязательства меняют расчёт.',
    },
  },
  {
    id: 'reporting',
    title: { en: 'Reconciliation evidence', ru: 'Данные для сверки' },
    question: {
      en: 'Share a redacted report that links your transaction ID to our order or payout reference and to the settlement record. Include a refund, reversal or failed operation relevant to the scope.',
      ru: 'Предоставьте обезличенный отчёт, связывающий ID операции PSP с номером заказа или выплаты и записью в расчётах. Включите возврат, отмену или сбой, который относится к нашему сценарию.',
    },
  },
  {
    id: 'support',
    title: { en: 'Go-live and incident ownership', ru: 'Запуск и ответственность за инциденты' },
    question: {
      en: 'Name the people or teams responsible for launch approval and incident escalation. Show how we would investigate a pending transaction and who can pause or restore the affected flow.',
      ru: 'Укажите, кто согласует запуск и принимает эскалации. Покажите, как разобрать зависшую операцию и кто может остановить или восстановить затронутый процесс.',
    },
  },
] as const;

export const evidenceStates = {
  pending: { en: 'Awaiting evidence', ru: 'Ждём подтверждение' },
  promised: { en: 'Stated in quote', ru: 'Заявлено в оффере' },
  evidenced: { en: 'Evidence reviewed', ru: 'Подтверждение проверено' },
  gap: { en: 'Requirement unmet', ru: 'Критерий не выполнен' },
} as const;

/* ── Scorecard: the answers of up to three providers, scored on the same weighted checklist ───── */

export type EvidenceState = keyof typeof evidenceStates;
export type CriterionId = (typeof rfpChecks)[number]['id'];
export type Flow = (typeof rfpFlows)[number]['id'];
export type Weight = 1 | 2 | 3;

export const weightLevels = {
  1: { en: 'Nice to have', ru: 'Желательно' },
  2: { en: 'Important', ru: 'Важно' },
  3: { en: 'Must have', ru: 'Обязательно' },
} as const;

/* How much of a criterion's weight an answer earns: reviewed evidence in full, a claim in the quote
   half until it is shown, an open or unmet one nothing. An unmet must-have blocks the provider. */
export const evidenceCredit: Record<EvidenceState, number> = {
  pending: 0,
  promised: 0.5,
  evidenced: 1,
  gap: 0,
};

export type ProviderSheet = {
  name: string;
  states: Partial<Record<CriterionId, EvidenceState>>;
  notes: Partial<Record<CriterionId, string>>;
  /** The full monthly cost of the offer, as the fee audit priced it. */
  cost: string;
};
export type Scorecard = {
  country: string;
  method: string;
  flow: Flow;
  weights: Record<CriterionId, Weight>;
  /** How much the monthly cost counts once prices are in, on the same scale as the criteria. */
  costWeight: Weight;
  providers: ProviderSheet[];
};

export const maxProviders = 3;
export const defaultWeights = Object.fromEntries(rfpChecks.map(({ id }) => [id, 2])) as Record<
  CriterionId,
  Weight
>;
export const emptyProvider = (): ProviderSheet => ({ name: '', states: {}, notes: {}, cost: '' });
export const emptyScorecard = (): Scorecard => ({
  country: '',
  method: '',
  flow: 'collections',
  weights: { ...defaultWeights },
  costWeight: 2,
  providers: [emptyProvider(), emptyProvider()],
});

/** Price, when it counts, is scored the way public tenders score it: the lowest monthly cost
    divided by this provider's, times the weight. A provider with no price yet earns nothing for it. */
export function scoreProvider(
  weights: Record<CriterionId, Weight>,
  sheet: ProviderSheet,
  price?: { weight: Weight; share: number },
) {
  const counts: Record<EvidenceState, number> = { pending: 0, promised: 0, evidenced: 0, gap: 0 };
  const blockers: CriterionId[] = [];
  let possible = 0;
  let earned = 0;
  let next: { id: CriterionId; weight: number; pending: boolean } | undefined;
  for (const { id } of rfpChecks) {
    const weight = weights[id];
    const state = sheet.states[id] ?? 'pending';
    possible += weight;
    earned += weight * evidenceCredit[state];
    counts[state] += 1;
    if (state === 'gap' && weight === 3) blockers.push(id);
    // What to ask for next: the heaviest criterion still open, an unanswered one before a claim.
    const pending = state === 'pending';
    if (
      (pending || state === 'promised') &&
      (!next || weight > next.weight || (weight === next.weight && pending && !next.pending))
    )
      next = { id, weight, pending };
  }
  if (price) {
    possible += price.weight;
    earned += price.weight * price.share;
  }
  return { score: earned / possible, counts, blockers, next: next?.id };
}

/** A cost as typed, in minor units: undefined when blank, null when not a number. */
export function scorecardCost(sheet: ProviderSheet, digits = 2) {
  return sheet.cost.trim() ? amount(sheet.cost, digits) : undefined;
}

/** Providers best first: none with an unmet must-have ahead of one without, then by score, then
    by the lower monthly cost where both are known. */
export function rankProviders(card: Scorecard, digits = 2) {
  const costs = card.providers.map((sheet) => scorecardCost(sheet, digits) ?? undefined);
  const priced = costs.filter((cost): cost is number => cost !== undefined && cost > 0);
  const lowest = priced.length ? Math.min(...priced) : undefined;
  return card.providers
    .map((sheet, index) => {
      const cost = costs[index];
      const share = lowest && cost ? lowest / cost : 0;
      return {
        index,
        sheet,
        cost,
        price: lowest ? share : undefined,
        ...scoreProvider(
          card.weights,
          sheet,
          lowest ? { weight: card.costWeight, share } : undefined,
        ),
      };
    })
    .sort(
      (a, b) =>
        Number(a.blockers.length > 0) - Number(b.blockers.length > 0) ||
        b.score - a.score ||
        (a.cost ?? Infinity) - (b.cost ?? Infinity) ||
        a.index - b.index,
    );
}

/* A scorecard travels in the fragment of a link (never sent to a server) and in this browser's
   storage, in the same compact form. */
const stateCodes = { pending: 'p', promised: 'c', evidenced: 'e', gap: 'g' } as const;
const codeStates = { p: 'pending', c: 'promised', e: 'evidenced', g: 'gap' } as const;
const plainText = (value: string, max: number) => value.length <= max && /^[^\n\r<>]+$/.test(value);

export function writeScorecard(card: Scorecard) {
  const params = new URLSearchParams();
  if (card.country) params.set('c', card.country);
  if (card.method) params.set('m', card.method);
  params.set('f', card.flow);
  params.set('w', rfpChecks.map(({ id }) => card.weights[id]).join(''));
  params.set('pw', String(card.costWeight));
  card.providers.forEach((sheet, index) => {
    const key = 'p' + (index + 1);
    if (sheet.name.trim()) params.set(key + '.n', sheet.name.trim());
    params.set(
      key + '.s',
      rfpChecks.map(({ id }) => stateCodes[sheet.states[id] ?? 'pending']).join(''),
    );
    if (sheet.cost.trim()) params.set(key + '.c', sheet.cost.trim());
    for (const { id } of rfpChecks) {
      const note = sheet.notes[id]?.trim();
      if (note) params.set(key + '.' + id, note);
    }
  });
  return params.toString();
}

export function readScorecard(
  text: string,
  known: { country: (id: string) => boolean; method: (country: string, method: string) => boolean },
): Scorecard | null {
  const params = new URLSearchParams(text.replace(/^#/, ''));
  const weights = params.get('w') ?? '';
  if (!new RegExp(`^[123]{${rfpChecks.length}}$`).test(weights)) return null;
  const card = emptyScorecard();
  card.providers = [];
  const country = params.get('c') ?? '';
  if (known.country(country)) card.country = country;
  const method = params.get('m') ?? '';
  if (card.country && known.method(card.country, method)) card.method = method;
  card.flow = rfpFlows.find(({ id }) => id === params.get('f'))?.id ?? 'collections';
  rfpChecks.forEach(({ id }, index) => (card.weights[id] = Number(weights[index]) as Weight));
  const costWeight = params.get('pw');
  if (costWeight && /^[123]$/.test(costWeight)) card.costWeight = Number(costWeight) as Weight;
  for (let index = 1; index <= maxProviders; index++) {
    const states = params.get(`p${index}.s`) ?? '';
    if (!new RegExp(`^[pceg]{${rfpChecks.length}}$`).test(states)) break;
    const sheet = emptyProvider();
    const name = params.get(`p${index}.n`) ?? '';
    if (plainText(name, 40)) sheet.name = name;
    const cost = params.get(`p${index}.c`) ?? '';
    if (/^[\d .,'\u00a0\u202f]{1,24}$/.test(cost)) sheet.cost = cost;
    rfpChecks.forEach(({ id }, position) => {
      const state = codeStates[states[position] as keyof typeof codeStates];
      if (state !== 'pending') sheet.states[id] = state;
      const note = params.get(`p${index}.${id}`) ?? '';
      if (plainText(note, 180)) sheet.notes[id] = note;
    });
    card.providers.push(sheet);
  }
  return card.providers.length ? card : null;
}
