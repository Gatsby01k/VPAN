import { useState, type CSSProperties } from 'react';
import {
  ArrowUpRight,
  Check,
  Download,
  LockKeyhole,
  LockKeyholeOpen,
  RotateCcw,
  Printer,
} from 'lucide-react';
import { useLocale } from '../locale';
import { NLink } from '../components/NetworkLayout';
import { Engraving } from '../components/CounterpartArt';
import {
  cleared,
  conditions,
  currencies,
  horizon,
  initialHorizon,
  initialTerms,
  statement,
} from '../deal';
import { plain } from '../wording';
import './deal.css';

function Dial({
  gross,
  partner,
  subPartner,
}: {
  gross: number;
  partner: number;
  subPartner: number;
}) {
  const first = gross ? (100 * partner) / gross : 0;
  const second = gross ? (100 * subPartner) / gross : 0;
  return (
    <svg className="deal-dial" viewBox="0 0 200 200" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="dial-brass" x1="0" x2=".8" y2="1">
          <stop stopColor="#906038" />
          <stop offset=".33" stopColor="#ffdfa0" />
          <stop offset=".62" stopColor="#ae7532" />
          <stop offset="1" stopColor="#ffdfa0" />
        </linearGradient>
      </defs>
      <g stroke="url(#dial-brass)">
        <circle cx="100" cy="100" r="98.5" />
        <circle
          cx="100"
          cy="100"
          r="93"
          strokeWidth="5"
          pathLength="200"
          strokeDasharray=".32 1.68"
        />
        <circle cx="100" cy="100" r="86.5" />
        <circle cx="100" cy="100" r="63" />
        {Array.from({ length: 20 }, (_, i) => (
          <ellipse
            key={i}
            cx="100"
            cy="100"
            rx="57"
            ry="35"
            transform={'rotate(' + i * 9 + ' 100 100)'}
            strokeWidth=".6"
          />
        ))}
        <circle cx="100" cy="100" r="31" fill="#201611" />
        <path d="M84 85h13m7 0h12M88 85l13 31 11-31m-20 0 10.8 26" strokeWidth="2.2" />
      </g>
      <g transform="rotate(-90 100 100)" strokeWidth="16">
        <circle cx="100" cy="100" r="75" stroke={gross ? 'var(--slice-house)' : '#614d3c'} />
        <circle
          cx="100"
          cy="100"
          r="75"
          stroke="var(--slice-sub)"
          pathLength="100"
          strokeDasharray={first + second + ' 100'}
        />
        <circle
          cx="100"
          cy="100"
          r="75"
          stroke="var(--slice-main)"
          pathLength="100"
          strokeDasharray={first + ' 100'}
        />
        <circle
          cx="100"
          cy="100"
          r="75"
          pathLength="100"
          stroke="#140e09"
          strokeDasharray=".14 .86"
          opacity=".46"
        />
      </g>
    </svg>
  );
}

// Only the simulated statement belongs in the printout. The private draft stays off paper.
function printStatement() {
  document.body.dataset.printDeal = '';
  window.addEventListener(
    'afterprint',
    () => {
      delete document.body.dataset.printDeal;
    },
    { once: true },
  );
  window.print();
}

