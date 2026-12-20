import { FieldNotebook } from '../components/FieldNotebook';
import { CounterSeal, Engraving } from '../components/CounterpartArt';
import { PartnerMessage } from '../components/PartnerMessage';
import { ContactAddress } from '../components/ContactAddress';
import { EditorialRule, SignatureArrow } from '../components/ConnectionProtocol';
import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useLocale } from '../locale';
import { countries, industries, label, paymentCostPath } from '../network';
import { NLink, Action, Arrow, Eyebrow } from '../components/NetworkLayout';
import { useGrowth } from '../growth';
import { ThreadLink } from '../components/Editorial';
import { SnappedThread } from '../edition/Snapped';
import { telegramUsername, telegramUrl } from '../telegram';
import { ParticipantEconomics } from '../components/CommercialOffer';
import { paymentRfpPath } from '../paymentRfp';
import { SettlementCalculator } from '../components/SettlementCalculator';

export function Invitation() {
  const { t } = useLocale();
  return (
    <section className="counter-invitation wrap">
      <EditorialRule />
      <Eyebrow>{t('The next connection', 'Следующее знакомство')}</Eyebrow>
      <h2>
        {t('What could we', 'Что мы можем')}
        <em>{t('build between us?', 'построить вместе?')}</em>
      </h2>
      <Action to="/join">{t('Start a conversation', 'Начать разговор')}</Action>
    </section>
  );
}
export function PageIntro({
  index,
  title,
  italic,
  description,
}: {
  index: string;
  title: string;
  italic?: string;
  description: string;
}) {
  return (
    <div className="counter-page-intro wrap">
      <Eyebrow>{index}</Eyebrow>
      <h1>
        {title}
        {italic && (
          <>
            {' '}
            <em>{italic}</em>
          </>
        )}
      </h1>
      <p className="page-standfirst">{description}</p>
      <EditorialRule />
    </div>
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

export function IndustryList() {
  const { language, t } = useLocale();
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <div className="industry-list">
      {industries.map((item) => (
        <div key={item.id} className="industry-row">
          <h2>
            <button
              onClick={() => setExpanded(expanded === item.id ? null : item.id)}
              aria-expanded={expanded === item.id}
              aria-controls={'industry-' + item.id}
            >
              <svg className="sector-mark" viewBox="0 0 32 36" fill="none" aria-hidden="true">
                <rect x="2.5" y="4.5" width="27" height="27" rx="13.5" />
                <path className="sector-mark-ticks" d="M16 2.5v4m0 23v4M.5 18h4m23 0h4" />
                <path className="sector-mark-cut" d={sectorMarks[item.id]} pathLength="1" />
              </svg>
              <strong>{label(item, language)}</strong>
              <SignatureArrow direction="down" />
            </button>
          </h2>
          <div id={'industry-' + item.id} hidden={expanded !== item.id}>
            <p>{industryCopy[item.id][language === 'ru' ? 1 : 0]}</p>
            <NLink className="text-link" to={'/join?industry=' + item.id}>
              {t('Discuss a partnership', 'Обсудить партнёрство')}
              <Arrow />
            </NLink>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Industries() {
  const { t } = useLocale();
  return (
    <>
      <PageIntro
        index={t('Partnerships by sector', 'Партнёрства по отраслям')}
        title={t('Industries.', 'Индустрии.')}
        description={t(
          'Explore the roles and capabilities we look for in each sector.',
          'Откройте свою отрасль, чтобы посмотреть, какие задачи и партнёрства мы рассматриваем.',
        )}
      />
      <div className="wrap page-section">
        <IndustryList />
      </div>
      <Invitation />
    </>
  );
}
const process = [
  [
    'The message',
    'Задача',
    'Write in your own words about your business and the partnership you have in mind.',
    'Расскажите своими словами о бизнесе и о том, с кем хотите работать.',
  ],
  [
    'The qualification',
    'Проверка',
    'We clarify the company, operating responsibility, evidence and commercial intent.',
    'Уточняем компанию, ответственность, подтверждения и коммерческую задачу.',
  ],
  [
    'The introduction',
    'Знакомство',
    'When a credible fit exists, we agree what can be shared and connect the relevant people.',
    'При обоснованном соответствии согласуем раскрытие информации и знакомим нужных людей.',
  ],
  [
    'The follow-through',
    'Развитие сделки',
    'We track the discussion, attribution, agreed terms and evidenced outcomes.',
    'Отслеживаем обсуждение, авторство рекомендации, условия и подтверждённые результаты.',
  ],
];
export function Network() {
  const { t } = useLocale();
  const artwork = '/assets/editorial/network-clasps.png';
  return (
    <>
      <header className="network-cover">
        <div className="network-cover-inner wrap">
          <div className="network-cover-copy">
            <Eyebrow>{t('Operating model', 'Как мы работаем')}</Eyebrow>
            <h1>
              {t('From message', 'От сообщения')} <em>{t('to introduction.', 'до знакомства.')}</em>
            </h1>
            <p>
              {t(
                'We review your message, agree what may be shared, and connect both sides when the fit is clear.',
                'Проверяем задачу, согласуем раскрытие информации и знакомим стороны, когда видим основание для партнёрства.',
              )}
            </p>
            <ThreadLink to="/network#commercial-model" direction="down">
              {t('Read the commercial terms', 'Посмотреть условия работы')}
            </ThreadLink>
          </div>
          <div className="network-cover-art" aria-hidden="true">
            <Engraving />
            <svg viewBox="0 0 470 290" focusable="false" data-page-art={artwork}>
              <image href={artwork} x="15" y="8" width="440" height="261" />
              <path d="M45 201C24 204 35 250 5 270M432 71C457 71 439 43 468 47" />
            </svg>
          </div>
        </div>
      </header>
      <section
        className="process-section wrap"
        aria-label={t('From message to introduction', 'От сообщения до знакомства')}
      >
        <ol className="network-stitch">
          {process.map(([en, ru, copy, copyRu], i) => (
            <li className="process-row" key={en}>
              <span>0{i + 1}</span>
              <h2>{t(en, ru)}</h2>
              <p>{t(copy, copyRu)}</p>
            </li>
          ))}
        </ol>
      </section>
      <ParticipantEconomics />
      <section className="commercial-section wrap" id="commercial-model">
        <Eyebrow>{t('How our work is funded', 'Как оплачивается наша работа')}</Eyebrow>
        <h2>
          {t('Clear terms.', 'Понятные условия.')}
          <em>{t('Before the introduction.', 'До знакомства.')}</em>
        </h2>
        <div className="commercial-columns">
          {[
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
          ].map(([en, ru, desc, descRu]) => (
            <div key={en}>
              <h3>{t(en, ru)}</h3>
              <p>{t(desc, descRu)}</p>
            </div>
          ))}
        </div>
        <p>
          {t(
            'Commercial interests and the responsible payer are disclosed before proceeding. Submitting a message creates no fee obligation, partnership entitlement or promise of a match.',
            'Коммерческая заинтересованность и плательщик раскрываются заранее. Отправка сообщения не создаёт обязательства по оплате, права на партнёрство или обещания подбора.',
          )}
        </p>
        <div className="commercial-public-note">
          <strong>{t('Referral protection & reporting', 'Защита авторства и отчётность')}</strong>
          <p>
            {t(
              'Register the opportunity before an introduction. We review prior relationships and competing claims, then document who earns what, for how long, from which payer and on which reporting basis. Disputed attribution pauses affiliate releases. Recurring compensation follows statement-backed fees and the signed term; a link or submitted message alone creates no commission right.',
              'Зафиксируйте возможность до знакомства. Проверяются прежние отношения и конкурирующие заявки; получатели, сроки, плательщик и база отчётности фиксируются письменно. Споры приостанавливают выплаты. Регулярная комиссия опирается на подтверждённые отчёты и срок договора; ссылка или сообщение сами по себе права на вознаграждение не создают.',
            )}{' '}
            <NLink to="/tools#deal">
              {t('Simulate a commission split', 'Рассчитать доли партнёров')} ↗
            </NLink>
          </p>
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
      <PageIntro
        index={
          privacy
            ? t('Privacy · 14 Dec 2026', 'Конфиденциальность · 14 декабря 2026')
            : t('Terms · 27 Oct 2026', 'Условия · 27 октября 2026')
        }
        title={
          privacy
            ? t('Your information.', 'Ваша информация.')
            : t('A clear starting point.', 'Понятная точка отсчёта.')
        }
        italic={privacy ? t('Handled with purpose.', 'С понятной целью.') : undefined}
        description={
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
    <>
      <PageIntro
        index={t('404 / END OF THIS THREAD', '404 / НИТЬ ОБОРВАЛАСЬ')}
        title={t('A missing connection.', 'Связь потерялась.')}
        description={t(
          'This page could not be found. Let’s pick up the thread.',
          'Страница не найдена. Вернёмся к началу.',
        )}
      />
      <nav
        className="wrap missing-links"
        aria-label={t('Continue exploring', 'Продолжить просмотр')}
      >
        <ThreadLink to="/" direction="return">
          {t('Back to the network', 'Вернуться к сети')}
        </ThreadLink>
        <ThreadLink to="/markets" variant="utility">
          {t('Market directory', 'Каталог рынков')}
        </ThreadLink>
        <ThreadLink to="/knowledge" variant="utility">
          {t('Field notes', 'Материалы')}
        </ThreadLink>
      </nav>
      <SnappedThread />
    </>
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
        <PageIntro
          index={t('Field notes / partner research', 'Полевые заметки / поиск партнёров')}
          title={t(article.title, article.titleRu)}
          description={t(article.summary, article.summaryRu)}
        />
      ) : (
        <header className="field-library-cover">
          <div className="field-library-intro">
            <p className="world-label">{t('Network library', 'Библиотека сети')}</p>
            <h1>
              {t('Payment', 'Гайды по')} <em>{t('guides.', 'платежам.')}</em>
            </h1>
            <p>
              {t(
                'What to ask a payment partner, which documents to request and what to agree before an introduction.',
                'О чём спросить платёжного партнёра, какие документы запросить и что согласовать до знакомства.',
              )}
            </p>
          </div>
          <FieldNotebook cover />
        </header>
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
              <section>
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
        <div className="wrap page-section field-notes">
          <NLink to={paymentRfpPath}>
            <span className="field-note-number field-note-kind">RFP</span>
            <div>
              <h2>{t('Payment provider RFP and scorecard', 'Шаблон RFP и таблица оценки PSP')}</h2>
              <p>
                {t(
                  'Prepare a market-specific request and compare what two providers can document.',
                  'Подготовьте запрос под рынок и сравните подтверждения двух провайдеров.',
                )}
              </p>
            </div>
            <SignatureArrow />
          </NLink>
          {data.articles.map((a) => (
            <NLink key={a.slug} to={'/knowledge/' + a.slug}>
              <time dateTime={a.publishedAt}>{dateLabel(a.publishedAt)}</time>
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
      )}
    </>
  );
}
