import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Arrow, Sign } from '../components/Ink';
import { NLink } from '../components/NetworkLayout';
import { PartnerOffer } from '../edition/PartnerOffer';
import { ThreadTag, tagDay } from '../edition/ThreadTag';
import { useLocale } from '../locale';
import { capabilities, countries, label } from '../network';
import { requestReader } from '../partnerOffers';
import {
  forgetThread,
  isThreadKey,
  loadThread,
  rememberThread,
  savedThreads,
  threadPath,
  type SavedThread,
  type ThreadStation,
  type ThreadView,
} from '../threads';

/* "Your thread": where a sent request stands. The page belongs to whoever holds the request's
   key, kept in this browser and in the private link; there is no password and no sign-up.
   It shows only what the desk has recorded: nothing here is a promise of timing. */
type View =
  | { status: 'idle' | 'empty' }
  | { status: 'loading' | 'missing' | 'offline'; key: string }
  | { status: 'ready'; key: string; data: ThreadView };
type Pair = [string, string];

const order: ThreadStation[] = ['tied', 'read', 'confirmed', 'introduced', 'sealed'];
const numerals = ['I', 'II', 'III', 'IV', 'V'];
const stations: Record<
  ThreadStation,
  { name: Pair; note: Pair; title: [Pair, Pair, Pair]; lead: Pair }
> = {
  tied: {
    name: ['Tag tied', 'Бирка привязана'],
    note: ['We have your message.', 'Сообщение у нас.'],
    title: [
      ['Your thread is ', 'Ваша нить '],
      ['tied', 'привязана'],
      ['.', '.'],
    ],
    lead: [
      'We have your message. Next we read it and put the brief together: the market, the method and what you need from a partner.',
      'Сообщение у нас. Дальше читаем его и собираем бриф: рынок, метод и задачу для партнёра.',
    ],
  },
  read: {
    name: ['Brief under the loupe', 'Бриф под лупой'],
    note: ['We read it and check the details.', 'Читаем и сверяем детали.'],
    title: [
      ['Your brief is ', 'Ваш бриф '],
      ['under the loupe', 'под лупой'],
      ['.', '.'],
    ],
    lead: [
      'We are reading your brief. Next we verify the company and look for a counterpart that fits.',
      'Читаем ваш бриф. Дальше проверяем компанию и подбираем подходящую вторую сторону.',
    ],
  },
  confirmed: {
    name: ['Brief confirmed', 'Бриф подтверждён'],
    note: ['Company and brief are verified.', 'Компания и бриф проверены.'],
    title: [
      ['Your brief is ', 'Ваш бриф '],
      ['confirmed', 'подтверждён'],
      ['.', '.'],
    ],
    lead: [
      'Your company and brief are verified. We are looking for a counterpart; an introduction happens only when both sides agree.',
      'Компания и бриф проверены. Подбираем вторую сторону; знакомим, только когда согласны обе.',
    ],
  },
  introduced: {
    name: ['Introduction', 'Знакомство'],
    note: ['Both sides agreed to talk.', 'Обе стороны согласны на разговор.'],
    title: [
      ['You have been ', 'Вас '],
      ['introduced', 'познакомили'],
      ['.', '.'],
    ],
    lead: [
      'Both sides agreed to talk, and we have introduced you. The conversation is yours now.',
      'Обе стороны согласились на разговор, и мы вас представили. Дальше вы общаетесь напрямую.',
    ],
  },
  sealed: {
    name: ['Seal set', 'Печать поставлена'],
    note: ['The sides reached an agreement.', 'Стороны договорились.'],
    title: [
      ['The deal is ', 'Сделка '],
      ['sealed', 'скреплена'],
      ['.', '.'],
    ],
    lead: [
      'Both sides reached an agreement. This thread is complete.',
      'Стороны договорились. Эта нить завершена.',
    ],
  },
};
const asks: Record<string, Pair> = {
  market: ['Which country should we focus on?', 'В какой стране ищем партнёра?'],
  goal: ['What would you like a partner to do?', 'Чем вам может помочь партнёр?'],
  entity: ['Which legal entity would sign the agreement?', 'Какое юрлицо будет заключать договор?'],
};