export function DealSimulator({ addDraft }: { addDraft: (line: string) => boolean }) {
  const { t, language } = useLocale();
  const [terms, setTerms] = useState(initialTerms);
  const [gates, setGates] = useState(cleared);
  const [failed, setFailed] = useState(false);
  const [plan, setPlan] = useState(initialHorizon);
  const reset = () => {
    setTerms(initialTerms);
    setGates(cleared);
    setPlan(initialHorizon);
    setFailed(false);
  };
  const update = (name: keyof typeof terms, value: string) => {
    setFailed(false);
    setTerms((prev) => ({ ...prev, [name]: value }));
  };
  const labels = {
    affiliate: t('Affiliate', 'Аффилиат'),
    subPartner: t('Sub-partner', 'Субпартнёр'),
    collected: t('Fee collected', 'Комиссия получена'),
    activated: t('Deal activated', 'Сделка активирована'),
    accepted: t('Referral confirmed', 'Авторство подтверждено'),
    holdElapsed: t('Hold expired', 'Срок удержания истёк'),
  };
  const money = new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const value = (minor?: number) => (minor === undefined ? '—' : money.format(minor / 100));
  const outcome = statement(terms, gates);
  const result = 'error' in outcome ? null : outcome;
  const projection = horizon(terms, plan);
  const projected = 'error' in projection ? null : projection;
  const peak = projected
    ? Math.max(...projected.rows.map((row) => row.partner + row.subPartner), 1)
    : 1;
  const termLabel = projected
    ? t(`${projected.rows.length} months`, `${projected.rows.length} мес.`)
    : '';
  const errors = {
    amount: t(
      'Enter a positive fee with up to nine digits and two decimals, without grouping.',
      'Введите комиссию больше нуля, до 9 цифр и 2 знаков после запятой, без пробелов.',
    ),
    rate: t(
      'Use shares from 0 to 100%, with up to two decimal places.',
      'Укажите доли от 0 до 100%, до двух знаков после запятой.',
    ),
    cap: t(
      'Both shares come from one fee. Their sum cannot exceed 100%.',
      'Обе доли считаются от одной комиссии. В сумме они не могут превышать 100%.',
    ),
  };
  const blocked = result?.blocked.map((k) => labels[k]).join(' · ');
  const rows = [
    [labels.affiliate, result?.partner, 'main'],
    [labels.subPartner, result?.subPartner, 'sub'],
    [t('Network', 'Сеть'), result?.network, 'house'],
  ] as const;
  const grossLabel = t('Gross VlaDDoS fee', 'Комиссия VlaDDoS до распределения');
  const eligibleLabel = t('Payable to partners', 'К выплате партнёрам');
  const heldLabel = t('On hold', 'Удержано');
  const note = t(
    'Example only. A signed agreement sets the actual shares. Each share rounds down to two decimal places.',
    'Пример расчёта. Доли фиксируются в договоре и округляются вниз до сотых долей валюты.',
  );
  const summary = [
    'VlaDDoS Network  /  ' + t('Referral simulation', 'Модель реферальной сделки'),
    note,
    '',
    [grossLabel, terms.currency, value(result?.gross)].join('  '),
    ...rows.map(([name, amount], i) =>
      [name, [terms.affiliate + '%', terms.subPartner + '%', ''][i], value(amount)].join('  '),
    ),
    '',
    ...conditions.map((key) => (gates[key] ? '[x] ' : '[ ] ') + labels[key]),
    '',
    eligibleLabel + '  ' + value(result?.payable),
    heldLabel + '  ' + value(result?.held),
    ...(projected
      ? [
          '',
          t('If the fee recurs', 'Если комиссия повторяется') +
            ': ' +
            termLabel +
            ', ' +
            t('growth ', 'рост ') +
            plan.growth +
            t('% a month', '% в месяц'),
          [labels.affiliate, terms.currency, value(projected.partner)].join('  '),
          [labels.subPartner, terms.currency, value(projected.subPartner)].join('  '),
        ]
      : []),
  ].join('\n');
  const question = t(
    'I would like to discuss a merchant referral partnership. My example assumes a gross VlaDDoS fee of ' +
      terms.currency +
      ' ' +
      value(result?.gross) +
      ', with ' +
      terms.affiliate +
      '% for the affiliate and ' +
      terms.subPartner +
      '% for the sub-partner. How would we document attribution and the waiting period for commission?' +
      (projected
        ? ' If the fee recurs for ' +
          termLabel +
          ', the affiliate share comes to ' +
          terms.currency +
          ' ' +
          value(projected.partner) +
          '.'
        : ''),
    'Хочу обсудить реферальное партнёрство. Пример расчёта при комиссии VlaDDoS ' +
      value(result?.gross) +
      ' ' +
      terms.currency +
      ' до распределения — ' +
      terms.affiliate +
      '% аффилиату и ' +
      terms.subPartner +
      '% субпартнёру. Как закрепить клиента и согласовать срок удержания?' +
      (projected
        ? ' Если комиссия повторяется ' +
          termLabel +
          ', доля аффилиата составит ' +
          value(projected.partner) +
          ' ' +
          terms.currency +
          '.'
        : ''),
  );
  return (
    <section className="deal" id="deal" aria-labelledby="deal-title">
      <div className="deal-controls">
        <p className="world-label">{t('Deal simulator', 'Расчёт сделки')}</p>
        <h2 id="deal-title">
          {t('Follow the ', 'Как делится ')}
          <em>{t('fee.', 'комиссия?')}</em>
        </h2>
        <p className="deal-lead">
          {t(
            'Split one referral fee between partners. Shares apply to the network’s fee only. Merchant turnover stays out of the calculation.',
            'Распределите комиссию сети между партнёрами. Оборот мерчанта в расчёт не входит.',
          )}
        </p>
        <div className="deal-gross">
          <label htmlFor="deal-gross">{grossLabel}</label>
          <div>
            <select
              aria-label={t('Fee currency', 'Валюта комиссии')}
              value={terms.currency}
              onChange={(e) => update('currency', e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              id="deal-gross"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={terms.gross}
              onChange={(e) => update('gross', e.target.value)}
              aria-invalid={outcome.error === 'amount'}
            />
          </div>
        </div>
        {(['affiliate', 'subPartner'] as const).map((k) => {
          const rate = Number(terms[k].replace(',', '.'));
          const slider = Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : 0;
          return (
            <div className="deal-rate" key={k}>
              <label htmlFor={'rate-' + k}>{labels[k]}</label>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(slider)}
                aria-label={labels[k] + t(' share slider', ' — ползунок доли')}
                aria-valuetext={slider + '%'}
                onChange={(e) => update(k, e.target.value)}
                style={{ backgroundSize: slider + '% 4px' }}
              />
              <div>
                <input
                  id={'rate-' + k}
                  aria-label={labels[k] + t(' share, %', ' — доля, %')}
                  inputMode="decimal"
                  autoComplete="off"
                  value={terms[k]}
                  onChange={(e) => update(k, e.target.value)}
                  aria-invalid={outcome.error === 'rate' || outcome.error === 'cap'}
                />
                %
              </div>
            </div>
          );
        })}
        {outcome.error && (
          <p className="deal-warning" role="alert">
            {errors[outcome.error]}
          </p>
        )}
        <fieldset className="deal-gates">
          <legend>{t('Payout conditions', 'Условия выплаты')}</legend>
          {conditions.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={gates[key]}
                onChange={(e) => setGates({ ...gates, [key]: e.target.checked })}
              />
              <span>
                <Check size={15} strokeWidth={3} aria-hidden="true" />
              </span>
              {labels[key]}
            </label>
          ))}
        </fieldset>
        <div className="deal-mobile-value" aria-hidden="true">
          <span>{eligibleLabel}</span>
          <strong>
            {terms.currency} {value(result?.payable)}
          </strong>
        </div>
        <button type="button" className="deal-reset" onClick={reset}>
          <RotateCcw size={14} />
          {t('Reset example', 'Сбросить пример')}
        </button>
      </div>
      <div className="deal-output">
        <div className="deal-print-heading">
          <h2>{t('Referral fee simulation', 'Пример расчёта комиссии')}</h2>
          <p>
            {grossLabel} · {terms.currency} {value(result?.gross)}
          </p>
          <p>
            {labels.affiliate} · {terms.affiliate}% &nbsp; / &nbsp; {labels.subPartner} ·{' '}
            {terms.subPartner}%
          </p>
        </div>
        <div className="deal-ticket">
          <Engraving className="deal-etch" />
          <div className="deal-heading">
            <span>
              VlaDDoS <i>Network</i>
            </span>
            <b>
              {t('Simulation', 'Модель')} · {terms.currency}
            </b>
          </div>
          <div className="deal-split">
            <Dial
              gross={result?.gross ?? 0}
              partner={result?.partner ?? 0}
              subPartner={result?.subPartner ?? 0}
            />
            <dl
              style={
                {
                  '--digits': Math.max(...rows.map(([, amount]) => value(amount).length)),
                } as CSSProperties
              }
            >
              {rows.map(([name, amount, color]) => (
                <div key={color}>
                  <dt>
                    <i style={{ background: 'var(--slice-' + color + ')' }} />
                    {name}
                  </dt>
                  <dd>{value(amount)}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="deal-total" role="status" aria-atomic="true">
            <div>
              <span>{eligibleLabel}</span>
              <strong>{value(result?.payable)}</strong>
            </div>
            <div>
              <span>{heldLabel}</span>
              <strong>{value(result?.held)}</strong>
            </div>
            <p>
              {result &&
                (blocked ? (
                  <>
                    <LockKeyhole size={15} />
                    {t('Missing conditions — ', 'Не выполнены условия — ')}
                    {blocked}
                  </>
                ) : (
                  <>
                    <LockKeyholeOpen size={15} />
                    {t(
                      'All four conditions met. No funds move in this simulation.',
                      'Все условия выполнены. Симулятор не переводит деньги.',
                    )}
                  </>
                ))}
            </p>
          </div>
        </div>
        <div className="deal-actions">
          <button
            type="button"
            className="btn"
            disabled={!result}
            onClick={() => setFailed(!addDraft(question))}
          >
            {t('Add terms to draft', 'Добавить условия в черновик')} <ArrowUpRight size={18} />
          </button>
          {result && (
            <a
              href={'data:text/plain;charset=utf-8,' + encodeURIComponent(plain(summary))}
              download={'vladdos-example-' + language + '.txt'}
            >
              <Download size={16} />
              {t('Save breakdown', 'Скачать расчёт')}
            </a>
          )}
          {result && (
            <button type="button" className="deal-print" onClick={printStatement}>
              <Printer size={16} aria-hidden="true" />
              {t('Print', 'Печать')}
            </button>
          )}
        </div>
        {failed && (
          <p role="alert" className="deal-warning">
            {t(
              'Could not add terms. Check your message length or try again after sending.',
              'Не удалось добавить условия. Проверьте длину сообщения или дождитесь отправки.',
            )}
          </p>
        )}
        <p className="deal-print-heading">www.vladdos.com · hello@vladdos.com</p>
        <p className="deal-note">
          {note} <NLink to="/network#commercial-model">{t('Full terms', 'Условия работы')}</NLink>
        </p>
      </div>
      <div className="deal-horizon" role="group" aria-labelledby="deal-horizon-title">
        <div className="deal-horizon-head">
          <h3 id="deal-horizon-title">
            {t('If the fee ', 'Если комиссия ')}
            <em>{t('recurs.', 'повторяется.')}</em>
          </h3>
          <p>
            {t(
              'A revenue share pays each month for the term agreed in writing. Set the term and how the fee grows.',
              'Revenue share платится каждый месяц в течение срока из договора. Задайте срок и рост комиссии.',
            )}
          </p>
          <div className="deal-horizon-fields">
            <label>
              {t('Term, months', 'Срок, мес.')}
              <input
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                value={plan.months}
                aria-invalid={projection.error === 'months' || undefined}
                onChange={(e) => setPlan((current) => ({ ...current, months: e.target.value }))}
              />
            </label>
            <label>
              {t('Growth a month, %', 'Рост в месяц, %')}
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={5}
                value={plan.growth}
                aria-invalid={projection.error === 'growth' || undefined}
                onChange={(e) => setPlan((current) => ({ ...current, growth: e.target.value }))}
              />
            </label>
          </div>
          {projection.error === 'months' && (
            <p className="deal-warning" role="alert">
              {t('Use a term from 1 to 36 months.', 'Укажите срок от 1 до 36 месяцев.')}
            </p>
          )}
          {projection.error === 'growth' && (
            <p className="deal-warning" role="alert">
              {t(
                'Use growth from −20 to 50% a month, with one decimal at most.',
                'Укажите рост от −20 до 50% в месяц, не больше одного знака после запятой.',
              )}
            </p>
          )}
        </div>
        <figure className="deal-horizon-chart">
          <ol className="deal-bars" aria-hidden="true">
            {projected?.rows.map((row) => (
              <li key={row.month}>
                <span
                  className="deal-bar-sub"
                  style={{ height: (row.subPartner / peak) * 100 + '%' }}
                />
                <span
                  className="deal-bar-main"
                  style={{ height: (row.partner / peak) * 100 + '%' }}
                />
              </li>
            ))}
          </ol>
          <figcaption aria-live="polite">
            {projected ? (
              <>
                <span>
                  {labels.affiliate} · {termLabel}
                </span>
                <strong>
                  {terms.currency} {value(projected.partner)}
                </strong>
                <span>
                  {labels.subPartner} · {terms.currency} {value(projected.subPartner)}
                </span>
              </>
            ) : (
              <span>{t('Check the terms above.', 'Проверьте условия выше.')}</span>
            )}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
