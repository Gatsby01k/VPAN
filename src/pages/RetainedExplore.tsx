import { Engraving } from '../components/CounterpartArt';
import { CountryImpression, RegionImpression } from '../components/MarketImpression';
import { SignatureArrow } from '../components/ConnectionProtocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { NLink as Link } from '../components/NetworkLayout';
import { Search, X } from 'lucide-react';
import { ThreadLink } from '../components/Editorial';
import { Action, Eyebrow, PageHeading, Reveal } from '../components/UI';
import { useLocale } from '../locale';
import { KnowledgeTeaser } from '../components/KnowledgeTeaser';
import { NotFound } from './NetworkPages';
import { countries, paymentMethodLabel, providerFitLink, regions } from '../network';
import type { Language } from '../network';
import marketContext from '../../shared/market-context.json';
import mozambique from '../../shared/mozambique.json';
import { MozambiqueComparison } from './Mozambique';
import { paymentRouteLink } from '../paymentRoute';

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
      <header className="market-index-cover wrap">
        <div>
          <Eyebrow>{t('Market research', 'Исследование рынков')}</Eyebrow>
          <h1>
            {t('Market', 'Каталог')} <em>{t('directory.', 'рынков.')}</em>
          </h1>
          <div className="market-index-note">
            <p>
              {t(
                'Explore local currencies and payment methods across Asia, Latin America and Africa.',
                'Валюты и способы оплаты в Азии, Латинской Америке и Африке.',
              )}
            </p>
            <ThreadLink to="/#atlas" variant="utility">
              {t('Open the payment atlas', 'Открыть платёжный атлас')}
            </ThreadLink>
          </div>
        </div>
        <div className="market-index-print" aria-hidden="true">
          <Engraving />
          <img src="/assets/editorial/counterpart-map-v1-600.jpg" width="600" height="400" alt="" />
        </div>
      </header>
      <section
        className="markets-section wrap"
        aria-label={t('Regions and countries', 'Регионы и страны')}
      >
        <div
          className="region-picker"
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
              <span className="market-region-label">
                <strong>{t(group.name, group.ru)}</strong>
                <span>
                  {t('Countries', 'Страны')}: {group.countries.length}
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="market-toolbar">
          <div className="market-filter-heading">
            <button
              className="region-reset"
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
            className="market-active-filters"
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
          <section className="country-group" key={group.id} aria-labelledby={`region-${group.id}`}>
            <div className="country-group-heading">
              <div>
                <span className="folio">{t('REGION', 'РЕГИОН')}</span>
                <h2 id={`region-${group.id}`}>{t(group.name, group.ru)}</h2>
              </div>
              <span>
                {t('Countries', 'Страны')}: {group.countries.length}
              </span>
            </div>
            <ul className="market-ledger">
              {group.countries.map((country) => (
                <li key={country.slug}>
                  <Link to={`/markets/${country.slug}`}>
                    <span className="market-ledger-code">
                      {country.code} / {country.currency}
                    </span>
                    <h3>{t(country.name, country.ru)}</h3>
                    <span className="market-ledger-methods">
                      {country.methods
                        .map((method) => paymentMethodLabel(method, language))
                        .join(' / ')}
                    </span>
                    <SignatureArrow direction="forward" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!filtered.length && (
          <div className="empty-state">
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
        <p className="market-disclaimer">
          {t(
            'Countries describe the local context for a potential partnership. Payment methods are infrastructure references; availability and commercial terms are discussed individually.',
            'Страны показывают локальный контекст для возможного партнёрства. Платёжные методы — сведения об инфраструктуре; доступность и коммерческие условия обсуждаются индивидуально.',
          )}
        </p>
      </section>
    </>
  );
}

export function Country() {
  const { slug } = useParams();
  const { language, t } = useLocale();
  const market = markets.find((m) => m.slug === slug);
  const context = marketContext[slug as keyof typeof marketContext];
  if (!market) return <NotFound />;
  const guide = 'merchantGuide' in context ? context.merchantGuide : undefined;
  const related = markets.filter((other) => other.region === market.region && other !== market);
  const pilot = market.slug === 'mozambique';
  return (
    <>
      <nav className="breadcrumbs wrap" aria-label={t('Breadcrumb', 'Навигационная цепочка')}>
        <Link to="/markets">{t('Markets', 'Рынки')}</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/markets?region=${findRegion(market.region)!.id}`}>
          {regionName(market.region, language)}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{t(market.name, market.ru)}</span>
      </nav>
      <section className="country-hero wrap">
        <div>
          <Eyebrow>
            {regionName(market.region, language)} / {market.currency}
          </Eyebrow>
          <h1 className="display">
            {t(market.name, market.ru)}{' '}
            <span className="display-accent">
              {pilot ? 'M-Pesa & e-Mola' : t('Local payment methods', 'Локальные методы оплаты')}
            </span>
          </h1>
          <p className="country-intro">{t(context.en, context.ru)}</p>
          <div className="retained-country-actions">
            <ThreadLink to={providerFitLink(market.slug)}>
              {t('Check provider eligibility', 'Проверить подключение к PSP')}
            </ThreadLink>
            <ThreadLink
              to={pilot ? `${mozambique.path}#mozambique-brief` : paymentRouteLink(market.slug)}
            >
              {pilot
                ? t('Find a partner here', 'Найти партнёра здесь')
                : t('Plan payments in this market', 'Собрать маршрут для этой страны')}
            </ThreadLink>
            <ThreadLink to={`/join?country=${market.slug}`}>
              {t('Offer local capabilities', 'Предложить возможности')}
            </ThreadLink>
            {pilot && (
              <Link
                to={{ pathname: mozambique.path, search: '?lang=pt' }}
                hrefLang="pt-MZ"
                lang="pt"
              >
                Português
              </Link>
            )}
          </div>
        </div>
        <figure className="country-plate">
          <Engraving className="country-engraving" />
          <CountryImpression code={market.code} />
          <figcaption>
            <strong>{market.code}</strong>
            <Link
              to={`/?${new URLSearchParams({ atlas: market.region, market: market.code })}#atlas`}
            >
              {t('On the atlas', 'На карте')} <SignatureArrow direction="forward" />
            </Link>
          </figcaption>
        </figure>
      </section>
      {pilot && <MozambiqueComparison language={language} />}
      <section className="country-details section">
        <div className="wrap country-details-grid">
          <Reveal>
            <Eyebrow>{t('Country context', 'Контекст страны')}</Eyebrow>
            <h2 className="section-title">{t('What to verify.', 'Что проверить.')}</h2>
            <p className="section-description">{t(context.focus, context.focusRu)}</p>
            {guide && (
              <div className="market-merchant-guide">
                <h3>{t(guide.title, guide.titleRu)}</h3>
                <ol>
                  {guide.checks.map((check) => (
                    <li key={check.en}>{t(check.en, check.ru)}</li>
                  ))}
                </ol>
              </div>
            )}
          </Reveal>
          <div>
            <Reveal className="country-fact">
              <span>{t('Local currency', 'Местная валюта')}</span>
              <strong>{market.currency}</strong>
            </Reveal>
            <Reveal className="country-fact">
              <span>{t('Payment method references', 'Платёжные методы')}</span>
              <div className="chips">
                {market.methods.map((m) => (
                  <Link
                    className="country-method-link"
                    key={m}
                    to={`/markets?${new URLSearchParams({ region: market.region, q: m })}`}
                  >
                    {paymentMethodLabel(m, language)} <SignatureArrow direction="forward" />
                  </Link>
                ))}
              </div>
            </Reveal>
            <Reveal className="country-fact">
              <span>{t('Partnership status', 'Статус партнёрств')}</span>
              <strong className="country-status">
                <span className="signal-dot" />
                {t('Market research', 'Исследование рынка')}
              </strong>
              <p>
                {t(
                  'This page publishes infrastructure research. No verified partner capability or confirmed commercial opportunity is published here. Availability, eligibility and settlement require an individual review.',
                  'На странице опубликовано исследование инфраструктуры. Проверенные возможности партнёров и подтверждённые коммерческие предложения здесь не заявлены. Доступность, допустимость и расчёты проверяются индивидуально.',
                )}
              </p>
              {context.sources.map((source) => (
                <a
                  key={source.url}
                  className="text-link country-source"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.name} <SignatureArrow />
                </a>
              ))}
            </Reveal>
            <Reveal className="country-fact">
              <span>{t('Compare markets in this region', 'Сравните рынки региона')}</span>
              <div className="chips">
                {related.map((other) => (
                  <Link
                    className="country-method-link"
                    key={other.slug}
                    to={`/markets/${other.slug}`}
                  >
                    {t(other.name, other.ru)} <SignatureArrow direction="forward" />
                  </Link>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      <section className="section wrap country-coverage">
        <Eyebrow>{t('How to read coverage', 'Как понимать покрытие')}</Eyebrow>
        <h2 className="section-title">
          {t('Evidence has stages.', 'У подтверждения есть этапы.')}
        </h2>
        <dl>
          {[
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
          ].map(([en, ru, copy, copyRu], i) => (
            <div key={en}>
              <dt>
                <span>0{i + 1}</span>
                {t(en, ru)}
              </dt>
              <dd>{t(copy, copyRu)}</dd>
            </div>
          ))}
        </dl>
        <p className="market-disclaimer">
          {t(
            'These are evidence stages, not a list of available partners. Private Deal Desk records do not automatically become public coverage claims.',
            'Это этапы подтверждения, а не перечень доступных партнёров. Конфиденциальные записи Deal Desk автоматически не становятся публичным заявлением о покрытии.',
          )}
        </p>
      </section>
      <section className="section wrap">
        <div className="section-title-row">
          <div>
            <Eyebrow number="02">{t('Who we want to meet', 'С кем хотим познакомиться')}</Eyebrow>
            <h2 className="section-title">
              {t('Local people.', 'Местные эксперты.')}
              <br />
              <span className="display-accent">
                {t('Relevant experience.', 'Подходящий опыт.')}
              </span>
            </h2>
          </div>
          <ThreadLink to={`/join?country=${market.slug}`}>
            {t('Offer local capabilities', 'Предложить локальные возможности')}
          </ThreadLink>
        </div>
        <div className="country-partners">
          {participants.map((r, i) => (
            <Reveal key={r.id} delay={i * 0.04}>
              <Link to={`${r.path}?country=${market.slug}&companyType=${r.id}&industry=payments`}>
                <span>0{i + 1}</span>
                <h3>{t(r.title, r.ru)}</h3>
                <p>{t(r.short, r.shortRu)}</p>
                <SignatureArrow />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <KnowledgeTeaser market={market.slug} />
    </>
  );
}

export function About() {
  const { t } = useLocale();
  const [open, setOpen] = useState(0);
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
      <PageHeading
        eyebrow={t(
          'Independent by design / VlaDDoS Network',
          'Независимость как принцип / VlaDDoS Network',
        )}
        title={t('The power', 'Сила')}
        accent={t('is in the people.', 'в нужных людях.')}
        description={t(
          'VlaDDoS Network brings professional relationships and local expertise into one focused B2B practice: finding the right commercial counterparties.',
          'VlaDDoS Network объединяет профессиональные связи и локальную экспертизу для одной B2B-задачи: поиска подходящих коммерческих контрагентов.',
        )}
      />
      <section className="about-statement wrap">
        <div className="about-impression" aria-hidden="true">
          <Engraving />
          <img
            className="about-brand-art"
            src="/assets/editorial/connection.webp"
            width="1586"
            height="992"
            loading="lazy"
            alt=""
          />
        </div>
        <div className="about-statement-note">
          <h2>{t('Your expertise matters.', 'Ваш опыт важен.')}</h2>
          <p>
            {t(
              'Companies seeking specific partners. Companies with useful capabilities. We qualify the opportunity and agree terms before an introduction.',
              'Компании с конкретной задачей. Компании с полезными возможностями. Проверяем задачу и согласуем условия до знакомства.',
            )}
          </p>
          <ThreadLink to="/contact">
            {t('Be part of the conversation', 'Начать разговор')}
          </ThreadLink>
        </div>
      </section>
      <section className="about-principles section">
        <div className="wrap about-principles-grid">
          <div>
            <Eyebrow number="01">{t('What guides us', 'Наши ориентиры')}</Eyebrow>
            <h2 className="section-title">
              {t('A few things', 'То, во что')}
              <br />
              <span className="display-accent">{t('we believe.', 'мы верим.')}</span>
            </h2>
          </div>
          <div className="accordion">
            {principles.map(([title, content], i) => (
              <div key={i} className={`accordion-item ${open === i ? 'is-open' : ''}`}>
                <h3>
                  <button
                    id={`principle-trigger-${i}`}
                    aria-expanded={open === i}
                    aria-controls={`principle-${i}`}
                    onClick={() => setOpen(open === i ? -1 : i)}
                  >
                    <span>
                      <small>0{i + 1}</small>
                      {title}
                    </span>
                    <SignatureArrow direction={open === i ? 'up' : 'down'} />
                  </button>
                </h3>
                <div
                  id={`principle-${i}`}
                  role="region"
                  aria-labelledby={`principle-trigger-${i}`}
                  hidden={open !== i}
                >
                  <p>{content}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="section wrap about-markets">
        <Eyebrow number="02">{t('Our outlook', 'Наш взгляд')}</Eyebrow>
        <h2 className="section-title">
          {t('Local roots.', 'Локальные знания.')}{' '}
          <span className="display-accent">{t('Open horizons.', 'Открытые горизонты.')}</span>
        </h2>
        <div className="about-geography">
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
    </>
  );
}
