import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { Arrow, Onward, Sign } from '../components/Ink';
import { NLink } from '../components/NetworkLayout';
import { WorkspaceDeck } from '../components/WorkspaceDeck';
import { useLocale } from '../locale';
import { TornEdges } from '../edition/TornEdges';
import { clothOf } from '../edition/plate-cloth';
import { countries, label } from '../network';
import {
  becomePartner,
  forgetSession,
  openWorkspace,
  requestCode,
  savedSession,
  signIn,
  signOut,
  suggestCode,
  type AccountError,
  type Partner,
  type WorkspaceThread,
} from '../account';
import { loadThread, savedThreads, threadPath, type ThreadStation } from '../threads';
import '../edition/workspace.css';

/* The workspace: every request a participant has sent, where each one stands, the markets and
   providers behind them, and the partner programme. It works in this browser from the first
   request; a sign-in by email code carries it to any device. */
type Pair = [string, string];
type State = {
  status: 'idle' | 'loading' | 'ready';
  threads: WorkspaceThread[];
  email: string;
  session: string;
  partner: Partner | null;
};
const order: ThreadStation[] = ['tied', 'read', 'confirmed', 'introduced', 'sealed'];
const numerals = ['I', 'II', 'III', 'IV', 'V'];
const stationName: Record<ThreadStation, Pair> = {
  tied: ['Tag tied', 'Бирка привязана'],
  read: ['Brief under the loupe', 'Бриф под лупой'],
  confirmed: ['Brief confirmed', 'Бриф подтверждён'],
  introduced: ['Introduction', 'Знакомство'],
  sealed: ['Seal set', 'Печать поставлена'],
};
const claimName: Record<string, Pair> = {
  pending: ['Source being checked', 'Источник проверяем'],
  accepted: ['Source confirmed', 'Источник подтверждён'],
  disputed: ['Source disputed', 'Источник спорный'],
  rejected: ['Not attributed', 'Не засчитано'],
};

/** The thread that moved last comes first, as in any inbox; a tie goes to the newer request. */
const lastMove = (thread: WorkspaceThread) =>
  thread.view.stations.reduce(
    (latest, station) => (station.at && station.at > latest ? station.at : latest),
    thread.view.closedAt || thread.view.receivedAt || '',
  );
const byLastMove = (threads: WorkspaceThread[]) =>
  [...threads].sort(
    (a, b) =>
      lastMove(b).localeCompare(lastMove(a)) || b.view.receivedAt.localeCompare(a.view.receivedAt),
  );

/* The cover in two planes: the cloth and paper behind, the boy and his cord in front. As the page
   scrolls, the camera pushes in on the brass eyelet the cord runs through, the boy faster than the
   wall, so the cord never leaves its eyelet. Under reduced motion it is a still picture. */
const plate = { width: 1586, height: 992, eyelet: [776, 268] as const };
const layerSet = (name: string) =>
  `/assets/workspace/${name}-800.webp 800w, /assets/workspace/${name}.webp ${plate.width}w`;

