import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';
import partners from '../../shared/partner-programs.json' with { type: 'json' };
import { day, moment, type Row } from '../desk';
import { useLocale } from '../locale';
import { cryptoFit, label } from '../network';
import type { OfferPlace } from '../partnerOffers';
import { placeKinds, quickPlaces } from '../quickSearch';
import { change, chartMarks, everyDay, grouped, waitsFor, type GrowthReport } from '../traffic';
import { counted } from '../wording';
import { Empty } from './DeskForm';
import { Arrow, Plus } from './Ink';

const places: Record<OfferPlace, [en: string, ru: string]> = {
  'crypto-check': ['Crypto check', 'Проверка криптоприёма'],
  'fee-audit': ['Fee audit', 'Аудит комиссий'],
  'provider-check': ['Provider check', 'Проверка PSP'],
  'route-plan': ['Route plan', 'Платёжный маршрут'],
  deal: ['Deal simulator', 'Расчёт сделки'],
  country: ['Country page', 'Страница страны'],
  receipt: ['Message received', 'Сообщение получено'],
  thread: ['Request page', 'Страница заявки'],
};
/* The pages the quick search does not list, or lists under a name too short for this screen. */
const pages: Record<string, [en: string, ru: string]> = {
  '/': ['Home page', 'Главная'],
  '/tools': ['Tools', 'Инструменты'],
  '/thread': places.thread,
  [cryptoFit.path]: places['crypto-check'],
  '/privacy': ['Privacy', 'Конфиденциальность'],
  '/terms': ['Terms', 'Условия'],
};

/* Views day by day. The best day is named; the pointer and the arrow keys name any other, and the
   table under the columns has them all. */
