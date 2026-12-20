import { Engraving } from '../components/CounterpartArt';
import type { CSSProperties } from 'react';
import { CountryImpression, RegionImpression } from '../components/MarketImpression';
import { SignatureArrow } from '../components/ConnectionProtocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { NLink as Link } from '../components/NetworkLayout';
import { Search, X } from 'lucide-react';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { useLocale } from '../locale';
import { useGrowth } from '../growth';
import { Invitation, NotFound } from './NetworkPages';
import { countries, paymentMethodLabel, providerFitLink, regions } from '../network';
import type { Language } from '../network';
import marketContext from '../../shared/market-context.json';
import mozambique from '../../shared/mozambique.json';
import { MozambiqueComparison } from './Mozambique';
import { paymentRouteLink } from '../paymentRoute';
import { paymentRfpPath } from '../paymentRfp';

// Preserve the original page structures; derive every market from the shared catalogue.
const markets = countries.map((c) => ({ ...c, slug: c.id, name: c.en }));
const regionList = regions.map((r) => ({ ...r, name: r.en, value: r.id }));
const findRegion = (id: string | null) =>
  regionList.find((r) => r.id === id || r.en === id || r.ru === id);
const regionName = (id: string, language: Language) => {
  const r = findRegion(id);
  return r ? (language === 'ru' ? r.ru : r.en) : id;
};
const countryGroups = (items: typeof markets, _language: Language) =>
  regionList.map((r) => ({ ...r, countries: items.filter((c) => c.region === r.id) }));
const ruCount = (n: number, [one, few, many]: [string, string, string]) => {
  const tens = n % 100;
  const unit = n % 10;
  const word = tens > 10 && tens < 20 ? many : unit === 1 ? one : unit > 1 && unit < 5 ? few : many;
  return `${n} ${word}`;
};
const participants = [
  {
    id: 'psp',
    title: 'PSPs & aggregators',
    ru: 'PSP и агрегаторы',
    short: 'Infrastructure, distribution and payment relationships.',
    shortRu: 'Инфраструктура, дистрибуция и платёжные партнёрства.',
    path: '/join',
  },
  {
    id: 'merchant',
    title: 'Merchants & operators',
    ru: 'Мерчанты и операторы',
    short: 'A specific need for acceptance, payouts or local expertise.',
    shortRu: 'Конкретная задача по приёму платежей, выплатам или локальной экспертизе.',
    path: '/find-a-partner',
  },
  {
    id: 'local-partner',
    title: 'Local payment partners',
    ru: 'Локальные партнёры',
    short: 'Accountable local contacts and useful market knowledge.',
    shortRu: 'Ответственные контакты и практические знания рынка.',
    path: '/join',
  },
];

