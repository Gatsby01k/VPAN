import { CounterSeal, Engraving } from '../components/CounterpartArt';
import { PartnerMessage } from '../components/PartnerMessage';
import { ContactAddress } from '../components/ContactAddress';
import { SignatureArrow } from '../components/ConnectionProtocol';
import { useLocation, useParams } from 'react-router-dom';
import { useLocale } from '../locale';
import { countries, industries, label, paymentCostPath } from '../network';
import { NLink, Arrow } from '../components/NetworkLayout';
import { useGrowth } from '../growth';
import { ThreadLink } from '../components/Editorial';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { telegramUsername, telegramUrl } from '../telegram';
import { ParticipantEconomics } from '../components/CommercialOffer';
import { paymentRfpPath } from '../paymentRfp';
import { SettlementCalculator } from '../components/SettlementCalculator';

export function Invitation({ to = '/join' }: { to?: string }) {
  const { t } = useLocale();
  return (
    <section className="pg-end" aria-labelledby="page-end-title">
      <p className="pg-folio">
        <span>{t('The next connection', 'Следующее знакомство')}</span>
      </p>
      <h2 id="page-end-title">
        {t('What could we', 'Что мы можем')} <em>{t('build between us?', 'построить вместе?')}</em>
      </h2>
      <NLink className="btn" to={to}>
        {t('Start a conversation', 'Начать разговор')}
      </NLink>
    </section>
  );
}
const industryCopy: Record<string, [string, string]> = {
  payments: [
    'PSPs, aggregators and fintech companies looking for local infrastructure, distribution and payment relationships.',
    'PSP, агрегаторы и fintech-компании: локальная инфраструктура, дистрибуция и платёжные партнёрства.',
  ],
  igaming: [
    'Operators and suppliers exploring payment collection, payouts and market expertise. Business category acceptance is checked with each provider.',
    'Операторы и поставщики: приём платежей, выплаты и экспертиза рынков. Допустимость категории проверяется у каждого провайдера.',
  ],
  exchange: [
    'Exchanges and OTC businesses seeking liquidity and settlement counterparties. Entities, assets and corridors are reviewed before any introduction.',
    'Обменные и OTC-компании: контрагенты по ликвидности и расчётам. Юрлица, активы и направления проверяются до знакомства.',
  ],
  commerce: [
    'Digital merchants connecting with local acceptance, payout and expansion partners.',
    'Цифровые мерчанты: локальный приём платежей, выплаты и партнёры для расширения.',
  ],
  other: [
    'A specific B2B opportunity with a clear commercial use case. Tell us what the partnership would make possible.',
    'Конкретная B2B-возможность с понятной коммерческой целью. Расскажите, что даст партнёрство.',
  ],
};
const sectorMarks: Record<string, string> = {
  payments: 'M7 14h13l5-5m-5 0h5v5M25 22H12l-5 5m0-5v5h5',
  igaming: 'M16 7 25 18 16 29 7 18Z M16 12v12M11.5 18h9',
  exchange: 'M7 20a9 9 0 0 1 15-8l3 3m0-5v5h-5M25 16a9 9 0 0 1-15 8l-3-3m0 5v-5h5',
  commerce: 'M8 13 16 9l8 4v11l-8 4-8-4Zm0 0 8 4 8-4m-8 4v11m-5-17 8 4',
  other: 'M16 7v22M5 18h22m-18-7 14 14m0-14L9 25',
};

// The five sticker shapes on the industries cover, one per sector.
const burst =
  'M' +
  Array.from({ length: 24 }, (_, i) => {
    const angle = (Math.PI * i) / 12 - Math.PI / 2;
    const radius = i % 2 ? 20.5 : 28;
    return `${(32 + radius * Math.cos(angle)).toFixed(1)} ${(32 + radius * Math.sin(angle)).toFixed(1)}`;
  }).join('L') +
  'Z';
const sectorBadges: Record<string, string> = {
  payments: 'M32 5 54 13v17c0 15-9.5 24-22 29C19.5 54 10 45 10 30V13Z',
  igaming: 'M6 17h52v9a6 6 0 0 0 0 12v9H6v-9a6 6 0 0 0 0-12Z',
  exchange: 'M32 5a27 27 0 1 1 0 54a27 27 0 1 1 0-54Z',
  commerce: burst,
  other: 'M32 5 55.4 18.5v27L32 59 8.6 45.5v-27Z',
};

