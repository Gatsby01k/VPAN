import { useState } from 'react';
import { Arrow, Plus, Sign } from './Ink';
import {
  agreementLabel,
  agreementTitle,
  amount,
  day,
  ledgerLine,
  introductionTitle,
  moment,
  month,
  percent,
  readShare,
  readSum,
  requestTitle,
  taskReason,
  taskTitle,
  word,
  type Row,
} from '../desk';
import { useLocale } from '../locale';
import {
  capabilities,
  companyTypes,
  countries,
  industries,
  label,
  paymentMethodLabel,
} from '../network';
import playbook from '../../shared/commercial-playbook.json';
import researchTargets from '../../shared/acquisition-targets.json';
import '../edition/ink-ticket.css';
import type { SourcingLead, SourcingPipeline } from './SourcingOffer';
import {
  choices,
  DeskForm,
  Empty,
  today,
  type DeskRequest,
  type Field,
  type Perform,
} from './DeskForm';

type Props = {
  section: string;
  data: Row;
  report: Row & {
    sourcingLeads?: SourcingLead[];
    atlasPipeline?: SourcingPipeline;
    feeCheckPipeline?: SourcingPipeline;
    pixFitPipeline?: SourcingPipeline;
    providerFitPipeline?: SourcingPipeline;
  };
  busy: boolean;
  request: DeskRequest;
  perform: Perform;
  navigate: (tab: string) => void;
  open: (id: string) => void;
};

