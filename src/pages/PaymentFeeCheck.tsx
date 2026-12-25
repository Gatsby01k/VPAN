import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { Arrow, Plus, Sign } from '../components/Ink';
import { PageCover } from '../edition/PageCover';
import { NextSteps } from '../edition/NextSteps';
import { PartnerOffer } from '../edition/PartnerOffer';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import { useLocale } from '../locale';
import { countries, providerFitLink } from '../network';
import {
  auditOffer,
  auditStatement,
  decimal,
  emptyOffer,
  emptyStatement,
  leversFor,
  rankOffers,
  readAuditLink,
  readOffer,
  readStatement,
  writeAuditLink,
  type FieldProblem,
  type Lever,
  type OfferFields,
  type StatementFields,
} from '../feeAudit';
import { paymentRfpPath } from '../paymentRfp';
import { paymentRouteLink } from '../paymentRoute';
import { csvText, saveCsv } from '../csv';
import '../edition/ink-ticket.css';
import './fee-audit.css';

const currencies = [
  ...new Set(['USD', 'EUR', 'GBP', ...countries.map((market) => market.currency)]),
].sort();
const letters = ['A', 'B', 'C'];
const maxOffers = 3;

/* The worked example a first visit sees: plain round figures, not a market benchmark. */
const example = {
  statement: {
    volume: '300000',
    payments: '6000',
    fees: '11400',
    refunds: '120',
    disputes: '30',
    reserve: '10',
    reserveDays: '180',
    settlementDays: '3',
  },
  offers: [
    { ...emptyOffer, rate: '2.9', perPayment: '0.30', monthly: '150' },
    {
      ...emptyOffer,
      rate: '3.1',
      disputeFee: '25',
      reserve: '5',
      reserveDays: '90',
      settlementDays: '1',
    },
  ],
  capital: '12',
};

type Text = (en: string, ru: string) => string;
type Formats = {
  money: (minor: number) => string;
  whole: (minor: number) => string;
  percent: (fraction: number) => string;
  number: (value: number) => string;
};

function problemText(problem: FieldProblem, t: Text) {
  return {
    invalid: t('Check this number', 'Проверьте число'),
    needsPayments: t('Add the payments to your month', 'Укажите число платежей в выписке'),
    needsRefunds: t('Add the refunds to your month', 'Укажите число возвратов в выписке'),
    needsDisputes: t('Add the disputes to your month', 'Укажите число споров в выписке'),
  }[problem];
}

function Field({
  label,
  value,
  onChange,
  problem,
  placeholder,
  unit,
  whole,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  problem?: FieldProblem;
  placeholder?: string;
  unit?: string;
  whole?: boolean;
}) {
  const { t } = useLocale();
  const id = useId();
  return (
    <label className="audit-field" data-problem={problem ? '' : undefined}>
      <span>{label}</span>
      <span className="audit-input">
        <input
          value={value}
          autoComplete="off"
          inputMode={whole ? 'numeric' : 'decimal'}
          maxLength={36}
          placeholder={placeholder}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? id : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {unit && <i aria-hidden="true">{unit}</i>}
      </span>
      {problem && <small id={id}>{problemText(problem, t)}</small>}
    </label>
  );
}

function leverText(lever: Lever, f: Formats, t: Text, capital?: number): ReactNode {
  const cost =
    capital !== undefined &&
    lever.monthly > 0 &&
    (lever.id === 'reserve' || lever.id === 'settlement')
      ? t(
          ` At ${f.number(capital)}% a year that is ${f.money(lever.monthly)} a month.`,
          ` При ${f.number(capital)} % годовых это ${f.money(lever.monthly)} в месяц.`,
        )
      : '';
  switch (lever.id) {
    case 'rate':
      return t(
        `Rate: every 0.1 percentage points is ${f.money(lever.value)} a month.`,
        `Ставка: каждые 0,1 п. п. — ${f.money(lever.value)} в месяц.`,
      );
    case 'perPayment':
      return t(
        `The per-payment fee is ${f.percent(lever.share)} of the bill: ${f.money(lever.fee)} on an average payment of ${f.money(lever.averagePayment)}. Ask for a lower or tiered fee.`,
        `Плата за платёж — ${f.percent(lever.share)} счёта: ${f.money(lever.fee)} при среднем чеке ${f.money(lever.averagePayment)}. Просите ниже или по ступеням.`,
      );
    case 'reserve':
      return (
        t(
          `The reserve holds ${f.whole(lever.value)}. Each 30 days of hold keeps ${f.whole(lever.monthOfHold)}; ask for a cap or a shorter hold.`,
          `Резерв держит ${f.whole(lever.value)}. Каждые 30 дней удержания — это ${f.whole(lever.monthOfHold)}; просите предел или срок короче.`,
        ) + cost
      );
    case 'settlement':
      return (
        t(
          `${f.whole(lever.value)} is on its way to your account. Each day to settlement holds ${f.whole(lever.perDay)}.`,
          `${f.whole(lever.value)} в пути к вашему счёту. Каждый день до зачисления — это ${f.whole(lever.perDay)}.`,
        ) + cost
      );
    case 'disputes':
      return t(
        `Dispute fees: ${f.money(lever.value)} a month on ${lever.count} disputes. Ask what a won dispute costs.`,
        `Сборы за споры: ${f.money(lever.value)} в месяц на ${lever.count} спорах. Уточните, платите ли вы за выигранный спор.`,
      );
    case 'refunds':
      return t(
        `Refund fees: ${f.money(lever.value)} a month on ${lever.count} refunds. Ask whether the processing fee is returned.`,
        `Сборы за возвраты: ${f.money(lever.value)} в месяц на ${lever.count} возвратах. Уточните, возвращают ли комиссию за платёж.`,
      );
  }
}

