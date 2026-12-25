import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Arrow, Sign } from '../components/Ink';
import {
  agreementLabel,
  agreementTitle,
  amount,
  companyLabel,
  day,
  introductionTitle,
  moment,
  month,
  percent,
  problem,
  readShare,
  readSum,
  recentMonths,
  requestTitle,
  word,
  type Row,
} from '../desk';
import { keepSession, readEntry, savedSession } from '../deskSession';
import { useLocale } from '../locale';
import { countries } from '../network';
import { timeLimit } from '../timeLimit';
import { choices, DeskForm, Empty, type Perform } from '../components/DeskForm';
import { DeskLogin } from '../components/DeskLogin';
import { DeskRequests, type OpenRequest } from '../components/DeskRequests';
import type { SourcingLead, SourcingPipeline } from '../components/SourcingOffer';
import './desk.css';

const CommercialDesk = lazy(() =>
  import('../components/CommercialDesk').then((m) => ({ default: m.CommercialDesk })),
);
const TrafficDesk = lazy(() =>
  import('../components/TrafficDesk').then((m) => ({ default: m.TrafficDesk })),
);

const emptyReport = {
  commercial: {} as Row,
  opportunities: [] as Row[],
  companies: [] as Row[],
  introductions: [] as Row[],
  agreements: [] as Row[],
  revenue: [] as Row[],
  totals: [] as Row[],
  sourcingLeads: [] as SourcingLead[],
  atlasPipeline: { briefs: 0, collected: [] } as SourcingPipeline,
  feeCheckPipeline: { briefs: 0, collected: [] } as SourcingPipeline,
  pixFitPipeline: { briefs: 0, collected: [] } as SourcingPipeline,
  notifications: {
    configured: false,
    pending: 0,
    failed: 0,
    jobs: [] as Row[],
    telegram: { available: false, connected: false, username: '' },
  },
  otherSessions: 0,
};
const currencies = [...new Set(['USD', 'EUR', 'GBP', ...countries.map((c) => c.currency)])];

const refused = (error: unknown) => error instanceof Error && error.message === 'Unauthorized';

