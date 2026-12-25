import { Arrow } from '../components/Ink';
import { CounterSeal } from '../components/CounterpartArt';
import { PartnerMessage } from '../components/PartnerMessage';
import { ContactAddress } from '../components/ContactAddress';
import { useMemo, useRef } from 'react';
import { initialAnswer, withMarket, withRole, type AnswerRole } from '../partnerSentence';
import { useLocale } from '../locale';
import { industries, label } from '../network';
import { NLink } from '../components/NetworkLayout';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { TornEdges } from '../edition/TornEdges';
import { useLivingPlate } from '../edition/living-plate';
import { telegramUsername, telegramUrl } from '../telegram';
import { ParticipantEconomics } from '../components/CommercialOffer';

/* Every inner page ends where the site begins: the sentence, ready to send from here. A page
   about one market or for one side opens it on that market and that side. */
export function Invitation({ market, role }: { market?: string; role?: AnswerRole }) {
  const { t } = useLocale();
  const start = useMemo(() => {
    if (!market && !role) return undefined;
    const answer = market ? withMarket(initialAnswer, market) : initialAnswer;
    return role ? withRole(answer, role) : answer;
  }, [market, role]);
  return (
    <section className="pg-end" id={market && market + '-brief'} aria-labelledby="page-end-title">
      <div className="pg-end-words">
        <h2 id="page-end-title">
          {t('Your move.', 'Ваш ход.')} <em>{t('Who is missing?', 'Кого не хватает?')}</em>
        </h2>
        <p>
          {t(
            'Finish the sentence and leave a contact. We review each message, and both sides approve an introduction before it happens.',
            'Закончите фразу и оставьте контакт. Мы разбираем каждое сообщение, а знакомим только с согласия обеих сторон.',
          )}
        </p>
      </div>
      <PartnerMessage key={market} cover start={start} />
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

// The five sticker shapes on the industries cover, one for each sector.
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
    <ul className="pg-index">
      {industries.map((item) => (
        <li key={item.id}>
          <svg className="pg-badge" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
            <path className="pg-badge-shape" d={sectorBadges[item.id]} />
            <path className="pg-badge-mark" d={sectorMarks[item.id]} transform="translate(16 14)" />
          </svg>
          <h2>{label(item, language)}</h2>
          <p>{t(...industryCopy[item.id])}</p>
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
          <Arrow />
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
          <Arrow />
        </NLink>
        <NLink className="pg-link" to="/network#commercial-model">
          {t('Read the commercial terms', 'Посмотреть условия работы')}
        </NLink>
      </PageCover>
      <section className="pg-band pg-cloth" aria-labelledby="network-path">
        <TornEdges />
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
                srcSet={`/assets/workspace/station-${i + 1}-300.webp 300w, /assets/workspace/station-${i + 1}.webp 360w`}
                sizes="(max-width: 960px) 100px, 180px"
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
        <TornEdges />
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
              <Arrow />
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
  const image = useRef<HTMLImageElement>(null);
  useLivingPlate(image, 'contact', 2);
  return (
    <div className="contact-edition">
      <section className="contact-postcard" aria-labelledby="contact-title">
        <div className="contact-plate" aria-hidden="true" data-page-art={artwork}>
          <picture>
            <source media="(max-width: 740px)" srcSet="/assets/editorial/contact-720.webp" />
            <source srcSet="/assets/editorial/contact-1254.webp" />
            <img ref={image} src={artwork} alt="" width="1586" height="992" fetchPriority="high" />
          </picture>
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
          <PartnerMessage cover />
        </section>
        <section className="contact-community" aria-labelledby="contact-community-title">
          <h2 id="contact-community-title">{t('Community', 'Сообщество')}</h2>
          <a href="https://t.me/vladdos_network" target="_blank" rel="noopener noreferrer">
            @vladdos_network <Arrow way="out" />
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
        <Arrow way="back" />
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
