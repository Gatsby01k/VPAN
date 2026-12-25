import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation } from 'react-router-dom';
import { Arrow, Plus, Sign } from '../components/Ink';
import marketContext from '../../shared/market-context.json';
import { NLink } from '../components/NetworkLayout';
import { NextSteps } from '../edition/NextSteps';
import { useLocale } from '../locale';
import { countries, label, paymentCostPath, paymentMethodLabel, providerFitLink } from '../network';
import {
  emptyProvider,
  emptyScorecard,
  evidenceStates,
  maxProviders,
  rankProviders,
  readScorecard,
  rfpChecks,
  rfpFlows,
  scorecardCost,
  weightLevels,
  writeScorecard,
  type CriterionId,
  type EvidenceState,
  type Flow,
  type ProviderSheet,
  type Scorecard,
  type Weight,
} from '../paymentRfp';
import { PageCover } from '../edition/PageCover';
import { csvText, saveCsv } from '../csv';
import { plain } from '../wording';
import '../edition/ink-ticket.css';
import './rfp-scorecard.css';

const letters = ['A', 'B', 'C'];
const weights: Weight[] = [1, 2, 3];
const storageKey = 'vladdos-psp-scorecard';
const downloadText = (text: string) =>
  'data:text/plain;charset=utf-8,' + encodeURIComponent(plain(text));
const known = {
  country: (id: string) => countries.some((country) => country.id === id),
  method: (country: string, method: string) =>
    Boolean(countries.find((entry) => entry.id === country)?.methods.includes(method)),
};
const clean = (value: string) => value.replace(/[<>\r\n]/g, '');

