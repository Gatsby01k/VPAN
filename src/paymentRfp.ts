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