function CoverDepth() {
  const art = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = art.current;
    const image = box?.querySelector('img');
    if (!box || !image) return;
    const place = () => {
      // Where the eyelet lands once the plate is cropped to the box, as object-fit: cover does.
      const { width, height } = box.getBoundingClientRect();
      const [x, y] = getComputedStyle(image)
        .objectPosition.split(' ')
        .map((value) => (value.endsWith('%') ? parseFloat(value) / 100 : 0.5));
      const scale = Math.max(width / plate.width, height / plate.height);
      const left = (width - plate.width * scale) * x + plate.eyelet[0] * scale;
      const top = (height - plate.height * scale) * y + plate.eyelet[1] * scale;
      box.style.setProperty('--eyelet', `${left.toFixed(1)}px ${top.toFixed(1)}px`);
    };
    let frame = 0;
    const push = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / Math.max(1, box.offsetHeight)));
      box.style.setProperty('--push', progress.toFixed(4));
    };
    const scrolled = () => {
      if (!frame) frame = requestAnimationFrame(push);
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const observer = window.ResizeObserver ? new ResizeObserver(place) : null;
    observer?.observe(box);
    place();
    // Elsewhere the planes follow the scroll by themselves (workspace.css).
    if (!reduce.matches && !CSS.supports('animation-timeline: view()')) {
      push();
      window.addEventListener('scroll', scrolled, { passive: true });
    }
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', scrolled);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div
      className="ws-cover-art"
      aria-hidden="true"
      ref={art}
      style={clothOf('workspace') as CSSProperties}
    >
      <div className="pg-cover-plate">
        <img
          className="ws-cover-plate"
          src="/assets/workspace/contact-plate.webp"
          srcSet={layerSet('contact-plate')}
          sizes="(max-width: 740px) 66vw, 100vw"
          alt=""
          width={plate.width}
          height={plate.height}
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="pg-cover-plate" data-whole="">
        <img
          className="ws-cover-boy"
          src="/assets/workspace/contact-boy.webp"
          srcSet={layerSet('contact-boy')}
          sizes="(max-width: 740px) 66vw, 100vw"
          alt=""
          width={plate.width}
          height={plate.height}
          decoding="async"
          fetchPriority="high"
        />
      </div>
      <div className="pg-cover-foot">
        <i className="torn" data-at="foot" />
      </div>
    </div>
  );
}

