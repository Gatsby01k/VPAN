/* The operator's desk in the operator's words. The ledgers keep codes, ids and whole minor units
   (cents for dollars); people read names and dates and type ordinary sums. Both directions of that
   translation are here, so no form asks for cents or shows an id. */
import inRussian from '../shared/desk-errors-ru.json' with { type: 'json' };

export type Row = Record<string, any>;
type Language = 'en' | 'ru';
type Report = {
  opportunities: Row[];
  introductions: Row[];
  agreements: Row[];
  revenue: Row[];
};
type Companies = Pick<Report, 'opportunities' | 'introductions'>;

const words: Record<string, readonly [en: string, ru: string]> = {
  // A request
  new: ['New', 'Новая'],
  review: ['In review', 'Разбираем'],
  qualified: ['Qualified', 'Отобрана'],
  discussion: ['In discussion', 'Обсуждение'],
  agreed: ['Agreed', 'Согласовано'],
  closed: ['Closed', 'Закрыта'],
  unsuitable: ['Not suitable', 'Не подходит'],
  unverified: ['Not verified', 'Не проверена'],
  'in-review': ['Being verified', 'На проверке'],
  verified: ['Verified', 'Проверена'],
  rejected: ['Rejected', 'Отклонено'],
  // An introduction
  proposed: ['Proposed', 'Предложено'],
  introduced: ['Introduced', 'Познакомлены'],
  won: ['Won', 'Успех'],
  lost: ['Did not happen', 'Не состоялось'],
  // Money
  due: ['Due', 'К оплате'],
  invoiced: ['Invoiced', 'Счёт выставлен'],
  received: ['Received', 'Получено'],
  void: ['Void', 'Аннулировано'],
  // A referral claim
  pending: ['Waiting for a decision', 'Ждёт решения'],
  accepted: ['Accepted', 'Принято'],
  disputed: ['Disputed', 'Спор'],
  // A researched company and the letter to it
  researched: ['Researched', 'Изучена'],
  ready: ['Ready to contact', 'Можно писать'],
  contacted: ['Contacted', 'Написали'],
  replied: ['Replied', 'Ответили'],
  disqualified: ['Not a fit', 'Не подходит'],
  suppressed: ['Do not contact', 'Не писать'],
  draft: ['Draft', 'Черновик'],
  approved: ['Approved', 'Одобрено'],
  sent: ['Sent', 'Отправлено'],
  cancelled: ['Cancelled', 'Отменено'],
  ai: ['Written with AI', 'С помощью ИИ'],
  'assisted-template': ['From the template', 'По шаблону'],
  // How an agreement pays
  'revenue-share': ['Recurring share', 'Регулярная доля'],
  'success-fee': ['Success fee', 'Оплата за результат'],
  'sourcing-project': ['Sourcing project', 'Проект подбора'],
  // What today asks for
  'qualification / follow-up': ['Read and qualify', 'Разобрать заявку'],
  'manual outreach follow-up': ['Write again', 'Написать ещё раз'],
  'collect / reconcile': ['Collect the payment', 'Получить оплату'],
  'resolve attribution': ['Decide who referred', 'Решить, кто привёл'],
  'request monthly statement': ['Ask for the monthly statement', 'Запросить отчёт за месяц'],
  'complete signed schedule': ['Fill in the payment terms', 'Заполнить порядок выплат'],
  'review affiliate payout': ['Pay the affiliate', 'Выплатить аффилиату'],
  // Where on the site a request was written
  'payment-atlas': ['Markets', 'Рынки'],
  'mozambique-brief': ['Mozambique', 'Мозамбик'],
  'payment-route': ['Payment route', 'Маршрут платежа'],
  'payment-fee-check': ['Fee check', 'Проверка комиссий'],
  'pix-fit-check': ['Pix check', 'Проверка Pix'],
  'provider-fit-check': ['Provider check', 'Проверка провайдеров'],
  // What happened to a request
  qualification: ['Qualification', 'Проверка'],
  introduction: ['Introduction proposed', 'Знакомство предложено'],
  'introduction-status': ['Introduction', 'Знакомство'],
  agreement: ['Agreement recorded', 'Соглашение записано'],
  'revenue-recorded': ['Amount recorded', 'Сумма записана'],
  'revenue-status': ['Payment', 'Оплата'],
  'company-merge': ['Companies merged', 'Компании объединены'],
  'legacy-status': ['Earlier status', 'Прежний статус'],
  note: ['Note', 'Заметка'],
  // What happened in the ledgers
  'affiliate-registered': ['Affiliate added', 'Добавлен аффилиат'],
  'claim-submitted': ['Referral claim', 'Заявлено, кто привёл'],
  'referral-source': ['Came by a referral link', 'Пришли по ссылке'],
  'claim-decision': ['Referral decision', 'Решение, кто привёл'],
  'allocation-signed': ['Share signed', 'Доля записана'],
  activated: ['Activation', 'Активация'],
  'payout-recorded': ['Affiliate paid', 'Выплата аффилиату'],
  'cost-recorded': ['Cost', 'Расход'],
  'schedule-signed': ['Payment terms', 'Порядок выплат'],
  'affiliate-recovery': ['Payment returned', 'Возврат выплаты'],
  'prospect-researched': ['Company researched', 'Компания изучена'],
  'prospect-status': ['Company status', 'Статус компании'],
  'prospect-converted': ['Became a request', 'Стала заявкой'],
  'outreach-drafted': ['Letter drafted', 'Черновик письма'],
  'outreach-status': ['Letter', 'Письмо'],
  'source-read': ['Source read', 'Источник прочитан'],
  'mandate-delivered': ['Sourcing delivered', 'Подбор сдан'],
};
export const word = (code: string, language: Language) =>
  words[code]?.[language === 'ru' ? 1 : 0] ?? code.replaceAll('-', ' ');