export default function Thread() {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(...pair);
  const route = useLocation();
  const navigate = useNavigate();
  const [view, setView] = useState<View>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const [others, setOthers] = useState<SavedThread[]>([]);
  const [copied, setCopied] = useState(false);
  const line = useRef<HTMLDivElement>(null);
  const loaded = useRef(0);

  useEffect(() => {
    const linked = route.hash.slice(1);
    const key = isThreadKey(linked) ? linked : savedThreads()[0]?.key;
    setCopied(false);
    if (!key) {
      setOthers([]);
      setView({ status: 'empty' });
      return;
    }
    // The address of this page is always the whole private link.
    if (linked !== key)
      history.replaceState(history.state, '', location.pathname + location.search + '#' + key);
    setOthers(savedThreads().filter((saved) => saved.key !== key));
    const controller = new AbortController();
    setView((shown) =>
      shown.status === 'ready' && shown.key === key ? shown : { status: 'loading', key },
    );
    loadThread(key, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        loaded.current = Date.now();
        if (!data) return setView({ status: 'missing', key });
        rememberThread({ reference: data.reference, key, at: data.receivedAt });
        setView({ status: 'ready', key, data });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setView((shown) =>
            shown.status === 'ready' && shown.key === key ? shown : { status: 'offline', key },
          );
      });
    return () => controller.abort();
  }, [route.hash, attempt]);

  // Coming back to the tab asks the desk again, at most once a minute.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - loaded.current > 60000)
        setAttempt((count) => count + 1);
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const data = view.status === 'ready' ? view.data : null;
  const key = 'key' in view ? view.key : '';
  const closed = data?.state === 'closed';
  const station = data ? Math.min(order.length, Math.max(1, data.station)) : 0;
  const waiting = view.status === 'idle';
  // Before a thread is known the cloth shows the five grommets alone.
  useEffect(() => {
    const node = line.current;
    if (waiting || !node) return;
    let engine: { destroy(): void } | undefined;
    let gone = false;
    void import('../edition/thread-line').then(({ mountThreadLine }) => {
      if (!gone) engine = mountThreadLine(node, { station, closed: !!closed });
    });
    return () => {
      gone = true;
      engine?.destroy();
    };
  }, [waiting, data?.reference, station, closed]);

  const day = (iso: string | null) => {
    const date = iso ? new Date(iso) : null;
    return date && !Number.isNaN(date.getTime())
      ? new Intl.DateTimeFormat(language === 'ru' ? 'ru' : 'en-GB', {
          day: 'numeric',
          month: 'short',
        }).format(date)
      : '';
  };
  const current = data ? stations[order[station - 1]] : null;
  const title: [string, string, string] = closed
    ? [t('This thread is ', 'Эта нить '), t('closed', 'закрыта'), '.']
    : current
      ? [pick(current.title[0]), pick(current.title[1]), pick(current.title[2])]
      : view.status === 'empty'
        ? [t('A thread starts with ', 'Нить начинается с '), t('a message', 'сообщения'), '.']
        : view.status === 'missing'
          ? [t('This link opens ', 'Эта ссылка ничего '), t('nothing', 'не открывает'), '.']
          : [t('Your ', 'Ваша '), t('thread', 'нить'), ''];
  const lead = closed
    ? t(
        'We closed this request. If something has changed, write a new message.',
        'Мы закрыли эту заявку. Если что-то изменилось, напишите новое сообщение.',
      )
    : current
      ? pick(current.lead)
      : view.status === 'empty'
        ? t(
            'Send one, and the cord ties a brass tag with your reference. This page then shows where your request stands. No password, no sign-up.',
            'Отправьте его, и шнур привяжет латунную бирку с номером заявки. После этого здесь видно, где заявка сейчас. Без пароля и регистрации.',
          )
        : view.status === 'missing'
          ? t(
              'The key in this link does not match a thread. Check that the whole link was copied.',
              'Ключ в этой ссылке не подходит ни к одной нити. Проверьте, что ссылка скопирована целиком.',
            )
          : view.status === 'offline'
            ? t(
                'We could not load your thread. Check the connection and try again.',
                'Не удалось загрузить нить. Проверьте соединение и повторите попытку.',
              )
            : t('Finding your thread…', 'Ищем вашу нить…');

  const names = (items: { id: string; en: string; ru: string }[], ids: string[]) =>
    items.filter((item) => ids.includes(item.id)).map((item) => label(item, language));
  const cues = data
    ? [
        {
          id: 'market',
          name: t('Market', 'Рынок'),
          value: names(countries, data.brief.countries).join(', '),
        },
        { id: 'method', name: t('Method', 'Метод'), value: data.brief.methods.join(', ') },
        {
          id: 'goal',
          name: t('Goal', 'Задача'),
          value: names(
            capabilities,
            data.brief.capabilities.filter((id) => id !== 'local-methods'),
          )
            .slice(0, 3)
            .join(', '),
        },
      ]
    : [];
  const ask = data && asks[data.ask] ? pick(asks[data.ask]) : '';
  const forget = () => {
    if (key) forgetThread(key);
    navigate({ pathname: route.pathname, search: route.search, hash: '' }, { replace: true });
    setAttempt((count) => count + 1);
  };

  return (
    <div className="thread-view" data-state={view.status} data-closed={closed || undefined}>
      <section
        className="thread-cloth"
        data-end={data && view.status === 'ready' ? undefined : 'cloth'}
      >
        {data && view.status === 'ready' && (
          <i className="torn" data-at="foot" aria-hidden="true" />
        )}
        <div className="thread-head">
          <div className="thread-words">
            <p className="thread-kicker">
              {t('Your thread', 'Ваша нить')}
              {data && (
                <>
                  <i aria-hidden="true" />
                  <code>{data.reference}</code>
                </>
              )}
            </p>
            <h1 aria-live="polite">
              {title[0]}
              <em>{title[1]}</em>
              {title[2]}
            </h1>
            <p className="thread-lead">{lead}</p>
            {view.status === 'offline' && (
              <button
                type="button"
                className="btn thread-button"
                onClick={() => setAttempt((count) => count + 1)}
              >
                <Sign name="turn" />
                {t('Try again', 'Повторить')}
              </button>
            )}
            {(view.status === 'empty' || view.status === 'missing' || closed) && (
              <NLink className="btn thread-button" to="/join">
                {t('Write a message', 'Написать сообщение')}
                <Arrow />
              </NLink>
            )}
            {view.status === 'missing' && (
              <button type="button" className="thread-quiet" onClick={forget}>
                {t('Forget this link on this device', 'Забыть эту ссылку на этом устройстве')}
              </button>
            )}
          </div>
          {data && (
            <ThreadTag reference={data.reference} caption={tagDay(data.receivedAt, language)} />
          )}
        </div>
        <div className="thread-stations">
          <div className="thread-line" ref={line}>
            <canvas aria-hidden="true" />
          </div>
          <ol aria-label={t('Stations of a request', 'Станции заявки')}>
            {order.map((id, i) => {
              const reached = !!data && i < station;
              const here = !!data && !closed && i === station - 1;
              return (
                <li
                  key={id}
                  data-reached={reached || undefined}
                  aria-current={here ? 'step' : undefined}
                >
                  <img
                    className="thread-station-art"
                    src={`/assets/workspace/station-${i + 1}.webp`}
                    alt=""
                    width={360}
                    height={360}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className="thread-numeral">{numerals[i]}</span>
                  <strong>{pick(stations[id].name)}</strong>
                  <small>
                    {reached ? day(data.stations[i]?.at ?? null) : pick(stations[id].note)}
                  </small>
                </li>
              );
            })}
          </ol>
        </div>
      </section>
      {data && view.status === 'ready' && (
        <section className="thread-paper">
          <div className="thread-columns">
            <div className="thread-block">
              <h2>{t('What we read in your message', 'Что мы прочли в сообщении')}</h2>
              <ul className="thread-cues">
                {cues.map((cue) => (
                  <li key={cue.id} data-on={cue.value ? '' : undefined}>
                    <span>{cue.name}</span>
                    <b>{cue.value || t('not mentioned yet', 'пока не указано')}</b>
                  </li>
                ))}
              </ul>
              <p className="thread-fine">
                {t(
                  'Read from your words automatically. A person confirms it with you.',
                  'Прочитано из ваших слов автоматически. Человек уточнит это у вас.',
                )}
              </p>
            </div>
            <div className="thread-block">
              <h2>{t('What to have ready', 'Что подготовить')}</h2>
              {ask ? (
                <p className="thread-ask">{ask}</p>
              ) : (
                <p>
                  {closed
                    ? t('Nothing: this thread is closed.', 'Ничего: эта нить закрыта.')
                    : t(
                        'Nothing for now. We reply to the contact you left.',
                        'Пока ничего. Ответим на контакт, который вы оставили.',
                      )}
                </p>
              )}
              {ask && (
                <p className="thread-fine">
                  {t(
                    'We will ask this when we reply to the contact you left.',
                    'Спросим об этом, когда ответим на оставленный контакт.',
                  )}
                </p>
              )}
            </div>
            <div className="thread-block">
              <h2>{t('This page is yours', 'Эта страница — ваша')}</h2>
              <p>
                {t(
                  'It opens in this browser, or anywhere by your private link. Anyone with the link sees this status, so share it with care.',
                  'Она открывается в этом браузере или где угодно по личной ссылке. Статус видит каждый, у кого есть ссылка, поэтому делитесь ею осторожно.',
                )}
              </p>
              <div className="thread-actions">
                <button
                  type="button"
                  className="btn thread-button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        location.origin + location.pathname + location.search + '#' + key,
                      );
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? <Sign name="check" /> : <Sign name="copy" />}
                  {copied
                    ? t('Link copied', 'Ссылка скопирована')
                    : t('Copy private link', 'Скопировать личную ссылку')}
                </button>
                <button type="button" className="thread-quiet" onClick={forget}>
                  {t('Forget on this device', 'Забыть на этом устройстве')}
                </button>
              </div>
            </div>
          </div>
          {!closed && (
            <PartnerOffer place="thread" className="thread-offer" {...requestReader(data.brief)} />
          )}
          {others.length > 0 && (
            <nav
              className="thread-others"
              aria-label={t('Other threads on this device', 'Другие нити на этом устройстве')}
            >
              <h2>{t('Other threads on this device', 'Другие нити на этом устройстве')}</h2>
              <ul>
                {others.map((saved) => (
                  <li key={saved.key}>
                    <NLink to={threadPath(saved.key)} animate={false}>
                      <code>{saved.reference}</code>
                      <span>{day(saved.at)}</span>
                    </NLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {!closed && (
            <p className="thread-more">
              <NLink to="/join">
                {t('Write another message', 'Написать ещё одно сообщение')}
                <Arrow />
              </NLink>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