export default function Workspace() {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(...pair);
  const [state, setState] = useState<State>({
    status: 'idle',
    threads: [],
    email: '',
    session: '',
    partner: null,
  });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    let gone = false;
    const saved = savedSession();
    // A first visit has nothing to look for: the page stays as the server printed it.
    if (saved || savedThreads().length)
      setState((shown) => ({ ...shown, status: shown.status === 'ready' ? 'ready' : 'loading' }));
    const local = async () => {
      const views = await Promise.allSettled(
        savedThreads().map(async (thread) => ({
          key: thread.key,
          view: await loadThread(thread.key),
        })),
      );
      return views.flatMap((result) =>
        result.status === 'fulfilled' && result.value.view
          ? [{ key: result.value.key, view: result.value.view }]
          : [],
      );
    };
    void (async () => {
      if (saved) {
        try {
          const space = await openWorkspace(saved.session);
          if (!gone)
            setState({
              status: 'ready',
              threads: byLastMove(space.threads),
              email: space.account.email,
              session: saved.session,
              partner: space.partner,
            });
          return;
        } catch (error) {
          if ((error as AccountError).status === 401) forgetSession();
        }
      }
      const threads = await local();
      if (!gone)
        setState({
          status: 'ready',
          threads: byLastMove(threads),
          email: '',
          session: '',
          partner: null,
        });
    })();
    return () => {
      gone = true;
    };
  }, [attempt]);

  const { threads, email, session, partner } = state;
  const signedIn = !!session;
  const loading = state.status === 'loading';
  const live = threads.filter((item) => item.view.state === 'open');
  const markets = [...new Set(threads.flatMap((item) => item.view.brief.countries))];
  const date = (iso: string, long = false) => {
    const value = iso ? new Date(iso) : null;
    return value && !Number.isNaN(value.getTime())
      ? new Intl.DateTimeFormat(language === 'ru' ? 'ru' : 'en-GB', {
          day: 'numeric',
          month: long ? 'long' : 'short',
          ...(long ? { year: 'numeric' } : {}),
        }).format(value)
      : '';
  };
  const today = date(new Date().toISOString(), true);
  const count = threads.length;
  const plural = (n: number, forms: [string, string, string]) => {
    const mod10 = n % 10,
      mod100 = n % 100;
    return forms[
      mod10 === 1 && mod100 !== 11
        ? 0
        : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
          ? 1
          : 2
    ];
  };
  const threadWord =
    language === 'ru'
      ? plural(count, ['нить', 'нити', 'нитей'])
      : count === 1
        ? 'thread'
        : 'threads';

  return (
    <div className="ws" data-signed-in={signedIn || undefined} data-loading={loading || undefined}>
      <section className="ws-cover" aria-labelledby="ws-title">
        <CoverDepth />
        <div className="ws-cover-page">
          <p className="ws-dateline">
            <span>VlaDDoS Network</span>
            <span>{today}</span>
            {signedIn && <span>{email}</span>}
          </p>
          <h1 id="ws-title" className="ws-masthead">
            {t('Workspace', 'Кабинет')}
          </h1>
          {loading ? (
            <p className="ws-lead" role="status">
              {t('Finding your threads…', 'Ищем ваши нити…')}
            </p>
          ) : count ? (
            <>
              <p className="ws-lead">
                {language === 'ru' ? (
                  <>
                    У вас <em>{count + ' ' + threadWord}</em>
                    {live.length < count ? `, в работе ${live.length}.` : '.'}
                  </>
                ) : (
                  <>
                    You hold <em>{count + ' ' + threadWord}</em>
                    {live.length < count ? `, ${live.length} in motion.` : '.'}
                  </>
                )}
              </p>
              <ol className="ws-coverlines">
                {threads.slice(0, 4).map(({ view }) => {
                  const station = Math.min(5, Math.max(1, view.station));
                  return (
                    <li key={view.reference} data-closed={view.state === 'closed' || undefined}>
                      <a href={'#' + view.reference}>
                        <i>{numerals[station - 1]}</i>
                        <span>
                          {view.state === 'closed'
                            ? t('Closed', 'Закрыта')
                            : pick(stationName[order[station - 1]])}
                        </span>
                        <code>{view.reference}</code>
                      </a>
                    </li>
                  );
                })}
              </ol>
              {count > 4 && (
                <p className="ws-coverlines-more">
                  <a href="#ws-threads">{t(`And ${count - 4} more`, `И ещё ${count - 4}`)}</a>
                </p>
              )}
            </>
          ) : (
            <>
              <p className="ws-lead">
                {t(
                  'Your requests will live here: which station each has reached and what to have ready. It starts with one message.',
                  'Здесь будут ваши заявки: на какой станции каждая и что подготовить. Всё начинается с одного сообщения.',
                )}
              </p>
              <NLink className="btn ws-button" to="/join">
                {t('Write a message', 'Написать сообщение')}
                <Arrow />
              </NLink>
            </>
          )}
          <div className="ws-access" id="ws-access">
            {signedIn ? (
              <p className="ws-signed">
                {t('Signed in as ', 'Вы вошли как ')}
                <b>{email}</b>.{' '}
                <button
                  type="button"
                  className="ws-quiet"
                  onClick={async () => {
                    await signOut();
                    reload();
                  }}
                >
                  {t('Sign out', 'Выйти')}
                </button>
              </p>
            ) : (
              <AccessSlip
                note={
                  count
                    ? t(
                        'This workspace lives in this browser. Sign in to open it on any device.',
                        'Кабинет пока живёт в этом браузере. Войдите, чтобы открыть его на любом устройстве.',
                      )
                    : t(
                        'Already sent a request from another device? Sign in to bring it here.',
                        'Уже писали с другого устройства? Войдите, и заявки появятся здесь.',
                      )
                }
                onSignedIn={reload}
              />
            )}
          </div>
        </div>
      </section>

      {count > 0 && (
        <section className="ws-threads" id="ws-threads" aria-labelledby="ws-threads-title">
          <TornEdges />
          <header className="ws-section-head">
            <p className="ws-folio">
              <i>01</i>
              {t('Threads', 'Нити')}
            </p>
            <h2 id="ws-threads-title">
              {t('Your ', 'Ваши ')}
              <em>{t('threads', 'нити')}</em>
            </h2>
            <p>
              {t(
                'A thread moves when its request moves: five stations from tag to seal. Each one opens its own page.',
                'Нить двигается вместе с заявкой: пять станций от бирки до печати. У каждой нити своя страница.',
              )}
            </p>
          </header>
          <ol className="ws-thread-list">
            {threads.map(({ key, view }, index) => (
              <ThreadEntry
                key={view.reference}
                threadKey={key}
                view={view}
                featured={index === 0}
                date={date}
              />
            ))}
          </ol>
        </section>
      )}
      {/* Before the first request the threads section shows the way a thread goes: the hands
          that tie its tag, then the five stations it passes. */}
      {count === 0 && !loading && (
        <section className="ws-threads ws-first" aria-labelledby="ws-first-title">
          <TornEdges />
          <div className="ws-first-grid">
            <p className="ws-folio">
              <i>01</i>
              {t('Threads', 'Нити')}
            </p>
            <div className="ws-first-words">
              <h2 id="ws-first-title">
                {t('How a thread ', 'Как идёт ')}
                <em>{t('moves', 'нить')}</em>
              </h2>
              <p>
                {t(
                  'Every request gets a brass tag with its number and a thread of five stations. This is the way it goes. Your first one starts with a message.',
                  'Каждая заявка получает бирку с номером и нить из пяти станций. Вот как она идёт. Ваша первая начнётся с сообщения.',
                )}
              </p>
            </div>
            <img
              className="ws-first-art"
              src="/assets/workspace/tie.webp"
              alt=""
              width={520}
              height={520}
              loading="lazy"
              decoding="async"
            />
            <div className="ws-first-way">
              <ol className="ws-first-stations" aria-label={t('Stations', 'Станции')}>
                {order.map((id, i) => (
                  <li key={id}>
                    <img
                      src={`/assets/workspace/station-${i + 1}.webp`}
                      alt=""
                      width={360}
                      height={360}
                      loading="lazy"
                      decoding="async"
                    />
                    <i aria-hidden="true">{numerals[i]}</i>
                    <span>{pick(stationName[id])}</span>
                  </li>
                ))}
              </ol>
              <NLink className="btn ws-button" to="/join">
                {t('Tie the first thread', 'Привязать первую нить')}
                <Arrow />
              </NLink>
            </div>
          </div>
        </section>
      )}

      <section className="ws-deck" aria-labelledby="ws-deck-title">
        <header className="ws-section-head">
          <p className="ws-folio">
            <i>02</i>
            {t('The deck', 'Колода')}
          </p>
          <h2 id="ws-deck-title">
            {t('Markets ', 'Рынки ')}
            <em>{t('and providers', 'и провайдеры')}</em>
          </h2>
          <p>
            {markets.length
              ? t(
                  'The markets from your requests, and the corridors where we checked providers against their own documents. Turn a card over.',
                  'Рынки из ваших заявок и коридоры, где мы сверили провайдеров по их собственным документам. Переверните карту.',
                )
              : t(
                  'The corridors where we checked providers against their own documents. Turn a card over.',
                  'Коридоры, где мы сверили провайдеров по их собственным документам. Переверните карту.',
                )}
          </p>
        </header>
        <WorkspaceDeck markets={markets} />
      </section>

      <PartnerDesk
        number="03"
        session={session}
        partner={partner}
        onPartner={(next) => setState((shown) => ({ ...shown, partner: next }))}
      />
    </div>
  );
}

