import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { Arrow, Sign } from '../components/Ink';
import { NLink as Link } from '../components/NetworkLayout';
import { useGrowth, type Guide } from '../growth';
import { useLocale } from '../locale';
import { countries, label, paymentCostPath, paymentMethodLabel, regions } from '../network';
import { paymentRfpPath } from '../paymentRfp';
import { Kept } from '../edition/Kept';
import { NextSteps } from '../edition/NextSteps';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { TornEdges } from '../edition/TornEdges';
import { railNames } from '../edition/railData';
import { telegramUrl, telegramUsername } from '../telegram';
import { bound, counted, longDate, plain } from '../wording';
import { noteFigures } from './noteFigures';
import { Invitation, NotFound } from './NetworkPages';
import './reading.css';

/* The library and everything meant to be read: the contents page with each document the site has,
   a guide set like a magazine article with its checklist in the margin, and the two notices. */
export type ReadingPage = 'library' | 'note' | 'privacy' | 'terms';

/* ——— The contents page ——— */
function Entry({
  to,
  mark,
  under,
  title,
  children,
}: {
  to: string;
  mark: ReactNode;
  under?: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <Link to={to}>
      <span className="pg-contents-mark">
        <i>{mark}</i>
        {under}
      </span>
      <div>
        <h3>
          <Kept>{title}</Kept>
        </h3>
        {children && <p>{children}</p>}
      </div>
      <Arrow />
    </Link>
  );
}