export function PaymentRfp() {
  const { language, t } = useLocale();
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const prefill = params.get('country') || '';
  const prefillMethod = params.get('method') || '';
  const prefillFlow = params.get('flow') || '';
  const [card, setCard] = useState<Scorecard>(emptyScorecard);
  const [shared, setShared] = useState<'idle' | 'copied' | 'address'>('idle');
  const [copied, setCopied] = useState(false);
  const restored = useRef(false);
  const board = useRef<HTMLDivElement>(null);

  // Saved before restored: on the first pass the restore has not run, so nothing is overwritten.
  useEffect(() => {
    if (!restored.current) return;
    try {
      localStorage.setItem(storageKey, writeScorecard(card));
    } catch {
      /* Private windows may refuse storage; the link still works. */
    }
    setShared('idle');
  }, [card]);
  useEffect(() => {
    let next = hash ? readScorecard(hash, known) : null;
    if (!next)
      try {
        const saved = localStorage.getItem(storageKey);
        next = saved ? readScorecard(saved, known) : null;
      } catch {
        next = null;
      }
    next ??= emptyScorecard();
    // A market, method or flow in the address wins: it is where the visitor came from.
    const market = countries.find((country) => country.id === prefill);
    if (market)
      next = {
        ...next,
        country: market.id,
        method: market.methods.includes(prefillMethod) ? prefillMethod : '',
      };
    const flow = rfpFlows.find((entry) => entry.id === prefillFlow)?.id;
    if (flow) next = { ...next, flow };
    restored.current = true;
    setCard(next);
  }, [hash, prefill, prefillFlow, prefillMethod]);

  const country = countries.find((entry) => entry.id === card.country);
  const context = marketContext[card.country as keyof typeof marketContext];
  const flowLabel = label(
    rfpFlows.find((entry) => entry.id === card.flow),
    language,
  );
  const countryLabel = country ? `${label(country, language)} (${country.currency})` : '________';
  const methodLabel = card.method ? paymentMethodLabel(card.method, language) : '________';
  const title = (id: CriterionId) =>
    label(rfpChecks.find((check) => check.id === id)?.title, language);
  // Criteria named inside a sentence.
  const listed = (ids: CriterionId[]) =>
    ids.map((id) => title(id).replace(/^./, (first) => first.toLowerCase())).join(', ');
  const providerName = (index: number) =>
    card.providers[index]?.name.trim() || t('Provider', 'Провайдер') + ' ' + letters[index];
  const ranked = rankProviders(card);
  const answered = card.providers.some(
    (sheet) => Object.keys(sheet.states).length || sheet.cost.trim(),
  );
  const costs = ranked.flatMap((row) => (row.cost === undefined ? [] : [row.cost]));
  const lowest = costs.length > 1 ? Math.min(...costs) : undefined;
  const money = new Intl.NumberFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    maximumFractionDigits: 0,
  });
  const costText = (minor: number) =>
    money.format(minor / 100) + (country ? ' ' + country.currency : '');
  const mustHaves = rfpChecks.filter(({ id }) => card.weights[id] === 3).map(({ id }) => id);

  const leader = ranked[0];
  const openMustHaves = leader
    ? mustHaves.filter((id) => leader.sheet.states[id] !== 'evidenced')
    : [];
  const verdict = !answered
    ? ''
    : leader.blockers.length
      ? t(
          'No provider meets every must-have yet.',
          'Пока ни один провайдер не выполняет все обязательные пункты.',
        )
      : leader.counts.evidenced === rfpChecks.length
        ? t(
            `${providerName(leader.index)} has evidenced every criterion.`,
            `${providerName(leader.index)} подтвердил все пункты.`,
          )
        : openMustHaves.length
          ? t(
              `${providerName(leader.index)} leads. Before choosing, get evidence on: ${listed(openMustHaves)}.`,
              `Лидирует ${providerName(leader.index)}. Прежде чем выбирать, получите подтверждение: ${listed(openMustHaves)}.`,
            )
          : t(
              `${providerName(leader.index)} leads with ${Math.round(leader.score * 100)} of 100.`,
              `Лидирует ${providerName(leader.index)}: ${Math.round(leader.score * 100)} из 100.`,
            );

  const setScope = (patch: Partial<Scorecard>) => setCard((current) => ({ ...current, ...patch }));
  const setWeight = (id: CriterionId, weight: Weight) =>
    setCard((current) => ({ ...current, weights: { ...current.weights, [id]: weight } }));
  const setSheet = (index: number, change: (sheet: ProviderSheet) => ProviderSheet) =>
    setCard((current) => ({
      ...current,
      providers: current.providers.map((sheet, n) => (n === index ? change(sheet) : sheet)),
    }));
  const setState = (index: number, id: CriterionId, state: EvidenceState) =>
    setSheet(index, (sheet) => {
      const states = { ...sheet.states };
      if (state === 'pending') delete states[id];
      else states[id] = state;
      return { ...sheet, states };
    });
  const openExample = () => {
    setCard({
      ...emptyScorecard(),
      country: 'brazil',
      method: 'Pix',
      weights: { ...emptyScorecard().weights, reporting: 3 },
      providers: [
        {
          ...emptyProvider(),
          states: { flow: 'evidenced', settlement: 'evidenced', reporting: 'evidenced' },
          notes: {
            flow: t('Pix checkout test in the sandbox', 'Тест оплаты Pix в песочнице'),
            settlement: t('BRL settlement report', 'Отчёт по расчётам в BRL'),
            reporting: t('Report maps a payment to the order', 'Отчёт связывает платёж с заказом'),
          },
        },
        {
          ...emptyProvider(),
          states: { flow: 'promised', fees: 'promised' },
          notes: {
            flow: t('Pix listed in the quote', 'Pix указан в оффере'),
            fees: t('Lower fee, no report yet', 'Комиссия ниже, отчёта пока нет'),
          },
        },
      ],
    });
    board.current?.scrollIntoView({ block: 'start' });
  };

  const scopeLines = [
    `${t('Market and local currency', 'Рынок и местная валюта')} — ${countryLabel}`,
    `${t('Payment flow', 'Сценарий платежа')} — ${flowLabel}`,
    `${t('Local payment method', 'Локальный метод')} — ${methodLabel}`,
  ];
  const template = [
    t('Request for proposal for a payment provider', 'Запрос предложения у платёжного провайдера'),
    '',
    ...scopeLines,
    t('Company and business category — ________', 'Компания и категория бизнеса — ________'),
    t(
      'Monthly volume, transaction count and average amount — ________',
      'Месячный оборот, число операций и средний чек — ________',
    ),
    t(
      'Requested settlement currency and launch date — ________',
      'Валюта расчётов и дата запуска — ________',
    ),
    '',
    ...(context ? [t(context.focus, context.focusRu), ''] : []),
    ...rfpChecks.map(
      (check, index) =>
        `${index + 1}. ${label(check.title, language)}\n${label(check.question, language)}`,
    ),
  ].join('\n');
  const suffix = `${card.country || 'template'}-${language}`;

  const csv = () => {
    const scores = new Map(ranked.map((row) => [row.index, row]));
    const rows = [
      [t('Payment provider scorecard', 'Карта оценки платёжных провайдеров')],
      ...scopeLines.map((line) => [line]),
      [],
      [
        t('Criterion', 'Критерий'),
        t('Weight', 'Вес'),
        ...card.providers.flatMap((_, index) => [providerName(index), t('Note', 'Заметка')]),
      ],
      ...rfpChecks.map((check) => [
        label(check.title, language),
        label(weightLevels[card.weights[check.id]], language),
        ...card.providers.flatMap((sheet) => [
          label(evidenceStates[sheet.states[check.id] ?? 'pending'], language),
          sheet.notes[check.id] ?? '',
        ]),
      ]),
      [
        t('Full monthly cost', 'Полная стоимость в месяц'),
        label(weightLevels[card.costWeight], language),
        ...card.providers.flatMap((sheet) => [sheet.cost, '']),
      ],
      [
        t('Score out of 100', 'Баллы из 100'),
        '',
        ...card.providers.flatMap((_, index) => [
          String(Math.round((scores.get(index)?.score ?? 0) * 100)),
          '',
        ]),
      ],
    ];
    return csvText(rows, language);
  };
  const download = () => saveCsv(csv(), `psp-scorecard-${suffix}.csv`);
  const print = () => {
    document.body.dataset.printRfp = '';
    const done = () => {
      delete document.body.dataset.printRfp;
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  };
  const share = async () => {
    const fragment = writeScorecard(card);
    const link =
      window.location.origin + window.location.pathname + window.location.search + '#' + fragment;
    try {
      await navigator.clipboard.writeText(link);
      setShared('copied');
    } catch {
      window.history.replaceState(window.history.state, '', '#' + fragment);
      setShared('address');
    }
  };
  const copyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(plain(template));
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      /* The download stays available. */
    }
  };
  const startOver = () => {
    if (window.location.hash)
      window.history.replaceState(window.history.state, '', window.location.pathname + search);
    setCard(emptyScorecard());
  };
  const briefParams = new URLSearchParams({
    targetType: 'psp',
    capabilities: card.flow === 'both' ? 'collections,payouts' : card.flow,
  });
  if (country) briefParams.set('country', country.id);
  if (card.method) briefParams.set('methods', card.method);

  return (
    <>
      <PageCover
        art="rfp"
        folio={t('Instrument · PSP scorecard', 'Инструмент · Карта оценки PSP')}
        title={t('RFP template', 'Шаблон RFP')}
        accent={t('for PSPs.', 'для PSP.')}
        lead={t(
          'One request for every provider, then their answers scored on the same weighted checklist. Up to three PSPs on one card.',
          'Один запрос для всех провайдеров, затем их ответы по одним и тем же критериям с весами. До трёх PSP на одной карте.',
        )}
      />
      <article className="rfp">
        <div className="rfp-inner">
          <section className="rfp-card rfp-request" aria-labelledby="rfp-scope">
            <h2 id="rfp-scope">
              <span className="rfp-step">I</span>
              {t('The request', 'Запрос')}
            </h2>
            <div className="rfp-scope-fields">
              <label>
                {t('Market', 'Рынок')}
                <select
                  value={card.country}
                  onChange={(event) => setScope({ country: event.target.value, method: '' })}
                >
                  <option value="">{t('Choose a country', 'Выберите страну')}</option>
                  {countries.map((entry) => (
                    <option value={entry.id} key={entry.id}>
                      {label(entry, language)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Payment flow', 'Сценарий платежа')}
                <select
                  value={card.flow}
                  onChange={(event) => setScope({ flow: event.target.value as Flow })}
                >
                  {rfpFlows.map((entry) => (
                    <option value={entry.id} key={entry.id}>
                      {label(entry, language)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t('Local payment method', 'Локальный метод оплаты')}
                <select
                  value={card.method}
                  disabled={!country}
                  onChange={(event) => setScope({ method: event.target.value })}
                >
                  <option value="">{t('Leave open', 'Любой')}</option>
                  {country?.methods.map((entry) => (
                    <option value={entry} key={entry}>
                      {paymentMethodLabel(entry, language)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {country && context && (
              <aside className="rfp-context" aria-label={t('Market context', 'Контекст рынка')}>
                <p>{t(context.focus, context.focusRu)}</p>
                <NLink className="pg-link" to={`/markets/${country.id}`}>
                  {t('Read the market profile', 'Изучить рынок')}
                  <Arrow />
                </NLink>
              </aside>
            )}
            <p className="rfp-hint">
              {t(
                'Six questions every provider answers the same way, each asking for evidence rather than a promise.',
                'Шесть вопросов, на которые каждый провайдер отвечает одинаково. Каждый просит подтверждение, а не обещание.',
              )}
            </p>
            <div className="rfp-request-actions">
              <a className="btn" href={downloadText(template)} download={`psp-rfp-${suffix}.txt`}>
                <Sign name="download" />
                {t('Download RFP template', 'Скачать шаблон RFP')}
              </a>
              <button type="button" className="btn btn-quiet" onClick={copyTemplate}>
                <Sign name={copied ? 'check' : 'copy'} />
                {copied
                  ? t('Text copied', 'Текст скопирован')
                  : t('Copy the text', 'Скопировать текст')}
              </button>
            </div>
          </section>

          <div className="rfp-board" ref={board}>
            <section className="rfp-card rfp-scorecard" aria-labelledby="rfp-compare">
              <div className="rfp-print-head" aria-hidden="true">
                <p>VlaDDoS Network · {t('PSP scorecard', 'Карта оценки PSP')}</p>
                <p>{scopeLines.join(' · ')}</p>
              </div>
              <h2 id="rfp-compare">
                <span className="rfp-step">II</span>
                {t('The answers', 'Ответы')}
              </h2>
              <p className="rfp-hint">
                {t(
                  'Set how much each criterion matters, then mark every answer: reviewed evidence counts in full, a claim in the quote counts half, an unmet must-have rules a provider out.',
                  'Задайте вес каждого пункта и отмечайте ответы: проверенное подтверждение идёт в зачёт полностью, заявление в оффере — наполовину, невыполненный обязательный пункт выводит провайдера из гонки.',
                )}
              </p>
              <div
                className="rfp-providers"
                style={{ '--providers': card.providers.length } as CSSProperties}
              >
                {card.providers.map((sheet, index) => (
                  <div className="rfp-provider-name" key={index}>
                    <span className="rfp-letter" aria-hidden="true">
                      {letters[index]}
                    </span>
                    <input
                      value={sheet.name}
                      maxLength={40}
                      autoComplete="off"
                      aria-label={t('Provider name', 'Название провайдера') + ' ' + letters[index]}
                      placeholder={t('Provider', 'Провайдер') + ' ' + letters[index]}
                      onChange={(event) =>
                        setSheet(index, (current) => ({
                          ...current,
                          name: clean(event.target.value),
                        }))
                      }
                    />
                    {card.providers.length > 1 && (
                      <button
                        type="button"
                        className="ink-remove"
                        aria-label={t('Remove', 'Убрать') + ' ' + providerName(index)}
                        onClick={() =>
                          setCard((current) => ({
                            ...current,
                            providers: current.providers.filter((_, n) => n !== index),
                          }))
                        }
                      >
                        <Sign name="close" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {card.providers.length < maxProviders && (
                <button
                  type="button"
                  className="btn btn-quiet rfp-add"
                  onClick={() =>
                    setCard((current) => ({
                      ...current,
                      providers: [...current.providers, emptyProvider()],
                    }))
                  }
                >
                  <Plus />
                  {t('Add a provider', 'Добавить провайдера')}
                </button>
              )}
              <ol className="rfp-criteria">
                {rfpChecks.map((check, position) => (
                  <li key={check.id} className="rfp-criterion">
                    <div className="rfp-criterion-head">
                      <span className="rfp-number" aria-hidden="true">
                        {String(position + 1).padStart(2, '0')}
                      </span>
                      <h3>{t(check.title.en, check.title.ru)}</h3>
                      <div
                        className="rfp-weight"
                        role="group"
                        aria-label={t('Weight', 'Вес') + ' — ' + label(check.title, language)}
                      >
                        {weights.map((weight) => (
                          <button
                            type="button"
                            key={weight}
                            className="chip"
                            aria-pressed={card.weights[check.id] === weight}
                            onClick={() => setWeight(check.id, weight)}
                          >
                            {label(weightLevels[weight], language)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <details className="unfold rfp-ask">
                      <summary>
                        <Plus />
                        {t('What to ask for', 'Что запросить')}
                      </summary>
                      <p>{t(check.question.en, check.question.ru)}</p>
                    </details>
                    <div
                      className="rfp-answers"
                      style={{ '--providers': card.providers.length } as CSSProperties}
                    >
                      {card.providers.map((sheet, index) => {
                        const state = sheet.states[check.id] ?? 'pending';
                        const scope = `${providerName(index)} — ${label(check.title, language)}`;
                        return (
                          <div className="rfp-answer" data-state={state} key={index}>
                            <label>
                              <span>{providerName(index)}</span>
                              <select
                                aria-label={scope}
                                value={state}
                                onChange={(event) =>
                                  setState(index, check.id, event.target.value as EvidenceState)
                                }
                              >
                                {Object.entries(evidenceStates).map(([id, entry]) => (
                                  <option value={id} key={id}>
                                    {label(entry, language)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {state !== 'pending' && (
                              <input
                                value={sheet.notes[check.id] ?? ''}
                                maxLength={180}
                                autoComplete="off"
                                aria-label={
                                  t('Evidence reference or note', 'Подтверждение или заметка') +
                                  ' — ' +
                                  scope
                                }
                                placeholder={t('Evidence or note', 'Подтверждение или заметка')}
                                onChange={(event) =>
                                  setSheet(index, (current) => ({
                                    ...current,
                                    notes: {
                                      ...current.notes,
                                      [check.id]: clean(event.target.value),
                                    },
                                  }))
                                }
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </li>
                ))}
                <li className="rfp-criterion rfp-cost">
                  <div className="rfp-criterion-head">
                    <span className="rfp-number" aria-hidden="true">
                      ∑
                    </span>
                    <h3>{t('Full monthly cost', 'Полная стоимость в месяц')}</h3>
                    <div
                      className="rfp-weight"
                      role="group"
                      aria-label={t('Weight of the price', 'Вес цены')}
                    >
                      {weights.map((weight) => (
                        <button
                          type="button"
                          key={weight}
                          className="chip"
                          aria-pressed={card.costWeight === weight}
                          onClick={() => setCard((current) => ({ ...current, costWeight: weight }))}
                        >
                          {label(weightLevels[weight], language)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="rfp-hint">
                    {t(
                      'Price every offer on the same month in the fee audit and enter its full cost. Price is scored as tenders score it: the lowest cost divided by each provider’s, times the weight.',
                      'Посчитайте каждое предложение на одном и том же месяце в аудите комиссий и внесите полную стоимость. Цену оцениваем как в тендерах: самая низкая стоимость, делённая на стоимость провайдера, умноженная на вес.',
                    )}{' '}
                    <NLink to={paymentCostPath}>
                      {t('Open the fee audit', 'Открыть аудит комиссий')}
                    </NLink>
                  </p>
                  <div
                    className="rfp-answers"
                    style={{ '--providers': card.providers.length } as CSSProperties}
                  >
                    {card.providers.map((sheet, index) => {
                      const invalid = scorecardCost(sheet) === null;
                      return (
                        <label className="rfp-answer" key={index}>
                          <span>{providerName(index)}</span>
                          <span className="rfp-money">
                            <input
                              value={sheet.cost}
                              maxLength={24}
                              inputMode="decimal"
                              autoComplete="off"
                              aria-invalid={invalid || undefined}
                              placeholder="—"
                              onChange={(event) =>
                                setSheet(index, (current) => ({
                                  ...current,
                                  cost: event.target.value.replace(/[^\d .,'\u00a0\u202f]/g, ''),
                                }))
                              }
                            />
                            {country && <i aria-hidden="true">{country.currency}</i>}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </li>
              </ol>
              {answered && leader && (
                <a className="ink-peek" href="#rfp-result">
                  <span>{providerName(leader.index)}</span>
                  <strong>{Math.round(leader.score * 100)}</strong>
                  <Arrow way="down" />
                </a>
              )}
            </section>

            <div className="rfp-output">
              <section
                className="ink-ticket rfp-ticket window"
                id="rfp-result"
                aria-labelledby="rfp-result-title"
              >
                <header>
                  <h2 id="rfp-result-title">{t('Where they stand', 'Итог оценки')}</h2>
                  {country && <b>{label(country, language)}</b>}
                </header>
                <div aria-live="polite">
                  {answered ? (
                    <>
                      <ol className="rfp-ranking">
                        {ranked.map((row) => (
                          <li key={row.index} data-blocked={row.blockers.length ? '' : undefined}>
                            <span className="rfp-ranking-name">{providerName(row.index)}</span>
                            <strong>
                              {Math.round(row.score * 100)}
                              <small>/100</small>
                            </strong>
                            <span className="ink-bar" aria-hidden="true">
                              <span style={{ width: row.score * 100 + '%' }} />
                            </span>
                            <small>
                              {t(
                                `Evidenced ${row.counts.evidenced} · claimed ${row.counts.promised} · open ${row.counts.pending}`,
                                `Проверено ${row.counts.evidenced} · заявлено ${row.counts.promised} · открыто ${row.counts.pending}`,
                              )}
                            </small>
                            {row.blockers.length > 0 && (
                              <small className="rfp-blocker">
                                {t(
                                  `Unmet must-have${row.blockers.length > 1 ? 's' : ''}: ${listed(row.blockers)}`,
                                  `${row.blockers.length > 1 ? 'Не выполнены обязательные пункты' : 'Не выполнен обязательный пункт'}: ${listed(row.blockers)}`,
                                )}
                              </small>
                            )}
                            {!row.blockers.length && row.next && (
                              <small>
                                {t(
                                  `Ask next: ${listed([row.next])}`,
                                  `Следующий запрос: ${listed([row.next])}`,
                                )}
                              </small>
                            )}
                            {row.cost !== undefined && (
                              <small>
                                {t('Monthly cost ', 'В месяц ') + costText(row.cost)}
                                {row.cost === lowest
                                  ? t(' · lowest', ' · дешевле всех')
                                  : row.price
                                    ? t(
                                        ` · price ${Math.round(row.price * 100)} of 100`,
                                        ` · цена ${Math.round(row.price * 100)} из 100`,
                                      )
                                    : ''}
                              </small>
                            )}
                          </li>
                        ))}
                      </ol>
                      <p className="rfp-verdict">{verdict}</p>
                    </>
                  ) : (
                    <p className="rfp-empty">
                      {t(
                        'Mark each answer as it arrives: the providers rank themselves by evidence.',
                        'Отмечайте ответы по мере поступления: провайдеры выстроятся по подтверждениям.',
                      )}
                    </p>
                  )}
                </div>
              </section>
              <div className="rfp-actions">
                {answered ? (
                  <>
                    <button type="button" className="btn" onClick={download}>
                      <Sign name="download" />
                      {t('Download the table', 'Скачать таблицу')}
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={print}>
                      <Sign name="print" />
                      {t('Print or save as PDF', 'Печать или PDF')}
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={share}>
                      <Sign name={shared === 'copied' ? 'check' : 'copy'} />
                      {shared === 'copied'
                        ? t('Link copied', 'Ссылка скопирована')
                        : shared === 'address'
                          ? t('Link is in the address bar', 'Ссылка — в адресной строке')
                          : t('Copy a private link', 'Скопировать ссылку')}
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={startOver}>
                      <Sign name="turn" />
                      {t('Start over', 'Начать заново')}
                    </button>
                  </>
                ) : (
                  <button type="button" className="btn" onClick={openExample}>
                    {t('Open the Pix example', 'Открыть пример по Pix')}
                  </button>
                )}
                <p className="rfp-privacy">
                  {t(
                    'The card is kept only in this browser. A link holds it after the # sign, which is never sent to a server.',
                    'Карта хранится только в этом браузере. Ссылка держит её после знака #, он не уходит на сервер.',
                  )}
                </p>
              </div>
            </div>
          </div>

          <section className="rfp-example" aria-labelledby="rfp-example-heading">
            <h2 id="rfp-example-heading">
              {t('Worked example for two Pix quotes', 'Пример сравнения двух предложений по Pix')}
            </h2>
            <p>
              {t(
                'Both providers quote Pix for a Brazilian checkout. A supplies a checkout test and a BRL settlement report that maps a payment to an order. B lists Pix and a lower fee but no report. A leads on evidence; ask B for the same report before comparing cost.',
                'Два PSP предлагают Pix для бразильского магазина. A даёт тест оплаты и отчёт по расчётам в BRL, который связывает платёж с заказом. B указывает Pix и комиссию ниже, но отчёта не даёт. A лидирует по подтверждениям; запросите у B такой же отчёт, прежде чем сравнивать цену.',
              )}
            </p>
            <button type="button" className="btn btn-quiet" onClick={openExample}>
              {t('Open the example in the card', 'Открыть пример в карте')}
            </button>
            <ul className="rfp-reading">
              <li>
                <NLink to="/markets/brazil">
                  {t('Pix acceptance in Brazil', 'Приём Pix в Бразилии')}
                </NLink>
              </li>
              <li>
                <NLink to="/knowledge/payment-partner-evaluation">
                  {t('PSP due diligence guide', 'Гайд по проверке PSP')}
                </NLink>
              </li>
              <li>
                <NLink to="/knowledge/payment-reconciliation-checklist#note-payout-calculator">
                  {t(
                    'Test a PSP payout with the reconciliation calculator',
                    'Проверить выплату PSP в калькуляторе сверки',
                  )}
                </NLink>
              </li>
            </ul>
          </section>
        </div>
      </article>
      <div className="pg-band">
        <NextSteps
          steps={[
            {
              to: `/find-a-partner?${briefParams}`,
              title: t('Find a PSP by this scope', 'Найти PSP по этим требованиям'),
              text: t(
                'The market and the method go into your message.',
                'Рынок и способ оплаты попадут в сообщение.',
              ),
            },
            {
              to: providerFitLink(country?.id, card.method || undefined),
              title: t('Check who takes you', 'Проверить, кто подключит'),
              text: t(
                'Your company and account against what providers publish.',
                'Ваше юрлицо и счёт против условий провайдеров.',
              ),
            },
            {
              to: paymentCostPath,
              title: t('Compare the fees', 'Сравнить комиссии'),
              text: t(
                'Every offer costed on your own month.',
                'Каждое предложение на обороте вашего месяца.',
              ),
            },
          ]}
        />
      </div>
    </>
  );
}