export function PaymentFeeCheck() {
  const { language, t } = useLocale();
  const { hash } = useLocation();
  const [currency, setCurrency] = useState('USD');
  const [statementFields, setStatementFields] = useState<StatementFields>(emptyStatement);
  const [offerFields, setOfferFields] = useState<OfferFields[]>([{ ...emptyOffer }]);
  const [capital, setCapital] = useState('');
  const [more, setMore] = useState(false);
  const [shared, setShared] = useState<'idle' | 'copied' | 'address'>('idle');
  const [request, setRequest] = useState<'idle' | 'open' | 'collapsed'>('idle');
  const requestPanel = useRef<HTMLDivElement>(null);
  const requestOpen = request === 'open';

  const formats = useMemo(() => {
    const locale = language === 'ru' ? 'ru-RU' : 'en-GB';
    const currencyFormat = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    });
    const wholeFormat = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      maximumFractionDigits: 0,
    });
    const digits = currencyFormat.resolvedOptions().maximumFractionDigits ?? 2;
    const percentFormat = new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return {
      digits,
      money: (minor: number) => currencyFormat.format(minor / 10 ** digits),
      whole: (minor: number) => wholeFormat.format(minor / 10 ** digits),
      percent: (fraction: number) => percentFormat.format(fraction),
      number: new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format,
    };
  }, [currency, language]);
  const { digits } = formats;
  const grouped = (value: number) => value.toLocaleString(language === 'ru' ? 'ru-RU' : 'en-US');

  // A first visit sees the worked example in the ticket, until its own figures go in.
  const blank =
    !Object.values(statementFields).some((value) => value.trim()) &&
    !offerFields.some((offer) => Object.values(offer).some((value) => value.trim())) &&
    !capital.trim();
  const shownStatement = blank ? example.statement : statementFields;
  const shownOffers = blank ? example.offers : offerFields;
  const shownCapital = blank ? example.capital : capital;
  const { statement, problems } = readStatement(shownStatement, digits);
  const capitalRate = decimal(shownCapital, 100);
  const capitalValue = capitalRate ?? undefined;
  const offerReads = statement
    ? shownOffers.map((fields) => readOffer(fields, digits, statement))
    : [];
  const priced = statement
    ? offerReads.flatMap(({ offer }, index) =>
        offer ? [{ index, offer, audit: auditOffer(statement, offer, capitalValue) }] : [],
      )
    : [];
  const today = statement ? auditStatement(statement, capitalValue) : null;
  const ranked =
    statement && today
      ? rankOffers(
          statement,
          today,
          priced.map(({ audit }) => audit),
        ).map((row) => ({ ...row, ...priced[row.index] }))
      : [];
  const best = ranked[0];
  const levers =
    statement && today
      ? leversFor(statement, today, best && { offer: best.offer, audit: best.audit }, capitalValue)
      : [];
  const offerName = (index: number) =>
    shownOffers[index]?.name.trim() || t('Offer', 'Предложение') + ' ' + letters[index];

  useEffect(() => {
    if (!hash) return;
    const link = readAuditLink(hash, currencies);
    if (!link.statement.volume || !link.statement.fees) return;
    if (link.currency) setCurrency(link.currency);
    setStatementFields(link.statement);
    if (link.offers.length) setOfferFields(link.offers);
    setCapital(link.capital);
    setMore(
      Boolean(
        link.capital ||
        ['refunds', 'disputes', 'reserve', 'reserveDays', 'settlementDays'].some(
          (key) => link.statement[key as keyof StatementFields],
        ),
      ),
    );
  }, [hash]);
  useEffect(() => setShared('idle'), [statementFields, offerFields, capital, currency]);

  const setStatementField = (key: keyof StatementFields) => (value: string) =>
    setStatementFields((fields) => ({ ...fields, [key]: value }));
  const setOfferField = (index: number, key: keyof OfferFields) => (value: string) =>
    setOfferFields((offers) =>
      offers.map((offer, n) => (n === index ? { ...offer, [key]: value } : offer)),
    );
  const stats: [name: string, value: string][] = today
    ? [
        [
          t('Per payment', 'За платёж'),
          today.feePerPayment === null ? '—' : formats.money(today.feePerPayment),
        ],
        [
          t('Average payment', 'Средний чек'),
          today.averagePayment === null ? '—' : formats.money(today.averagePayment),
        ],
        [
          t('Held by the provider', 'Удержано у провайдера'),
          formats.whole(today.reserveHeld + today.inTransit),
        ],
        [
          t('Disputes', 'Споры'),
          today.disputeRatio === null ? '—' : formats.percent(today.disputeRatio),
        ],
      ]
    : [];
  const useExample = () => {
    setStatementFields(example.statement);
    setOfferFields(example.offers.map((offer) => ({ ...offer })));
    setCapital(example.capital);
    setMore(true);
  };

  // A plain-text summary that can travel with a sourcing request, if the sender attaches it.
  const summary =
    !blank && statement && today
      ? [
          t('Monthly volume', 'Оборот за месяц') + ' · ' + formats.money(statement.volume),
          t('Fees billed', 'Списано комиссий') + ' · ' + formats.money(today.billed),
          t('Effective rate', 'Эффективная ставка') + ' · ' + formats.percent(today.effective),
          t('Full rate', 'Полная ставка') + ' · ' + formats.percent(today.allIn),
          t('Cash held by the provider', 'Удержано у провайдера') +
            ' · ' +
            formats.money(today.reserveHeld + today.inTransit),
          ...ranked.map(
            (row) =>
              offerName(row.index) +
              ' · ' +
              formats.percent(row.audit.allIn) +
              ' · ' +
              (row.yearly >= 0
                ? t('saves ', 'экономия ') + formats.money(row.yearly)
                : t('costs more by ', 'дороже на ') + formats.money(-row.yearly)) +
              t(' a year', ' в год'),
          ),
        ].join('\n')
      : '';

  const csv = () => {
    if (!statement || !today) return '';
    const plain = (minor: number | null) =>
      minor === null
        ? ''
        : (minor / 10 ** digits).toFixed(digits).replace('.', language === 'ru' ? ',' : '.');
    const rate = (fraction: number | null) =>
      fraction === null
        ? ''
        : (fraction * 100).toFixed(3).replace('.', language === 'ru' ? ',' : '.');
    const columns = [t('Today', 'Сейчас'), ...ranked.map((row) => offerName(row.index))];
    const rows: (string | number)[][] = [
      [t('Line', 'Строка') + ` (${currency})`, ...columns],
      [
        t('Fees billed', 'Списано комиссий'),
        plain(today.billed),
        ...ranked.map((r) => plain(r.audit.billed)),
      ],
      [
        t('Effective rate, %', 'Эффективная ставка, %'),
        rate(today.effective),
        ...ranked.map((r) => rate(r.audit.effective)),
      ],
      [
        t('Reserve held', 'В резерве'),
        plain(today.reserveHeld),
        ...ranked.map((r) => plain(r.audit.reserveHeld)),
      ],
      [
        t('In transit', 'В пути'),
        plain(today.inTransit),
        ...ranked.map((r) => plain(r.audit.inTransit)),
      ],
      [
        t('Cost of cash held', 'Стоимость удержаний'),
        plain(today.capitalCost),
        ...ranked.map((r) => plain(r.audit.capitalCost)),
      ],
      [
        t('Full monthly cost', 'Полная стоимость за месяц'),
        plain(today.total),
        ...ranked.map((r) => plain(r.audit.total)),
      ],
      [
        t('Full rate, %', 'Полная ставка, %'),
        rate(today.allIn),
        ...ranked.map((r) => rate(r.audit.allIn)),
      ],
      [t('Saving a year', 'Экономия в год'), '', ...ranked.map((r) => plain(r.yearly))],
      [
        t('Break-even rate, %', 'Предельная ставка, %'),
        '',
        ...ranked.map((r) => rate(r.breakEven)),
      ],
    ];
    return csvText(rows, language);
  };
  const download = () => {
    const text = csv();
    if (text) saveCsv(text, 'psp-fee-audit-' + currency.toLowerCase() + '.csv');
  };
  const print = () => {
    document.body.dataset.printAudit = '';
    const done = () => {
      delete document.body.dataset.printAudit;
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  };
  const share = async () => {
    const params = writeAuditLink(currency, statementFields, offerFields, capital);
    const link =
      window.location.origin + window.location.pathname + window.location.search + '#' + params;
    try {
      await navigator.clipboard.writeText(link);
      setShared('copied');
    } catch {
      window.history.replaceState(window.history.state, '', '#' + params);
      setShared('address');
    }
  };
  const toggleRequest = () => {
    setRequest(requestOpen ? 'collapsed' : 'open');
    if (!requestOpen)
      requestAnimationFrame(() => {
        requestPanel.current?.focus({ preventScroll: true });
        requestPanel.current?.scrollIntoView({ block: 'start' });
      });
  };

  const statementInputs = (
    <>
      <div className="audit-fields">
        <Field
          label={t('Processed volume', 'Оборот')}
          value={statementFields.volume}
          onChange={setStatementField('volume')}
          problem={blank ? undefined : problems.volume}
          placeholder={grouped(300000)}
          unit={currency}
        />
        <Field
          label={t('Successful payments', 'Успешных платежей')}
          value={statementFields.payments}
          onChange={setStatementField('payments')}
          problem={blank ? undefined : problems.payments}
          placeholder={grouped(6000)}
          whole
        />
        <Field
          label={t('Fees billed', 'Списано комиссий')}
          value={statementFields.fees}
          onChange={setStatementField('fees')}
          problem={blank ? undefined : problems.fees}
          placeholder={grouped(11400)}
          unit={currency}
        />
      </div>
      <details
        className="unfold audit-more"
        open={more}
        onToggle={(event) => setMore(event.currentTarget.open)}
      >
        <summary>
          <Plus />
          {t('Refunds, disputes and cash held', 'Возвраты, споры и удержания')}
        </summary>
        <div className="audit-fields">
          <Field
            label={t('Refunds', 'Возвратов')}
            value={statementFields.refunds}
            onChange={setStatementField('refunds')}
            problem={problems.refunds}
            placeholder="120"
            whole
          />
          <Field
            label={t('Disputes', 'Споров')}
            value={statementFields.disputes}
            onChange={setStatementField('disputes')}
            problem={problems.disputes}
            placeholder="30"
            whole
          />
          <Field
            label={t('Rolling reserve', 'Резерв')}
            value={statementFields.reserve}
            onChange={setStatementField('reserve')}
            problem={problems.reserve}
            placeholder="10"
            unit="%"
          />
          <Field
            label={t('Held for', 'Удержание')}
            value={statementFields.reserveDays}
            onChange={setStatementField('reserveDays')}
            problem={problems.reserveDays}
            placeholder="180"
            unit={t('days', 'дн.')}
            whole
          />
          <Field
            label={t('Days to settlement', 'До зачисления')}
            value={statementFields.settlementDays}
            onChange={setStatementField('settlementDays')}
            problem={problems.settlementDays}
            placeholder="3"
            unit={t('days', 'дн.')}
            whole
          />
          <Field
            label={t('Cost of money', 'Стоимость денег')}
            value={capital}
            onChange={setCapital}
            problem={capitalRate === null ? 'invalid' : undefined}
            placeholder="12"
            unit={t('% a year', '% год.')}
          />
        </div>
        <p className="audit-hint">
          {t(
            'The cost of money turns cash held back into a monthly cost: use what your business pays to borrow, or earns on cash.',
            'Стоимость денег превращает удержанные суммы в расход за месяц: укажите, сколько бизнес платит за кредит или зарабатывает на остатках.',
          )}
        </p>
      </details>
    </>
  );

  return (
    <>
      <PageCover
        art="fees"
        folio={t('Instrument · Fee audit', 'Инструмент · Аудит комиссий')}
        title={t('The full cost', 'Полная цена')}
        accent={t('of getting paid.', 'приёма платежей.')}
        lead={t(
          'Fees, reserves and days to settlement in one rate. Compare up to three offers on your own month.',
          'Комиссии, резерв и дни до зачисления в одной ставке. Сравните до трёх предложений на своём месяце.',
        )}
      />
      <article className="audit">
        <div className="audit-inner">
          <div className="audit-print-head" aria-hidden="true">
            <p>VlaDDoS Network · {t('Fee audit', 'Аудит комиссий')}</p>
            <p>{new Date().toLocaleDateString(language === 'ru' ? 'ru-RU' : 'en-GB')}</p>
          </div>
          <div className="audit-console">
            <div className="audit-editor">
              <section className="audit-card" aria-labelledby="audit-month-title">
                <header className="audit-card-head">
                  <h2 id="audit-month-title">
                    <span className="audit-step">I</span>
                    {t('Your month', 'Ваш месяц')}
                  </h2>
                  <label className="audit-currency">
                    {t('Currency', 'Валюта')}
                    <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                      {currencies.map((code) => (
                        <option key={code}>{code}</option>
                      ))}
                    </select>
                  </label>
                </header>
                <p className="audit-hint">
                  {t(
                    'From one monthly statement, in one currency.',
                    'Из одной выписки за месяц, в одной валюте.',
                  )}
                </p>
                {statementInputs}
              </section>
              <section className="audit-card" aria-labelledby="audit-offers-title">
                <header className="audit-card-head">
                  <h2 id="audit-offers-title">
                    <span className="audit-step">II</span>
                    {t('Offers', 'Предложения')}
                  </h2>
                </header>
                <p className="audit-hint">
                  {t(
                    'Each offer is costed on the month above. Blank reserve and settlement fields keep today’s terms.',
                    'Каждое предложение считаем на месяце выше. Пустые поля резерва и зачисления — как сейчас.',
                  )}
                </p>
                <ol className="audit-offer-list">
                  {offerFields.map((offer, index) => {
                    const offerProblems =
                      (!blank && statement && offerReads[index]?.problems) || {};
                    return (
                      <li key={index} className="audit-offer">
                        <div className="audit-offer-head">
                          <span className="audit-offer-letter" aria-hidden="true">
                            {letters[index]}
                          </span>
                          <label className="audit-offer-name">
                            <span className="sr-only">
                              {t('Offer name', 'Название предложения')}
                            </span>
                            <input
                              value={offer.name}
                              maxLength={40}
                              autoComplete="off"
                              placeholder={t('Offer', 'Предложение') + ' ' + letters[index]}
                              onChange={(event) => setOfferField(index, 'name')(event.target.value)}
                            />
                          </label>
                          {offerFields.length > 1 && (
                            <button
                              type="button"
                              className="ink-remove"
                              aria-label={t('Remove', 'Убрать') + ' ' + offerName(index)}
                              onClick={() =>
                                setOfferFields((offers) => offers.filter((_, n) => n !== index))
                              }
                            >
                              <Sign name="close" />
                            </button>
                          )}
                        </div>
                        <div className="audit-fields">
                          <Field
                            label={t('Rate', 'Ставка')}
                            value={offer.rate}
                            onChange={setOfferField(index, 'rate')}
                            problem={offerProblems.rate}
                            placeholder={t('2.9', '2,9')}
                            unit="%"
                          />
                          <Field
                            label={t('Per payment', 'За платёж')}
                            value={offer.perPayment}
                            onChange={setOfferField(index, 'perPayment')}
                            problem={offerProblems.perPayment}
                            placeholder="0"
                            unit={currency}
                          />
                          <Field
                            label={t('Monthly fees', 'В месяц')}
                            value={offer.monthly}
                            onChange={setOfferField(index, 'monthly')}
                            problem={offerProblems.monthly}
                            placeholder="0"
                            unit={currency}
                          />
                        </div>
                        <details className="unfold audit-more" open={more}>
                          <summary>
                            <Plus />
                            {t('Refunds, disputes and cash held', 'Возвраты, споры и удержания')}
                          </summary>
                          <div className="audit-fields">
                            <Field
                              label={t('Per refund', 'За возврат')}
                              value={offer.refundFee}
                              onChange={setOfferField(index, 'refundFee')}
                              problem={offerProblems.refundFee}
                              placeholder="0"
                              unit={currency}
                            />
                            <Field
                              label={t('Per dispute', 'За спор')}
                              value={offer.disputeFee}
                              onChange={setOfferField(index, 'disputeFee')}
                              problem={offerProblems.disputeFee}
                              placeholder="0"
                              unit={currency}
                            />
                            <Field
                              label={t('Rolling reserve', 'Резерв')}
                              value={offer.reserve}
                              onChange={setOfferField(index, 'reserve')}
                              problem={offerProblems.reserve}
                              placeholder={statementFields.reserve || '0'}
                              unit="%"
                            />
                            <Field
                              label={t('Held for', 'Удержание')}
                              value={offer.reserveDays}
                              onChange={setOfferField(index, 'reserveDays')}
                              problem={offerProblems.reserveDays}
                              placeholder={statementFields.reserveDays || '0'}
                              unit={t('days', 'дн.')}
                              whole
                            />
                            <Field
                              label={t('Days to settlement', 'До зачисления')}
                              value={offer.settlementDays}
                              onChange={setOfferField(index, 'settlementDays')}
                              problem={offerProblems.settlementDays}
                              placeholder={statementFields.settlementDays || '0'}
                              unit={t('days', 'дн.')}
                              whole
                            />
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </ol>
                {offerFields.length < maxOffers && (
                  <button
                    type="button"
                    className="btn btn-quiet audit-add"
                    onClick={() => setOfferFields((offers) => [...offers, { ...emptyOffer }])}
                  >
                    <Plus />
                    {t('Add an offer', 'Добавить предложение')}
                  </button>
                )}
              </section>
              {today && (
                <a className="ink-peek" href="#audit-result">
                  <span>{blank ? t('Example', 'Пример') : t('Full rate', 'Полная ставка')}</span>
                  <strong>{formats.percent(today.allIn)}</strong>
                  <Arrow way="down" />
                </a>
              )}
            </div>

            <div className="audit-output">
              <section
                className="ink-ticket window"
                id="audit-result"
                aria-labelledby="audit-result-title"
              >
                <header>
                  <h2 id="audit-result-title">{t('Full rate', 'Полная ставка')}</h2>
                  <b>{blank ? t('Example', 'Пример') : currency}</b>
                </header>
                <div aria-live="polite">
                  {today ? (
                    <>
                      <p
                        className="audit-rate"
                        style={{ '--digits': formats.percent(today.allIn).length } as CSSProperties}
                      >
                        {formats.percent(today.allIn)}
                      </p>
                      <p className="audit-rate-note">
                        {today.capitalCost !== null && today.capitalCost > 0
                          ? t(
                              `Fees ${formats.percent(today.effective)} + cash held ${formats.percent(today.allIn - today.effective)}`,
                              `Комиссии ${formats.percent(today.effective)} + удержания ${formats.percent(today.allIn - today.effective)}`,
                            )
                          : t(
                              'Fees only. Add the cost of money to count the cash held.',
                              'Только комиссии. Добавьте стоимость денег, чтобы учесть удержания.',
                            )}
                      </p>
                      <dl
                        className="audit-stats"
                        data-long={stats.some(([, value]) => value.length > 13) ? '' : undefined}
                      >
                        {stats.map(([name, value]) => (
                          <div key={name}>
                            <dt>{name}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                      {today.disputeRatio !== null && (
                        <p
                          className="audit-threshold"
                          data-over={today.disputeRatio >= 0.015 ? '' : undefined}
                        >
                          <b>
                            {today.disputeRatio >= 0.015
                              ? t(
                                  'Disputes are at or above the 1.5% card-scheme thresholds.',
                                  'Споры — на пороге карточных схем в 1,5 % или выше.',
                                )
                              : t(
                                  'Disputes are below the 1.5% card-scheme thresholds.',
                                  'Споры ниже порогов карточных схем в 1,5 %.',
                                )}
                          </b>{' '}
                          {t(
                            'Visa VAMP counts disputes together with fraud reports: 1.5% from 1,500 cases a month; in CEMEA, which includes Africa, 2.2% from 150 cases and USD 75,000. Mastercard: 1.5% from 100 chargebacks.',
                            'Visa VAMP считает споры вместе с мошенничеством: 1,5 % от 1 500 случаев в месяц, а в регионе CEMEA с Африкой — 2,2 % от 150 случаев и 75 000 USD. Mastercard — 1,5 % от 100 чарджбэков.',
                          )}
                        </p>
                      )}
                      {ranked.length > 0 && (
                        <div className="audit-ranking">
                          <h3>{t('On your month', 'На вашем месяце')}</h3>
                          <p className="audit-mark">
                            {t('What you pay today', 'Столько вы платите сейчас')}
                          </p>
                          <ol>
                            {ranked.map((row) => {
                              const direction =
                                row.yearly > 0 ? 'saves' : row.yearly < 0 ? 'costs' : 'same';
                              const scale = Math.max(
                                today.total,
                                ...ranked.map((other) => other.audit.total),
                              );
                              return (
                                <li key={row.index} data-direction={direction}>
                                  <span className="audit-offer-label">{offerName(row.index)}</span>
                                  <strong>{formats.percent(row.audit.allIn)}</strong>
                                  <span className="audit-delta">
                                    {direction === 'same'
                                      ? t('same as today', 'как сейчас')
                                      : direction === 'saves'
                                        ? t(
                                            `saves ${formats.whole(row.yearly)} a year`,
                                            `экономия ${formats.whole(row.yearly)} в год`,
                                          )
                                        : t(
                                            `costs ${formats.whole(-row.yearly)} more a year`,
                                            `дороже на ${formats.whole(-row.yearly)} в год`,
                                          )}
                                  </span>
                                  <span className="ink-bar" aria-hidden="true">
                                    <span
                                      style={{ width: (row.audit.total / scale) * 100 + '%' }}
                                    />
                                    <span
                                      className="ink-bar-today"
                                      style={{ left: (today.total / scale) * 100 + '%' }}
                                    />
                                  </span>
                                  <small>
                                    {row.breakEven === null
                                      ? t(
                                          'Its other charges alone cost more than today.',
                                          'Одни прочие сборы дороже, чем сейчас.',
                                        )
                                      : t(
                                          `Break-even rate ${formats.percent(row.breakEven)}`,
                                          `Предельная ставка ${formats.percent(row.breakEven)}`,
                                        )}
                                  </small>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="audit-rate-note">
                      {t(
                        'Enter the volume and the fees billed for one month.',
                        'Укажите оборот и списанные комиссии за один месяц.',
                      )}
                    </p>
                  )}
                </div>
              </section>
              <div className="audit-actions">
                {blank ? (
                  <button type="button" className="btn" onClick={useExample}>
                    {t('Open the example in the fields', 'Подставить пример в поля')}
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn" onClick={download} disabled={!today}>
                      <Sign name="download" />
                      {t('Download the table', 'Скачать таблицу')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={print}
                      disabled={!today}
                    >
                      <Sign name="print" />
                      {t('Print or save as PDF', 'Печать или PDF')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={share}
                      disabled={!today}
                    >
                      <Sign name={shared === 'copied' ? 'check' : 'copy'} />
                      {shared === 'copied'
                        ? t('Link copied', 'Ссылка скопирована')
                        : shared === 'address'
                          ? t('Link is in the address bar', 'Ссылка — в адресной строке')
                          : t('Copy a private link', 'Скопировать ссылку')}
                    </button>
                  </>
                )}
                <p className="audit-privacy" role="status">
                  {t(
                    'Figures stay in your browser. A link keeps them after the # sign, which is never sent to a server.',
                    'Цифры остаются в браузере. Ссылка хранит их после знака #, он не уходит на сервер.',
                  )}
                </p>
              </div>
            </div>

            {today && (
              <section className="audit-card audit-levers" aria-labelledby="audit-levers-title">
                <h2 id="audit-levers-title">
                  <span className="audit-step">III</span>
                  {t('Raise with the provider', 'Что обсудить')}
                </h2>
                <ol>
                  {levers.map((lever) => (
                    <li key={lever.id}>{leverText(lever, formats, t, capitalValue)}</li>
                  ))}
                </ol>
              </section>
            )}
            {!blank && !!today?.disputeRatio && (
              <PartnerOffer place="fee-audit" needs={['disputes']} />
            )}
          </div>

          <section className="audit-offer-block" aria-labelledby="audit-sourcing-title">
            <i className="cord" aria-hidden="true" />
            <div className="audit-offer-block-head">
              <div>
                <h2 id="audit-sourcing-title">
                  {t('Find an', 'Подберите')} <em>{t('alternative PSP.', 'другого PSP.')}</em>
                </h2>
                <p>
                  {t(
                    'Paid research for one market. Get a shortlist with sources, eligibility checks and comparable pricing questions. We agree a fixed fee upfront.',
                    'Платный подбор для одной страны. Список провайдеров с источниками, условиями подключения и вопросами о цене. Фиксированную стоимость согласуем заранее.',
                  )}
                </p>
              </div>
              <button
                type="button"
                className="btn"
                onClick={toggleRequest}
                aria-expanded={requestOpen}
                aria-controls="fee-sourcing-request"
              >
                {requestOpen
                  ? t('Hide form', 'Свернуть форму')
                  : t('Request the shortlist price', 'Узнать стоимость подбора')}
                <Arrow way={requestOpen ? 'up' : 'down'} />
              </button>
            </div>
            <div
              className="route-quote fee-request"
              id="fee-sourcing-request"
              ref={requestPanel}
              tabIndex={-1}
              role="region"
              aria-labelledby="audit-sourcing-title"
              hidden={!requestOpen}
            >
              <p>
                {t(
                  'The request is free. Your audit travels with it only if you choose to attach it.',
                  'Запрос бесплатный. Расчёт отправится, только если вы отметите, что хотите его приложить.',
                )}
              </p>
              {request !== 'idle' && <RouteQuoteRequest costSummary={summary} />}
            </div>
          </section>

          <details className="unfold audit-method">
            <summary>
              {t('How the audit works', 'Как устроен расчёт')}
              <Plus />
            </summary>
            <ul>
              <li>
                {t(
                  'Effective rate: fees billed divided by processed volume.',
                  'Эффективная ставка: списанные комиссии, делённые на оборот.',
                )}
              </li>
              <li>
                {t(
                  'Cash held: a reserve keeps its share of each day’s volume for the hold period, so on average it holds daily volume × reserve × days; payments not yet settled add daily volume × days to settlement. A month counts as 30 days.',
                  'Удержания: резерв держит свою долю дневного оборота весь срок удержания, поэтому в среднем это дневной оборот × резерв × дни; ещё не зачисленные платежи добавляют дневной оборот × дни до зачисления. Месяц считаем за 30 дней.',
                )}
              </li>
              <li>
                {t(
                  'Full rate: fees plus the cost of the cash held at your cost of money, divided by volume.',
                  'Полная ставка: комиссии плюс стоимость удержанных денег по вашей ставке, делённые на оборот.',
                )}
              </li>
              <li>
                {t(
                  'Offers: the rate applies to the same volume; per-payment, refund and dispute fees apply to the counts in your month; then monthly fees. The break-even rate is the rate at which an offer costs what today costs.',
                  'Предложения: ставка применяется к тому же обороту, плата за платёж, возврат и спор — к числу операций вашего месяца, затем ежемесячные сборы. Предельная ставка — при ней предложение стоит столько же, сколько сейчас.',
                )}
              </li>
            </ul>
            <p>
              {t(
                'Ask each provider how it bills interchange and scheme fees, currency conversion, failed attempts and payouts, and use the same payment mix for every offer.',
                'Уточните у каждого провайдера, как он берёт межбанковские и сборы платёжных систем, конвертацию, неуспешные попытки и выплаты, и сравнивайте одинаковый набор платежей.',
              )}
            </p>
            <ul className="audit-sources">
              <li>
                <a href="https://docs.stripe.com/reports/all-fees">
                  Stripe · {t('Fees report', 'Отчёт о комиссиях')}
                </a>
              </li>
              <li>
                <a href="https://www.adyen.com/pricing">
                  Adyen · {t('Fee components', 'Из чего складывается тариф')}
                </a>
              </li>
              <li>
                <a href="https://corporate.visa.com/content/dam/VCOM/corporate/visa-perspectives/security-and-trust/documents/visa-acquirer-monitoring-program-fact-sheet-2025.pdf">
                  Visa · {t('VAMP thresholds', 'Пороги VAMP')}
                </a>
              </li>
              <li>
                <a href="https://docs.stripe.com/disputes/monitoring-programs">
                  Stripe · {t('Card monitoring programs', 'Программы мониторинга карт')}
                </a>
              </li>
            </ul>
          </details>
        </div>
      </article>
      <div className="pg-band">
        <NextSteps
          steps={[
            {
              to: paymentRfpPath,
              title: t('Score the providers', 'Оценить провайдеров'),
              text: t(
                'The lowest price is one criterion of seven.',
                'Низкая цена — только один критерий из семи.',
              ),
            },
            {
              to: providerFitLink(),
              title: t('Check who takes you', 'Проверить, кто подключит'),
              text: t(
                'Your company and account against what providers publish.',
                'Ваше юрлицо и счёт против условий провайдеров.',
              ),
            },
            {
              to: paymentRouteLink(),
              title: t('Plan a new market', 'Выйти на новый рынок'),
              text: t(
                'What to confirm before the first payment.',
                'Что подтвердить до первого платежа.',
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