function DailyViews({ views }: { views: { day: string; views: number }[] }) {
  const { t, language } = useLocale();
  const [at, setAt] = useState<number | null>(null);
  const most = Math.max(...views.map((item) => item.views));
  const marks = chartMarks(most);
  const top = marks[marks.length - 1];
  const number = (value: number) => value.toLocaleString(language);
  const best = views.findIndex((item) => item.views === most);
  const shown = at ?? best;
  const inWords = (item: { views: number }) =>
    number(item.views) +
    ' ' +
    counted(item.views, language, ['view', 'views'], ['просмотр', 'просмотра', 'просмотров']);
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * views.length);
    setAt(Math.min(views.length - 1, Math.max(0, index)));
  };
  const step = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    setAt((index) => Math.min(views.length - 1, Math.max(0, (index ?? views.length - 1) + by)));
  };
  return (
    <figure className="desk-daily">
      <div
        className="desk-plot"
        role="group"
        tabIndex={0}
        aria-label={t(
          `Views by day. The most, ${inWords(views[best])}, on ${day(views[best].day, 'en')}. The arrow keys go from day to day.`,
          `Просмотры по дням. Больше всего, ${inWords(views[best])}, — ${day(views[best].day, 'ru')}. Стрелки переходят от дня к дню.`,
        )}
        onPointerMove={follow}
        onPointerDown={follow}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setAt(null)}
        onFocus={() => setAt((index) => index ?? views.length - 1)}
        onBlur={() => setAt(null)}
        onKeyDown={step}
      >
        {marks.map((mark) => (
          <i key={mark} style={{ bottom: (mark / top) * 100 + '%' }}>
            <span>{number(mark)}</span>
          </i>
        ))}
        <ol aria-hidden="true">
          {views.map((item, index) => (
            <li key={item.day} data-shown={index === shown || undefined}>
              {item.views > 0 && <span style={{ height: (item.views / top) * 100 + '%' }} />}
            </li>
          ))}
        </ol>
        <p
          className="desk-tip"
          role="status"
          style={{ '--at': ((shown + 0.5) / views.length) * 100 + '%' } as object}
        >
          <strong>{inWords(views[shown])}</strong> {day(views[shown].day, language)}
        </p>
      </div>
      <figcaption>
        <span>{day(views[0].day, language)}</span>
        <span>{t('today', 'сегодня')}</span>
      </figcaption>
      <details className="unfold desk-form">
        <summary>
          <Plus />
          {t('The same as a table', 'То же таблицей')}
        </summary>
        <div
          className="desk-counts"
          role="region"
          tabIndex={0}
          aria-label={t('Views by day', 'Просмотры по дням')}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">{t('Day', 'День')}</th>
                <th scope="col">{t('Views', 'Просмотры')}</th>
              </tr>
            </thead>
            <tbody>
              {[...views].reverse().map((item) => (
                <tr key={item.day}>
                  <td>{day(item.day, language)}</td>
                  <td>{number(item.views)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

type Line = { id: string; name: string; note?: string; count: number };
/* Names by size, a bar under each. */
function Ranked({ lines }: { lines: Line[] }) {
  const { language } = useLocale();
  const most = Math.max(...lines.map(({ count }) => count));
  return (
    <ol className="desk-ranked">
      {lines.map(({ id, name, note, count }) => (
        <li key={id}>
          <span>
            {name}
            {note && <small>{note}</small>}
          </span>
          <b>{count.toLocaleString(language)}</b>
          <i aria-hidden="true" style={{ width: (count / most) * 100 + '%' }} />
        </li>
      ))}
    </ol>
  );
}

/** Who came, from where and where they went on to, with the partners' links and the guides. */
export function TrafficDesk({
  load,
  fail,
  refreshed,
  affiliates,
}: {
  load: (days: number) => Promise<GrowthReport>;
  fail: (error: unknown) => void;
  /** Changes whenever the desk has been read again. */
  refreshed: unknown;
  affiliates: Row[];
}) {
  const { t, language } = useLocale();
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<GrowthReport | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let gone = false;
    setLoading(true);
    load(days)
      .then(
        (data) => !gone && setReport(data),
        (error) => !gone && fail(error),
      )
      .finally(() => !gone && setLoading(false));
    return () => {
      gone = true;
    };
  }, [days, refreshed]);

  const heading = (
    <>
      <h2 id="desk-traffic">{t('Traffic', 'Посещаемость')}</h2>
      <div className="desk-actions" role="group" aria-label={t('Period', 'Период')}>
        {[7, 30, 90].map((count) => (
          <button
            key={count}
            type="button"
            className="chip"
            aria-pressed={days === count}
            onClick={() => setDays(count)}
          >
            {t(`${count} days`, `${count} дней`)}
          </button>
        ))}
      </div>
    </>
  );
  if (!report)
    return (
      <section aria-labelledby="desk-traffic" aria-busy={loading}>
        {heading}
        <p role="status">
          {loading
            ? t('Loading…', 'Загружаем…')
            : t('The figures did not come. Press Refresh.', 'Цифры не пришли. Нажмите «Обновить».')}
        </p>
      </section>
    );

  const { traffic, articles, sources } = report;
  const { totals, before } = traffic;
  const number = (value: number) => value.toLocaleString(language);
  const titles = new Map(
    quickPlaces(language, articles).map(({ path, kind, title }) => [
      path,
      kind === 'check' ? `${label(placeKinds.check, language)}: ${title}` : title,
    ]),
  );
  const pageName = (path: string) =>
    path in pages ? t(...pages[path]) : (titles.get(path) ?? path);
  const pageNames = (rows: { path: string }[]) =>
    [...new Set(rows.map(({ path }) => pageName(path)))].join(', ');
  const placeName = (place: string) =>
    place in places ? t(...places[place as OfferPlace]) : place;
  const sourceName = (source: string) =>
    source === 'direct' ? t('Direct, no source given', 'Напрямую, источник не назван') : source;
  const programName = (id: string) => partners.programs.find((item) => item.id === id)?.name ?? id;
  const affiliateName = (code: string) =>
    affiliates.find((item) => item.code === code)?.name ?? code;
  const shift = change(totals.views, before);
  const sums = [
    {
      name: t('Page views', 'Просмотры страниц'),
      value: totals.views,
      note:
        shift === null
          ? ''
          : shift === 0
            ? t(
                `the same as in the ${days} days before`,
                `столько же, сколько за ${days} дней до этого`,
              )
            : t(
                `${Math.abs(shift)}% ${shift > 0 ? 'more' : 'fewer'} than in the ${days} days before`,
                `на ${Math.abs(shift)} % ${shift > 0 ? 'больше' : 'меньше'}, чем за ${days} дней до этого`,
              ),
    },
    { name: t('Clicks to partners', 'Переходы к партнёрам'), value: totals.partners },
    { name: t('Clicks to providers', 'Переходы к провайдерам'), value: totals.clicks },
    { name: t('Visits by a partner code', 'Визиты по коду партнёра'), value: totals.referrals },
  ];
  const clicksOf = (id: string) => traffic.partners.filter(({ program }) => program === id);
  const waiting = articles.filter(({ status }) => status === 'ready');
  const published = articles.filter(({ status }) => status === 'published');

  return (
    <section aria-labelledby="desk-traffic" aria-busy={loading} data-loading={loading || undefined}>
      {heading}
      <dl className="desk-sums desk-visits">
        {sums.map(({ name, value, note }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{number(value)}</dd>
            {note && <dd className="desk-change">{note}</dd>}
          </div>
        ))}
      </dl>
      {totals.views > 0 ? (
        <DailyViews key={traffic.since} views={everyDay(traffic)} />
      ) : (
        <Empty>{t('No views in these days.', 'За эти дни просмотров нет.')}</Empty>
      )}
      <p className="desk-lead">
        {t(
          'Visitors who asked not to be tracked, and robots, are not counted. The counters are kept for 90 days.',
          'Посетителей, которые просят не отслеживать их, и роботов мы не считаем. Счётчики хранятся 90 дней.',
        )}
      </p>

      <h2 id="desk-partners">{t('Partner links', 'Партнёрские ссылки')}</h2>
      <p className="desk-lead">
        {t(
          'A programme is offered to visitors once its link is in shared/partner-programs.json. Of two that suit the same visitor, the higher one is shown.',
          'Программу предлагаем посетителям, когда её ссылка стоит в shared/partner-programs.json. Из двух подходящих показываем ту, что выше.',
        )}
      </p>
      <table className="desk-table" aria-labelledby="desk-partners">
        <thead>
          <tr>
            <th scope="col">{t('Programme', 'Программа')}</th>
            <th scope="col">{t('Clicks', 'Переходы')}</th>
            <th scope="col">{t('Terms', 'Условия')}</th>
          </tr>
        </thead>
        <tbody>
          {partners.programs.map((program) => {
            const clicks = clicksOf(program.id);
            const latest = clicks
              .map((row) => row.latest)
              .sort()
              .at(-1);
            return (
              <tr key={program.id}>
                <td>
                  <strong>{program.name}</strong>
                  <span className={'status-tag ' + (program.link ? 'accepted' : 'closed')}>
                    {program.link
                      ? t('Link in place', 'Ссылка стоит')
                      : t('No link yet', 'Ссылки нет')}
                  </span>
                  <small>{label(program.suits, language)}</small>
                </td>
                <td data-name={t('Clicks', 'Переходы')}>
                  <span>
                    {number(clicks.reduce((sum, row) => sum + row.clicks, 0))}
                    {latest && (
                      <small>
                        {t('last on', 'последний')} {moment(latest, language)}
                      </small>
                    )}
                  </span>
                </td>
                <td>
                  <a
                    className="desk-link"
                    href={program.terms}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {new URL(program.terms).hostname.replace(/^www\./, '')}
                    <Arrow way="out" />
                  </a>
                  <small>
                    {t('read', 'прочитано')} {day(program.checked, language)}
                  </small>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {traffic.partnerLog.length > 0 && (
        <details className="unfold desk-form">
          <summary>
            <Plus />
            {t(
              'Every click, to check against a partner’s report',
              'Каждый переход, для сверки с отчётом партнёра',
            )}
          </summary>
          <ol className="desk-history">
            {traffic.partnerLog.map((click, index) => (
              <li key={click.at + index}>
                <time dateTime={click.at}>{moment(click.at, language)}</time>
                <strong>{programName(click.program)}</strong>
                <p>
                  {[placeName(click.place), pageName(click.path), sourceName(click.source)]
                    .filter((part, i, parts) => parts.indexOf(part) === i)
                    .join(' · ')}
                </p>
              </li>
            ))}
          </ol>
        </details>
      )}

      <div className="desk-halves">
        <section aria-labelledby="desk-sources">
          <h2 id="desk-sources">{t('Where they come from', 'Откуда приходят')}</h2>
          {traffic.sources.length ? (
            <Ranked
              lines={traffic.sources.map(({ source, views }) => ({
                id: source,
                name: sourceName(source),
                count: views,
              }))}
            />
          ) : (
            <Empty>{t('Nobody yet.', 'Пока никто.')}</Empty>
          )}
        </section>
        <section aria-labelledby="desk-pages">
          <h2 id="desk-pages">{t('What they read', 'Что читают')}</h2>
          {traffic.pages.length ? (
            <Ranked
              lines={traffic.pages.map(({ path, views }) => ({
                id: path,
                name: pageName(path),
                count: views,
              }))}
            />
          ) : (
            <Empty>{t('Nothing yet.', 'Пока ничего.')}</Empty>
          )}
        </section>
        <section aria-labelledby="desk-out">
          <h2 id="desk-out">{t('Which providers they open', 'К каким провайдерам уходят')}</h2>
          {traffic.clicks.length ? (
            <Ranked
              lines={grouped(
                traffic.clicks,
                ({ target }) => target,
                ({ clicks }) => clicks,
              ).map(({ name, count, rows }) => ({ id: name, name, note: pageNames(rows), count }))}
            />
          ) : (
            <Empty>{t('No clicks yet.', 'Переходов пока нет.')}</Empty>
          )}
        </section>
        <section aria-labelledby="desk-codes">
          <h2 id="desk-codes">{t('Whose partners sent them', 'Кто из партнёров привёл')}</h2>
          {traffic.referrals.length ? (
            <Ranked
              lines={traffic.referrals.map(({ code, visits, latest }) => ({
                id: code,
                name: affiliateName(code),
                note: `${code} · ${t('last on', 'последний')} ${day(latest, language)}`,
                count: visits,
              }))}
            />
          ) : (
            <Empty>
              {t(
                'No visits by a partner’s code yet. The codes are under Affiliates.',
                'Визитов по коду партнёра пока нет. Коды — в разделе «Аффилиаты».',
              )}
            </Empty>
          )}
        </section>
      </div>

      <h2 id="desk-guides">{t('Guides', 'Гайды')}</h2>
      <p className="desk-lead">
        {report.paused || !report.enabled
          ? t('New guides are paused.', 'Новые гайды на паузе.')
          : t(
              'One prepared guide comes out a day, once every source it cites has opened.',
              'Готовый гайд выходит раз в день, когда открылись все его источники.',
            )}{' '}
        {report.lastRun &&
          t('Last check: ', 'Последняя проверка: ') + moment(report.lastRun, language) + '.'}
      </p>
      <ul className="desk-tasks" aria-labelledby="desk-guides">
        {[...waiting, ...published].map((guide) => {
          const out = guide.status === 'published';
          const missing = out ? [] : waitsFor(guide, sources);
          return (
            <li key={guide.slug}>
              <div>
                <strong>{language === 'ru' ? guide.titleRu : guide.title}</strong>
                <small>
                  {out
                    ? t('Came out ', 'Вышел ') + day(guide.publishedAt, language)
                    : missing.length
                      ? missing.map((source) => (
                          <span key={source.id} className="desk-blocked">
                            {source.checked_at
                              ? t('Did not open: ', 'Не открылся источник: ')
                              : t('Not checked yet: ', 'Ещё не проверен источник: ')}
                            <a href={source.url} target="_blank" rel="noopener noreferrer">
                              {source.name}
                            </a>
                            {source.checked_at && ', ' + moment(source.checked_at, language)}
                          </span>
                        ))
                      : t('Next in line', 'Выйдет в свою очередь')}
                </small>
              </div>
              <span
                className={
                  'status-tag ' + (out ? 'accepted' : missing.length ? 'due' : 'introduced')
                }
              >
                {out
                  ? t('Published', 'Опубликован')
                  : missing.length
                    ? t('Waits for a source', 'Ждёт источник')
                    : t('Ready', 'Готов')}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