export function Markets() {
  const { language, t } = useLocale();
  const [params, setParams] = useSearchParams();
  const [hydrated, setHydrated] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => setHydrated(true), []);
  const region = findRegion(hydrated ? params.get('region') : null);
  const query = (hydrated && params.get('q')) || '';
  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: key === 'q', preventScrollReset: true });
    if (key === 'q' && !value) searchInput.current?.focus({ preventScroll: true });
  };
  const filtered = useMemo(
    () =>
      markets.filter(
        (country) =>
          (!region || country.region === region.value) &&
          `${country.name} ${country.ru} ${country.code} ${country.currency} ${country.methods.join(' ')} ${country.methods.map((method) => paymentMethodLabel(method, 'ru')).join(' ')}`
            .toLocaleLowerCase()
            .includes(query.trim().toLocaleLowerCase()),
      ),
    [region, query],
  );
  const groups = countryGroups(filtered, language).filter((group) => group.countries.length);
  const reset = () => {
    const next = new URLSearchParams(params);
    next.delete('q');
    next.delete('region');
    setParams(next, { preventScrollReset: true });
    searchInput.current?.focus({ preventScroll: true });
  };
  return (
    <>
      <PageCover
        art="markets"
        folio={
          <>
            <b>{t('Market research', 'Исследование рынков')}</b>
            <b>
              {t(
                `${markets.length} markets`,
                ruCount(markets.length, ['рынок', 'рынка', 'рынков']),
              )}
            </b>
            <b>
              {t(
                `${regionList.length} regions`,
                ruCount(regionList.length, ['регион', 'региона', 'регионов']),
              )}
            </b>
          </>
        }
        title={t('Market', 'Каталог')}
        accent={t('directory.', 'рынков.')}
        lead={t(
          'Explore local currencies and payment methods across Asia, Latin America and Africa.',
          'Валюты и способы оплаты в Азии, Латинской Америке и Африке.',
        )}
      >
        <Link className="btn" to="/find-a-partner">
          {t('Find a partner in a market', 'Найти партнёра на рынке')}
        </Link>
        <Link className="pg-link" to="/tools#future">
          {t('See where payments are heading', 'Куда движутся платежи')}
        </Link>
      </PageCover>
      <section
        className="pg-band markets-section"
        aria-label={t('Regions and countries', 'Регионы и страны')}
      >
        <div
          className="pg-region-tabs"
          role="group"
          aria-label={t('Choose a region', 'Выберите регион')}
        >
          {countryGroups(markets, language).map((group) => (
            <button
              key={group.id}
              aria-pressed={region?.id === group.id}
              onClick={() => updateFilter('region', region?.id === group.id ? '' : group.id)}
            >
              <RegionImpression region={group.id} />
              <strong>{t(group.name, group.ru)}</strong>
              <span>
                {t('Countries', 'Страны')}: {group.countries.length}
              </span>
            </button>
          ))}
        </div>
        <div className="pg-toolbar market-toolbar">
          <div className="market-filter-heading">
            <button
              className="chip region-reset"
              onClick={() => updateFilter('region', '')}
              aria-pressed={!region}
            >
              {t('All regions', 'Все регионы')}
            </button>
            <p className="country-result-count" role="status">
              {t('Countries found', 'Найдено стран')} · {filtered.length}
            </p>
          </div>
          <div className="search-field country-search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={searchInput}
              value={query}
              onChange={(e) => updateFilter('q', e.target.value)}
              placeholder={t('Country, currency or method', 'Страна, валюта или метод')}
              aria-label={t('Search countries', 'Поиск стран')}
            />
            {query && (
              <button
                className="icon-button"
                onClick={() => updateFilter('q', '')}
                aria-label={t('Clear search', 'Очистить поиск')}
              >
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {(query || region) && (
          <div
            className="pg-span market-active-filters"
            role="group"
            aria-label={t('Active filters', 'Активные фильтры')}
          >
            {region && (
              <button
                onClick={() => updateFilter('region', '')}
                aria-label={
                  t('Remove region filter: ', 'Убрать фильтр региона: ') + t(region.en, region.ru)
                }
              >
                {t(region.en, region.ru)}
                <X size={13} aria-hidden="true" />
              </button>
            )}
            {query && (
              <button
                onClick={() => updateFilter('q', '')}
                aria-label={t('Clear search: ', 'Очистить поиск: ') + query}
                title={query}
              >
                <span>“{query}”</span>
                <X size={13} aria-hidden="true" />
              </button>
            )}
            <button className="market-clear-all" onClick={reset}>
              {t('Clear all', 'Сбросить всё')}
            </button>
          </div>
        )}
        {groups.map((group) => (
          <section className="pg-deck-group" key={group.id} aria-labelledby={`region-${group.id}`}>
            <h2 id={`region-${group.id}`}>
              {t(group.name, group.ru)}
              <span>
                {t('Countries', 'Страны')}: {group.countries.length}
              </span>
            </h2>
            <ul className="pg-deck">
              {group.countries.map((country, i) => (
                <li key={country.slug} style={{ '--deal': i % 3 } as CSSProperties}>
                  <Link className="pg-market" to={`/markets/${country.slug}`}>
                    <span className="pg-market-index" aria-hidden="true">
                      <b>{country.code}</b>
                      <i>V</i>
                    </span>
                    <h3>{t(country.name, country.ru)}</h3>
                    <span className="pg-market-currency">{country.currency}</span>
                    <span className="pg-market-methods">
                      {country.methods
                        .map((method) => paymentMethodLabel(method, language))
                        .join(' · ')}
                    </span>
                    <span className="pg-market-index pg-market-index-end" aria-hidden="true">
                      <b>{country.code}</b>
                      <i>V</i>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!filtered.length && (
          <div className="pg-span empty-state">
            <Engraving className="market-empty-mark" />
            <h2>{t('No countries found.', 'Страны не найдены.')}</h2>
            <p>
              {t(
                'Change the search or choose another region.',
                'Измените запрос или выберите другой регион.',
              )}
            </p>
            <button className="connection-link" onClick={reset}>
              <span>{t('Reset filters', 'Сбросить фильтры')}</span>
              <SignatureArrow direction="return" />
            </button>
          </div>
        )}
        <div className="pg-span pg-deck-note">
          <p className="pg-note">
            {t(
              'Countries describe the local context for a potential partnership. Payment methods are infrastructure references; availability and commercial terms are discussed individually.',
              'Страны показывают локальный контекст для возможного партнёрства. Платёжные методы — сведения об инфраструктуре; доступность и коммерческие условия обсуждаются индивидуально.',
            )}
          </p>
        </div>
      </section>
    </>
  );
}

const stages = [
  [
    'Market research',
    'Исследование рынка',
    'Public infrastructure context and sourcing questions.',
    'Открытый контекст инфраструктуры и вопросы для поиска.',
  ],
  [
    'Potential partners',
    'Потенциальные партнёры',
    'A sourcing lead; identity and operating scope remain unconfirmed.',
    'Контакт для поиска; юрлицо и границы работы ещё не подтверждены.',
  ],
  [
    'Under verification',
    'На проверке',
    'A private profile being assessed with supporting evidence.',
    'Конфиденциальный профиль, который проверяется по подтверждениям.',
  ],
  [
    'Verified capabilities',
    'Проверенные возможности',
    'Evidence reviewed for a specific entity, scope and validity period.',
    'Подтверждения проверены для конкретного юрлица, задачи и срока.',
  ],
  [
    'Confirmed opportunity',
    'Подтверждённая возможность',
    'Current commercial interest confirmed separately, with permission to introduce.',
    'Актуальный коммерческий интерес подтверждён отдельно; знакомство разрешено.',
  ],
];

export function Country() {
  const { slug } = useParams();
  const { language, t } = useLocale();
  const { data } = useGrowth();
  const market = markets.find((m) => m.slug === slug);
  const context = marketContext[slug as keyof typeof marketContext];
  if (!market) return <NotFound />;
  const guide = 'merchantGuide' in context ? context.merchantGuide : undefined;
  const related = markets.filter((other) => other.region === market.region && other !== market);
  const pilot = market.slug === 'mozambique';
  const notes = [
    ...data.articles.filter((note) => note.market === market.slug),
    ...data.articles.filter((note) => !note.market),
  ].slice(0, 3);
  return (
    <>
      <header className="pg-country">
        <nav className="breadcrumbs" aria-label={t('Breadcrumb', 'Навигационная цепочка')}>
          <Link to="/markets">{t('Markets', 'Рынки')}</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/markets?region=${findRegion(market.region)!.id}`}>
            {regionName(market.region, language)}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{t(market.name, market.ru)}</span>
        </nav>
        <div className="pg-country-grid">
          <div className="pg-country-copy">
            <p className="pg-dateline">
              <b>{regionName(market.region, language)}</b>
              <b>{market.currency}</b>
            </p>
            <h1>
              {t(market.name, market.ru)}{' '}
              <em>
                {pilot ? 'M-Pesa & e-Mola' : t('Local payment methods', 'Локальные методы оплаты')}
              </em>
            </h1>
            <p className="pg-country-intro">{t(context.en, context.ru)}</p>
            <div className="pg-actions">
              <Link className="btn" to={providerFitLink(market.slug)}>
                {t('Check provider eligibility', 'Проверить подключение к PSP')}
              </Link>
              <Link
                className="pg-link"
                to={pilot ? `${mozambique.path}#mozambique-brief` : paymentRouteLink(market.slug)}
              >
                {pilot
                  ? t('Find a partner here', 'Найти партнёра здесь')
                  : t('Plan payments in this market', 'Собрать маршрут для этой страны')}
              </Link>
              <Link className="pg-link" to={`/join?country=${market.slug}`}>
                {t('Discuss a partnership', 'Обсудить партнёрство')}
              </Link>
              {pilot && (
                <Link
                  className="pg-link"
                  to={{ pathname: mozambique.path, search: '?lang=pt' }}
                  hrefLang="pt-MZ"
                  lang="pt"
                >
                  Português
                </Link>
              )}
            </div>
          </div>
          <figure className="pg-country-card">
            <span className="pg-market-index" aria-hidden="true">
              <b>{market.code}</b>
              <i>V</i>
            </span>
            <CountryImpression code={market.code} />
            <figcaption>
              <strong>{t(market.name, market.ru)}</strong>
              <span>{market.currency}</span>
            </figcaption>
            <span className="pg-market-index pg-market-index-end" aria-hidden="true">
              <b>{market.code}</b>
              <i>V</i>
            </span>
          </figure>
        </div>
        <span className="pg-country-tag" aria-hidden="true">
          {market.code}
        </span>
      </header>
      {pilot && <MozambiqueComparison language={language} />}
      <section className="pg-band" aria-labelledby="country-verify">
        <ChapterHead
          n="01"
          label={t('Country context', 'Контекст страны')}
          id="country-verify"
          title={t('What to verify.', 'Что проверить.')}
        />
        <div className="pg-verify">
          <div className="pg-verify-brief">
            <p>{t(context.focus, context.focusRu)}</p>
            {guide && (
              <>
                <h3>{t(guide.title, guide.titleRu)}</h3>
                <ol>
                  {guide.checks.map((check) => (
                    <li key={check.en}>{t(check.en, check.ru)}</li>
                  ))}
                </ol>
              </>
            )}
          </div>
          <dl className="pg-facts">
            <div>
              <dt>{t('Local currency', 'Местная валюта')}</dt>
              <dd>
                <strong>{market.currency}</strong>
              </dd>
            </div>
            <div>
              <dt>{t('Payment method references', 'Платёжные методы')}</dt>
              <dd>
                {market.methods.map((m) => (
                  <Link
                    className="country-method-link"
                    key={m}
                    to={`/markets?${new URLSearchParams({ region: market.region, q: m })}`}
                  >
                    {paymentMethodLabel(m, language)} <SignatureArrow direction="forward" />
                  </Link>
                ))}
              </dd>
            </div>
            <div>
              <dt>{t('Partnership status', 'Статус партнёрств')}</dt>
              <dd>
                <span className="pg-status">
                  <span className="signal-dot" />
                  {t('Market research', 'Исследование рынка')}
                </span>
                <p>
                  {t(
                    'This page publishes infrastructure research. No verified partner capability or confirmed commercial opportunity is published here. Availability, eligibility and settlement require an individual review.',
                    'На странице опубликовано исследование инфраструктуры. Проверенные возможности партнёров и подтверждённые коммерческие предложения здесь не заявлены. Доступность, допустимость и расчёты проверяются индивидуально.',
                  )}
                </p>
                {context.sources.map((source) => (
                  <a
                    key={source.url}
                    className="pg-link country-source"
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {source.name} <SignatureArrow />
                  </a>
                ))}
              </dd>
            </div>
            <div>
              <dt>{t('Compare markets in this region', 'Сравните рынки региона')}</dt>
              <dd>
                {related.map((other) => (
                  <Link
                    className="country-method-link"
                    key={other.slug}
                    to={`/markets/${other.slug}`}
                  >
                    {t(other.name, other.ru)} <SignatureArrow direction="forward" />
                  </Link>
                ))}
              </dd>
            </div>
          </dl>
        </div>
      </section>
      <section className="pg-band pg-cloth" aria-labelledby="country-stages">
        <ChapterHead
          n="02"
          label={t('How to read coverage', 'Как понимать покрытие')}
          id="country-stages"
          title={t('Evidence has stages.', 'У подтверждения есть этапы.')}
        />
        <dl className="pg-knots">
          {stages.map(([en, ru, copy, copyRu], i) => (
            <div key={en} data-here={i === 0 ? '' : undefined}>
              <dt>
                <span>0{i + 1}</span>
                {t(en, ru)}
              </dt>
              <dd>
                {i === 0 && <b>{t('This page', 'Эта страница')}</b>}
                {t(copy, copyRu)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="pg-span">
          <p className="pg-note">
            {t(
              'These are evidence stages, not a list of available partners. Private Deal Desk records do not automatically become public coverage claims.',
              'Это этапы подтверждения, а не перечень доступных партнёров. Конфиденциальные записи Deal Desk автоматически не становятся публичным заявлением о покрытии.',
            )}
          </p>
        </div>
      </section>
      <section className="pg-band" aria-labelledby="country-experts">
        <ChapterHead
          n="03"
          label={t('Who we want to meet', 'С кем хотим познакомиться')}
          id="country-experts"
          title={t('Local people.', 'Местные эксперты.')}
          accent={t('Relevant experience.', 'Подходящий опыт.')}
        />
        <div className="pg-experts">
          {participants.map((r, i) => (
            <Link
              key={r.id}
              to={`${r.path}?country=${market.slug}&companyType=${r.id}&industry=payments`}
            >
              <span>0{i + 1}</span>
              <h3>{t(r.title, r.ru)}</h3>
              <p>{t(r.short, r.shortRu)}</p>
              <SignatureArrow />
            </Link>
          ))}
        </div>
      </section>
      <section className="pg-band" aria-labelledby="country-notes">
        <ChapterHead
          n="04"
          label={t('Field notes', 'Полевые заметки')}
          id="country-notes"
          title={t('Before the first', 'До первого')}
          accent={t('conversation.', 'разговора.')}
        />
        <div className="pg-contents">
          <Link to={`${paymentRfpPath}?country=${market.slug}`}>
            <span className="pg-contents-mark">
              <i>RFP</i>
              {t('Template', 'Шаблон')}
            </span>
            <div>
              <h2>
                {t(
                  'Prepare a PSP request for this market',
                  'Подготовить запрос PSP для этого рынка',
                )}
              </h2>
            </div>
            <SignatureArrow />
          </Link>
          {notes.map((note, i) => (
            <Link key={note.slug} to={'/knowledge/' + note.slug}>
              <span className="pg-contents-mark">
                <i>{String(i + 1).padStart(2, '0')}</i>
                {t('Guide', 'Гайд')}
              </span>
              <div>
                <h2>{t(note.title, note.titleRu)}</h2>
              </div>
              <SignatureArrow />
            </Link>
          ))}
        </div>
      </section>
      <Invitation to={`/join?country=${market.slug}`} />
    </>
  );
}

export function About() {
  const { t } = useLocale();
  const principles = [
    [
      t('Specific over broad.', 'Конкретика.'),
      t(
        'We start with a defined business need and assess markets one country at a time.',
        'Начинаем с конкретной задачи и оцениваем рынки по отдельным странам.',
      ),
    ],
    [
      t('Evidence before introduction.', 'Подтверждения до знакомства.'),
      t(
        'Self-declared capabilities stay unverified until supporting information is reviewed.',
        'Заявленные возможности остаются непроверенными до изучения подтверждающих данных.',
      ),
    ],
    [
      t('Permission and discretion.', 'Согласие и конфиденциальность.'),
      t(
        'Contacts and commercial details are shared only within a permissioned introduction.',
        'Контакты и коммерческие сведения передаются только в рамках согласованного знакомства.',
      ),
    ],
    [
      t('Clarity of responsibility.', 'Понятная ответственность.'),
      t(
        'We facilitate business relationships. Counterparties contract for and deliver their own financial services.',
        'Мы организуем деловое взаимодействие. Контрагенты самостоятельно заключают договоры и оказывают финансовые услуги.',
      ),
    ],
  ];
  return (
    <>
      <PageCover
        art="about"
        folio={t('Independent by design', 'Независимость как принцип')}
        title={t('The power', 'Сила')}
        accent={t('is in the people.', 'в нужных людях.')}
        lead={t(
          'VlaDDoS Network brings professional relationships and local expertise into one focused B2B practice: finding the right commercial counterparties.',
          'VlaDDoS Network объединяет профессиональные связи и локальную экспертизу для одной B2B-задачи: поиска подходящих коммерческих контрагентов.',
        )}
      >
        <Link className="btn" to="/join">
          {t('Be part of the conversation', 'Начать разговор')}
        </Link>
      </PageCover>
      <section className="pg-band about-statement" aria-labelledby="about-statement-title">
        <div className="pg-statement">
          <h2 id="about-statement-title">{t('Your expertise matters.', 'Ваш опыт важен.')}</h2>
          <blockquote>
            <p>
              {t(
                'Companies seeking specific partners. Companies with useful capabilities.',
                'Компании с конкретной задачей. Компании с полезными возможностями.',
              )}{' '}
              <em>
                {t(
                  'We qualify the opportunity and agree terms before an introduction.',
                  'Проверяем задачу и согласуем условия до знакомства.',
                )}
              </em>
            </p>
            <Link className="pg-link" to="/contact">
              {t('Write to us', 'Написать нам')} <SignatureArrow />
            </Link>
          </blockquote>
        </div>
      </section>
      <section className="pg-band pg-cloth" aria-labelledby="about-principles">
        <ChapterHead
          n="01"
          label={t('What guides us', 'Наши ориентиры')}
          id="about-principles"
          title={t('A few things', 'То, во что')}
          accent={t('we believe.', 'мы верим.')}
        />
        <ol className="pg-principles">
          {principles.map(([title, content], i) => (
            <li key={title}>
              <i>0{i + 1}</i>
              <h3>{title}</h3>
              <p>{content}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="pg-band" aria-labelledby="about-outlook">
        <ChapterHead
          n="02"
          label={t('Our outlook', 'Наш взгляд')}
          id="about-outlook"
          title={t('Local roots.', 'Локальные знания.')}
          accent={t('Open horizons.', 'Открытые горизонты.')}
        />
        <div className="pg-regions-list">
          {countryGroups(markets, 'en').map((group) => (
            <section key={group.id}>
              <h3>
                <Link to={`/markets?region=${group.id}`}>
                  {t(group.en, group.ru)} <SignatureArrow />
                </Link>
              </h3>
              <ul>
                {group.countries.map((market) => (
                  <li key={market.slug}>
                    <Link to={`/markets/${market.slug}`}>
                      <span>{market.code}</span>
                      {t(market.en, market.ru)}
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
