import { Engraving } from '../components/CounterpartArt';
import type { CSSProperties } from 'react';
import { RegionImpression } from '../components/MarketImpression';
import { SignatureArrow } from '../components/ConnectionProtocol';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { NLink as Link } from '../components/NetworkLayout';
import { Search, X } from 'lucide-react';
import { ChapterHead, PageCover } from '../edition/PageCover';
import { useLocale } from '../locale';
import { Invitation } from './NetworkPages';
import { countries, paymentMethodLabel, regions, signatureMethods } from '../network';
import type { Language } from '../network';

// Preserve the original page structures; derive every market from the shared catalogue.
const markets = countries.map((c) => ({ ...c, slug: c.id, name: c.en }));
const regionList = regions.map((r) => ({ ...r, name: r.en, value: r.id }));
const findRegion = (id: string | null) =>
  regionList.find((r) => r.id === id || r.en === id || r.ru === id);
const countryGroups = (items: typeof markets, _language: Language) =>
  regionList.map((r) => ({ ...r, countries: items.filter((c) => c.region === r.id) }));
const ruCount = (n: number, [one, few, many]: [string, string, string]) => {
  const tens = n % 100;
  const unit = n % 10;
  const word = tens > 10 && tens < 20 ? many : unit === 1 ? one : unit > 1 && unit < 5 ? few : many;
  return `${n} ${word}`;
};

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
      <section className="pg-band" aria-label={t('Regions and countries', 'Регионы и страны')}>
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
                {t(
                  `${group.countries.length} markets`,
                  ruCount(group.countries.length, ['рынок', 'рынка', 'рынков']),
                )}
              </span>
            </button>
          ))}
        </div>
        <div className="pg-toolbar">
          <div className="pg-toolbar-state">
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
            className="pg-span market-filters"
            role="group"
            aria-label={t('Active filters', 'Активные фильтры')}
          >
            {region && (
              <button
                type="button"
                className="chip"
                onClick={() => updateFilter('region', '')}
                aria-label={
                  t('Remove region filter: ', 'Убрать фильтр региона: ') + t(region.en, region.ru)
                }
              >
                <span>{t(region.en, region.ru)}</span>
                <X size={15} aria-hidden="true" />
              </button>
            )}
            {query && (
              <button
                type="button"
                className="chip"
                onClick={() => updateFilter('q', '')}
                aria-label={t('Clear search: ', 'Очистить поиск: ') + query}
                title={query}
              >
                <span>{t(`“${query}”`, `«${query}»`)}</span>
                <X size={15} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="market-clear" onClick={reset}>
              {t('Clear all', 'Сбросить всё')}
            </button>
          </div>
        )}
        {groups.map((group, order) => (
          <section className="pg-deck-group" key={group.id} aria-labelledby={`region-${group.id}`}>
            <h2 id={`region-${group.id}`}>
              {t(group.name, group.ru)}
              <span>
                {t(
                  `${group.countries.length} ${group.countries.length === 1 ? 'market' : 'markets'}`,
                  ruCount(group.countries.length, ['рынок', 'рынка', 'рынков']),
                )}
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
                      {signatureMethods(country.methods).map((method) => (
                        <b key={method}>{paymentMethodLabel(method, language)}</b>
                      ))}
                    </span>
                    <span className="pg-market-index pg-market-index-end" aria-hidden="true">
                      <b>{country.code}</b>
                      <i>V</i>
                    </span>
                  </Link>
                </li>
              ))}
              {order === groups.length - 1 && (
                <li style={{ '--deal': group.countries.length % 3 } as CSSProperties}>
                  <Link className="pg-market pg-market-open" to="/join">
                    <h3>{t('Another market?', 'Другой рынок?')}</h3>
                    <span>
                      {t('Name it and we will look into it.', 'Назовите его, и мы его изучим.')}
                    </span>
                    <strong>{t('Write to us', 'Написать нам')}</strong>
                  </Link>
                </li>
              )}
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
      <Invitation market={query && filtered.length === 1 ? filtered[0].slug : undefined} />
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
      <section className="pg-band" aria-labelledby="about-statement-title">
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
              <i>{['I', 'II', 'III', 'IV'][i]}</i>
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