function Library() {
  const { t, language } = useLocale();
  const { data, loaded } = useGrowth();
  const checks = __EVIDENCE__.checks;
  return (
    <>
      <PageCover
        art="knowledge"
        folio={t('Network library', 'Библиотека сети')}
        title={t('Payment', 'Гайды по')}
        accent={t('guides.', 'платежам.')}
        lead={t(
          'What to ask a payment partner, which documents to request and what to agree before an introduction.',
          'О чём спросить платёжного партнёра, какие документы запросить и что согласовать до знакомства.',
        )}
      />
      <section className="pg-band" aria-labelledby="knowledge-contents">
        <ChapterHead
          n="01"
          label={t('Guides', 'Гайды')}
          id="knowledge-contents"
          title={t('Read before', 'Прочитать перед')}
          accent={t('the call.', 'разговором.')}
        />
        <div className="pg-contents">
          {data.articles.map((note, i) => (
            <Entry
              key={note.slug}
              to={'/knowledge/' + note.slug}
              mark={i + 1}
              title={t(note.title, note.titleRu)}
            >
              {t(note.summary, note.summaryRu)}
            </Entry>
          ))}
          {!data.articles.length && (
            <p role="status">
              {t(
                loaded ? 'No field notes are available right now.' : 'Loading field notes…',
                loaded ? 'Сейчас нет доступных материалов.' : 'Загрузка материалов…',
              )}
            </p>
          )}
          <Entry
            to={paymentRfpPath}
            mark={data.articles.length + 1}
            under={t('Worksheet', 'Рабочий лист')}
            title={t('Payment provider RFP and scorecard', 'Шаблон RFP и таблица оценки PSP')}
          >
            {t(
              'Prepare a request for your market and compare what up to three providers can document.',
              'Подготовьте запрос под рынок и сравните, что подтверждают до трёх провайдеров.',
            )}
          </Entry>
        </div>
      </section>
      {checks.length > 0 && (
        <section className="pg-band pg-cloth" aria-labelledby="library-checks">
          <TornEdges />
          <ChapterHead
            n="02"
            label={t('Provider checks', 'Разборы провайдеров')}
            id="library-checks"
            title={t('Who onboards', 'Кто подключает')}
            accent={t('a foreign company?', 'иностранную компанию?')}
          />
          <div className="pg-contents">
            {checks.map((check) => {
              const market = countries.find(({ id }) => id === check.country);
              const published = check.providers.filter(({ fit }) => fit === 'documented').length;
              return (
                <Entry
                  key={check.id}
                  to={check.path}
                  mark={t(
                    `${published} of ${check.providers.length}`,
                    `${published} из ${check.providers.length}`,
                  )}
                  under={t('publish a model', 'описали схему')}
                  title={`${label(market, language)}, ${paymentMethodLabel(check.method, language)}`}
                >
                  {check.providers.map(({ name }) => name).join(', ')}. {t('Checked on', 'Сверено')}{' '}
                  {longDate(check.reviewed, language)}.
                </Entry>
              );
            })}
          </div>
        </section>
      )}
      <section className="pg-band" aria-labelledby="library-markets">
        <ChapterHead
          n="03"
          label={t('Market files', 'Досье рынков')}
          id="library-markets"
          title={t('How people pay', 'Как платят')}
          accent={t(`in ${countries.length} markets.`, `на ${countries.length} рынках.`)}
        />
        <div className="library-markets">
          {regions.map((region) => (
            <section key={region.id} aria-labelledby={'library-' + region.id}>
              <h3 id={'library-' + region.id}>{label(region, language)}</h3>
              <ul>
                {countries
                  .filter((market) => market.region === region.id)
                  .map((market) => (
                    <li key={market.id}>
                      <Link to={'/markets/' + market.id}>
                        <strong>{label(market, language)}</strong>
                        <span>{railNames(market.id)}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
      <Invitation />
    </>
  );
}

/* ——— A guide ——— */

/* The section under the reader's eye, so the contents can mark it. */
function useCurrentSection(slug: string) {
  const { hash } = useLocation();
  const [current, setCurrent] = useState('');
  useEffect(() => {
    if (hash.startsWith('#note-')) setCurrent(hash.slice(1));
  }, [hash]);
  useEffect(() => {
    const sections = [...document.querySelectorAll('.note [id^="note-"]')];
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const inView = new Set<Element>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries)
          if (isIntersecting) inView.add(target);
          else inView.delete(target);
        const first = sections.find((section) => inView.has(section));
        if (first) setCurrent(first.id);
      },
      { rootMargin: '-18% 0px -62%' },
    );
    sections.forEach((section) => watch.observe(section));
    return () => watch.disconnect();
  }, [slug]);
  return current;
}

/* Things to have ready, ticked off as they are done and copied into a letter or a task. */
function Checklist({ note, items }: { note: Guide; items: string[] }) {
  const { t } = useLocale();
  const store = 'vladdos-note-' + note.slug;
  const [done, setDone] = useState<number[]>([]);
  const [copied, setCopied] = useState<'yes' | 'no' | ''>('');
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(store) || '[]');
      if (Array.isArray(saved))
        setDone(saved.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 50));
    } catch {
      /* Storage may be disabled. */
    }
  }, [store]);
  const toggle = (index: number) => {
    const next = done.includes(index) ? done.filter((n) => n !== index) : [...done, index];
    setDone(next);
    try {
      if (next.length) localStorage.setItem(store, JSON.stringify(next));
      else localStorage.removeItem(store);
    } catch {
      /* The ticks then last as long as this page. */
    }
  };
  const copy = async () => {
    const lines = items.map((item, i) => (done.includes(i) ? '[x] ' : '[ ] ') + item);
    try {
      await navigator.clipboard.writeText(
        plain([t(note.title, note.titleRu), ...lines, location.href.split('#')[0]].join('\n')),
      );
      setCopied('yes');
    } catch {
      const selection = getSelection();
      if (list.current && selection) selection.selectAllChildren(list.current);
      setCopied('no');
    }
  };
  const ready = items.filter((_, i) => done.includes(i)).length;
  return (
    <aside className="note-take" id="note-checklist" aria-labelledby="note-take-title">
      <div className="note-take-card">
        <h2 id="note-take-title">{t('Preparation checklist', 'Что подготовить')}</h2>
        <p className="note-take-count" role="status">
          <b>{ready}</b> {t('of', 'из')} {items.length} {t('ready', 'готово')}
        </p>
        <ul ref={list}>
          {items.map((item, index) => (
            <li key={item}>
              <label>
                <input
                  type="checkbox"
                  checked={done.includes(index)}
                  onChange={() => toggle(index)}
                />
                <span>{item}</span>
              </label>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-quiet" onClick={copy}>
          {copied === 'yes' ? <Sign name="check" /> : <Sign name="copy" />}
          {copied === 'yes' ? t('Copied', 'Скопировано') : t('Copy the list', 'Скопировать список')}
        </button>
        {copied === 'no' && (
          <p role="status">
            {t('The list is selected: copy it by hand.', 'Список выделен: скопируйте его вручную.')}
          </p>
        )}
      </div>
    </aside>
  );
}

const openingLine = /^(.{24,190}?[.!?])\s+(?=\p{Lu})([\s\S]+)$/u;

function Note({ note }: { note: Guide }) {
  const { t, language } = useLocale();
  const { data } = useGrowth();
  const current = useCurrentSection(note.slug);
  const checklist = (language === 'ru' ? note.checklistRu?.map(bound) : note.checklist) ?? [];
  const sources = data.sources.filter((source) => note.sourceIds.includes(source.id));
  const market = countries.find((country) => country.id === note.market);
  const words = note.sections.flatMap((section) => [
    t(section.body, section.bodyRu),
    ...(language === 'ru' ? section.bulletsRu : section.bullets),
  ]);
  const minutes = Math.max(1, Math.round(words.join(' ').split(/\s+/).length / 180));
  const facts = [
    { n: minutes, word: t('min to read', 'мин чтения') },
    checklist.length > 0 && {
      n: checklist.length,
      word: counted(
        checklist.length,
        language,
        ['check to take', 'checks to take'],
        ['пункт проверки', 'пункта проверки', 'пунктов проверки'],
      ),
    },
    sources.length > 0 && {
      n: sources.length,
      word: counted(
        sources.length,
        language,
        ['primary source', 'primary sources'],
        ['первоисточник', 'первоисточника', 'первоисточников'],
      ),
    },
  ].filter((fact) => !!fact);
  const updated =
    note.updatedAt && note.updatedAt.slice(0, 10) !== note.publishedAt?.slice(0, 10)
      ? note.updatedAt
      : '';
  const other = data.articles.filter((guide) => guide.slug !== note.slug);
  const evaluation = other.find(({ slug }) => slug === 'payment-partner-evaluation');
  const reconciliation = other.find(({ slug }) => slug === 'payment-reconciliation-checklist');
  const affiliate = note.role === 'affiliate';
  const next = [
    affiliate && {
      to: '/tools#deal',
      title: t('Split a commission', 'Разделить комиссию'),
      text: t(
        'See who is paid, from which money and when.',
        'Кому платят, из каких денег и когда.',
      ),
    },
    market && {
      to: '/markets/' + market.id,
      title: t(`How ${market.en} pays`, `Как платят: ${market.ru}`),
      text: railNames(market.id),
    },
    evaluation && {
      to: '/knowledge/' + evaluation.slug,
      title: t(evaluation.title, evaluation.titleRu),
      text: t('The checks to run before you sign.', 'Что проверить до договора.'),
    },
    reconciliation && {
      to: '/knowledge/' + reconciliation.slug,
      title: t(reconciliation.title, reconciliation.titleRu),
      text: t('Find the difference in a payout.', 'Как найти расхождение в выплате.'),
    },
    !affiliate && {
      to: market ? `${paymentRfpPath}?country=${market.id}` : paymentRfpPath,
      title: t('Compare up to three providers', 'Сравнить до трёх провайдеров'),
      text: t('One request, one scorecard.', 'Один запрос и одна таблица оценки.'),
    },
    !affiliate && {
      to: paymentCostPath,
      title: t('Audit your PSP fees', 'Проверить комиссии PSP'),
      text: t('What you really pay for a payment.', 'Сколько на самом деле стоит платёж.'),
    },
  ]
    .filter((step) => !!step)
    .slice(0, 3);
  return (
    <>
      <header className="pg-cover pg-cover-plain note-cover">
        <i className="brush" data-shape="a" aria-hidden="true" />
        <i className="torn" data-at="foot" aria-hidden="true" />
        <div className="pg-cover-page">
          <p className="pg-dateline">
            <Link to="/knowledge">{t('Field notes', 'Материалы')}</Link>
            <b>{note.author}</b>
            {note.publishedAt && (
              <b>
                <time dateTime={note.publishedAt}>{longDate(note.publishedAt, language)}</time>
              </b>
            )}
            {updated && (
              <b>
                {t('Updated', 'Обновлено')}{' '}
                <time dateTime={updated}>{longDate(updated, language)}</time>
              </b>
            )}
          </p>
          <h1 className="pg-masthead">
            <Kept>{t(note.title, note.titleRu)}</Kept>
          </h1>
          <p className="pg-lead">{t(note.summary, note.summaryRu)}</p>
          <dl className="note-facts">
            {facts.map(({ n, word }) => (
              <div key={word}>
                <dt>{word}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </header>
      <div className="pg-band note">
        <div className="note-page">
          <nav className="note-index" aria-label={t('In this note', 'В этом материале')}>
            <strong>{t('In this note', 'В этом материале')}</strong>
            <ol>
              {[
                ...note.sections.map((section) => ({
                  id: 'note-' + section.id,
                  title: t(section.heading, section.headingRu),
                })),
                ...(checklist.length
                  ? [
                      {
                        id: 'note-checklist',
                        title: t('Preparation checklist', 'Что подготовить'),
                      },
                    ]
                  : []),
              ].map(({ id, title }) => (
                <li key={id}>
                  <Link
                    to={`/knowledge/${note.slug}#${id}`}
                    aria-current={current === id ? 'location' : undefined}
                  >
                    {title}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
          <article className="note-body">
            {note.sections.map((section, i) => {
              const text = t(section.body, section.bodyRu).replaceAll('PAN', 'VlaDDoS Network');
              const [, opening, rest] = openingLine.exec(text) ?? [];
              const bullets = language === 'ru' ? section.bulletsRu.map(bound) : section.bullets;
              const Figure = noteFigures[`${note.slug}#${section.id}`];
              return (
                <section key={section.id} id={'note-' + section.id}>
                  <h2>
                    <i aria-hidden="true">{i + 1}</i>
                    {t(section.heading, section.headingRu)}
                  </h2>
                  <p>
                    {opening ? (
                      <>
                        <b>{opening}</b> {rest}
                      </>
                    ) : (
                      text
                    )}
                  </p>
                  {bullets.some(Boolean) && (
                    <ul className="note-points">
                      {bullets.filter(Boolean).map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  )}
                  {Figure && <Figure />}
                </section>
              );
            })}
            {sources.length > 0 && (
              <section className="note-sources" aria-labelledby="note-sources-title">
                <h2 id="note-sources-title">{t('Primary sources', 'Первоисточники')}</h2>
                <ul>
                  {sources.map((source) => (
                    <li key={source.id}>
                      <a href={source.url} target="_blank" rel="noreferrer">
                        {source.name} <Arrow way="out" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>
          {checklist.length > 0 && <Checklist key={note.slug} note={note} items={checklist} />}
        </div>
        <NextSteps steps={next} />
      </div>
      <Invitation market={market?.id} role={affiliate ? 'affiliate' : undefined} />
    </>
  );
}

/* ——— The two notices ——— */
type Clause = [en: string, ru: string, copy: string, copyRu: string];

const privacy: Clause[] = [
  [
    'Sending through Telegram',
    'Передача через Telegram',
    `You can review your complete message and open a private chat with @${telegramUsername}. Opening the chat does not send the message: you press Send in Telegram. The website cannot confirm delivery or issue a database receipt for this route. Telegram handles the message under its own terms and privacy policy. Do not post business details to the public community.`,
    `Вы можете проверить всё сообщение и открыть личный чат с @${telegramUsername}. Открытие чата не отправляет сообщение: вы нажимаете «Отправить» в Telegram. Сайт не подтверждает доставку и не выдаёт серверный номер для этого способа. Telegram обрабатывает сообщение по собственным условиям и политике конфиденциальности. Не публикуйте деловые сведения в общем сообществе.`,
  ],
  [
    'What we collect',
    'Какие данные собираем',
    'A submitted message can contain a business contact, company name, business context, industry, markets, payment methods and capabilities, operating and commercial details, and campaign or referral identifiers. We suggest topics and markets from your text using local rules. The server repeats this analysis on submission for internal routing. People review introductions. We record consent and issue a reference.',
    'В сообщении с сайта могут быть указаны деловой контакт, название компании, контекст задачи, индустрия, рынки, платёжные методы и возможности, операционные и коммерческие сведения, идентификаторы кампании или рекомендации. Тему и рынок подсказывают локальные правила. После отправки сервер повторяет разбор для сортировки сообщений. Решение о знакомстве принимает человек. Мы фиксируем согласие и присваиваем номер обращения.',
  ],
  [
    'Your workspace',
    'Ваш кабинет',
    'To sign in you give an email address, and our mail provider delivers a six-digit code that works for 10 minutes. There is no password. We keep the address, when you joined and were last there, and the requests you attached to the account. A sign-in lasts 30 days in the browser you used, or until you sign out. A partner sees how far a referred request has moved, never who sent it or what it says.',
    'Для входа вы указываете адрес почты, и почтовый сервис доставляет код из шести цифр, который действует 10 минут. Пароля нет. Мы храним адрес, даты регистрации и последнего визита и заявки, которые вы привязали к кабинету. Вход действует 30 дней в том браузере, где вы его выполнили, или до выхода. Партнёр видит, как далеко продвинулась заявка по его рекомендации, но не видит, кто её отправил и что в ней написано.',
  ],
  [
    'Why we use it',
    'Для чего используем',
    'To assess your enquiry, contact you, qualify potential partners, maintain commercial records and arrange an introduction with permission. A website enquiry is not permission to publish your profile or share your contact with every member.',
    'Для оценки обращения, связи с вами, проверки потенциальных партнёров, коммерческого учёта и согласованного знакомства. Обращение не означает разрешения на публикацию профиля или передачу контакта всем участникам.',
  ],
  [
    'What stays in your browser',
    'Что остаётся в вашем браузере',
    'The campaign or referral link that brought you and the number of your last receipt stay until you close the tab. Your scorecard, checklist ticks, private request links and workspace sign-in stay until you clear them.',
    'Ссылка кампании или рекомендации, по которой вы пришли, и номер последней квитанции хранятся до закрытия вкладки. Таблица оценки, отметки в чек-листах, личные ссылки на заявки и вход в кабинет хранятся, пока вы их не удалите.',
  ],
  [
    'What we count',
    'Что мы считаем',
    'How many times each page is opened, the site or campaign that brought the visit, visits that begin at a partner’s link, and clicks on links to providers and partners. For a partner’s offer we also keep the time of the click. No name, address or device is stored with any of it, and the counts are deleted after 90 days. With Do Not Track or Global Privacy Control switched on, we count nothing.',
    'Сколько раз открыта каждая страница, с какого сайта или кампании пришли, визиты по ссылке партнёра и переходы по ссылкам к провайдерам и партнёрам. Для предложения партнёра сохраняем и время перехода. Имя, адрес и устройство при этом не записываются, а через 90 дней счётчики удаляются. Если включён Do Not Track или Global Privacy Control, мы не считаем ничего.',
  ],
  [
    'Storage and access',
    'Хранение и доступ',
    'We use hosting, database and email providers to receive, store and answer website messages. A new request, with its contact, also reaches the owner of the network as a message in a private Telegram chat, which Telegram handles under its own terms. Access to Deal Desk requires an operations key or a one-time code sent to that chat. Your unfinished message is not saved anywhere until you send it.',
    'Для приёма, хранения и ответа на сообщения с сайта мы используем сервисы хостинга, базы данных и почты. Новая заявка вместе с контактом также приходит владельцу сети сообщением в личный чат Telegram; Telegram обрабатывает его по собственным условиям. Для доступа к Deal Desk нужен операционный ключ или одноразовый код, который приходит в этот чат. Незаконченное сообщение нигде не сохраняется, пока вы его не отправите.',
  ],
  [
    'Your choices',
    'Ваш выбор',
    'Ask hello@vladdos.com to access, correct or delete your enquiry or your workspace, or withdraw permission for future introductions. Records are retained while needed for the enquiry and applicable commercial obligations. Do not submit sensitive financial or identity documents through this form.',
    'Напишите на hello@vladdos.com для доступа, исправления или удаления обращения или кабинета, а также для отзыва разрешения на будущие знакомства. Записи хранятся, пока нужны для обращения и применимых коммерческих обязательств. Не отправляйте чувствительные финансовые данные и документы через эту форму.',
  ],
];
const terms: Clause[] = [
  [
    'Scope',
    'Предмет',
    'VlaDDoS Network is a B2B partner sourcing and introduction service. It does not accept deposits, hold client funds, execute trades or provide payment processing through this website.',
    'VlaDDoS Network оказывает B2B-услуги поиска партнёров и организации знакомств. Сайт не принимает депозиты, не хранит клиентские средства, не исполняет сделки и не проводит платежи.',
  ],
  [
    'Review and eligibility',
    'Рассмотрение и допустимость',
    'Submitting an enquiry does not guarantee a response deadline, available provider, introduction, onboarding or commercial outcome. Each company remains responsible for its own due diligence and legal eligibility.',
    'Отправка обращения не гарантирует срок ответа, наличие провайдера, знакомство, подключение или коммерческий результат. Каждая компания отвечает за собственную проверку и допустимость деятельности.',
  ],
  [
    'Commercial terms',
    'Коммерческие условия',
    'Fees, referral attribution, reporting bases, exclusions and durations require a separate written agreement. No commission entitlement arises from a referral code alone. We disclose relevant commercial interests before an introduction.',
    'Оплата, авторство рекомендации, база отчётности, исключения и сроки требуют отдельного письменного соглашения. Код рекомендации сам по себе не создаёт права на комиссию. Коммерческая заинтересованность раскрывается до знакомства.',
  ],
  [
    'Confidentiality',
    'Конфиденциальность',
    'Share accurate information that you have authority to disclose. Contact and opportunity details are shared with counterparties only after permission is recorded. For questions or corrections, contact hello@vladdos.com.',
    'Передавайте достоверные сведения, которые вправе раскрывать. Контакты и детали возможности передаются контрагентам после фиксации разрешения. Вопросы и исправления: hello@vladdos.com.',
  ],
];

// The three things most readers come for, each said again in full further down.
const inShort: Record<'privacy' | 'terms', [string, string][]> = {
  privacy: [
    ['A person decides on every introduction.', 'О каждом знакомстве решает человек.'],
    [
      'Nobody gets your contact without your permission.',
      'Без вашего разрешения контакт никто не получит.',
    ],
    ['Ask, and we show, correct or delete it.', 'Попросите, и мы покажем, исправим или удалим.'],
  ],
  terms: [
    ['We introduce partners and never hold money.', 'Мы знакомим партнёров и не держим деньги.'],
    ['No fee without a signed agreement.', 'Без письменного договора платить не за что.'],
    ['Contacts are shared only after permission.', 'Контакты передаём только после разрешения.'],
  ],
};

/* An address or a handle in running text opens where it points. */
function linked(text: string): ReactNode {
  return text.split(new RegExp(`(hello@vladdos\\.com|@${telegramUsername})`)).map((part, i) =>
    part === 'hello@vladdos.com' ? (
      <a key={i} href="mailto:hello@vladdos.com">
        {part}
      </a>
    ) : part === '@' + telegramUsername ? (
      <a key={i} href={telegramUrl} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

function Notice({ type }: { type: 'privacy' | 'terms' }) {
  const { t, language } = useLocale();
  const isPrivacy = type === 'privacy';
  return (
    <>
      <header className="pg-cover pg-cover-plain note-cover">
        <i className="brush" data-shape="a" aria-hidden="true" />
        <i className="torn" data-at="foot" aria-hidden="true" />
        <div className="pg-cover-page">
          <p className="pg-dateline">
            <b>{isPrivacy ? t('Privacy', 'Конфиденциальность') : t('Terms', 'Условия')}</b>
            <b>{longDate(isPrivacy ? '2026-12-25' : '2026-10-27', language)}</b>
          </p>
          <h1 className="pg-masthead">
            {isPrivacy ? t('Your information.', 'Ваша информация.') : t('A clear', 'Понятная')}{' '}
            <em>
              {isPrivacy
                ? t('Handled with purpose.', 'С понятной целью.')
                : t('starting point.', 'точка отсчёта.')}
            </em>
          </h1>
          <p className="pg-lead">
            {isPrivacy
              ? t(
                  'This notice explains how the network handles partnership enquiries.',
                  'Как сеть обрабатывает обращения о партнёрстве.',
                )
              : t(
                  'Terms for enquiries and facilitated introductions.',
                  'Условия обращений и организации знакомств.',
                )}
          </p>
        </div>
      </header>
      <article className="pg-band notice">
        <ul className="notice-short" aria-label={t('In short', 'Коротко')}>
          {inShort[type].map(([en, ru]) => (
            <li key={en}>{t(en, ru)}</li>
          ))}
        </ul>
        {(isPrivacy ? privacy : terms).map(([en, ru, copy, copyRu]) => (
          <section key={en}>
            <h2>{t(en, ru)}</h2>
            <p>{linked(t(copy, copyRu))}</p>
          </section>
        ))}
      </article>
    </>
  );
}

function NotePage() {
  const { t } = useLocale();
  const { slug } = useParams();
  const { data, loaded } = useGrowth();
  const note = data.articles.find((guide) => guide.slug === slug);
  if (note) return <Note note={note} />;
  return loaded ? (
    <NotFound />
  ) : (
    <div className="pg-band">
      <p className="pg-span" role="status">
        {t('Loading field note…', 'Загрузка материала…')}
      </p>
    </div>
  );
}

export default function Reading({ page }: { page: ReadingPage }) {
  if (page === 'library') return <Library />;
  if (page === 'note') return <NotePage />;
  return <Notice type={page} />;
}
