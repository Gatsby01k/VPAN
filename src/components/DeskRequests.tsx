import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { listedRequests } from '../../shared/message.mjs';
import { companyLabel, day, historyLine, moment, requestTitle, word, type Row } from '../desk';
import { useLocale } from '../locale';
import {
  capabilities,
  companyTypes,
  countries,
  industries,
  label,
  paymentMethodLabel,
} from '../network';
import { DeskForm, Empty, type DeskRequest, type Perform } from './DeskForm';
import { SourcingOffer, type SourcingLead } from './SourcingOffer';

export type OpenRequest = { row: Row; detail: Row };
type Props = {
  report: { opportunities: Row[]; introductions: Row[]; sourcingLeads?: SourcingLead[] };
  record: OpenRequest | null;
  busy: boolean;
  request: DeskRequest;
  perform: Perform;
  open: (id: string) => Promise<void>;
  close: () => void;
};
type Named = { id: string; en: string; ru: string };

const stages = ['new', 'review', 'qualified', 'discussion', 'agreed', 'closed', 'unsuitable'];
const finished = ['closed', 'unsuitable'];
const localDay = () => new Date().toLocaleDateString('en-CA');
const pick = (ids: unknown, items: Named[]) =>
  items.filter((item) => Array.isArray(ids) && ids.includes(item.id));
/* A search finds a request by anything written in it, and by its countries and needs in either
   language. */
const searchText = (row: Row) =>
  [
    row.reference,
    row.company_name,
    row.contacts,
    row.owner,
    row.evidence,
    row.profile.message,
    row.profile.markets,
    row.profile.category,
    ...(row.profile.methods ?? []),
    ...[
      ...pick(row.profile.countries, countries),
      ...pick(row.profile.capabilities, capabilities),
      ...pick([row.industry], industries),
    ].flatMap((item) => [item.en, item.ru]),
  ]
    .join(' ')
    .toLowerCase();

function useWords() {
  const { t, language } = useLocale();
  const queues: Record<string, string> = {
    review: t('To read', 'Разобрать'),
    check: t('Check what they may do', 'Проверить полномочия'),
    context: t('Too little said, no alert', 'Мало данных, без уведомления'),
  };
  const directions: Record<string, string> = {
    mixed: t('Several roles', 'Несколько ролей'),
    request: t('Is looking', 'Ищет'),
    proposal: t('Offers', 'Предлагает'),
    unknown: t('Not clear yet', 'Пока неясно'),
  };
  return {
    queues,
    list: (ids: unknown, items: Named[]) =>
      pick(ids, items)
        .map((item) => label(item, language))
        .join(', '),
    methods: (ids: string[] | undefined) =>
      (ids ?? []).map((method) => paymentMethodLabel(method, language)).join(', '),
    wants: ({ side, profile: { intake } }: Row) =>
      intake && !intake.classified
        ? directions[intake.direction]
        : side === 'need'
          ? directions.request
          : side === 'offer'
            ? directions.proposal
            : directions.unknown,
  };
}