export function IndustryList() {
  const { language, t } = useLocale();
  return (
    <ul className="pg-stickers">
      {industries.map((item) => (
        <li key={item.id} className="pg-sticker">
          <svg className="pg-badge" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
            <path className="pg-badge-shape" d={sectorBadges[item.id]} />
            <path className="pg-badge-mark" d={sectorMarks[item.id]} transform="translate(16 14)" />
          </svg>
          <h2>{label(item, language)}</h2>
          <p>{industryCopy[item.id][language === 'ru' ? 1 : 0]}</p>
          <NLink className="pg-link" to={'/join?industry=' + item.id}>
            {t('Discuss a partnership', 'Обсудить партнёрство')}
            <Arrow />
          </NLink>
        </li>
      ))}
    </ul>
  );
}
export function Industries() {
  const { t } = useLocale();
  return (
    <>
      <PageCover
        art="industries"
        folio={t('Partnerships by sector', 'Партнёрства по отраслям')}
        title={t('Industries.', 'Индустрии.')}
        accent={t('One thread.', 'Одна нить.')}
        lead={t(
          'Explore the roles and capabilities we look for in each sector.',
          'Какие задачи и партнёрства мы рассматриваем в каждой отрасли.',
        )}
      >
        <NLink className="btn" to="/join">
          {t('Describe your task', 'Описать задачу')}
        </NLink>
      </PageCover>
      <section className="pg-band" aria-labelledby="industries-list">
        <ChapterHead
          n="01"
          label={t('Five sectors', 'Пять отраслей')}
          id="industries-list"
          title={t('Where we look', 'Где мы ищем')}
          accent={t('for partners.', 'партнёров.')}
        />
        <IndustryList />
      </section>
      <Invitation />
    </>
  );
}
// The path of a request is the thread it gets: the same five stations as the workspace.
const stationPath = [
  [
    'Tag tied',
    'Бирка привязана',
    'Write in your own words about your business and the partnership you have in mind.',
    'Расскажите своими словами о бизнесе и о том, с кем хотите работать.',
  ],
  [
    'Brief under the loupe',
    'Бриф под лупой',
    'We clarify the company, operating responsibility, evidence and commercial intent.',
    'Уточняем компанию, ответственность, подтверждения и коммерческую задачу.',
  ],
  [
    'Brief confirmed',
    'Бриф подтверждён',
    'Your company and brief are verified. An introduction happens only when both sides agree.',
    'Компания и бриф проверены. Знакомим, только когда согласны обе стороны.',
  ],
  [
    'Introduction',
    'Знакомство',
    'When a credible fit exists, we agree what can be shared and connect the relevant people.',
    'При обоснованном соответствии согласуем раскрытие информации и знакомим нужных людей.',
  ],
  [
    'Seal set',
    'Печать поставлена',
    'We track the discussion, attribution, agreed terms and evidenced outcomes.',
    'Отслеживаем обсуждение, авторство рекомендации, условия и подтверждённые результаты.',
  ],
];
const numerals = ['I', 'II', 'III', 'IV', 'V'];
const terms = [
  [
    'Partner sourcing',
    'Поиск партнёров',
    'A scoped research and sourcing project, with agreed deliverables and a fee.',
    'Исследование и поиск с согласованными результатами и стоимостью.',
  ],
  [
    'Deal origination',
    'Формирование сделки',
    'A success fee tied to an agreed and evidenced commercial milestone.',
    'Вознаграждение за согласованный и подтверждённый коммерческий результат.',
  ],
  [
    'Recurring revenue share',
    'Регулярный revenue share',
    'A contractual share of eligible partner revenue, with attribution, reporting and duration agreed in writing.',
    'Договорная доля от согласованной базы дохода партнёра: авторство, отчётность и срок фиксируются письменно.',
  ],
  [
    'Affiliate & strategic agreements',
    'Аффилиатские и стратегические соглашения',
    'Merchant referrals, sub-partner introductions and joint commercial mandates. Named beneficiaries, a defined fee base and clear collection and payout obligations.',
    'Рекомендации мерчантов, субпартнёры и совместные коммерческие задачи. Получатели, база комиссии, сбор и выплаты определяются договором.',
  ],
];
export function Network() {
  const { t } = useLocale();
  return (
    <>
      <PageCover
        art="network"
        folio={t('Operating model', 'Как мы работаем')}
        title={t('From message', 'От сообщения')}
        accent={t('to introduction.', 'до знакомства.')}
        lead={t(
          'We review your message, agree what may be shared, and connect both sides when the fit is clear.',
          'Проверяем задачу, согласуем раскрытие информации и знакомим стороны, когда видим основание для партнёрства.',
        )}
      >
        <NLink className="btn" to="/join">
          {t('Start a conversation', 'Начать разговор')}
        </NLink>
        <NLink className="pg-link" to="/network#commercial-model">
          {t('Read the commercial terms', 'Посмотреть условия работы')}
        </NLink>
      </PageCover>
      <section className="pg-band pg-cloth" aria-labelledby="network-path">
        <ChapterHead
          n="01"
          label={t('From message to introduction', 'От сообщения до знакомства')}
          id="network-path"
          title={t('Five stations.', 'Пять станций.')}
          accent={t('One thread.', 'Одна нить.')}
          lead={t(
            'Every request follows the same thread. You will see these stations in your workspace.',
            'Каждая заявка идёт по одной нити. Эти же станции вы увидите в своём кабинете.',
          )}
        />
        <ol className="pg-stations">
          {stationPath.map(([en, ru, copy, copyRu], i) => (
            <li key={en}>
              <img
                src={`/assets/workspace/station-${i + 1}.webp`}
                width="360"
                height="360"
                alt=""
                loading="lazy"
                decoding="async"
              />
              <i>{numerals[i]}</i>
              <h3>{t(en, ru)}</h3>
              <p>{t(copy, copyRu)}</p>
            </li>
          ))}
        </ol>
      </section>
      <ParticipantEconomics />
      <section
        className="pg-band pg-cloth"
        id="commercial-model"
        aria-labelledby="commercial-title"
      >
        <ChapterHead
          n="03"
          label={t('How our work is funded', 'Как оплачивается наша работа')}
          id="commercial-title"
          title={t('Clear terms.', 'Понятные условия.')}
          accent={t('Before the introduction.', 'До знакомства.')}
        />
        <ol className="pg-terms">
          {terms.map(([en, ru, desc, descRu], i) => (
            <li key={en}>
              <i>{numerals[i]}</i>
              <h3>{t(en, ru)}</h3>
              <p>{t(desc, descRu)}</p>
            </li>
          ))}
        </ol>
        <div className="pg-terms-notes">
          <p>
            {t(
              'Commercial interests and the responsible payer are disclosed before proceeding. Submitting a message creates no fee obligation, partnership entitlement or promise of a match.',
              'Коммерческая заинтересованность и плательщик раскрываются заранее. Отправка сообщения не создаёт обязательства по оплате, права на партнёрство или обещания подбора.',
            )}
          </p>
          <div>
            <strong>{t('Referral protection & reporting', 'Защита авторства и отчётность')}</strong>
            <p>
              {t(
                'Register the opportunity before an introduction. We review prior relationships and competing claims, then document who earns what, for how long, from which payer and on which reporting basis. Disputed attribution pauses affiliate releases. Recurring compensation follows statement-backed fees and the signed term; a link or submitted message alone creates no commission right.',
                'Зафиксируйте возможность до знакомства. Проверяются прежние отношения и конкурирующие заявки; получатели, сроки, плательщик и база отчётности фиксируются письменно. Споры приостанавливают выплаты. Регулярная комиссия опирается на подтверждённые отчёты и срок договора; ссылка или сообщение сами по себе права на вознаграждение не создают.',
              )}
            </p>
            <NLink className="btn btn-quiet" to="/tools#deal">
              {t('Simulate a commission split', 'Рассчитать доли партнёров')}
            </NLink>
          </div>
        </div>
      </section>
      <Invitation />
    </>
  );
}
export function Contact() {
  const { t } = useLocale();
  const artwork = '/assets/editorial/contact.webp';
  return (
    <div className="contact-edition">
      <section className="contact-postcard" aria-labelledby="contact-title">
        <div className="contact-plate" aria-hidden="true" data-page-art={artwork}>
          <img src={artwork} alt="" width="1586" height="992" fetchPriority="high" />
        </div>
        <div className="contact-heading">
          <CounterSeal className="contact-postmark" />
          <p className="world-label">{t('Direct contact', 'Прямая связь')}</p>
          <h1 id="contact-title">
            {t('Write', 'Напишите')} <em>{t('to us.', 'нам.')}</em>
          </h1>
        </div>
        <div className="contact-addresses">
          <ContactAddress
            label={t('Email', 'Почта')}
            address="hello@vladdos.com"
            href="mailto:hello@vladdos.com"
            copyLabel={t('Copy email address', 'Скопировать адрес почты')}
          />
          <ContactAddress
            label={t('Private Telegram', 'Личный Telegram')}
            address={'@' + telegramUsername}
            href={telegramUrl}
            external
            copyLabel={t('Copy Telegram username', 'Скопировать имя в Telegram')}
          />
        </div>
      </section>
      <div className="contact-directory">
        <section aria-labelledby="contact-message-title">
          <h2 id="contact-message-title">{t('Private message', 'Личное сообщение')}</h2>
          <PartnerMessage />
        </section>
        <section className="contact-community" aria-labelledby="contact-community-title">
          <h2 id="contact-community-title">{t('Community', 'Сообщество')}</h2>
          <a href="https://t.me/vladdos_network" target="_blank" rel="noopener noreferrer">
            @vladdos_network <SignatureArrow />
          </a>
          <p>
            {t(
              'A public Telegram community. For business enquiries, write to us directly.',
              'Публичное сообщество в Telegram. По деловым вопросам пишите нам лично.',
            )}
          </p>
        </section>
      </div>
    </div>
  );
}
export function Legal({ type }: { type: 'privacy' | 'terms' }) {
  const { t } = useLocale();
  const privacy = type === 'privacy';
  return (
    <>
      <PageCover
        folio={
          privacy
            ? t('Privacy · 14 Dec 2026', 'Конфиденциальность · 14 декабря 2026')
            : t('Terms · 27 Oct 2026', 'Условия · 27 октября 2026')
        }
        title={privacy ? t('Your information.', 'Ваша информация.') : t('A clear', 'Понятная')}
        accent={
          privacy
            ? t('Handled with purpose.', 'С понятной целью.')
            : t('starting point.', 'точка отсчёта.')
        }
        lead={
          privacy
            ? t(
                'This notice explains how the network handles partnership enquiries.',
                'Как сеть обрабатывает обращения о партнёрстве.',
              )
            : t(
                'Terms for enquiries and facilitated introductions.',
                'Условия обращений и организации знакомств.',
              )
        }
      />
      <article className="prose wrap">
        {(privacy
          ? [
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
                'В сообщении с сайта могут быть указаны деловой контакт, название компании, контекст задачи, индустрию, рынки, платёжные методы и возможности, операционные и коммерческие сведения, идентификаторы кампании или рекомендации. Тему и рынок подсказывают локальные правила. После отправки сервер повторяет разбор для сортировки сообщений. Решение о знакомстве принимает человек. Мы фиксируем согласие и присваиваем номер обращения.',
              ],
              [
                'Why we use it',
                'Для чего используем',
                'To assess your enquiry, contact you, qualify potential partners, maintain commercial records and arrange an introduction with permission. A website enquiry is not permission to publish your profile or share your contact with every member.',
                'Для оценки обращения, связи с вами, проверки потенциальных партнёров, коммерческого учёта и согласованного знакомства. Обращение не означает разрешения на публикацию профиля или передачу контакта всем участникам.',
              ],
              [
                'Storage and access',
                'Хранение и доступ',
                'We use hosting and database providers to receive and store website messages. Access to Deal Desk requires an operations credential. Your browser session may keep an unfinished draft. A confirmed website submission clears the draft containing your contact details. Language preference is stored locally.',
                'Для приёма и хранения сообщений с сайта мы используем сервисы хостинга и базы данных. Для доступа к Deal Desk нужен операционный ключ. В сессии браузера может храниться черновик. После подтверждения отправки через сайт черновик с контактами удаляется. Язык сохраняется локально.',
              ],
              [
                'Your choices',
                'Ваш выбор',
                'Ask hello@vladdos.com to access, correct or delete your enquiry or withdraw permission for future introductions. Records are retained while needed for the enquiry and applicable commercial obligations. Do not submit sensitive financial or identity documents through this form.',
                'Напишите на hello@vladdos.com для доступа, исправления, удаления обращения или отзыва разрешения на будущие знакомства. Записи хранятся, пока нужны для обращения и применимых коммерческих обязательств. Не отправляйте чувствительные финансовые данные и документы через эту форму.',
              ],
            ]
          : [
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
            ]
        ).map(([en, ru, copy, copyRu]) => (
          <section key={en}>
            <h2>{t(en, ru)}</h2>
            <p>{t(copy, copyRu)}</p>
          </section>
        ))}
      </article>
    </>
  );
}
export function NotFound() {
  const { t } = useLocale();
  return (
    <PageCover
      art="404"
      folio={t('404 · End of this thread', '404 · Нить оборвалась')}
      title={t('A missing', 'Связь')}
      accent={t('connection.', 'потерялась.')}
      lead={t(
        'This page could not be found. Let’s pick up the thread.',
        'Страница не найдена. Вернёмся к началу.',
      )}
    >
      <NLink className="btn" to="/">
        {t('Back to the network', 'Вернуться к сети')}
      </NLink>
      <NLink className="pg-link" to="/markets">
        {t('Market directory', 'Каталог рынков')}
      </NLink>
      <NLink className="pg-link" to="/knowledge">
        {t('Field notes', 'Материалы')}
      </NLink>
    </PageCover>
  );
}
export function Knowledge() {
  const { t, language } = useLocale();
  const { slug } = useParams();
  const { hash } = useLocation();
  const { data, loaded } = useGrowth();
  const dateFormat = new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  });
  const dateLabel = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.valueOf()) ? value : dateFormat.format(date);
  };
  const article = data.articles.find((a) => a.slug === slug);
  if (slug && !article)
    return loaded ? (
      <NotFound />
    ) : (
      <div className="wrap page-section" role="status">
        {t('Loading field note…', 'Загрузка материала…')}
      </div>
    );
  const checklist = (language === 'ru' ? article?.checklistRu : article?.checklist) ?? [];
  const sources = data.sources.filter((source) => article?.sourceIds.includes(source.id));
  const market = countries.find((country) => country.id === article?.market);
  const paymentGuideSlugs = ['payment-reconciliation-checklist', 'payment-partner-evaluation'];
  const reconciliation = slug === 'payment-reconciliation-checklist';
  const paymentGuide = paymentGuideSlugs.includes(slug ?? '');
  const relatedGuide = paymentGuide
    ? data.articles.find((guide) => guide.slug !== slug && paymentGuideSlugs.includes(guide.slug))
    : undefined;
  return (
    <>
      {article ? (
        <PageCover
          folio={t('Field notes · partner research', 'Полевые заметки · поиск партнёров')}
          title={t(article.title, article.titleRu)}
          lead={t(article.summary, article.summaryRu)}
        />
      ) : (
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
      )}
      {article ? (
        <div className="field-note-layout wrap">
          {article.sections.length > 1 && (
            <nav className="field-note-index" aria-label={t('In this note', 'В этом материале')}>
              <strong>{t('In this note', 'В этом материале')}</strong>
              <ol>
                {article.sections.map((section) => {
                  const target = `#note-${section.id}`;
                  return (
                    <li key={section.id}>
                      <NLink
                        to={`/knowledge/${article.slug}${target}`}
                        aria-current={target === hash ? 'location' : undefined}
                      >
                        {t(section.heading, section.headingRu)}
                      </NLink>
                    </li>
                  );
                })}
                {checklist.length > 0 && (
                  <li>
                    <NLink
                      to={`/knowledge/${article.slug}#note-checklist`}
                      aria-current={hash === '#note-checklist' ? 'location' : undefined}
                    >
                      {t('Preparation checklist', 'Что подготовить')}
                    </NLink>
                  </li>
                )}
              </ol>
            </nav>
          )}
          <article className="prose field-note-body">
            <div className="field-note-byline">
              <ThreadLink to="/knowledge" variant="utility" direction="return">
                {t('All field notes', 'Все материалы')}
              </ThreadLink>
              <span>{article.author}</span>
              {article.publishedAt && (
                <time dateTime={article.publishedAt}>{dateLabel(article.publishedAt)}</time>
              )}
              {reconciliation &&
                article.updatedAt &&
                article.updatedAt.slice(0, 10) !== article.publishedAt?.slice(0, 10) && (
                  <span>
                    {t('Updated', 'Обновлено')}{' '}
                    <time dateTime={article.updatedAt}>{dateLabel(article.updatedAt)}</time>
                  </span>
                )}
            </div>
            {reconciliation && (
              <ThreadLink
                to="/knowledge/payment-reconciliation-checklist#note-payout-calculator"
                variant="utility"
              >
                {t('Open the payout calculator', 'Открыть калькулятор выплат')}
              </ThreadLink>
            )}
            {paymentGuide && (
              <ThreadLink to={paymentCostPath} variant="utility">
                {t('Calculate and compare PSP fees', 'Рассчитать и сравнить комиссии PSP')}
              </ThreadLink>
            )}
            {article.sections.map((s) => (
              <section key={s.id} id={`note-${s.id}`}>
                <h2>{t(s.heading, s.headingRu)}</h2>
                <p>{t(s.body, s.bodyRu).replaceAll('PAN', 'VlaDDoS Network')}</p>
                <ul>
                  {t(s.bullets.join('\n'), s.bulletsRu.join('\n'))
                    .split('\n')
                    .filter(Boolean)
                    .map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                </ul>
                {reconciliation && s.id === 'payout-calculator' && <SettlementCalculator />}
              </section>
            ))}
            {checklist.length > 0 && (
              <section className="field-checklist" id="note-checklist" key={article.slug}>
                <h2>{t('Preparation checklist', 'Что подготовить')}</h2>
                <ul>
                  {checklist.map((item, index) => (
                    <li key={index}>
                      <label>
                        <input type="checkbox" /> <span>{item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {sources.length > 0 && (
              <>
                <h2>{t('Primary sources', 'Первоисточники')}</h2>
                {sources.map((source) => (
                  <p key={source.id}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>
                  </p>
                ))}
              </>
            )}
            {(paymentGuide || market) && (
              <section className="note-next">
                <h2>
                  {t(
                    'Continue preparing for your PSP discussion',
                    'Подготовьтесь к разговору с PSP',
                  )}
                </h2>
                {relatedGuide && (
                  <p>
                    <NLink to={'/knowledge/' + relatedGuide.slug}>
                      {t(relatedGuide.title, relatedGuide.titleRu)}
                    </NLink>
                  </p>
                )}
                {market && (
                  <p>
                    <NLink to={`/markets/${market.id}`}>
                      {t(
                        `Local payment methods in ${market.en}`,
                        `${market.ru}: локальные методы оплаты`,
                      )}
                    </NLink>
                  </p>
                )}
                <p>
                  <NLink to={market ? `${paymentRfpPath}?country=${market.id}` : paymentRfpPath}>
                    {t(
                      'Prepare an RFP and compare PSP proposals',
                      'Подготовить RFP и сравнить предложения PSP',
                    )}
                  </NLink>
                </p>
                <p>
                  <NLink to={market ? `/find-a-partner?country=${market.id}` : '/find-a-partner'}>
                    {t('Discuss a payment partner', 'Обсудить поиск платёжного партнёра')}
                  </NLink>
                </p>
              </section>
            )}
          </article>
        </div>
      ) : (
        <section className="pg-band" aria-labelledby="knowledge-contents">
          <ChapterHead
            n="01"
            label={t('Contents', 'Содержание')}
            id="knowledge-contents"
            title={t('Read before', 'Прочитать перед')}
            accent={t('the call.', 'разговором.')}
          />
          <div className="pg-contents">
            <NLink to={paymentRfpPath}>
              <span className="pg-contents-mark">
                <i>RFP</i>
                {t('Template', 'Шаблон')}
              </span>
              <div>
                <h2>
                  {t('Payment provider RFP and scorecard', 'Шаблон RFP и таблица оценки PSP')}
                </h2>
                <p>
                  {t(
                    'Prepare a market-specific request and compare what two providers can document.',
                    'Подготовьте запрос под рынок и сравните подтверждения двух провайдеров.',
                  )}
                </p>
              </div>
              <SignatureArrow />
            </NLink>
            {data.articles.map((a, i) => (
              <NLink key={a.slug} to={'/knowledge/' + a.slug}>
                <span className="pg-contents-mark">
                  <i>{String(i + 1).padStart(2, '0')}</i>
                  <time dateTime={a.publishedAt}>{dateLabel(a.publishedAt)}</time>
                </span>
                <div>
                  <h2>{t(a.title, a.titleRu)}</h2>
                  <p>{t(a.summary, a.summaryRu)}</p>
                </div>
                <SignatureArrow />
              </NLink>
            ))}
            {!data.articles.length && (
              <p role="status">
                {t(
                  loaded ? 'No field notes are available right now.' : 'Loading field notes…',
                  loaded ? 'Сейчас нет доступных материалов.' : 'Загрузка материалов…',
                )}
              </p>
            )}
          </div>
        </section>
      )}
    </>
  );
}