function ThreadEntry({
  threadKey,
  view,
  featured,
  date,
}: {
  threadKey: string;
  view: WorkspaceThread['view'];
  featured: boolean;
  date: (iso: string, long?: boolean) => string;
}) {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(...pair);
  const line = useRef<HTMLDivElement>(null);
  const closed = view.state === 'closed';
  const station = Math.min(5, Math.max(1, view.station));
  useEffect(() => {
    const node = line.current;
    if (!featured || !node) return;
    let engine: { destroy(): void } | undefined;
    let gone = false;
    void import('../edition/thread-line').then(({ mountThreadLine }) => {
      if (!gone) engine = mountThreadLine(node, { station, closed });
    });
    return () => {
      gone = true;
      engine?.destroy();
    };
  }, [featured, station, closed]);
  const market = countries
    .filter((item) => view.brief.countries.includes(item.id))
    .map((item) => label(item, language))
    .join(', ');
  return (
    <li
      className="ws-thread"
      id={view.reference}
      data-featured={featured || undefined}
      data-closed={closed || undefined}
    >
      <p className="ws-thread-numeral" aria-hidden="true">
        <img
          src={`/assets/workspace/station-${station}.webp`}
          alt=""
          width={360}
          height={360}
          loading="lazy"
          decoding="async"
        />
        <span>{numerals[station - 1]}</span>
      </p>
      <div className="ws-thread-words">
        <h3>
          {closed ? t('Thread closed', 'Нить закрыта') : pick(stationName[order[station - 1]])}
          <span className="ws-hidden">
            {t(`, station ${station} of 5`, `, станция ${station} из 5`)}
          </span>
        </h3>
        <p className="ws-thread-meta">
          <code>{view.reference}</code>
          <span>
            {t('received', 'получена')} {date(view.receivedAt)}
          </span>
          {market && <span>{market}</span>}
          {view.brief.methods.length > 0 && <span>{view.brief.methods.join(', ')}</span>}
        </p>
      </div>
      <ol className="ws-thread-track" aria-label={t('Stations', 'Станции')}>
        {order.map((id, i) => (
          <li
            key={id}
            data-reached={i < station || undefined}
            aria-current={!closed && i === station - 1 ? 'step' : undefined}
          >
            <i aria-hidden="true">{numerals[i]}</i>
            <span>{pick(stationName[id])}</span>
            {i < station && view.stations[i]?.at && <small>{date(view.stations[i].at!)}</small>}
          </li>
        ))}
      </ol>
      {featured && (
        <div className="thread-line ws-thread-line" ref={line}>
          <canvas aria-hidden="true" />
        </div>
      )}
      <NLink className="ws-thread-open" to={threadPath(threadKey)}>
        {t('Open the thread', 'Открыть нить')}
        <Arrow />
      </NLink>
    </li>
  );
}