export function CommercialDesk({
  section,
  data,
  report,
  busy,
  request,
  perform,
  navigate,
  open,
}: Props) {
  const { t, language } = useLocale();
  const [selected, setSelected] = useState('');
  const [everyTask, setEveryTask] = useState(false);
  const [copied, setCopied] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftId, setDraftId] = useState('');
  const [decisionEvidence, setDecisionEvidence] = useState('');
  const sourcingPipelines = [
    [
      'providers',
      t('Requests for provider reviews', 'Запросы на проверку PSP'),
      report.providerFitPipeline ?? report.pixFitPipeline,
    ],
    ['atlas', t('Messages from the atlas', 'Сообщения из атласа'), report.atlasPipeline],
    [
      'fees',
      t('Requests from the fee calculator', 'Заявки из калькулятора комиссий'),
      report.feeCheckPipeline,
    ],
  ] as const;
  const save = (path: string, body: unknown, method = 'POST') =>
    perform(() => request('/commercial/' + path, method, body));
  const reportRows = {
    opportunities: report.opportunities as Row[],
    introductions: report.introductions as Row[],
    agreements: report.agreements as Row[],
    revenue: report.revenue as Row[],
  };
  const currencyOf = (agreementId: string) =>
    report.agreements.find((a: Row) => a.id === agreementId)?.currency ?? '';
  const payoutCurrency = (payout: Row | undefined) =>
    report.revenue.find((r: Row) => r.id === payout?.revenue_id)?.currency ?? '';
  const requestOf = (id: string) => report.opportunities.find((o: Row) => o.id === id);
  const affiliateName = (id: string) => data.affiliates.find((a: Row) => a.id === id)?.name ?? '—';
  const agreementName = (a: Row) => agreementLabel(a, reportRows, language);
  const agreementOptions = choices(report.agreements, agreementName);
  const affiliateOptions = choices(data.affiliates, (a) => `${a.name} / ${a.code}`);
  const requestOptions = choices(
    report.opportunities,
    (o) => `${requestTitle(o, language)} · ${o.reference}`,
  );
  const proof: Field = {
    key: 'evidence',
    name: t('Where this is written down', 'Где это записано'),
    type: 'textarea',
    hint: t(
      'A signed document, an email or a call. Keep the documents themselves in your own storage.',
      'Подписанный документ, письмо или звонок. Сами документы храните у себя.',
    ),
  };
  const sum = (key: string, name: string, hint?: string): Field => ({
    key,
    name,
    type: 'sum',
    hint:
      hint ??
      t(
        'In the agreement’s currency, for example 1250.50',
        'В валюте соглашения, например 1250,50',
      ),
  });
  const receipt = (name: string): Field => ({
    key: 'receipt',
    name,
    shortest: 10,
    longest: 500,
    hint: t(
      'Bank, number and date: at least 10 characters',
      'Банк, номер и дата: не меньше 10 знаков',
    ),
  });
  const selectedProspect = data.prospects.find((p: Row) => p.id === selected) ?? data.prospects[0];
  const exportData = () => {
    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ exportedAt: new Date().toISOString(), commercial: data }, null, 2)],
        { type: 'application/json' },
      ),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `vladdos-commercial-${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const stages = [
    ['received', t('Requests', 'Заявки')],
    ['qualified', t('Qualified', 'Отобраны')],
    ['introduced', t('Introduced', 'Познакомлены')],
    ['signed', t('Agreements', 'Соглашения')],
    ['activated', t('Started', 'Запущены')],
    ['collected', t('Paid', 'Оплачены')],
  ];
  const tasks: Row[] = everyTask ? data.tasks : data.tasks.slice(0, 7);
  const openTask = (task: Row) => {
    if (task.kind.startsWith('qualification')) {
      open(task.id);
    } else
      navigate(
        task.kind.includes('outreach')
          ? 'acquisition'
          : task.kind.includes('attribution') || task.kind.includes('affiliate')
            ? 'affiliates'
            : task.kind.includes('statement') || task.kind.includes('schedule')
              ? 'agreements'
              : 'revenue',
      );
  };
  const purse = [
    t('Earned', 'Заработал'),
    t('Paid', 'Выплачено'),
    t('To pay now', 'Выплатить сейчас'),
  ];
  const wait = (days: number) => (days ? t(`${days} days`, `${days} дн.`) : t('at once', 'сразу'));
  const payable = data.obligations.filter((o: Row) => o.payable_minor > 0);
  const hold = (o: Row) =>
    o.claim_status !== 'accepted'
      ? t('Dispute over who referred', 'Спор, кто привёл')
      : o.revenue_status !== 'received'
        ? t('Waiting for the client’s payment', 'Ждём оплату от клиента')
        : !o.activated_on
          ? t('Waiting for the start', 'Ждём запуска')
          : !o.due_on
            ? t('Payment terms are missing', 'Не заполнен порядок выплат')
            : o.payable_minor
              ? t('Can be paid', 'Можно платить')
              : o.remaining_minor
                ? t('On hold until', 'Удержание до')
                : t('Paid', 'Выплачено');
  const source = (url: string, text: string) => (
    <a className="desk-link" href={url} target="_blank" rel="noopener noreferrer">
      {text}
      <Arrow way="out" />
    </a>
  );
  return (
    <div className="commercial-desk">
      {section === 'overview' && (
        <>
          <ol className="desk-line" aria-label={t('The path of a deal', 'Путь сделки')}>
            {stages.map(([name, text]) => (
              <li key={name} data-reached={data.funnel[name] > 0 || undefined}>
                <strong>{String(data.funnel[name])}</strong>
                <span>{text}</span>
              </li>
            ))}
          </ol>
          <div className="desk-columns">
            <div>
              <section aria-labelledby="desk-today">
                <h2 id="desk-today">{t('Today', 'Сегодня')}</h2>
                {tasks.length ? (
                  <ol className="desk-tasks">
                    {tasks.map((task) => (
                      <li key={`${task.kind}-${task.id}-${task.title}`}>
                        <div>
                          <strong>{taskTitle(task, data, reportRows, language)}</strong>
                          <small>
                            {taskReason(task, reportRows, language)}
                            {task.due < today() && (
                              <em>
                                {t('since', 'с')} {day(task.due, language)}
                              </em>
                            )}
                          </small>
                        </div>
                        <button className="btn btn-quiet" onClick={() => openTask(task)}>
                          {t('Open', 'Открыть')}
                        </button>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <Empty>
                    {t(
                      'Nothing waits for you. Look for the next company or prepare the monthly statement.',
                      'Срочного нет. Можно поискать новую компанию или подготовить отчёт за месяц.',
                    )}
                  </Empty>
                )}
                {data.tasks.length > tasks.length && (
                  <button className="desk-link" onClick={() => setEveryTask(true)}>
                    {t('Show all', 'Показать все')} · {data.tasks.length}
                  </button>
                )}
              </section>
              <section aria-labelledby="desk-search">
                <h2 id="desk-search">{t('Could pay for a search', 'Могут заплатить за подбор')}</h2>
                <p className="desk-lead">
                  {t(
                    'First those who asked for a price. Then checked requests we have no partner for: the more companies ask for the same, the higher.',
                    'Сначала те, кто спросил цену. Затем проверенные заявки, для которых у нас нет партнёра: чем больше компаний просит одно и то же, тем выше.',
                  )}
                </p>
                {report.sourcingLeads?.length ? (
                  <ul className="desk-tasks">
                    {report.sourcingLeads.map(({ id, repeated, quoteRequested }) => {
                      const row = requestOf(id);
                      if (!row) return null;
                      const markets = countries
                        .filter((country) => row.profile.countries.includes(country.id))
                        .map((country) => label(country, language))
                        .join(', ');
                      const methods = (row.profile.methods || [])
                        .map((method: string) => paymentMethodLabel(method, language))
                        .join(', ');
                      return (
                        <li key={id}>
                          <div>
                            <strong>{requestTitle(row, language)}</strong>
                            <small>
                              {[markets, methods].filter(Boolean).join(' · ')}
                              {quoteRequested && (
                                <em>
                                  {row.profile.requestedService === 'psp-fit-review'
                                    ? t('asked for a provider review', 'просят проверить PSP')
                                    : t('asked for a price', 'спросили цену')}
                                </em>
                              )}
                              {repeated && repeated.companies > 1 && (
                                <em>
                                  {t('companies with this need', 'компаний с такой задачей')}:{' '}
                                  {repeated.companies}
                                </em>
                              )}
                            </small>
                          </div>
                          <button className="btn btn-quiet" onClick={() => open(id)}>
                            {t('Open', 'Открыть')}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <Empty>{t('No such requests now.', 'Сейчас таких заявок нет.')}</Empty>
                )}
                {sourcingPipelines.some(([, , pipeline]) => pipeline && pipeline.briefs > 0) && (
                  <dl className="desk-facts">
                    {sourcingPipelines.map(([channel, name, pipeline]) =>
                      pipeline && pipeline.briefs > 0 ? (
                        <div key={channel}>
                          <dt>{name}</dt>
                          <dd>
                            {pipeline.briefs} ·{' '}
                            {pipeline.collected
                              .map((r) => amount(r.amount_minor, r.currency, language))
                              .join(' / ') || t('nothing paid yet', 'оплат пока нет')}
                          </dd>
                        </div>
                      ) : null,
                    )}
                  </dl>
                )}
              </section>
            </div>
            <section aria-labelledby="desk-money">
              <h2 id="desk-money">{t('Money', 'Деньги')}</h2>
              {data.totals.length ? (
                <div className="desk-purses">
                  {data.totals.map((r: Row) => (
                    <article className="ink-ticket" key={r.currency}>
                      <header>
                        <h3>{t('Ours from what was paid', 'Наше из оплаченного')}</h3>
                        <b>{r.currency}</b>
                      </header>
                      <strong>{amount(r.collected_net_minor, r.currency, language)}</strong>
                      <dl>
                        {[
                          [t('Fees charged', 'Начислено комиссий'), r.gross_minor],
                          [t('Fees received', 'Получено комиссий'), r.collected_minor],
                          [t('Affiliates’ share', 'Доля аффилиатов'), r.compensation_minor],
                          [t('Paid to affiliates', 'Выплачено аффилиатам'), r.paid_minor],
                          [t('To pay them now', 'Выплатить им сейчас'), r.payout_due_minor],
                          [t('Held for affiliates', 'Отложено для аффилиатов'), r.reserved_minor],
                          [t('Our costs', 'Наши расходы'), r.costs_minor],
                          [t('Cash on hand', 'Денег на руках'), r.retained_cash_minor],
                        ].map(([name, value]) => (
                          <div key={String(name)}>
                            <dt>{name}</dt>
                            <dd>{amount(Number(value), r.currency, language)}</dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty>
                  {t(
                    'No payments recorded yet. They appear after the first agreement and its statement.',
                    'Оплат пока нет. Они появятся после первого соглашения и отчёта по нему.',
                  )}
                </Empty>
              )}
              <p className="desk-lead">
                {t(
                  'Ours = fees received − the affiliates’ share of them − our costs, before tax. Cash on hand still includes what is held for affiliates.',
                  'Наше = полученные комиссии − доля аффилиатов с них − наши расходы, до налогов. В деньгах на руках ещё лежит то, что отложено для аффилиатов.',
                )}
              </p>
              <div className="desk-forms">
                <DeskForm
                  title={t('Record a cost', 'Записать расход')}
                  busy={busy}
                  fields={[
                    {
                      key: 'agreementId',
                      name: t('For which agreement', 'По какому соглашению'),
                      options: agreementOptions,
                    },
                    sum('sum', t('How much was paid', 'Сколько заплатили')),
                    { key: 'paidOn', name: t('When', 'Когда'), type: 'date' },
                    receipt(t('Receipt or invoice number', 'Номер чека или счёта')),
                  ]}
                  action={t('Save the cost', 'Сохранить расход')}
                  onSubmit={({ sum: text, ...v }) =>
                    perform(() =>
                      request('/commercial/costs', 'POST', {
                        ...v,
                        amountMinor: readSum(text, currencyOf(v.agreementId), language),
                      }),
                    )
                  }
                />
              </div>
            </section>
          </div>
          <div className="desk-forms">
            <details className="unfold desk-form">
              <summary>
                <Plus />
                {t('History', 'История действий')}
              </summary>
              <ol className="desk-history">
                {data.events.map((event: Row) => (
                  <li key={event.id}>
                    <time dateTime={event.at}>{moment(event.at, language)}</time>
                    <strong>{word(event.kind, language)}</strong>
                    <p>{ledgerLine(event, data, reportRows, language)}</p>
                  </li>
                ))}
              </ol>
            </details>
            <button className="desk-link" onClick={exportData}>
              <Sign name="download" />
              {t('Download all records', 'Скачать все записи')}
            </button>
          </div>
        </>
      )}
      {section === 'affiliates' && (
        <>
          <h2>{t('Who brought the client, and their share', 'Кто привёл клиента и его доля')}</h2>
          <p className="desk-lead">
            {t(
              'Add the affiliate, decide who referred the client, agree the shares, and only then record the first statement. All shares come out of the VlaDDoS fee.',
              'Добавьте аффилиата, решите, кто привёл клиента, согласуйте доли и только потом записывайте первый отчёт. Все доли берутся из комиссии VlaDDoS.',
            )}
          </p>
          {data.affiliates.length ? (
            <div className="desk-records">
              {data.affiliates.map((a: Row) => (
                <article key={a.id}>
                  <span className="desk-folio">
                    {a.parent_id
                      ? `${t('Came through', 'Через')} ${affiliateName(a.parent_id)}`
                      : t('Affiliate', 'Аффилиат')}
                  </span>
                  <h3>{a.name}</h3>
                  <p>{a.contact}</p>
                  <button
                    className="desk-link"
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(`https://www.vladdos.com/?ref=${a.code}`)
                        .then(() => setCopied(a.id))
                        .catch(() => setCopied('error'));
                    }}
                  >
                    <Sign name="copy" />
                    {copied === a.id ? t('Copied', 'Скопировано') : `vladdos.com/?ref=${a.code}`}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <Empty>{t('No affiliates yet.', 'Аффилиатов пока нет.')}</Empty>
          )}
          <div className="desk-forms">
            <DeskForm
              title={t('Add an affiliate', 'Добавить аффилиата')}
              busy={busy}
              fields={[
                { key: 'name', name: t('Who receives the money', 'Кто получает деньги') },
                {
                  key: 'code',
                  name: t('Code for the link', 'Код для ссылки'),
                  hint: t(
                    '3–60 characters: lowercase letters, figures, _ or -',
                    '3–60 знаков: строчные латинские буквы, цифры, _ или -',
                  ),
                },
                { key: 'contact', name: t('Contact', 'Контакт') },
                {
                  key: 'parentId',
                  name: t('Who brought this affiliate', 'Кто привёл этого аффилиата'),
                  options: affiliateOptions,
                  optional: true,
                },
                proof,
              ]}
              action={t('Save the affiliate', 'Сохранить аффилиата')}
              onSubmit={(v) => save('affiliates', v)}
            />
            <DeskForm
              title={t('Record who brought a client', 'Записать, кто привёл клиента')}
              busy={busy}
              fields={[
                { key: 'opportunityId', name: t('Request', 'Заявка'), options: requestOptions },
                {
                  key: 'affiliateId',
                  name: t('Affiliate', 'Аффилиат'),
                  options: affiliateOptions,
                },
                {
                  key: 'expiresOn',
                  name: t('Counts until', 'Действует до'),
                  type: 'date',
                  ahead: true,
                },
                proof,
              ]}
              action={t('Save', 'Сохранить')}
              onSubmit={(v) => save('claims', v)}
            />
          </div>
          <h2>{t('Who brought whom', 'Решения, кто кого привёл')}</h2>
          <p className="desk-lead">
            {t(
              'A referral link only suggests who came from whom. Check the company, earlier contacts and the signed term. While a claim is accepted or disputed, no one else can claim the same company in the same industry.',
              'Ссылка только подсказывает, кто от кого пришёл. Проверьте компанию, прежние контакты и срок по договору. Пока решение принято или идёт спор, никто другой не может заявить ту же компанию в той же отрасли.',
            )}
          </p>
          {!data.claims.length && <Empty>{t('Nothing to decide.', 'Решать пока нечего.')}</Empty>}
          <div className="desk-records">
            {data.claims.map((c: Row) => (
              <article key={c.id}>
                <span className={'status-tag ' + c.status}>{word(c.status, language)}</span>
                <h3>
                  {affiliateName(c.affiliate_id)} →{' '}
                  {requestTitle(requestOf(c.opportunity_id), language)}
                </h3>
                <p>
                  {t('Until', 'До')} {day(c.expires_on, language)} · {c.evidence}
                </p>
                <DeskForm
                  title={t('Change the decision', 'Изменить решение')}
                  busy={busy}
                  initial={{ expiresOn: c.expires_on }}
                  fields={[
                    {
                      key: 'status',
                      name: t('Decision', 'Решение'),
                      options: ['accepted', 'disputed', 'rejected'].map((s) => ({
                        id: s,
                        name: word(s, language),
                      })),
                    },
                    {
                      key: 'expiresOn',
                      name: t('Counts until', 'Действует до'),
                      type: 'date',
                      ahead: true,
                    },
                    proof,
                  ]}
                  action={t('Save the decision', 'Сохранить решение')}
                  onSubmit={(v) => save('claims/' + c.id, v, 'PATCH')}
                />
              </article>
            ))}
          </div>
          <div className="desk-forms">
            <DeskForm
              title={t('Record a signed share', 'Записать долю по договору')}
              busy={busy}
              fields={[
                {
                  key: 'agreementId',
                  name: t('Agreement', 'Соглашение'),
                  options: agreementOptions,
                },
                {
                  key: 'claimId',
                  name: t('Accepted decision', 'Принятое решение'),
                  options: choices(
                    data.claims.filter((c: Row) => c.status === 'accepted'),
                    (c) =>
                      `${affiliateName(c.affiliate_id)} → ${requestTitle(requestOf(c.opportunity_id), language)}`,
                  ),
                },
                {
                  key: 'affiliateId',
                  name: t('Who gets the share', 'Кому доля'),
                  options: affiliateOptions,
                },
                sum(
                  'share',
                  t('Share of the VlaDDoS fee, %', 'Доля от комиссии VlaDDoS, %'),
                  t(
                    'All shares of one agreement together, the parent affiliate’s included, are at most 100%.',
                    'Все доли по одному соглашению, вместе с долей старшего аффилиата, не больше 100 %.',
                  ),
                ),
                proof,
              ]}
              action={t('Save the share', 'Сохранить долю')}
              onSubmit={({ share, ...v }) =>
                perform(() => {
                  return request('/commercial/allocations', 'POST', {
                    ...v,
                    shareBps: readShare(share, language),
                  });
                })
              }
            />
            <DeskForm
              title={t('Confirm that work started', 'Подтвердить запуск')}
              busy={busy}
              fields={[
                {
                  key: 'introductionId',
                  name: t('Introduction', 'Знакомство'),
                  options: choices(report.introductions, (i) =>
                    introductionTitle(i, reportRows, language),
                  ),
                },
                { key: 'activatedOn', name: t('Started on', 'Дата запуска'), type: 'date' },
                proof,
              ]}
              action={t('Save the start', 'Сохранить запуск')}
              onSubmit={(v) => save('activations', v)}
            />
          </div>
          <h2>{t('What we owe affiliates', 'Сколько должны аффилиатам')}</h2>
          {data.obligations.length ? (
            <table className="desk-table">
              <thead>
                <tr>
                  {[t('Affiliate', 'Аффилиат'), ...purse, t('State', 'Состояние')].map((name) => (
                    <th key={name} scope="col">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.obligations.map((o: Row) => (
                  <tr key={o.id + o.revenue_id}>
                    <td>
                      <strong>{o.name}</strong>
                      <small>
                        {month(o.period, language)} · {percent(o.share_bps, language)}
                      </small>
                    </td>
                    {[o.earned_minor, o.paid_minor, o.payable_minor].map((sum, column) => (
                      <td key={column} data-name={purse[column]}>
                        {amount(sum, o.currency, language)}
                      </td>
                    ))}
                    <td>
                      {hold(o)}
                      {o.due_on && !o.payable_minor && o.remaining_minor > 0 && (
                        <small>{day(o.due_on, language)}</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>
              {t(
                'Amounts appear after a signed share and the first statement.',
                'Суммы появятся после записанной доли и первого отчёта.',
              )}
            </Empty>
          )}
          <p className="desk-lead">
            {t(
              'The desk only records payments, it does not send money. An affiliate can be paid once the client has paid, work has started and there is no dispute.',
              'Стол только записывает выплаты, деньги он не отправляет. Платить аффилиату можно, когда клиент оплатил, работа запущена и нет спора.',
            )}
          </p>
          <div className="desk-forms">
            <DeskForm
              title={t('Record a payment to an affiliate', 'Записать выплату аффилиату')}
              busy={busy}
              fields={[
                {
                  key: 'obligation',
                  name: t('For what', 'За что'),
                  options: payable.map((o: Row) => ({
                    id: `${o.id}|${o.revenue_id}`,
                    name: `${o.name} · ${month(o.period, language)} · ${t('up to', 'до')} ${amount(o.payable_minor, o.currency, language)}`,
                  })),
                },
                sum('sum', t('How much was paid', 'Сколько выплатили')),
                { key: 'paidOn', name: t('When', 'Когда'), type: 'date' },
                receipt(t('Payment number at the bank', 'Номер платежа в банке')),
              ]}
              action={t('Save the payment', 'Сохранить выплату')}
              onSubmit={({ obligation, sum: text, ...v }) =>
                perform(() => {
                  const [allocationId, revenueId] = obligation.split('|');
                  const { currency } = payable.find(
                    (o: Row) => o.id === allocationId && o.revenue_id === revenueId,
                  );
                  return request('/commercial/payouts', 'POST', {
                    ...v,
                    allocationId,
                    revenueId,
                    amountMinor: readSum(text, currency, language),
                  });
                })
              }
            />
            <DeskForm
              title={t('Record a returned payment', 'Записать возврат выплаты')}
              busy={busy}
              fields={[
                {
                  key: 'payoutId',
                  name: t('Which payment came back', 'Какая выплата вернулась'),
                  options: choices(
                    data.payouts,
                    (p) =>
                      `${amount(p.amount_minor, payoutCurrency(p), language)} · ${day(p.paid_on, language)} · ${p.receipt}`,
                  ),
                },
                sum('sum', t('How much came back', 'Сколько вернулось')),
                { key: 'receivedOn', name: t('When', 'Когда'), type: 'date' },
                receipt(t('Payment number at the bank', 'Номер платежа в банке')),
              ]}
              action={t('Save the return', 'Сохранить возврат')}
              onSubmit={({ sum: text, ...v }) =>
                perform(() =>
                  request('/commercial/recoveries', 'POST', {
                    ...v,
                    amountMinor: readSum(
                      text,
                      payoutCurrency(data.payouts.find((p: Row) => p.id === v.payoutId)),
                      language,
                    ),
                  }),
                )
              }
            />
          </div>
        </>
      )}
      {section === 'agreements' && (
        <>
          <h2>{t('Who pays, when and how much', 'Кто платит, когда и сколько')}</h2>
          <p className="desk-lead">
            {t(
              'Once an agreement is recorded, add its payment terms here. The desk reminds you of statements and payments from them.',
              'Когда соглашение записано, добавьте порядок выплат по нему. По этим данным стол напоминает об отчётах и оплатах.',
            )}
          </p>
          <div className="desk-records">
            {data.schedules.map((s: Row) => (
              <article key={s.agreement_id} data-wide>
                <h3>
                  {agreementTitle(
                    report.agreements.find((a: Row) => a.id === s.agreement_id),
                    reportRows,
                    language,
                  )}
                </h3>
                <dl className="desk-facts">
                  {[
                    [t('Who pays', 'Кто платит'), s.payer],
                    [t('Fee is taken from', 'С чего комиссия'), s.fee_base],
                    [t('Counts as started', 'Что считаем запуском'), s.activation_trigger],
                    [
                      t('Statement', 'Отчёт'),
                      t(
                        `day ${s.statement_day} of each month`,
                        `${s.statement_day}-го числа каждого месяца`,
                      ),
                    ],
                    [t('The client pays', 'Клиент платит через'), wait(s.collection_days)],
                    [t('We pay the affiliate', 'Мы платим аффилиату через'), wait(s.payout_days)],
                    [t('Not included', 'Что не входит'), s.exclusions],
                    [t('Term and ending', 'Срок и расторжение'), s.termination],
                    [t('Disputes', 'Споры'), s.disputes],
                  ].map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
          <div className="desk-forms">
            <DeskForm
              title={t('Add payment terms', 'Добавить порядок выплат')}
              busy={busy}
              initial={{ statementDay: 5, collectionDays: 30, payoutDays: 0 }}
              fields={[
                {
                  key: 'agreementId',
                  name: t('Agreement', 'Соглашение'),
                  options: agreementOptions,
                },
                {
                  key: 'payer',
                  name: t('Who pays: the legal entity', 'Кто платит: юрлицо'),
                  type: 'textarea',
                },
                {
                  key: 'feeBase',
                  name: t(
                    'What the fee is taken from and how it is counted',
                    'С чего берётся комиссия и как считается',
                  ),
                  type: 'textarea',
                },
                {
                  key: 'activationTrigger',
                  name: t('What counts as a start', 'Что считаем запуском'),
                  type: 'textarea',
                },
                {
                  key: 'statementDay',
                  name: t('Statement day, 1–28', 'День отчёта, 1–28'),
                  type: 'number',
                  longest: 28,
                },
                {
                  key: 'collectionDays',
                  name: t('The client pays after, days', 'Клиент платит через, дней'),
                  type: 'number',
                  shortest: 0,
                  longest: 180,
                },
                {
                  key: 'payoutDays',
                  name: t('We pay the affiliate after, days', 'Мы платим аффилиату через, дней'),
                  type: 'number',
                  shortest: 0,
                  longest: 90,
                },
                {
                  key: 'exclusions',
                  name: t(
                    'What is not included: refunds, taxes, earlier clients',
                    'Что не входит: возвраты, налоги, прежние клиенты',
                  ),
                  type: 'textarea',
                },
                {
                  key: 'termination',
                  name: t(
                    'Term, ending and payments after it',
                    'Срок, расторжение и выплаты после него',
                  ),
                  type: 'textarea',
                },
                {
                  key: 'disputes',
                  name: t(
                    'Who settles disputes, how and by when',
                    'Кто, как и в какой срок решает споры',
                  ),
                  type: 'textarea',
                },
                proof,
              ]}
              action={t('Save the terms', 'Сохранить порядок')}
              onSubmit={(v) => save('schedules', v)}
            />
            <DeskForm
              title={t(
                'Confirm that a sourcing project is delivered',
                'Подтвердить, что подбор сдан',
              )}
              busy={busy}
              fields={[
                {
                  key: 'agreementId',
                  name: t('Sourcing agreement', 'Соглашение о подборе'),
                  options: choices(
                    report.agreements.filter((a: Row) => a.opportunity_id),
                    agreementName,
                  ),
                },
                { key: 'deliveredOn', name: t('Accepted on', 'Когда приняли'), type: 'date' },
                proof,
              ]}
              action={t('Save', 'Сохранить')}
              onSubmit={(v) => save('deliveries', v)}
            />
          </div>
        </>
      )}
      {section === 'acquisition' && (
        <>
          <h2>{t('Companies worth writing to', 'Компании, которым стоит написать')}</h2>
          <p className="desk-lead">
            {t(
              'Collect public facts about a company, decide why we suit each other and prepare a letter. You send it yourself: the desk writes to no one.',
              'Соберите открытые сведения о компании, решите, чем мы полезны друг другу, и подготовьте письмо. Отправляете вы сами: стол никому не пишет.',
            )}
          </p>
          <div className="desk-prospects">
            <div
              className="desk-prospect-list"
              role="group"
              aria-label={t('Companies', 'Компании')}
            >
              {data.prospects.length ? (
                data.prospects.map((p: Row) => (
                  <button
                    key={p.id}
                    aria-pressed={selectedProspect?.id === p.id}
                    onClick={() => {
                      setSelected(p.id);
                      setDraftId('');
                    }}
                  >
                    <strong>{p.company}</strong>
                    <small>
                      {word(p.status, language)}
                      {p.research_stale
                        ? t(' · check the facts again', ' · сведения устарели')
                        : ''}
                    </small>
                  </button>
                ))
              ) : (
                <Empty>
                  {t(
                    'No companies yet. Add one below, or take one from the starting list.',
                    'Пока никого. Добавьте компанию ниже или возьмите из стартового списка.',
                  )}
                </Empty>
              )}
            </div>
            {selectedProspect && (
              <article className="desk-prospect" key={selectedProspect.id}>
                <span className={'status-tag ' + selectedProspect.status}>
                  {word(selectedProspect.status, language)}
                </span>
                <h3>{selectedProspect.company}</h3>
                <p className="desk-lead">
                  {[
                    ...selectedProspect.profile.countries.map((id: string) =>
                      label(
                        countries.find((c) => c.id === id),
                        language,
                      ),
                    ),
                    ...selectedProspect.profile.capabilities.map((id: string) =>
                      label(
                        capabilities.find((c) => c.id === id),
                        language,
                      ),
                    ),
                  ].join(' · ')}
                </p>
                <blockquote>{selectedProspect.profile.need}</blockquote>
                <p>{selectedProspect.research}</p>
                <p className="desk-actions">
                  {source(
                    selectedProspect.source_url,
                    `${t('Source, read', 'Источник, прочитан')} ${day(selectedProspect.observed_on, language)}`,
                  )}
                  {!['suppressed', 'disqualified'].includes(selectedProspect.status) && (
                    <button
                      className="desk-link"
                      disabled={busy}
                      onClick={() => void save('research', { prospectId: selectedProspect.id })}
                    >
                      {t('Read the source again', 'Прочитать источник заново')}
                    </button>
                  )}
                </p>
                {!['suppressed', 'disqualified'].includes(selectedProspect.status) && (
                  <p className="desk-actions">
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => void save('drafts', { prospectId: selectedProspect.id })}
                    >
                      {t('Draft a letter', 'Подготовить письмо')}
                    </button>
                  </p>
                )}
                {data.drafts
                  .filter((d: Row) => d.prospect_id === selectedProspect.id)
                  .map((d: Row) => (
                    <div className="desk-letter" key={d.id}>
                      <label>
                        <span>
                          {t('Letter', 'Письмо')} · {word(d.method, language)} ·{' '}
                          {word(d.status, language)}
                        </span>
                        <textarea
                          rows={10}
                          value={draftId === d.id ? draftBody : d.body}
                          disabled={busy || ['sent', 'cancelled'].includes(d.status)}
                          onChange={(e) => {
                            setDraftId(d.id);
                            setDraftBody(e.target.value);
                          }}
                          maxLength={2400}
                        />
                      </label>
                      {!['sent', 'cancelled'].includes(d.status) && (
                        <>
                          <label>
                            <span>
                              {t(
                                'What you checked or where you sent it',
                                'Что проверили или куда отправили',
                              )}
                            </span>
                            <input
                              value={draftId === d.id ? decisionEvidence : ''}
                              onChange={(e) => {
                                if (draftId !== d.id) setDraftBody(d.body);
                                setDraftId(d.id);
                                setDecisionEvidence(e.target.value);
                              }}
                              minLength={10}
                            />
                          </label>
                          <p className="desk-actions">
                            {['approved', 'draft'].map((status) => (
                              <button
                                key={status}
                                className={status === 'approved' ? 'btn' : 'btn btn-quiet'}
                                disabled={busy}
                                onClick={() =>
                                  void save(
                                    'drafts/' + d.id,
                                    {
                                      status,
                                      body: draftId === d.id ? draftBody : d.body,
                                      evidence: draftId === d.id ? decisionEvidence : '',
                                    },
                                    'PATCH',
                                  )
                                }
                              >
                                {status === 'draft'
                                  ? t('Save as a draft', 'Сохранить черновик')
                                  : t('Approve this text', 'Одобрить текст')}
                              </button>
                            ))}
                            {d.status === 'approved' && (
                              <>
                                <button
                                  className="desk-link"
                                  onClick={() => {
                                    void navigator.clipboard
                                      .writeText(d.body)
                                      .then(() => setCopied(d.id))
                                      .catch(() => setCopied('error'));
                                  }}
                                >
                                  <Sign name="copy" />
                                  {copied === d.id
                                    ? t('Copied', 'Скопировано')
                                    : t('Copy the text', 'Скопировать текст')}
                                </button>
                                <button
                                  className="desk-link"
                                  disabled={busy || (draftId === d.id && draftBody !== d.body)}
                                  onClick={() =>
                                    void save(
                                      'drafts/' + d.id,
                                      {
                                        status: 'sent',
                                        evidence: draftId === d.id ? decisionEvidence : '',
                                      },
                                      'PATCH',
                                    )
                                  }
                                >
                                  {t('I have sent it', 'Я отправил письмо')}
                                </button>
                              </>
                            )}
                          </p>
                        </>
                      )}
                    </div>
                  ))}
                <div className="desk-forms">
                  <DeskForm
                    title={t('Status and next step', 'Статус и следующий шаг')}
                    busy={busy}
                    initial={{
                      status: selectedProspect.status,
                      permission: selectedProspect.permission,
                      followUp: selectedProspect.follow_up,
                    }}
                    fields={[
                      {
                        key: 'status',
                        name: t('Status', 'Статус'),
                        options: [
                          'researched',
                          'ready',
                          'contacted',
                          'replied',
                          'qualified',
                          'disqualified',
                          'suppressed',
                        ].map((s) => ({ id: s, name: word(s, language) })),
                      },
                      {
                        key: 'followUp',
                        name: t('Write again on', 'Когда написать ещё раз'),
                        type: 'date',
                        optional: true,
                        ahead: true,
                      },
                      {
                        key: 'permission',
                        name: t('Why we may write to them', 'Почему им можно писать'),
                        type: 'textarea',
                        optional: true,
                      },
                      proof,
                    ]}
                    action={t('Save the status', 'Сохранить статус')}
                    onSubmit={(v) => save('prospects/' + selectedProspect.id, v, 'PATCH')}
                  />
                  {data.aiConfigured &&
                    !['suppressed', 'disqualified'].includes(selectedProspect.status) && (
                      <DeskForm
                        title={t('Draft a letter with AI', 'Письмо с помощью ИИ')}
                        busy={busy}
                        fields={[
                          {
                            key: 'publicEvidenceOnly',
                            name: t(
                              'I checked these notes: they hold only public facts and may go to the AI provider.',
                              'Я проверил заметки: в них только открытые сведения, их можно передать ИИ-провайдеру.',
                            ),
                            type: 'checkbox',
                          },
                        ]}
                        action={t('Draft for my review', 'Подготовить черновик')}
                        onSubmit={(v) =>
                          save('drafts', {
                            prospectId: selectedProspect.id,
                            ai: true,
                            publicEvidenceOnly: v.publicEvidenceOnly,
                          })
                        }
                      />
                    )}
                  {['replied', 'qualified'].includes(selectedProspect.status) &&
                    !selectedProspect.opportunity_id && (
                      <DeskForm
                        title={t('Turn into a request', 'Сделать заявкой')}
                        busy={busy}
                        fields={[
                          {
                            key: 'side',
                            name: t('What they want', 'Чего хотят'),
                            options: [
                              { id: 'need', name: t('They are looking', 'Ищут') },
                              { id: 'offer', name: t('They offer', 'Предлагают') },
                            ],
                          },
                          {
                            key: 'industry',
                            name: t('Industry', 'Отрасль'),
                            options: industries.map((i) => ({
                              id: i.id,
                              name: label(i, language),
                            })),
                          },
                          {
                            key: 'contact',
                            name: t(
                              'Confirmed email or Telegram',
                              'Подтверждённая почта или Telegram',
                            ),
                          },
                          proof,
                          {
                            key: 'consent',
                            name: t(
                              'They agreed that we handle this request.',
                              'Они согласились, что мы работаем с этой заявкой.',
                            ),
                            type: 'checkbox',
                          },
                        ]}
                        action={t('Create the request', 'Создать заявку')}
                        onSubmit={(v) => save('convert', { ...v, prospectId: selectedProspect.id })}
                      />
                    )}
                </div>
                {selectedProspect.opportunity_id && (
                  <p role="status">
                    {t('Request', 'Заявка')} {requestOf(selectedProspect.opportunity_id)?.reference}
                  </p>
                )}
              </article>
            )}
          </div>
          <div className="desk-forms">
            <DeskForm
              title={t('Add a company', 'Добавить компанию')}
              busy={busy}
              fields={[
                { key: 'company', name: t('Company', 'Компания') },
                { key: 'website', name: t('Its website', 'Её сайт'), type: 'url' },
                {
                  key: 'companyType',
                  name: t('What it does', 'Чем занимается'),
                  options: companyTypes
                    .filter((r) => r.id !== 'liquidity')
                    .map((r) => ({ id: r.id, name: label(r, language) })),
                },
                {
                  key: 'observedOn',
                  name: t('When you read about it', 'Когда читали о ней'),
                  type: 'date',
                },
                {
                  key: 'countries',
                  name: t('Countries', 'Страны'),
                  options: countries.map((r) => ({ id: r.id, name: label(r, language) })),
                  multiple: true,
                },
                {
                  key: 'capabilities',
                  name: t('What it can do or needs', 'Что умеет или ищет'),
                  options: capabilities.map((r) => ({ id: r.id, name: label(r, language) })),
                  multiple: true,
                },
                {
                  key: 'need',
                  name: t('Why we may suit each other', 'Чем мы можем быть полезны друг другу'),
                  type: 'textarea',
                },
                {
                  key: 'sourceUrl',
                  name: t('Page with the facts', 'Страница со сведениями'),
                  type: 'url',
                },
                {
                  key: 'research',
                  name: t(
                    'What it says, public facts only',
                    'Что там сказано, только открытые сведения',
                  ),
                  type: 'textarea',
                },
              ]}
              action={t('Save the company', 'Сохранить компанию')}
              onSubmit={(v) => save('prospects', v)}
            />
            <details className="unfold desk-form">
              <summary>
                <Plus />
                {t('Starting list of companies', 'Стартовый список компаний')}
              </summary>
              <p className="desk-lead">
                {t(
                  'From public pages read on 10 November 2026. We have not written to them, and they are not our partners.',
                  'По открытым страницам, прочитанным 10 ноября 2026. Мы им не писали, и они не наши партнёры.',
                )}
              </p>
              <ul className="desk-tasks">
                {researchTargets.map((target) => {
                  const added = data.prospects.some((p: Row) => p.website === target.website);
                  return (
                    <li key={target.website}>
                      <div>
                        <strong>{target.company}</strong>
                        <small>{target.research}</small>
                        {source(target.sourceUrl, t('Source', 'Источник'))}
                      </div>
                      <button
                        className="btn btn-quiet"
                        disabled={busy || added}
                        onClick={() => void save('prospects', target)}
                      >
                        {added ? t('Added', 'Добавлена') : t('Add', 'Добавить')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
            <details className="unfold desk-form">
              <summary>
                <Plus />
                {t('Texts for LinkedIn and the first call', 'Тексты для LinkedIn и первого звонка')}
              </summary>
              <h3>{t('Headline', 'Заголовок профиля')}</h3>
              <p>{playbook.headline}</p>
              <h3>{t('About', 'О себе')}</h3>
              <p>{playbook.about}</p>
              <h3>{t('Posts to review', 'Черновики постов')}</h3>
              <div className="desk-records">
                {playbook.posts.map((post) => (
                  <article key={post.title}>
                    <h4>{post.title}</h4>
                    <p className="desk-post">{post.body}</p>
                  </article>
                ))}
              </div>
              <h3>{t('Questions for the first call', 'Вопросы для первого звонка')}</h3>
              <ol>
                {playbook.discovery.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ol>
              <p>{playbook.cadence}</p>
            </details>
          </div>
        </>
      )}
      {copied === 'error' && (
        <p role="status">
          {t(
            'Could not copy. Select the text and copy it.',
            'Не скопировалось. Выделите текст и скопируйте.',
          )}
        </p>
      )}
    </div>
  );
}