const minorDigits = (currency: string) => {
  try {
    return (
      new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2
    );
  } catch {
    return 2;
  }
};
export const amount = (minor: number, currency: string, language: Language) => {
  const digits = minorDigits(currency);
  const figure = new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 10 ** digits);
  return language === 'ru' ? `${figure}\u00a0${currency}` : `${currency}\u00a0${figure}`;
};
/* «1 250,50» and «1250.50» are both 125050 cents. «1,250» could be a thousand or one and a quarter,
   so a sum with more decimals than its currency has is refused, never guessed. */
export const toMinor = (text: string, currency: string) => {
  const digits = minorDigits(currency);
  const parts = /^(\d+)(?:[.,](\d+))?$/.exec(text.replace(/\s/g, ''));
  const decimals = parts?.[2] ?? '';
  if (!parts || decimals.length > digits) return null;
  const minor = Number(parts[1] + decimals.padEnd(digits, '0'));
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
};
export const percent = (basisPoints: number, language: Language) =>
  new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(basisPoints / 10000);
export const toBasisPoints = (text: string) => {
  const parts = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(text.replace(/[\s%]/g, ''));
  const points = parts ? Number(parts[1] + (parts[2] ?? '').padEnd(2, '0')) : 0;
  return points > 0 && points <= 10000 ? points : null;
};
/* The same two for a form: what cannot be read is explained, not sent. */
export const readSum = (text: string, currency: string, language: Language) => {
  const minor = toMinor(text, currency);
  if (minor === null)
    throw new Error(
      language === 'ru'
        ? 'Проверьте сумму: например, 1250,50 — без лишних знаков.'
        : 'Check the sum: write it without a thousands comma, for example 1250.50.',
    );
  return minor;
};
export const readShare = (text: string, language: Language) => {
  const basisPoints = toBasisPoints(text);
  if (basisPoints === null)
    throw new Error(
      language === 'ru'
        ? 'Проверьте долю: процент от 0,01 до 100.'
        : 'Check the share: a percentage from 0.01 to 100.',
    );
  return basisPoints;
};

export const day = (date: string, language: Language) => {
  const time = Date.parse(date.slice(0, 10) + 'T00:00:00Z');
  if (Number.isNaN(time)) return date;
  return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    day: '2-digit',
    month: language === 'ru' ? '2-digit' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(time);
};
export const month = (period: string, language: Language) => {
  const time = Date.parse(period + '-01T00:00:00Z');
  if (Number.isNaN(time)) return period;
  return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(time)
    .replace(/\sг\.$/, '');
};
/* Months a statement can cover, the latest first. A list works in every browser; a month field
   does not. */
export const recentMonths = (language: Language, count = 24, from = new Date()) =>
  Array.from({ length: count }, (_, back) => {
    const id = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - back))
      .toISOString()
      .slice(0, 7);
    return { id, name: month(id, language) };
  });
export const moment = (at: string, language: Language) => {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return at;
  return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    day: '2-digit',
    month: language === 'ru' ? '2-digit' : 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(time);
};

/* Who a record is about. A message often comes without a company, so its first words stand in. */
export const companyLabel = (name: string, language: Language) =>
  name === 'Company not yet supplied'
    ? language === 'ru'
      ? 'Компания не указана'
      : 'Company not given'
    : name;