/* What the operator decides about a request. It keeps unsaved changes while notes are added. */
function Decision({
  row,
  busy,
  save,
}: {
  row: Row;
  busy: boolean;
  save: (body: Row) => Promise<boolean>;
}) {
  const { t, language } = useLocale();
  const [draft, setDraft] = useState(row);
  const [shown, setShown] = useState(row.updated_at);
  if (shown !== row.updated_at) {
    setShown(row.updated_at);
    setDraft(row);
  }
  const change = (key: string) => (event: { target: { value: string } }) =>
    setDraft({ ...draft, [key]: event.target.value });
  const confirmed = draft.verification === 'verified' || !!draft.share_consent;
  const early = draft.status === 'qualified' && draft.verification !== 'verified';
  return (
    <form
      className="desk-fields desk-decision"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        void save({
          status: draft.status,
          verification: draft.verification,
          evidence: draft.evidence,
          owner: draft.owner,
          follow_up: draft.follow_up,
          expires_at: draft.expires_at,
          share_consent: !!draft.share_consent,
        });
      }}
    >
      <h3>{t('Your decision', 'Ваше решение')}</h3>
      <label>
        <span>{t('Stage', 'Этап')}</span>
        <select value={draft.status} onChange={change('status')}>
          {stages.map((code) => (
            <option key={code} value={code}>
              {word(code, language)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('Check', 'Проверка')}</span>
        <select value={draft.verification} onChange={change('verification')}>
          {['unverified', 'in-review', 'verified', 'rejected'].map((code) => (
            <option key={code} value={code}>
              {word(code, language)}
            </option>
          ))}
        </select>
      </label>
      {early && (
        <small data-wide role="status">
          {t(
            'To qualify a request, mark it verified first.',
            'Чтобы отобрать заявку, сначала отметьте, что она проверена.',
          )}
        </small>
      )}
      <label data-wide>
        <span>{t('Confirmed by', 'Чем подтверждено')}</span>
        <textarea
          required={confirmed}
          minLength={confirmed ? 10 : undefined}
          maxLength={1500}
          rows={4}
          value={draft.evidence}
          onChange={change('evidence')}
        />
        <small>
          {t(
            'Who the company is, what it may do, where you saw it and who agreed to be introduced',
            'Кто эта компания, что ей можно, где вы это увидели и кто согласился на знакомство',
          )}
        </small>
      </label>
      <label data-wide data-check>
        <span>
          {t('Agreed to be shown to a partner', 'Согласились, чтобы их показали партнёру')}
        </span>
        <input
          type="checkbox"
          checked={!!draft.share_consent}
          onChange={(event) => setDraft({ ...draft, share_consent: event.target.checked })}
        />
      </label>
      <label>
        <span>{t('Next contact', 'Следующий контакт')}</span>
        <input type="date" value={draft.follow_up} onChange={change('follow_up')} />
      </label>
      <label>
        <span>{t('Valid until', 'Актуальна до')}</span>
        <input type="date" value={draft.expires_at} onChange={change('expires_at')} />
      </label>
      <label data-wide>
        <span>{t('Who handles it', 'Кто ведёт')}</span>
        <input value={draft.owner} maxLength={100} onChange={change('owner')} />
      </label>
      <button className="btn" type="submit" aria-disabled={busy || undefined}>
        {t('Save the decision', 'Сохранить решение')}
      </button>
    </form>
  );
}

function RequestRecord({
  report,
  record: { row, detail },
  busy,
  request,
  perform,
  open,
  close,
}: Props & { record: OpenRequest }) {
  const { t, language } = useLocale();
  const words = useWords();
  const { profile } = row;
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    sheet.current?.focus({ preventScroll: true });
    sheet.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [row.id]);
  /* Saves, then shows the request as it now stands. */
  const act = async (action: () => Promise<unknown>) => {
    const saved = await perform(action);
    if (saved) await open(row.id);
    return saved;
  };
  const points = profile.intake ? listedRequests(profile.message) : [];
  const roles: Record<string, string> = {
    licensed: t('Holds its own licence', 'Есть своя лицензия'),
    agent: t('Works as an agent', 'Работает как агент'),
    'not-required': t('Says no licence is needed', 'Говорят, что лицензия не нужна'),
    unsure: t('Not sure', 'Не уверены'),
  };
  const origins: [key: string, name: string][] = [
    ['ref', t('affiliate link', 'ссылка аффилиата')],
    ['source', t('source', 'источник')],
    ['medium', t('channel', 'канал')],
    ['campaign', t('campaign', 'кампания')],
    ['entry', t('site section', 'раздел сайта')],
    ['landing', t('first page', 'первая страница')],
    ['referrer', t('from site', 'с сайта')],
  ];
  const facts: [name: string, value: ReactNode][] = (
    [
      [
        t('Wants', 'Чего хочет'),
        [words.wants(row), words.list([row.industry], industries) || profile.category],
      ],
      [t('Countries', 'Страны'), [words.list(profile.countries, countries) || profile.markets]],
      [t('What exactly', 'Что именно'), [words.list(profile.capabilities, capabilities)]],
      [
        t('Methods and currencies', 'Методы и валюты'),
        [words.methods(profile.methods), profile.settlementCurrencies?.join(', ')],
      ],
      [t('Company', 'Кто они'), [words.list([profile.companyType], companyTypes)]],
      [t('Looking for', 'Кого ищут'), [words.list([profile.targetType], companyTypes)]],
      [
        t('Role, in their words', 'Роль, с их слов'),
        [roles[profile.licensingStatus], profile.licensingContext],
      ],
      [t('Terms, in their words', 'Условия, с их слов'), [profile.commercialIntent]],
      [
        t('Asked us for', 'О чём просят нас'),
        [
          profile.requestedService === 'psp-fit-review' &&
            t('a review of payment providers', 'проверить платёжных провайдеров'),
          profile.requestedService === 'sourcing-quote' &&
            t('the price of a search', 'цену подбора'),
        ],
      ],
      [
        t('Topics in the text, unchecked', 'Темы из текста, без проверки'),
        [words.list(profile.intake?.industries, industries)],
      ],
      [
        t('Came from', 'Откуда пришли'),
        origins
          .filter(([key]) => row.attribution?.[key])
          .map(
            ([key, name]) =>
              `${name}: ${key === 'entry' ? word(row.attribution[key], language) : row.attribution[key]}`,
          ),
      ],
      [t('Queue', 'Очередь'), [words.queues[profile.intake?.route]]],
    ] as [string, unknown[]][]
  ).flatMap(([name, values]) => {
    const text = values.filter(Boolean).join(' · ');
    return text ? [[name, text] as [string, string]] : [];
  });
  const between = (other: string) =>
    report.introductions.find(
      (item) =>
        [item.demand_id, item.supply_id].includes(row.id) &&
        [item.demand_id, item.supply_id].includes(other),
    );
  const anonymous = row.company_name === 'Company not yet supplied';
  return (
    <article className="desk-record" ref={sheet} tabIndex={-1} aria-labelledby="desk-record">
      <header>
        <button className="desk-link" onClick={close}>
          <ArrowLeft size={16} aria-hidden="true" />
          {t('All requests', 'Все заявки')}
        </button>
        <h2 id="desk-record">
          {anonymous ? row.contacts || companyLabel(row.company_name, language) : row.company_name}
        </h2>
        <p className="desk-lead">
          {[row.reference, day(row.created_at, language), !anonymous && row.contacts]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>
      <section className="desk-record-brief">
        {points.length > 0 ? (
          <>
            <ol className="desk-message">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ol>
            <details className="desk-form">
              <summary>{t('The whole message', 'Сообщение целиком')}</summary>
              <p className="desk-message">{profile.message}</p>
            </details>
          </>
        ) : (
          <p className="desk-message">
            {profile.message || t('No message was left.', 'Сообщения не оставили.')}
          </p>
        )}
        <dl className="desk-facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <DeskForm
          title={t('Correct the task', 'Уточнить задачу')}
          busy={busy}
          initial={{
            side: row.side === 'unclassified' ? '' : row.side,
            industry: row.industry,
            companyType: profile.companyType,
            targetType: profile.targetType,
            countries: profile.countries,
            capabilities: profile.capabilities,
          }}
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
              options: industries.map((item) => ({ id: item.id, name: label(item, language) })),
            },
            {
              key: 'companyType',
              name: t('Who they are', 'Кто они'),
              options: companyTypes.map((item) => ({ id: item.id, name: label(item, language) })),
              optional: true,
            },
            {
              key: 'targetType',
              name: t('Whom they look for', 'Кого ищут'),
              options: companyTypes.map((item) => ({ id: item.id, name: label(item, language) })),
              optional: true,
            },
            {
              key: 'countries',
              name: t('Countries', 'Страны'),
              options: countries.map((item) => ({ id: item.id, name: label(item, language) })),
              multiple: true,
            },
            {
              key: 'capabilities',
              name: t('What exactly', 'Что именно'),
              options: capabilities.map((item) => ({ id: item.id, name: label(item, language) })),
              multiple: true,
              hint: t(
                'After a change the check starts over: the company has to be verified and to agree again.',
                'После изменения проверка начинается заново: компанию надо снова проверить и спросить согласие.',
              ),
            },
          ]}
          action={t('Save the task', 'Сохранить задачу')}
          onSubmit={(values) => {
            const local = countries.filter((item) => values.countries.includes(item.id));
            return act(() =>
              request('/opportunities/' + row.id, 'PATCH', {
                profile: {
                  ...values,
                  methods: (profile.methods ?? []).filter((method: string) =>
                    local.some((item) => item.methods.includes(method)),
                  ),
                  settlementCurrencies: (profile.settlementCurrencies ?? []).filter(
                    (currency: string) => local.some((item) => item.currency === currency),
                  ),
                  message: profile.message ?? '',
                },
              }),
            );
          }}
        />
      </section>
      <aside>
        <Decision
          row={row}
          busy={busy}
          save={(body) => act(() => request('/opportunities/' + row.id, 'PATCH', body))}
        />
      </aside>
      <section className="desk-record-work">
        <h3>{t('Who could suit them', 'Кто им подходит')}</h3>
        {detail.candidates.length ? (
          <div className="desk-records">
            {detail.candidates.map((candidate: Row) => {
              const other = report.opportunities.find((item) => item.id === candidate.id);
              const introduction = between(candidate.id);
              return (
                <article key={candidate.id}>
                  <span className="desk-folio">{candidate.reference}</span>
                  <h4>{requestTitle(other, language)}</h4>
                  <p>
                    {[
                      words.list(candidate.countries, countries),
                      words.list(candidate.capabilities, capabilities),
                      words.methods(candidate.methods),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  {introduction ? (
                    <span className={'status-tag ' + introduction.status}>
                      {word(introduction.status, language)}
                    </span>
                  ) : row.share_consent && other?.share_consent ? (
                    <DeskForm
                      title={t('Introduce them', 'Познакомить')}
                      busy={busy}
                      fields={[
                        {
                          key: 'evidence',
                          name: t(
                            'What you agreed on and who allowed it',
                            'О чём договорились и кто разрешил',
                          ),
                          type: 'textarea',
                          longest: 1500,
                        },
                      ]}
                      action={t('Record the introduction', 'Записать знакомство')}
                      onSubmit={(values) =>
                        act(() =>
                          request('/introductions', 'POST', {
                            ...values,
                            demandId: row.side === 'need' ? row.id : candidate.id,
                            supplyId: row.side === 'offer' ? row.id : candidate.id,
                          }),
                        )
                      }
                    />
                  ) : (
                    <p className="desk-lead">
                      {t(
                        'Both companies have to agree to be introduced first.',
                        'Сначала обе компании должны согласиться на знакомство.',
                      )}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <Empty>
            {t(
              'No one yet. Verified and qualified requests from the other side appear here when the country, the industry and the need are the same.',
              'Пока никого. Здесь появятся проверенные и отобранные заявки другой стороны, у которых совпали страна, отрасль и задача.',
            )}
          </Empty>
        )}
        {report.sourcingLeads?.some(
          (lead) => lead.id === row.id && (lead.quoteRequested || detail.candidates.length === 0),
        ) && <SourcingOffer key={row.id} profile={detail.profile} />}
        <h3>{t('History', 'История')}</h3>
        <DeskForm
          title={t('Add a note', 'Добавить заметку')}
          busy={busy}
          fields={[
            {
              key: 'note',
              name: t('What happened', 'Что произошло'),
              type: 'textarea',
              shortest: 1,
              longest: 3000,
            },
          ]}
          action={t('Save the note', 'Сохранить заметку')}
          onSubmit={(values) =>
            act(() => request('/opportunities/' + row.id + '/notes', 'POST', values))
          }
        />
        <ol className="desk-history">
          {detail.events.map((event: { id: number; at: string; kind: string; detail: string }) => (
            <li key={event.id}>
              <time dateTime={event.at}>{moment(event.at, language)}</time>
              <strong>{word(event.kind, language)}</strong>
              <p>{historyLine(event, language)}</p>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}

export function DeskRequests(props: Props) {
  const { report, record, open } = props;
  const { t, language } = useLocale();
  const words = useWords();
  const [query, setQuery] = useState('');
  const [stage, setStage] = useState('');
  const [queue, setQueue] = useState('');
  const [source, setSource] = useState('');
  const [due, setDue] = useState(false);
  if (record) return <RequestRecord key={record.row.id} {...props} record={record} />;
  const late = (row: Row) =>
    !!row.follow_up && row.follow_up <= localDay() && !finished.includes(row.status);
  const sources = [
    ...new Set(report.opportunities.map((row) => row.attribution?.source).filter(Boolean)),
  ] as string[];
  const rows = report.opportunities.filter(
    (row) =>
      (!stage || row.status === stage) &&
      (!queue || row.profile.intake?.route === queue) &&
      (!source || row.attribution?.source === source) &&
      (!due || late(row)) &&
      searchText(row).includes(query.trim().toLowerCase()),
  );
  const filters: [string, string, (value: string) => void, string, [string, string][]][] = [
    [
      t('Stage', 'Этап'),
      stage,
      setStage,
      t('Any', 'Любой'),
      stages.map((code) => [code, word(code, language)]),
    ],
    [t('Messages', 'Сообщения'), queue, setQueue, t('All', 'Все'), Object.entries(words.queues)],
    [
      t('Source', 'Источник'),
      source,
      setSource,
      t('Any', 'Любой'),
      sources.map((name) => [name, name]),
    ],
  ];
  return (
    <section aria-labelledby="desk-requests">
      <h2 id="desk-requests">{t('Requests', 'Заявки')}</h2>
      {report.opportunities.length > 0 ? (
        <>
          <div className="desk-fields desk-tools">
            <label data-wide>
              <span>{t('Search', 'Поиск')}</span>
              <input
                type="search"
                value={query}
                placeholder={t('Company, country or word', 'Компания, страна, слово')}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {filters.map(([name, value, set, any, options]) =>
              options.length ? (
                <label key={name}>
                  <span>{name}</span>
                  <select value={value} onChange={(event) => set(event.target.value)}>
                    <option value="">{any}</option>
                    {options.map(([id, text]) => (
                      <option key={id} value={id}>
                        {text}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null,
            )}
            <label data-check>
              <span>{t('Time to get in touch', 'Пора связаться')}</span>
              <input
                type="checkbox"
                checked={due}
                onChange={(event) => setDue(event.target.checked)}
              />
            </label>
          </div>
          <p className="desk-lead" role="status">
            {t('Shown', 'Показано')}: {rows.length} / {report.opportunities.length}
          </p>
          <table className="desk-table">
            <thead>
              <tr>
                <th scope="col">{t('Request', 'Заявка')}</th>
                <th scope="col">{t('Wants', 'Чего хочет')}</th>
                <th scope="col">{t('Countries', 'Страны')}</th>
                <th scope="col">{t('Stage', 'Этап')}</th>
                <th scope="col">{t('Next contact', 'Следующий контакт')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <button
                      id={'desk-request-' + row.id}
                      className="desk-open"
                      onClick={() => void open(row.id)}
                    >
                      {requestTitle(row, language)}
                    </button>
                    <small>
                      {row.reference} · {day(row.created_at, language)}
                    </small>
                    <small>{row.contacts}</small>
                  </td>
                  <td>
                    {words.wants(row)}
                    <small>{words.list([row.industry], industries) || row.profile.category}</small>
                    {row.profile.intake && !row.profile.intake.classified && (
                      <small>{words.queues[row.profile.intake.route]}</small>
                    )}
                  </td>
                  <td>{words.list(row.profile.countries, countries) || row.profile.markets}</td>
                  <td>
                    <span className={'status-tag ' + row.status}>{word(row.status, language)}</span>
                    <small>{word(row.verification, language)}</small>
                  </td>
                  <td data-late={late(row) || undefined}>
                    {row.follow_up && day(row.follow_up, language)}
                    {row.owner && <small>{row.owner}</small>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <Empty>
              {t('Nothing matches. Clear a filter.', 'Ничего не нашлось. Уберите фильтр.')}
            </Empty>
          )}
        </>
      ) : (
        <Empty>
          {t(
            'No requests yet. Everything sent from the site appears here.',
            'Заявок пока нет. Здесь появится всё, что пришлют с сайта.',
          )}
        </Empty>
      )}
    </section>
  );
}