export default function DealDesk() {
  const { t, language } = useLocale();
  const navigate = useNavigate();
  const { hash, search } = useLocation();
  const [token, setToken] = useState('');
  /* Set when the desk was opened through Telegram, not with the key. */
  const session = useRef('');
  /* Until the page has looked for a sign-in to use, so a signed-in reader never sees the form. */
  const [opening, setOpening] = useState(true);
  const entering = useRef(false);
  const [report, setReport] = useState(emptyReport);
  const latest = useRef(emptyReport);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('overview');
  const [record, setRecord] = useState<OpenRequest | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [telegramLink, setTelegramLink] = useState<{ code: string; url: string } | null>(null);
  const returnTo = useRef('');
  const openId = record?.row.id;
  /* Closing a request brings the reader back to its line in the list. */
  useEffect(() => {
    if (openId || !returnTo.current) return;
    document.getElementById('desk-request-' + returnTo.current)?.focus();
    returnTo.current = '';
  }, [openId]);
  /* On a phone the sections run off the edge: keep the open one in sight. */
  const strip = useRef<HTMLElement>(null);
  useEffect(() => {
    const [nav, current] = [strip.current, strip.current?.querySelector('[aria-current]')];
    if (nav && current instanceof HTMLElement)
      nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
  }, [tab, token]);
  /* Good news leaves by itself; a problem stays until it is read. */
  useEffect(() => {
    if (!message || message.bad) return;
    const timer = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(timer);
  }, [message]);

  const ask = async (address: string, method = 'GET', body?: unknown, auth = token) => {
    const response = await fetch(address, {
      method,
      headers: {
        Authorization: 'Bearer ' + auth,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: timeLimit(15000),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || t('It was not saved.', 'Не сохранилось.'));
    return data;
  };
  const request = (path = '', method?: string, body?: unknown, auth?: string) =>
    ask('/api/admin/desk' + path, method, body, auth);
  const load = async (auth = token) => {
    latest.current = await request('', 'GET', undefined, auth);
    setReport(latest.current);
  };
  const close = () => {
    if (session.current) keepSession('');
    session.current = '';
    setToken('');
    latest.current = emptyReport;
    setReport(emptyReport);
    setRecord(null);
    setTelegramLink(null);
    setMessage(null);
    setTab('overview');
  };
  const fail = (error: unknown) => {
    // The session ran out or was ended from another browser, so the desk closes here as well.
    const ended = session.current && refused(error);
    if (ended) close();
    setMessage({
      text: ended
        ? t('You are signed out here. Sign in again.', 'Вход здесь закончился. Войдите снова.')
        : problem(error, language),
      bad: true,
    });
  };
  const perform: Perform = async (action, success = t('Saved.', 'Сохранено.')) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await load();
      if (success) setMessage({ text: success });
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const open = async (id: string, auth = token) => {
    try {
      const detail = await request('/opportunities/' + id, 'GET', undefined, auth);
      const row = latest.current.opportunities.find((item) => item.id === id);
      if (!row) return;
      setRecord({ row, detail });
      setTab('opportunities');
    } catch (error) {
      fail(error);
    }
  };
  /* Opens the desk, then the request whose alert led here. */
  const enter = async (credential: string, wanted: string) => {
    await load(credential);
    setToken(credential);
    const about = latest.current.opportunities.find((item) => item.reference === wanted);
    if (about) await open(about.id, credential);
  };
  const attempt = async (action: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    setMessage(null);
    try {
      await action();
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const enterWithCode = async (code: string, wanted: string) => {
    session.current = (await request('/enter', 'POST', { code }, '')).session;
    keepSession(session.current);
    await enter(session.current, wanted);
  };
  const { code: given, wanted } = readEntry(hash);
  /* A sign-in this browser remembers, or the code behind the button in Telegram, opens the desk by
     itself. In an open desk a new address opens its request. */
  useEffect(() => {
    // The code works once and does not stay in the address.
    if (given) void navigate({ search, hash: wanted }, { replace: true });
    if (entering.current) return;
    const known = token || savedSession();
    if (token ? !wanted : !known && !given) {
      setOpening(false);
      return;
    }
    entering.current = true;
    void attempt(async () => {
      if (known) {
        if (!token) session.current = known;
        try {
          return await enter(known, wanted);
        } catch (error) {
          if (!given || !refused(error)) throw error;
          session.current = '';
        }
      }
      await enterWithCode(given, wanted);
    }).finally(() => {
      entering.current = false;
      setOpening(false);
    });
  }, [hash]);
  const lock = () => {
    if (session.current) void request('/leave', 'POST', {}).catch(() => undefined);
    close();
  };
  const show = (id: string) => {
    setTab(id);
    setRecord(null);
  };
  const toast = (
    <div className="desk-toast" role="status" aria-live="polite">
      {message && (
        <p data-bad={message.bad}>
          {message.text}
          <button aria-label={t('Close', 'Закрыть')} onClick={() => setMessage(null)}>
            <Sign name="close" />
          </button>
        </p>
      )}
    </div>
  );
  if (!token)
    return (
      <section className="desk-login wrap">
        <DeskLogin
          busy={busy}
          opening={opening}
          askForCode={() =>
            attempt(() => request('/enter/code', 'POST', { language, request: wanted }, ''))
          }
          openWithCode={(code) => attempt(() => enterWithCode(code, wanted))}
          openWithKey={(key) => attempt(() => enter(key, wanted))}
        />
        {toast}
      </section>
    );

  const { notifications } = report;
  const agreementName = (agreement: Row) => agreementLabel(agreement, report, language);
  const agreementOf = (id: string) => report.agreements.find((item) => item.id === id);
  const models = ['revenue-share', 'success-fee', 'sourcing-project'];
  const statuses = (codes: string[]) => codes.map((id) => ({ id, name: word(id, language) }));
  const emptyDate = t(
    'If the money came and the date is empty, today is recorded.',
    'Если деньги пришли, а даты нет, запишется сегодняшняя.',
  );
  const stuck = notifications.failed > 0;
  const sections: [id: string, name: string, count?: number][] = [
    ['overview', t('Overview', 'Обзор')],
    ['traffic', t('Traffic', 'Посещаемость')],
    ['opportunities', t('Requests', 'Заявки'), report.opportunities.length],
    ['introductions', t('Introductions', 'Знакомства'), report.introductions.length],
    ['agreements', t('Agreements', 'Соглашения'), report.agreements.length],
    ['revenue', t('Payments', 'Оплаты'), report.revenue.length],
    ['affiliates', t('Affiliates', 'Аффилиаты'), report.commercial.affiliates?.length],
    ['acquisition', t('New companies', 'Новые компании'), report.commercial.prospects?.length],
    ['companies', t('Companies', 'Компании'), report.companies.length],
    ['notifications', t('Alerts', 'Уведомления')],
  ];
  const waiting = <p role="status">{t('Loading…', 'Загружаем…')}</p>;
  const commercial = ['overview', 'affiliates', 'acquisition', 'agreements'].includes(tab) &&
    report.commercial.funnel && (
      <Suspense fallback={waiting}>
        <CommercialDesk
          section={tab}
          data={report.commercial}
          report={report}
          busy={busy}
          request={request}
          perform={perform}
          navigate={show}
          open={(id) => void open(id)}
        />
      </Suspense>
    );
  return (
    <section className="deal-desk wrap" aria-busy={busy}>
      <header className="desk-heading">
        <h1>Deal Desk.</h1>
        <button
          className="desk-link"
          onClick={() =>
            void perform(async () => {}, t('Everything is up to date.', 'Всё обновлено.'))
          }
        >
          <Sign name="turn" />
          {t('Refresh', 'Обновить')}
        </button>
        <button className="desk-link" onClick={lock}>
          <Sign name="leave" />
          {t('Lock', 'Запереть')}
        </button>
      </header>
      <nav className="desk-tabs" ref={strip} aria-label={t('Desk sections', 'Разделы стола')}>
        {sections.map(([id, name, count]) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => show(id)}>
            {name}
            {count ? <span>{count}</span> : null}
          </button>
        ))}
      </nav>
      {(!notifications.configured || stuck) && tab !== 'notifications' && (
        <p className="desk-warning">
          {stuck
            ? t('Some alerts were not delivered.', 'Часть уведомлений не дошла.')
            : t(
                'Alerts about new requests are not set up.',
                'Уведомления о новых заявках не настроены.',
              )}{' '}
          <button className="desk-link" onClick={() => show('notifications')}>
            {stuck ? t('See which', 'Посмотреть') : t('Set up', 'Настроить')}
          </button>
        </p>
      )}

      {tab === 'traffic' && (
        <Suspense fallback={waiting}>
          <TrafficDesk
            load={(days) => ask('/api/admin/growth?days=' + days)}
            fail={fail}
            refreshed={report}
            affiliates={report.commercial.affiliates ?? []}
          />
        </Suspense>
      )}

      {tab === 'opportunities' && (
        <DeskRequests
          report={report}
          record={record}
          busy={busy}
          request={request}
          perform={perform}
          open={open}
          close={() => {
            returnTo.current = openId ?? '';
            setRecord(null);
          }}
        />
      )}

      {tab === 'introductions' && (
        <section aria-labelledby="desk-introductions">
          <h2 id="desk-introductions">{t('Introductions', 'Знакомства')}</h2>
          {report.introductions.length ? (
            <div className="desk-records">
              {report.introductions.map((item) => (
                <article key={item.id}>
                  <span className={'status-tag ' + item.status}>{word(item.status, language)}</span>
                  <h3>{introductionTitle(item, report, language)}</h3>
                  <p>
                    {day(item.updated_at, language)} · {item.evidence}
                  </p>
                  <DeskForm
                    title={t('Change the status', 'Изменить статус')}
                    busy={busy}
                    initial={{ status: item.status }}
                    fields={[
                      {
                        key: 'status',
                        name: t('Status', 'Статус'),
                        options: statuses([
                          'proposed',
                          'introduced',
                          'discussion',
                          'agreed',
                          'won',
                          'lost',
                        ]),
                      },
                      {
                        key: 'evidence',
                        name: t('What happened', 'Что произошло'),
                        type: 'textarea',
                        longest: 1500,
                      },
                    ]}
                    action={t('Save the status', 'Сохранить статус')}
                    onSubmit={(values) =>
                      perform(() => request('/introductions/' + item.id, 'PATCH', values))
                    }
                  />
                </article>
              ))}
            </div>
          ) : (
            <Empty>
              {t(
                'No introductions yet. Open a qualified request to see who could suit it.',
                'Знакомств пока нет. Откройте отобранную заявку: там видно, кто ей подходит.',
              )}
            </Empty>
          )}
        </section>
      )}

      {tab === 'agreements' && (
        <section aria-labelledby="desk-agreements">
          <h2 id="desk-agreements">{t('Signed agreements', 'Подписанные соглашения')}</h2>
          {report.agreements.length ? (
            <div className="desk-records">
              {report.agreements.map((item) => (
                <article key={item.id}>
                  <span className="desk-folio">
                    {[
                      word(item.model, language),
                      item.rate_bps && percent(item.rate_bps, language),
                      item.currency,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <h3>{agreementTitle(item, report, language)}</h3>
                  <p>
                    {day(item.starts_on, language)} – {day(item.ends_on, language)}
                  </p>
                  <dl className="desk-facts">
                    {[
                      [t('Terms', 'Условия'), item.terms],
                      [t('Who referred', 'Кто привёл'), item.attribution],
                      [t('Document', 'Документ'), item.evidence],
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
          ) : (
            <Empty>{t('No agreements yet.', 'Соглашений пока нет.')}</Empty>
          )}
          <div className="desk-forms">
            <DeskForm
              title={t('Record a signed agreement', 'Записать подписанное соглашение')}
              busy={busy}
              fields={[
                {
                  key: 'party',
                  name: t('With whom', 'С кем'),
                  options: [
                    ...report.introductions
                      .filter((item) => !['proposed', 'lost'].includes(item.status))
                      .map((item) => ({
                        id: 'introductionId:' + item.id,
                        name: introductionTitle(item, report, language),
                        group: t('After an introduction', 'После знакомства'),
                      })),
                    ...report.opportunities
                      .filter(
                        (item) =>
                          item.verification === 'verified' &&
                          ['qualified', 'discussion', 'agreed'].includes(item.status),
                      )
                      .map((item) => ({
                        id: 'opportunityId:' + item.id,
                        name: `${requestTitle(item, language)} · ${item.reference}`,
                        group: t(
                          'A search for a client, before any introduction',
                          'Подбор для клиента, ещё до знакомства',
                        ),
                      })),
                  ],
                },
                {
                  key: 'model',
                  name: t('How they pay', 'Как платят'),
                  options: statuses(models),
                  hint: t(
                    'Before an introduction only a sourcing project can be recorded.',
                    'До знакомства можно записать только проект подбора.',
                  ),
                },
                {
                  key: 'currency',
                  name: t('Currency', 'Валюта'),
                  suggest: currencies,
                  shortest: 3,
                  longest: 3,
                  hint: t('Three letters, for example USD', 'Три буквы, например USD'),
                },
                {
                  key: 'share',
                  name: t('Our share, %', 'Наша доля, %'),
                  type: 'sum',
                  optional: true,
                },
                { key: 'startsOn', name: t('From', 'Начало'), type: 'date', ahead: true },
                { key: 'endsOn', name: t('Until', 'Окончание'), type: 'date', ahead: true },
                {
                  key: 'terms',
                  name: t('Terms', 'Условия'),
                  type: 'textarea',
                  longest: 3000,
                  hint: t(
                    'Who pays, from what sum, after what event, what is not included and when it is paid',
                    'Кто платит, с какой суммы, после какого события, что не входит и когда платят',
                  ),
                },
                {
                  key: 'attribution',
                  name: t('Who referred the client', 'Кто привёл клиента'),
                  type: 'textarea',
                  shortest: 5,
                  longest: 1000,
                },
                {
                  key: 'evidence',
                  name: t(
                    'Number of the document and where it is kept',
                    'Номер договора и где он лежит',
                  ),
                  type: 'textarea',
                  longest: 1000,
                },
              ]}
              action={t('Save the agreement', 'Сохранить соглашение')}
              onSubmit={({ party, share, currency, ...values }) =>
                perform(() => {
                  const [kind, id] = party.split(':');
                  return request('/agreements', 'POST', {
                    ...values,
                    [kind]: id,
                    currency: currency.trim().toUpperCase(),
                    rateBps: share.trim() ? readShare(share, language) : null,
                  });
                })
              }
            />
          </div>
        </section>
      )}

      {commercial}

      {tab === 'revenue' && (
        <section aria-labelledby="desk-payments">
          <h2 id="desk-payments">{t('Our fees', 'Наши комиссии')}</h2>
          {report.totals.length > 0 && (
            <dl className="desk-sums">
              {report.totals.map((item) => (
                <div key={item.currency + item.status}>
                  <dt>{word(item.status, language)}</dt>
                  <dd>{amount(item.amount_minor, item.currency, language)}</dd>
                </div>
              ))}
            </dl>
          )}
          {report.revenue.length ? (
            <div className="desk-records">
              {report.revenue.map((item) => (
                <article key={item.id}>
                  <span className={'status-tag ' + item.status}>{word(item.status, language)}</span>
                  <h3>{amount(item.amount_minor, item.currency, language)}</h3>
                  <p>
                    {month(item.period, language)} ·{' '}
                    {agreementTitle(agreementOf(item.agreement_id), report, language)}
                  </p>
                  <p>
                    {item.collected_on && day(item.collected_on, language) + ' · '}
                    {item.evidence}
                  </p>
                  <DeskForm
                    title={t('Change the status', 'Изменить статус')}
                    busy={busy}
                    initial={{ status: item.status, receivedOn: item.collected_on || '' }}
                    fields={[
                      {
                        key: 'status',
                        name: t('Status', 'Статус'),
                        options: statuses(['due', 'invoiced', 'received', 'void']),
                      },
                      {
                        key: 'receivedOn',
                        name: t('Money came on', 'Когда пришли деньги'),
                        type: 'date',
                        optional: true,
                        hint: emptyDate,
                      },
                      {
                        key: 'evidence',
                        name: t(
                          'Statement or payment number, or why it changes',
                          'Номер отчёта или платежа, либо причина изменения',
                        ),
                        type: 'textarea',
                        shortest: 5,
                        longest: 1000,
                      },
                    ]}
                    action={t('Save the status', 'Сохранить статус')}
                    onSubmit={(values) =>
                      perform(() => request('/revenue/' + item.id, 'PATCH', values))
                    }
                  />
                </article>
              ))}
            </div>
          ) : (
            <Empty>
              {t(
                'No payments yet. Record the first statement below.',
                'Оплат пока нет. Запишите ниже первый отчёт.',
              )}
            </Empty>
          )}
          <div className="desk-forms">
            <DeskForm
              title={t('Record a statement or a payment', 'Записать отчёт или оплату')}
              busy={busy}
              initial={{ status: 'due' }}
              fields={[
                {
                  key: 'agreementId',
                  name: t('Agreement', 'Соглашение'),
                  options: choices(report.agreements, agreementName),
                },
                {
                  key: 'period',
                  name: t('For which month', 'За какой месяц'),
                  options: recentMonths(language),
                },
                {
                  key: 'sum',
                  name: t('Our fee', 'Наша комиссия'),
                  type: 'sum',
                  hint: t(
                    'In the agreement’s currency, for example 1250.50',
                    'В валюте соглашения, например 1250,50',
                  ),
                },
                {
                  key: 'status',
                  name: t('Status', 'Статус'),
                  options: statuses(['due', 'invoiced', 'received']),
                },
                {
                  key: 'receivedOn',
                  name: t('Money came on', 'Когда пришли деньги'),
                  type: 'date',
                  optional: true,
                  hint: emptyDate,
                },
                {
                  key: 'evidence',
                  name: t('Statement or payment number', 'Номер отчёта или платежа'),
                  shortest: 5,
                  longest: 1000,
                },
              ]}
              action={t('Save the payment', 'Сохранить оплату')}
              onSubmit={({ sum, ...values }) =>
                perform(() => {
                  const currency = agreementOf(values.agreementId)?.currency ?? '';
                  return request('/revenue', 'POST', {
                    ...values,
                    currency,
                    amountMinor: readSum(sum, currency, language),
                  });
                })
              }
            />
          </div>
        </section>
      )}

      {tab === 'companies' && (
        <section aria-labelledby="desk-companies">
          <h2 id="desk-companies">{t('Companies', 'Компании')}</h2>
          {report.companies.length ? (
            <div className="desk-records">
              {report.companies.map((item) => (
                <article key={item.id}>
                  <h3>{companyLabel(item.name, language)}</h3>
                  <p>{item.contacts}</p>
                </article>
              ))}
            </div>
          ) : (
            <Empty>{t('No companies yet.', 'Компаний пока нет.')}</Empty>
          )}
          <div className="desk-forms">
            <DeskForm
              title={t('Merge two records of one company', 'Объединить две записи одной компании')}
              busy={busy}
              fields={[
                {
                  key: 'sourceId',
                  name: t('This record disappears', 'Эта запись исчезнет'),
                  options: choices(
                    report.companies,
                    (item) => `${companyLabel(item.name, language)} · ${item.contacts}`,
                  ),
                },
                {
                  key: 'targetId',
                  name: t('Everything moves here', 'Всё перейдёт сюда'),
                  options: choices(
                    report.companies,
                    (item) => `${companyLabel(item.name, language)} · ${item.contacts}`,
                  ),
                },
                {
                  key: 'evidence',
                  name: t('Why it is the same company', 'Почему это одна компания'),
                  type: 'textarea',
                  longest: 1000,
                  hint: t(
                    'The same name or email domain is not enough: check the legal entity.',
                    'Одинакового названия или домена почты мало: проверьте юрлицо.',
                  ),
                },
              ]}
              action={t('Merge', 'Объединить')}
              onSubmit={(values) => perform(() => request('/merge', 'POST', values))}
            />
          </div>
        </section>
      )}

      {tab === 'notifications' && (
        <section aria-labelledby="desk-alerts">
          <h2 id="desk-alerts">{t('Alerts about new requests', 'Уведомления о новых заявках')}</h2>
          <p className="desk-lead">
            {t(
              'Every new request is announced at once. An alert that was not delivered stays in line and is sent again.',
              'О каждой новой заявке вы узнаёте сразу. Если уведомление не дошло, оно остаётся в очереди и отправляется снова.',
            )}
          </p>
          {notifications.telegram.available ? (
            <>
              <h3>Telegram</h3>
              <p>
                {telegramLink
                  ? t(
                      'Open the link, press Start in Telegram and come back here within 10 minutes.',
                      'Откройте ссылку, нажмите Start в Telegram и вернитесь сюда в течение 10 минут.',
                    )
                  : notifications.telegram.connected
                    ? t(
                        'Your chat is connected. A request arrives there whole, and without a sound if it says too little. The same chat opens this desk, so keep it to yourself.',
                        'Ваш чат подключён. Заявка приходит туда целиком, а если в ней мало данных, то без звука. Этот же чат открывает стол, поэтому держите его при себе.',
                      )
                    : t('No chat is connected yet.', 'Чат пока не подключён.')}
              </p>
              <p className="desk-actions">
                {telegramLink ? (
                  <>
                    <a className="btn" href={telegramLink.url} target="_blank" rel="noreferrer">
                      {t('Open the bot', 'Открыть бота')}
                      <Arrow way="out" />
                    </a>
                    <button
                      className="btn btn-quiet"
                      disabled={busy}
                      onClick={() =>
                        void perform(
                          async () => {
                            await request('/notifications/telegram/confirm', 'POST', {
                              code: telegramLink.code,
                            });
                            setTelegramLink(null);
                          },
                          t('The chat is connected.', 'Чат подключён.'),
                        )
                      }
                    >
                      {t('I pressed Start', 'Я нажал Start')}
                    </button>
                    <button className="desk-link" onClick={() => setTelegramLink(null)}>
                      {t('Cancel', 'Отменить')}
                    </button>
                  </>
                ) : (
                  <>
                    {notifications.telegram.connected && (
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() =>
                          void perform(
                            () => request('/notifications/telegram/test', 'POST', {}),
                            t('Sent. Look in the chat.', 'Отправлено. Загляните в чат.'),
                          )
                        }
                      >
                        {report.opportunities.length
                          ? t('Send me the latest request', 'Прислать последнюю заявку')
                          : t('Send a test', 'Отправить проверку')}
                      </button>
                    )}
                    <button
                      className={notifications.telegram.connected ? 'btn btn-quiet' : 'btn'}
                      disabled={busy}
                      onClick={() =>
                        void perform(async () => {
                          setTelegramLink(
                            await request('/notifications/telegram/start', 'POST', {}),
                          );
                        }, '')
                      }
                    >
                      {notifications.telegram.connected
                        ? t('Change the chat', 'Сменить чат')
                        : t('Connect Telegram', 'Подключить Telegram')}
                    </button>
                  </>
                )}
              </p>
              {report.otherSessions > 0 && (
                <p>
                  {t('The desk is open in other browsers too', 'Стол открыт и в других браузерах')}:{' '}
                  {report.otherSessions}.{' '}
                  <button
                    className="desk-link"
                    disabled={busy}
                    onClick={() =>
                      void perform(
                        () => request('/leave', 'POST', { others: true }),
                        t(
                          'Only this browser is signed in now.',
                          'Теперь вход остался только здесь.',
                        ),
                      )
                    }
                  >
                    {t('Sign out there', 'Выйти там')}
                  </button>
                </p>
              )}
            </>
          ) : (
            !notifications.configured && (
              <Empty>
                {t(
                  'To get alerts in Telegram, set TELEGRAM_BOT_TOKEN on the hosting and refresh the desk.',
                  'Чтобы получать уведомления в Telegram, задайте на хостинге TELEGRAM_BOT_TOKEN и обновите стол.',
                )}
              </Empty>
            )
          )}
          <h3>{t('Line', 'Очередь')}</h3>
          {notifications.jobs?.length ? (
            <>
              <ul className="desk-tasks">
                {notifications.jobs.map((job) => (
                  <li key={job.reference}>
                    <div>
                      <button
                        className="desk-open"
                        onClick={() => {
                          const about = report.opportunities.find(
                            (item) => item.reference === job.reference,
                          );
                          if (about) void open(about.id);
                        }}
                      >
                        {job.reference}
                      </button>
                      <small>
                        {job.delivered_at
                          ? `${t('Delivered', 'Доставлено')} ${moment(job.delivered_at, language)}`
                          : job.attempts
                            ? problem(new Error(job.last_error || '—'), language).replace(/\.$/, '')
                            : t('Waits to be sent', 'Ждёт отправки')}
                        {job.attempts > 1 && ` · ${t('attempts', 'попыток')}: ${job.attempts}`}
                        {!job.delivered_at &&
                          job.attempts > 0 &&
                          ` · ${t('next', 'следующая')} ${moment(job.next_at, language)}`}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
              {notifications.pending > 0 && (
                <p className="desk-actions">
                  <button
                    className="btn btn-quiet"
                    disabled={busy || !notifications.configured}
                    onClick={() =>
                      void perform(
                        () => request('/notifications/retry', 'POST', {}),
                        t(
                          'Tried again. The list shows how it went.',
                          'Попробовали ещё раз. Чем кончилось, видно в списке.',
                        ),
                      )
                    }
                  >
                    {t('Send what waits', 'Отправить ожидающие')}
                  </button>
                </p>
              )}
            </>
          ) : (
            <Empty>{t('Nothing here yet.', 'Пока пусто.')}</Empty>
          )}
        </section>
      )}
      {toast}
    </section>
  );
}