const errorText: Record<string, Pair> = {
  'email-invalid': ['Check the email address.', 'Проверьте адрес почты.'],
  'code-limit': [
    'Too many codes for this address. Try again in an hour.',
    'Слишком много кодов на этот адрес. Попробуйте через час.',
  ],
  'mail-unavailable': [
    'Sign-in by email is not connected yet. Your workspace works in this browser.',
    'Вход по почте ещё не подключён. Кабинет работает в этом браузере.',
  ],
  'mail-failed': [
    'The email did not go out. Try again in a minute.',
    'Письмо не ушло. Попробуйте через минуту.',
  ],
  'code-expired': ['This code has expired. Ask for a new one.', 'Код устарел. Запросите новый.'],
  'code-locked': [
    'Too many wrong tries. Ask for a new code.',
    'Слишком много неверных попыток. Запросите новый код.',
  ],
  'code-invalid': ['Enter the six digits from the email.', 'Введите шесть цифр из письма.'],
};

function AccessSlip({ note, onSignedIn }: { note: string; onSignedIn: () => void }) {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(...pair);
  const id = useId();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [address, setAddress] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  const explain = (failure: AccountError) => {
    if (failure.code === 'code-wait')
      return t(
        `You can ask for a new code in ${failure.wait ?? 30} s.`,
        `Новый код можно запросить через ${failure.wait ?? 30} с.`,
      );
    if (failure.code === 'code-wrong')
      return t(
        `That code does not match. Tries left: ${failure.left}.`,
        `Код не подходит. Осталось попыток: ${failure.left}.`,
      );
    if (failure.code && errorText[failure.code]) return pick(errorText[failure.code]);
    if (failure.status === 429)
      return t('Too many attempts. Try again later.', 'Слишком много попыток. Попробуйте позже.');
    return t(
      'We could not reach the server. Check the connection.',
      'Нет связи с сервером. Проверьте соединение.',
    );
  };
  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await requestCode(address, language);
      setStep('code');
      setCode('');
      setWait(30);
      requestAnimationFrame(() => codeInput.current?.focus());
    } catch (failure) {
      const reason = failure as AccountError;
      if (reason.code === 'code-wait') {
        setStep('code');
        setWait(reason.wait ?? 30);
      }
      setError(explain(reason));
    } finally {
      setBusy(false);
    }
  };
  const submit = async (value: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await signIn(address, value);
      onSignedIn();
    } catch (failure) {
      setError(explain(failure as AccountError));
      if ((failure as AccountError).code !== 'code-wrong') setCode('');
    } finally {
      setBusy(false);
    }
  };
  const enter = (event: FormEvent) => {
    event.preventDefault();
    void submit(code);
  };
  const digits = code.padEnd(6, ' ').slice(0, 6).split('');
  return (
    <div className="ws-slip" data-step={step}>
      <h2 className="ws-slip-title">{t('Sign in with a code', 'Вход по коду')}</h2>
      <p className="ws-slip-note">{note}</p>
      {step === 'email' ? (
        <form className="ws-slip-form" onSubmit={send} noValidate>
          <label htmlFor={id + 'email'}>{t('Work email', 'Рабочая почта')}</label>
          <div className="ws-slip-row">
            <input
              id={id + 'email'}
              type="email"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="name@company.com"
              aria-invalid={!!error || undefined}
              aria-describedby={error ? id + 'error' : id + 'fine'}
            />
            <button
              type="submit"
              className="btn ws-button"
              disabled={busy || !address.trim()}
              aria-busy={busy || undefined}
            >
              {busy ? t('Sending…', 'Отправляем…') : t('Send me a code', 'Прислать код')}
              <Arrow />
            </button>
          </div>
          <p className="ws-slip-fine" id={id + 'fine'}>
            {t(
              'No password. The code arrives by email and works for 10 minutes.',
              'Без пароля. Код придёт письмом и действует 10 минут.',
            )}
          </p>
        </form>
      ) : (
        <form className="ws-slip-form" onSubmit={enter} noValidate>
          <label htmlFor={id + 'code'}>
            {t('Code sent to ', 'Код отправлен на ')}
            <b>{address.trim().toLowerCase()}</b>
          </label>
          <div className="ws-code">
            <input
              ref={codeInput}
              id={id + 'code'}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) => {
                const next = event.target.value.replace(/\D/g, '').slice(0, 6);
                setCode(next);
                // The sixth digit sends the code: nobody has to look for the button.
                if (next.length === 6 && next !== code) void submit(next);
              }}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? id + 'error' : undefined}
            />
            <span className="ws-code-cells" aria-hidden="true">
              {digits.map((digit, i) => (
                <span key={i} data-filled={digit.trim() ? '' : undefined}>
                  {digit.trim()}
                </span>
              ))}
            </span>
          </div>
          <div className="ws-slip-row">
            <button
              type="submit"
              className="btn ws-button"
              disabled={busy || code.length !== 6}
              aria-busy={busy || undefined}
            >
              {busy ? t('Checking…', 'Проверяем…') : t('Sign in', 'Войти')}
              <Arrow />
            </button>
            <button
              type="button"
              className="ws-quiet"
              disabled={busy || wait > 0}
              onClick={() => void send()}
            >
              {wait > 0
                ? t(`Send again in ${wait} s`, `Ещё раз через ${wait} с`)
                : t('Send again', 'Прислать ещё раз')}
            </button>
            <button
              type="button"
              className="ws-quiet"
              onClick={() => {
                setStep('email');
                setError('');
                setCode('');
              }}
            >
              {t('Another address', 'Другой адрес')}
            </button>
          </div>
        </form>
      )}
      <p className="ws-slip-error" id={id + 'error'} role="alert">
        {error}
      </p>
    </div>
  );
}