export const requestTitle = (request: Row | undefined, language: Language) => {
  if (!request) return '—';
  const message = String(request.profile?.message ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (request.company_name !== 'Company not yet supplied' || !message)
    return companyLabel(request.company_name, language);
  if (message.length <= 72) return message;
  // Cut at a word, and not after a lonely «в» or «of».
  return (
    message
      .slice(0, 72)
      .replace(/\s\S*$/, '')
      .replace(/(?:\s\S{1,2})+$/, '') + '…'
  );
};
export const introductionTitle = (
  introduction: Row | undefined,
  report: Pick<Report, 'opportunities'>,
  language: Language,
) =>
  [introduction?.demand_id, introduction?.supply_id]
    .map((id) =>
      requestTitle(
        report.opportunities.find((request) => request.id === id),
        language,
      ),
    )
    .join(' ↔ ');
export const agreementTitle = (
  agreement: Row | undefined,
  report: Companies,
  language: Language,
) => {
  if (!agreement) return '—';
  const introduction = report.introductions.find((item) => item.id === agreement.introduction_id);
  return introduction
    ? introductionTitle(introduction, report, language)
    : requestTitle(
        report.opportunities.find((request) => request.id === agreement.opportunity_id),
        language,
      );
};

/* The same with what tells two agreements of one company apart. */
export const agreementLabel = (agreement: Row, report: Companies, language: Language) =>
  [
    agreementTitle(agreement, report, language),
    agreement.currency,
    word(agreement.model, language),
  ].join(' · ');

const find = (rows: Row[] | undefined, id: unknown) => rows?.find((row) => row.id === id);
const referral = (affiliate: Row | undefined, request: Row | undefined, language: Language) =>
  `${affiliate?.name ?? '—'} → ${requestTitle(request, language)}`;

/* What a line of today's list is about. The server names it by an id or by a document's text. */
export const taskTitle = (task: Row, ledger: Row, report: Report, language: Language) => {
  const [id, period] = String(task.id).split(':');
  const claim = find(ledger.claims, id);
  if (claim)
    return referral(
      find(ledger.affiliates, claim.affiliate_id),
      find(report.opportunities, claim.opportunity_id),
      language,
    );
  const request = find(report.opportunities, id);
  if (request) return requestTitle(request, language);
  const share = ledger.obligations?.find(
    (row: Row) => row.id === id && task.title.endsWith(row.period),
  );
  const entry = find(report.revenue, id);
  const agreement = find(report.agreements, entry?.agreement_id ?? id);
  const about = share?.name ?? (agreement && agreementTitle(agreement, report, language));
  if (!about) return String(task.title);
  const covered = share?.period ?? entry?.period ?? period;
  const [sum, currency] = share
    ? [share.payable_minor, share.currency]
    : [entry?.amount_minor, entry?.currency];
  return [about, covered && month(covered, language), sum && amount(sum, currency, language)]
    .filter(Boolean)
    .join(' · ');
};

/* Why it is on the list. A request already read waits for a contact, not for another reading. */
export const taskReason = (
  task: Row,
  report: Pick<Report, 'opportunities'>,
  language: Language,
) => {
  const request = find(report.opportunities, task.id);
  if (!request || ['new', 'review'].includes(request.status)) return word(task.kind, language);
  if (request.follow_up) return language === 'ru' ? 'Пора связаться' : 'Time to get in touch';
  return language === 'ru' ? 'Не назначен следующий контакт' : 'No next contact is set';
};

/* An entry of the money history: who it is about, then what happened. The ledger keeps ids. */
export const ledgerLine = (event: Row, ledger: Row, report: Report, language: Language) => {
  let detail: Row = {};
  try {
    detail = JSON.parse(event.detail) ?? {};
  } catch {
    // An entry written as plain words has nothing to look up.
  }
  const payout = find(ledger.payouts, detail.payoutId);
  const share = find(
    ledger.allocations,
    detail.allocationId ?? payout?.allocation_id ?? event.subject_id,
  );
  const claim = find(ledger.claims, event.subject_id);
  const affiliate = find(
    ledger.affiliates,
    share?.affiliate_id ?? claim?.affiliate_id ?? detail.affiliateId ?? event.subject_id,
  );
  const request = find(report.opportunities, claim?.opportunity_id ?? event.subject_id);
  const agreement = find(report.agreements, detail.agreementId ?? event.subject_id);
  const introduction = find(report.introductions, event.subject_id);
  const draft = find(ledger.drafts, event.subject_id);
  const prospect = find(ledger.prospects, draft?.prospect_id ?? event.subject_id);
  const subject = affiliate
    ? request
      ? referral(affiliate, request, language)
      : affiliate.name
    : agreement
      ? agreementTitle(agreement, report, language)
      : introduction
        ? introductionTitle(introduction, report, language)
        : prospect?.company;
  const currency =
    find(report.revenue, detail.revenueId ?? payout?.revenue_id)?.currency ?? agreement?.currency;
  return [subject, eventLine(event.detail, language, currency)].filter(Boolean).join(' · ');
};

/* A ledger entry's details as a sentence: sums and shares in ordinary units, no ids. */
export const eventLine = (detail: string, language: Language, currency = '') => {
  let values: Row;
  try {
    values = JSON.parse(detail);
  } catch {
    return detail;
  }
  if (!values || typeof values !== 'object') return detail;
  const line: string[] = [];
  if (values.from || values.to)
    line.push(
      [values.from, values.to]
        .filter(Boolean)
        .map((code) => word(String(code), language))
        .join(' → '),
    );
  if (values.shareBps) line.push(percent(Number(values.shareBps), language));
  if (values.amountMinor && currency)
    line.push(amount(Number(values.amountMinor), currency, language));
  for (const key of ['code', 'opportunity', 'reference', 'method'])
    if (values[key]) line.push(key === 'method' ? word(values[key], language) : values[key]);
  for (const key of ['paidOn', 'receivedOn', 'activatedOn', 'deliveredOn', 'observedOn'])
    if (values[key]) line.push(day(String(values[key]), language));
  for (const key of ['payer', 'receipt', 'evidence', 'sourceUrl', 'source'])
    if (values[key]) line.push(String(values[key]));
  return line.join(' · ');
};

const id = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const changed = new RegExp(`^${id}: (\\S+) → (\\S+) — ([\\s\\S]*)$`);
const merged = new RegExp(`^${id} → ${id}: ([\\s\\S]*)$`);
/* What happened to a request, as its history tells it. The kind of the entry is its heading, so
   an entry that would only repeat it says nothing more. */
export const historyLine = (entry: { kind: string; detail: string }, language: Language) => {
  const { kind, detail } = entry;
  const t = (en: string, ru: string) => (language === 'ru' ? ru : en);
  if (kind === 'introduction' || kind === 'agreement') return '';
  if (kind === 'received')
    return t(
      'Came in through the site. Nothing is checked yet.',
      'Пришла с сайта. Пока ничего не проверено.',
    );
  if (kind === 'legacy-status') return word(detail, language);
  const change = changed.exec(detail);
  if (change) {
    const path = [...new Set([change[1], change[2]])].map((code) => word(code, language));
    return `${path.join(' → ')} · ${change[3]}`;
  }
  const merge = merged.exec(detail);
  if (merge) return merge[1];
  if (kind === 'revenue-recorded')
    try {
      const entry = JSON.parse(detail);
      return [
        amount(entry.amount_minor, entry.currency, language),
        month(entry.period, language),
        word(entry.status, language),
        entry.evidence,
      ].join(' · ');
    } catch {
      return detail;
    }
  if (kind !== 'qualification') return detail;
  try {
    const { before, after } = JSON.parse(detail);
    const shown: [key: string, name: string, read: (value: any) => string][] = [
      ['status', t('Stage', 'Этап'), (value) => word(value, language)],
      ['verification', t('Check', 'Проверка'), (value) => word(value, language)],
      [
        'share_consent',
        t('May be introduced', 'Можно знакомить'),
        (value) => (value ? t('yes', 'да') : t('no', 'нет')),
      ],
      ['owner', t('Who handles it', 'Кто ведёт'), String],
      ['follow_up', t('Next contact', 'Следующий контакт'), (value) => day(value, language)],
      ['expires_at', t('Valid until', 'Актуальна до'), (value) => day(value, language)],
      ['evidence', t('Confirmed by', 'Чем подтверждено'), String],
    ];
    const lines = shown
      .filter(([key]) => key in before && before[key] !== after[key])
      .map(([key, name, read]) => {
        const [from, to] = [before[key], after[key]].map((value) =>
          value === '' || value === null ? '' : read(value),
        );
        return `${name}: ${from && key !== 'evidence' ? from + ' → ' : ''}${to || '—'}`;
      });
    if (JSON.stringify(before.profile) !== JSON.stringify(after.profile))
      lines.push(
        t(
          'The task was changed, so the check starts over.',
          'Задачу изменили, проверка начинается заново.',
        ),
      );
    return lines.join(' · ') || t('Saved without changes.', 'Сохранено без изменений.');
  } catch {
    return detail;
  }
};

/* Why something was not saved. The server answers in English; a Russian desk shows Russian. */
export const problem = (error: unknown, language: Language) => {
  const { name, message } = error instanceof Error ? error : { name: '', message: String(error) };
  if (['TypeError', 'TimeoutError', 'AbortError', 'SyntaxError'].includes(name))
    return language === 'ru'
      ? 'Сервер не ответил. Проверьте интернет, обновите стол и посмотрите, сохранилась ли запись.'
      : 'The server did not answer. Check the connection, refresh the desk and see whether the record was saved.';
  if (message === 'Unauthorized' && language === 'en') return 'This key does not open the desk.';
  return language === 'ru' ? ((inRussian as Record<string, string>)[message] ?? message) : message;
};
