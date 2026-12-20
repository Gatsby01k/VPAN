import { useEffect, useMemo, useRef, useState } from 'react';
import { PageCover } from '../edition/PageCover';
import { useLocation } from 'react-router-dom';
import { NLink } from '../components/NetworkLayout';
import { RouteQuoteRequest } from '../components/RouteQuoteRequest';
import { useLocale } from '../locale';
import { countries } from '../network';
import { comparePaymentCost, paymentCostBaseline } from '../paymentCost';
import { paymentRfpPath } from '../paymentRfp';
import { paymentRouteLink } from '../paymentRoute';

const currencies = [
  ...new Set(['USD', 'EUR', 'GBP', ...countries.map((market) => market.currency)]),
].sort();
const emptyQuote = { rate: '', perPayment: '', billedPayments: '', monthly: '' };
const exampleQuote = { rate: '2.8', perPayment: '1', billedPayments: '800', monthly: '100' };
type View = 'statement' | 'quote' | 'example';

/* A calculation can travel as a link. Its figures sit in the fragment, which browsers never
   send to a server, so no access log or analytics tool ever sees a merchant's volumes. */
const sharedAmount = /^[\d .,'\u00a0\u202f]{1,36}$/;
function readSharedCalculation(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const take = (key: string) => {
    const value = params.get(key)?.trim() ?? '';
    return sharedAmount.test(value) ? value : '';
  };
  const code = params.get('currency')?.trim().toUpperCase() ?? '';
  return {
    currency: currencies.includes(code) ? code : '',
    volume: take('volume'),
    fees: take('fees'),
    rate: take('rate'),
  };
}
type Baseline = NonNullable<ReturnType<typeof paymentCostBaseline>>;
type Comparison = ReturnType<typeof comparePaymentCost>;
type Formatter = (amount: number) => string;

function ComparisonResult({
  baseline,
  comparison,
  money,
  percent,
}: {
  baseline: Baseline;
  comparison: Comparison;
  money: Formatter;
  percent: Formatter;
}) {
  const { t } = useLocale();
  if (!comparison)
    return (
      <p className="fee-result-note">
        {t(
          'Check the quote fields. A fee per payment needs a whole number of billed payments.',
          'Проверьте поля тарифа. Для комиссии за операцию укажите целое число платных операций.',
        )}
      </p>
    );

  const { projected, difference, ceiling } = comparison;
  const chartMaximum = Math.max(baseline.fees, projected ?? 0, 1);
  return (
    <div className="fee-comparison-results">
      {projected !== null && difference !== null ? (
        <>
          <div
            className="fee-delta"
            data-direction={difference < 0 ? 'higher' : difference > 0 ? 'lower' : 'same'}
          >
            <p>
              {difference > 0
                ? t('Estimated monthly savings', 'Экономия по тарифу в месяц')
                : difference < 0
                  ? t('Estimated extra cost per month', 'Доплата по тарифу в месяц')
                  : t('Same estimated monthly cost', 'Расходы в месяц совпадают')}
            </p>
            <p className="fee-figure">{money(Math.abs(difference))}</p>
          </div>
          <dl className="fee-cost-chart">
            {[
              {
                id: 'current',
                name: t('Current monthly fees', 'Комиссии сейчас'),
                cost: baseline.fees,
              },
              { id: 'quote', name: t('New monthly estimate', 'По новому тарифу'), cost: projected },
            ].map(({ id, name, cost }) => (
              <div key={id}>
                <dt>{name}</dt>
                <dd>
                  <strong>{money(cost)}</strong>
                  <span className="fee-bar" aria-hidden="true" data-quote={id === 'quote'}>
                    <span style={{ width: (cost / chartMaximum) * 100 + '%' }} />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="fee-result-note">
          {t(
            'Enter the quoted percentage to see the monthly difference.',
            'Введите процент из предложения, чтобы увидеть разницу за месяц.',
          )}
        </p>
      )}
      <dl className="fee-ceiling">
        <dt>{t('Break-even percentage', 'Предельная ставка')}</dt>
        <dd>
          {ceiling === null
            ? t(
                'Fixed fees alone are higher than today’s total.',
                'Одни фиксированные сборы уже выше текущих комиссий.',
              )
            : percent(ceiling)}
        </dd>
      </dl>
      {ceiling !== null && (
        <p className="fee-result-note">
          {t(
            'At this percentage, the new tariff costs about the same with the fixed fees entered.',
            'При этой ставке и указанных сборах расходы будут примерно равны текущим.',
          )}
        </p>
      )}
    </div>
  );
}

export function PaymentFeeCheck() {
  const { language, t } = useLocale();
  const [currency, setCurrency] = useState('USD');
  const [volume, setVolume] = useState('');
  const [fees, setFees] = useState('');
  const [quote, setQuote] = useState(emptyQuote);
  const [view, setView] = useState<View>('statement');
  const [showFixedFees, setShowFixedFees] = useState(false);
  const [request, setRequest] = useState<'idle' | 'open' | 'collapsed'>('idle');
  const [shared, setShared] = useState<'idle' | 'copied' | 'address'>('idle');
  const { hash } = useLocation();
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const requestPanel = useRef<HTMLDivElement>(null);
  const requestOpen = request === 'open';

  const { digits, money, percent } = useMemo(() => {
    const locale = language === 'ru' ? 'ru-RU' : 'en-GB';
    const currencyFormat = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
    });
    const digits = currencyFormat.resolvedOptions().maximumFractionDigits ?? 2;
    return {
      digits,
      money: (minor: number) => currencyFormat.format(minor / 10 ** digits),
      percent: new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 3 }).format,
    };
  }, [currency, language]);
  const baseline = paymentCostBaseline(volume, fees, digits);
  const example = paymentCostBaseline('100000', '3800', digits)!;
  const comparison = baseline && comparePaymentCost(baseline, quote, digits);
  const hasQuote = Object.values(quote).some((value) => value.trim());
  const showingPreview = !volume && !fees;
  const preview = showingPreview ? example : baseline;
  const comparing = view === 'example' || (view === 'quote' && baseline !== null);
  const shownBaseline = view === 'example' ? example : baseline;
  const shownComparison =
    view === 'example' ? comparePaymentCost(example, exampleQuote, digits) : comparison;
  const extraFields = [
    ['perPayment', t('Fee per billed payment', 'Комиссия за операцию')],
    ['billedPayments', t('Billed payments per month', 'Платных операций за месяц')],
    ['monthly', t('Other monthly fees', 'Прочие комиссии за месяц')],
  ] as const;

  const costSummary = baseline
    ? [
        t('Monthly processed volume', 'Оборот за месяц') + ' · ' + money(baseline.volume),
        t('Current monthly fees', 'Текущие комиссии за месяц') + ' · ' + money(baseline.fees),
        t('Current effective rate', 'Текущая эффективная ставка') +
          ' · ' +
          percent(baseline.effectiveRate),
        comparison && comparison.projected !== null
          ? t('Entered quote per month', 'Оценка по новому тарифу за месяц') +
            ' · ' +
            money(comparison.projected)
          : '',
        hasQuote && comparison && comparison.ceiling !== null
          ? t(
              'Break-even percentage with entered fixed fees',
              'Предельная ставка с учётом введённых фиксированных комиссий',
            ) +
            ' · ' +
            percent(comparison.ceiling)
          : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';
  const download =
    costSummary &&
    [
      t('Private payment fee comparison', 'Расчёт комиссий для внутреннего использования'),
      '',
      costSummary,
      '',
      t(
        'Ask each provider for a monthly quote on the same volume, payment mix and currency. Confirm the fees billed on refunds, payouts, failed attempts and currency conversion.',
        'Запросите расчёт на одинаковый оборот, набор способов оплаты и валюту. Уточните комиссии за возвраты, выплаты, неуспешные попытки и конвертацию.',
      ),
    ].join('\n');

  // Read a shared calculation after hydration, so the prerendered page stays identical.
  useEffect(() => {
    const link = readSharedCalculation(hash);
    if (!link.volume || !link.fees) return;
    if (link.currency) setCurrency(link.currency);
    setVolume(link.volume);
    setFees(link.fees);
    if (link.rate) {
      setQuote({ ...emptyQuote, rate: link.rate });
      setView('quote');
    }
  }, [hash]);
  useEffect(() => setShared('idle'), [volume, fees, currency, quote.rate]);

  const shareCalculation = async () => {
    const params = new URLSearchParams({ currency, volume: volume.trim(), fees: fees.trim() });
    if (quote.rate.trim()) params.set('rate', quote.rate.trim());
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

  const showView = (next: View) => {
    setView(next);
    requestAnimationFrame(() => {
      editorHeading.current?.focus({ preventScroll: true });
      editorHeading.current?.scrollIntoView({ block: 'nearest' });
    });
  };
  const toggleRequest = () => {
    setRequest(requestOpen ? 'collapsed' : 'open');
    if (!requestOpen)
      requestAnimationFrame(() => {
        requestPanel.current?.focus({ preventScroll: true });
        requestPanel.current?.scrollIntoView({ block: 'start' });
      });
  };

  return (
    <>
      <PageCover
        art="fees"
        folio={t('Instrument · Fee check', 'Инструмент · Проверка комиссий')}
        title={t('Check your', 'Проверьте')}
        accent={t('PSP fees.', 'комиссии PSP.')}
        lead={t(
          'Use two totals from your statement. See your effective rate and what a new quote needs to beat.',
          'Укажите две суммы из выписки, чтобы узнать свою ставку и сравнить её с новым тарифом.',
        )}
      />
      <article className="fee-page">
        <div className="wrap fee-inner">
          <div className="fee-console">
            <section className="fee-editor" aria-labelledby="fee-editor-title">
              {comparing && (
                <button type="button" className="fee-back" onClick={() => showView('statement')}>
                  <span aria-hidden="true">←</span>{' '}
                  {view === 'example'
                    ? t('Enter my statement', 'Ввести свои данные')
                    : t('Edit statement', 'Изменить выписку')}
                </button>
              )}
              <div className="fee-editor-head">
                <h2 id="fee-editor-title" ref={editorHeading} tabIndex={-1}>
                  {view === 'example'
                    ? t('Worked example', 'Пример сравнения')
                    : comparing
                      ? t('New PSP quote', 'Новый тариф PSP')
                      : t('Monthly statement', 'Выписка за месяц')}
                </h2>
                {!comparing && (
                  <label className="fee-currency">
                    {t('Currency', 'Валюта')}
                    <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
                      {currencies.map((code) => (
                        <option key={code}>{code}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {!comparing ? (
                <>
                  <div className="fee-statement-fields">
                    <label>
                      {t('Processed volume', 'Оборот по платежам')}
                      <input
                        autoComplete="off"
                        inputMode="decimal"
                        maxLength={36}
                        value={volume}
                        placeholder="100 000"
                        onChange={(event) => setVolume(event.target.value)}
                      />
                    </label>
                    <label>
                      {t('Total payment fees', 'Все комиссии за платежи')}
                      <input
                        autoComplete="off"
                        inputMode="decimal"
                        maxLength={36}
                        value={fees}
                        placeholder="3 800"
                        onChange={(event) => setFees(event.target.value)}
                      />
                    </label>
                  </div>
                  <p className="fee-hint">
                    {t(
                      'Use the same month and currency for both totals.',
                      'Обе суммы за один месяц и в одной валюте.',
                    )}
                  </p>
                </>
              ) : view === 'example' ? (
                <dl className="fee-example">
                  <div>
                    <dt>{t('Monthly volume', 'Оборот за месяц')}</dt>
                    <dd>{money(example.volume)}</dd>
                  </div>
                  <div>
                    <dt>{t('Current fees', 'Текущие комиссии')}</dt>
                    <dd>{money(example.fees)}</dd>
                  </div>
                  <div>
                    <dt>{t('Quoted percentage', 'Ставка по тарифу')}</dt>
                    <dd>{percent(0.028)}</dd>
                  </div>
                  <div>
                    <dt>{t('Fixed fees in the quote', 'Фиксированные сборы')}</dt>
                    <dd>{money(shownComparison?.fixed ?? 0)}</dd>
                  </div>
                </dl>
              ) : (
                baseline && (
                  <>
                    <p className="fee-hint">
                      {t('Using your monthly volume of', 'Расчёт при вашем обороте')}{' '}
                      <strong>{money(baseline.volume)}</strong>
                    </p>
                    <label className="fee-quoted-rate">
                      {t('Quoted percentage (%)', 'Ставка по тарифу (%)')}
                      <input
                        value={quote.rate}
                        autoComplete="off"
                        inputMode="decimal"
                        maxLength={36}
                        placeholder={t('e.g. 2.8', 'например, 2,8')}
                        onChange={(event) => setQuote({ ...quote, rate: event.target.value })}
                      />
                    </label>
                    <details
                      className="fee-extras"
                      open={showFixedFees}
                      onToggle={(event) => setShowFixedFees(event.currentTarget.open)}
                    >
                      <summary>
                        {t('Fixed fees', 'Фиксированные сборы')}
                        {comparison && comparison.fixed > 0 && (
                          <strong>{money(comparison.fixed)}</strong>
                        )}
                      </summary>
                      <div className="fee-extra-fields">
                        {extraFields.map(([key, name]) => (
                          <label key={key}>
                            {name}
                            <input
                              value={quote[key]}
                              autoComplete="off"
                              inputMode={key === 'billedPayments' ? 'numeric' : 'decimal'}
                              maxLength={36}
                              placeholder="0"
                              onChange={(event) =>
                                setQuote({ ...quote, [key]: event.target.value })
                              }
                            />
                          </label>
                        ))}
                      </div>
                      <p className="fee-hint">
                        {t(
                          'Count every attempt the new PSP bills, including failed payments if charged.',
                          'Считайте все попытки, за которые новый PSP берёт плату, включая неуспешные.',
                        )}
                      </p>
                    </details>
                  </>
                )
              )}
            </section>

            <section className="fee-result" aria-labelledby="fee-result-title">
              <div className="fee-result-top" aria-live="polite">
                <h2 id="fee-result-title">
                  {comparing
                    ? t('Tariff comparison', 'Сравнение тарифов')
                    : showingPreview
                      ? t('Effective rate example', 'Пример эффективной ставки')
                      : t('Effective fee rate', 'Эффективная ставка')}
                </h2>
                {comparing && shownBaseline ? (
                  <ComparisonResult
                    baseline={shownBaseline}
                    comparison={shownComparison}
                    money={money}
                    percent={percent}
                  />
                ) : (
                  <div className="fee-rate-result">
                    <p className="fee-rate fee-figure">
                      {preview ? percent(preview.effectiveRate) : '—'}
                    </p>
                    {preview ? (
                      <>
                        <p>
                          {t(
                            money(preview.fees) +
                              ' in fees on ' +
                              money(preview.volume) +
                              ' processed',
                            money(preview.fees) + ' комиссий при обороте ' + money(preview.volume),
                          )}
                        </p>
                        {baseline && (
                          <p className="fee-lever">
                            {t(
                              '0.1 percentage points = ' + money(preview.tenthPoint) + ' per month',
                              '0,1 п. п. = ' + money(preview.tenthPoint) + ' в месяц',
                            )}
                          </p>
                        )}
                      </>
                    ) : (
                      <p>
                        {volume.trim() && fees.trim()
                          ? t(
                              'Enter a positive volume and a fee total of zero or more.',
                              'Укажите оборот больше нуля и неотрицательную сумму комиссий.',
                            )
                          : t(
                              'Your rate appears once both amounts are entered.',
                              'Ставка появится, когда вы введёте обе суммы.',
                            )}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="fee-result-actions">
                {!comparing && (
                  <button
                    type="button"
                    className="btn btn-quiet fee-next"
                    onClick={() => showView(baseline ? 'quote' : 'example')}
                  >
                    {baseline
                      ? t('Compare a new PSP offer', 'Сравнить новый тариф PSP')
                      : t('See a comparison example', 'Посмотреть пример сравнения')}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
                {download && view !== 'example' && (
                  <a
                    className="fee-save"
                    href={'data:text/plain;charset=utf-8,' + encodeURIComponent(download)}
                    download={'vladdos-psp-fees-' + language + '.txt'}
                  >
                    {t('Download my calculation', 'Скачать мой расчёт')}
                  </a>
                )}
                {baseline && view !== 'example' && (
                  <button type="button" className="fee-save fee-share" onClick={shareCalculation}>
                    {shared === 'copied'
                      ? t('Link copied', 'Ссылка скопирована')
                      : shared === 'address'
                        ? t('Link is in the address bar', 'Ссылка — в адресной строке')
                        : t('Copy a private link', 'Скопировать ссылку на расчёт')}
                  </button>
                )}
                <p className="fee-share-note" role="status">
                  {shared !== 'idle'
                    ? t(
                        'The figures stay in the link itself and are never sent to our server.',
                        'Цифры хранятся только в самой ссылке и не отправляются на наш сервер.',
                      )
                    : ''}
                </p>
              </div>
            </section>
          </div>

          <section className="fee-offer" aria-labelledby="fee-offer-title">
            <div className="fee-offer-head">
              <div>
                <h2 id="fee-offer-title">
                  {t('Find an alternative PSP', 'Подберите альтернативу PSP')}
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
                className="btn route-primary"
                onClick={toggleRequest}
                aria-expanded={requestOpen}
                aria-controls="fee-sourcing-request"
              >
                {requestOpen
                  ? t('Hide form', 'Свернуть форму')
                  : t('Request the shortlist price', 'Узнать стоимость подбора')}
              </button>
            </div>
            <div
              className="route-quote fee-request"
              id="fee-sourcing-request"
              ref={requestPanel}
              tabIndex={-1}
              role="region"
              aria-labelledby="fee-offer-title"
              hidden={!requestOpen}
            >
              <p>
                {t(
                  'The request is free. Share your calculation only if you choose to attach it.',
                  'Запрос бесплатный. Расчёт отправится только если вы отметите, что хотите его приложить.',
                )}
              </p>
              {request !== 'idle' && <RouteQuoteRequest costSummary={costSummary} />}
            </div>
          </section>

          <details className="fee-method">
            <summary>{t('How the comparison works', 'Как устроен расчёт')}</summary>
            <p>
              {t(
                'The effective rate is total fees divided by processed volume. The comparison applies the entered percentage to the same volume, then adds per-payment and monthly charges. Use the same payment mix and check how each PSP bills interchange, currency conversion, refunds and payouts.',
                'Эффективная ставка — это сумма комиссий, делённая на оборот. Калькулятор применяет новый процент к тому же обороту и добавляет плату за операции и регулярные комиссии. Сравнивайте одинаковый набор платежей и уточняйте стоимость межбанковских сборов, конвертации, возвратов и выплат.',
              )}
            </p>
            <ul>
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
            </ul>
          </details>
          <nav className="fee-related" aria-label={t('Payment tools', 'Инструменты для платежей')}>
            <NLink to={paymentRfpPath}>
              {t('Compare provider terms', 'Сравнить условия провайдеров')}
            </NLink>
            <NLink to={paymentRouteLink()}>
              {t('Plan a new payment market', 'Спланировать выход на новый рынок')}
            </NLink>
          </nav>
        </div>
      </article>
    </>
  );
}