function PartnerDesk({
  number,
  session,
  partner,
  onPartner,
}: {
  number: string;
  session: string;
  partner: Partner | null;
  onPartner: (partner: Partner) => void;
}) {
  const { language, t } = useLocale();
  const pick = (pair: Pair) => t(...pair);
  const id = useId();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const referrals = partner?.referrals ?? [];
  const moving = referrals.filter((item) => !item.closed).length;
  const confirmed = referrals.filter((item) => item.claim === 'accepted').length;
  const shown = partner ? partner.link.replace(/^https?:\/\/(www\.)?/, '') : 'vladdos.com/?ref=…';
  const join = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await becomePartner(session, name, code);
      onPartner(result.partner);
    } catch (failure) {
      const reason = failure as AccountError;
      setError(
        reason.code === 'code-taken'
          ? t('This code is taken. Try another.', 'Этот код занят. Попробуйте другой.')
          : reason.code === 'code-format'
            ? t(
                'Use 3 to 60 Latin letters, digits or dashes.',
                'Код: от 3 до 60 латинских букв, цифр или дефисов.',
              )
            : reason.code === 'name-missing'
              ? t(
                  'Write the name or company for the agreement.',
                  'Укажите имя или компанию для договора.',
                )
              : t('We could not save the code. Try again.', 'Не удалось сохранить код. Повторите.'),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="ws-partner" aria-labelledby="ws-partner-title" data-end="cloth">
      <i className="torn" data-at="head" aria-hidden="true" />
      <div className="ws-partner-words">
        <p className="ws-folio">
          <i>{number}</i>
          {t('Partners', 'Партнёрам')}
        </p>
        <h2 id="ws-partner-title">
          {t('Bring a deal, ', 'Приведите сделку, ')}
          <em>{t('share the revenue', 'разделите доход')}</em>
        </h2>
        <p className="ws-partner-lead">
          {t(
            'Introduce merchants, PSPs and teams. A link with your code marks where a request came from. Your share of the revenue from a deal you brought is fixed in an agreement before the introduction.',
            'Приводите мерчантов, PSP и команды. Ссылка с вашим кодом отмечает, откуда пришла заявка. Вашу долю дохода от приведённой сделки фиксируем в договоре до знакомства.',
          )}
        </p>
        <ol className="ws-partner-steps">
          <li>
            <b>{t('Link', 'Ссылка')}</b>
            {t('Get your own code and share the link.', 'Получите личный код и делитесь ссылкой.')}
          </li>
          <li>
            <b>{t('Request', 'Заявка')}</b>
            {t(
              'Each request through your link shows here with its station.',
              'Каждая заявка по ссылке видна здесь вместе со станцией.',
            )}
          </li>
          <li>
            <b>{t('Agreement', 'Договор')}</b>
            {t(
              'We confirm the source by hand. Payouts follow a signed agreement only.',
              'Источник подтверждаем вручную. Выплаты только по подписанному договору.',
            )}
          </li>
        </ol>
        <NLink className="ws-partner-sim" to="/tools#deal">
          <Onward
            words={t('Model a share in the deal simulator', 'Посчитать долю в симуляторе сделки')}
          />
        </NLink>
      </div>
      <div className="ws-partner-wall">
        {/* The boy slaps a blank sticker on the wall; the link is printed on it as real text,
            and while a code is being typed it shows there letter by letter. */}
        <div className="ws-wall">
          <img
            className="ws-wall-art"
            src="/assets/workspace/partner-wall.webp"
            srcSet="/assets/workspace/partner-wall-720.webp 720w, /assets/workspace/partner-wall.webp 1200w"
            sizes="(max-width: 740px) 60vw, (max-width: 1100px) 92vw, 44vw"
            alt=""
            width={1200}
            height={800}
            loading="lazy"
            decoding="async"
          />
          <div
            className="ws-sticker"
            data-empty={(!partner && !code) || undefined}
            data-draft={(!partner && !!code) || undefined}
          >
            <p className="ws-sticker-kicker">{t('Your link', 'Ваша ссылка')}</p>
            <p className="ws-sticker-link">
              {partner || code ? (
                <>
                  vladdos.com/?ref=<b>{partner ? partner.code : code}</b>
                </>
              ) : (
                shown
              )}
            </p>
          </div>
        </div>
        {partner && (
          <button
            type="button"
            className="btn ws-button ws-sticker-copy"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(partner.link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2400);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? <Sign name="check" /> : <Sign name="copy" />}
            {copied
              ? t('Link copied', 'Ссылка скопирована')
              : t('Copy the link', 'Скопировать ссылку')}
          </button>
        )}
        {partner ? (
          <div className="ws-partner-ledger">
            <dl className="ws-stats">
              <div>
                <dt>{t('Requests through your link', 'Заявок по ссылке')}</dt>
                <dd>{referrals.length}</dd>
              </div>
              <div>
                <dt>{t('In motion', 'В работе')}</dt>
                <dd>{moving}</dd>
              </div>
              <div>
                <dt>{t('Source confirmed', 'Источник подтверждён')}</dt>
                <dd>{confirmed}</dd>
              </div>
            </dl>
            {referrals.length > 0 ? (
              <ul className="ws-referrals">
                {referrals.slice(0, 6).map((item, index) => (
                  <li key={index}>
                    <span>
                      {new Intl.DateTimeFormat(language === 'ru' ? 'ru' : 'en-GB', {
                        day: 'numeric',
                        month: 'short',
                      }).format(new Date(item.receivedAt))}
                    </span>
                    <span>
                      {item.closed
                        ? t('Closed', 'Закрыта')
                        : pick(stationName[order[Math.max(0, item.station - 1)]])}
                    </span>
                    <span>{pick(claimName[item.claim] ?? claimName.pending)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ws-partner-fine">
                {t(
                  'No requests through your link yet. Only the station and the source check show here, never who wrote or what.',
                  'По ссылке пока не писали. Здесь видны только станция и проверка источника, а не кто и что написал.',
                )}
              </p>
            )}
          </div>
        ) : session ? (
          <form className="ws-partner-form" onSubmit={join} noValidate>
            <label htmlFor={id + 'name'}>
              {t('Name or company for the agreement', 'Имя или компания для договора')}
            </label>
            <input
              id={id + 'name'}
              autoComplete="organization"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (!edited) setCode(suggestCode(event.target.value));
              }}
              required
            />
            <label htmlFor={id + 'code'}>{t('Code in your link', 'Код в ссылке')}</label>
            <input
              id={id + 'code'}
              autoCapitalize="none"
              spellCheck={false}
              value={code}
              onChange={(event) => {
                setEdited(true);
                setCode(event.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''));
              }}
              placeholder="my-agency"
              required
            />
            <button
              type="submit"
              className="btn ws-button"
              disabled={busy || !name.trim() || code.length < 3}
              aria-busy={busy || undefined}
            >
              {busy ? t('Saving…', 'Сохраняем…') : t('Get my link', 'Получить ссылку')}
            </button>
            <p className="ws-slip-error" role="alert">
              {error}
            </p>
          </form>
        ) : (
          <p className="ws-partner-fine">
            {t('Sign in to get your link. ', 'Войдите, чтобы получить ссылку. ')}
            <a href="#ws-access">{t('Sign in with a code', 'Вход по коду')}</a>
          </p>
        )}
      </div>
    </section>
  );
}
