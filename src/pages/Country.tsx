import { preload } from 'react-dom';
import { useParams } from 'react-router-dom';
import { Arrow, Onward } from '../components/Ink';
import { CountryImpression } from '../components/MarketImpression';
import { NLink as Link } from '../components/NetworkLayout';
import { Kept } from '../edition/Kept';
import { ChapterHead } from '../edition/PageCover';
import { PartnerOffer } from '../edition/PartnerOffer';
import { TornEdges } from '../edition/TornEdges';
import { RailFigure, RailSheet } from '../edition/RailSheet';
import { railNames, railSheets, say } from '../edition/railData';
import { useGrowth } from '../growth';
import { useLocale } from '../locale';
import { countries, cryptoFit, inMarket, label, providerFitLink, regions } from '../network';
import { paymentRfpPath } from '../paymentRfp';
import { paymentRouteLink } from '../paymentRoute';
import { providerQuestions } from '../providerQuestions';
import marketContext from '../../shared/market-context.json';
import mozambique from '../../shared/mozambique.json';
import { MozambiqueComparison, MozambiquePortuguese, mozambiqueQuestions } from './Mozambique';
import { Invitation, NotFound } from './NetworkPages';

type Market = (typeof countries)[number];

/* What a company can start with before a local account is open: a checkout or an account where a
   partner has one for this market, and cryptocurrency, which needs no local bank at all. */
function FirstWays({ market }: { market: Market }) {
  const { t, language } = useLocale();
  const place = inMarket(market.id, language);
  return (
    <div className="pg-span country-ways">
      <PartnerOffer place="country" needs={['local']} markets={[market.id]} />
      <aside className="offer-line" aria-label={label(cryptoFit.name, language)}>
        <p className="offer-line-text">
          {t('Or take ', 'Или ')}
          <em>{t('cryptocurrency', 'криптовалюта')}</em>
          {t(
            `: none of the three providers we checked turns away a company registered ${place}.`,
            `: ни один из трёх проверенных провайдеров не отказывает компаниям, зарегистрированным ${place}.`,
          )}
        </p>
        <div className="offer-line-way">
          <Link className="btn btn-quiet" to={cryptoFit.path + '?company=' + market.id}>
            {t('Compare crypto providers', 'Сравнить криптопровайдеров')}
            <Arrow />
          </Link>
        </div>
      </aside>
    </div>
  );
}

/* Who can onboard a company here. Where the site has read the providers' documents, their names
   and what each one asks for; elsewhere, the way to get the same answer for this market. */
function Providers({ market }: { market: Market }) {
  const { t, language } = useLocale();
  const check = __EVIDENCE__.checks.find(({ country }) => country === market.id);
  const place = inMarket(market.id, language);
  if (market.id === mozambique.path.split('/').pop())
    return (
      <MozambiqueComparison language={language}>
        <FirstWays market={market} />
      </MozambiqueComparison>
    );
  if (!check)
    return (
      <section className="pg-band pg-cloth" aria-labelledby="country-providers">
        <TornEdges />
        <ChapterHead
          n="02"
          label={t('Providers', 'Провайдеры')}
          id="country-providers"
          title={t('Who can', 'Кто')}
          accent={t('onboard you?', 'подключит вас?')}
          lead={t(
            `We have not compared providers ${place} yet. Name the method and your company’s country, and we will ask who can sign with you, where the money settles and what it costs.`,
            `Провайдеров ${place} мы ещё не сравнивали. Назовите метод и страну компании: узнаем, кто заключит с вами договор, куда придут деньги и сколько это стоит.`,
          )}
        />
        <div className="onboard-foot">
          <Link className="btn" to={providerFitLink(market.id)}>
            {t('Request a provider check', 'Запросить проверку провайдеров')}
            <Arrow />
          </Link>
          <p>{t('The price request is free.', 'Запрос стоимости бесплатный.')}</p>
        </div>
        <FirstWays market={market} />
      </section>
    );
  const fits = {
    documented: t('Published model', 'Схема опубликована'),
    confirm: t('Ask before you apply', 'Уточнить до заявки'),
    'local-entity-required': t('Local entity required', 'Нужно местное юрлицо'),
  };
  return (
    <section className="pg-band pg-cloth" aria-labelledby="country-providers">
      <TornEdges />
      <ChapterHead
        n="02"
        label={t('Providers', 'Провайдеры')}
        id="country-providers"
        title={t('Who can', 'Кто')}
        accent={t('onboard you?', 'подключит вас?')}
        lead={t(
          `${check.method}, read as a company registered abroad reads it: from the providers’ own documents.`,
          `${check.method} глазами компании, зарегистрированной за рубежом: по документам самих провайдеров.`,
        )}
      />
      <ul className="onboard-list">
        {check.providers.map(({ name, fit }) => (
          <li key={name} data-fit={fit}>
            <h3>{name}</h3>
            <p className="onboard-fit">{fits[fit]}</p>
          </li>
        ))}
      </ul>
      <div className="onboard-foot">
        <Link className="btn" to={check.path}>
          {t('See what each one asks for', 'Что требует каждый')}
          <Arrow />
        </Link>
        <p>
          {t('Primary sources read:', 'Прочитано первоисточников:')} {check.sources}
        </p>
      </div>
      <FirstWays market={market} />
    </section>
  );
}

function CountryPage() {
  const { slug } = useParams();
  const { language, t } = useLocale();
  const { data } = useGrowth();
  const market = countries.find(({ id }) => id === slug);
  if (!market) return <NotFound />;
  // The card is the largest thing on the first screen, and a painted background loads late.
  preload('/assets/workspace/card-face.webp', { as: 'image', fetchPriority: 'high' });
  const context = marketContext[market.id as keyof typeof marketContext];
  const guide = 'merchantGuide' in context ? context.merchantGuide : undefined;
  const region = regions.find(({ id }) => id === market.region)!;
  const sheet = railSheets[market.id];
  const name = label(market, language);
  const pilot = market.id === 'mozambique';
  const checks = guide
    ? guide.checks.map((check) => t(check.en, check.ru))
    : pilot
      ? mozambiqueQuestions(language)
      : providerQuestions(
          market,
          market.methods[0],
          { entity: 'foreign', settlement: 'undecided' },
          t,
        );
  const notes = [
    ...data.articles.filter((note) => note.market === market.id),
    ...data.articles.filter((note) => !note.market),
  ].slice(0, 3);
  return (
    <>
      <header className="pg-country">
        <i className="torn" data-at="foot" aria-hidden="true" />
        <nav className="breadcrumbs" aria-label={t('Breadcrumb', 'Навигационная цепочка')}>
          <Link to="/markets">{t('Markets', 'Рынки')}</Link>
          <span aria-hidden="true">/</span>
          <Link to={`/markets?region=${region.id}`}>{label(region, language)}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{name}</span>
        </nav>
        <div className="pg-country-grid">
          <div className="pg-country-copy">
            <p className="pg-dateline">
              {sheet && <b>{say(sheet.money, language)}</b>}
              <b>{market.currency}</b>
            </p>
            <h1>
              {name} <em>{railNames(market.id)}</em>
            </h1>
            <p className="pg-country-intro">
              <Kept>{t(context.en, context.ru)}</Kept>
            </p>
            <div className="pg-actions">
              <Link className="btn" to={providerFitLink(market.id)}>
                {t('Check provider eligibility', 'Проверить подключение к PSP')}
                <Arrow />
              </Link>
              <a className="pg-link" href={`#${market.id}-brief`}>
                {t('Find a partner here', 'Найти партнёра здесь')}
                <Arrow way="down" />
              </a>
              <Link className="pg-link" to={paymentRouteLink(market.id)}>
                {t('Plan payments in this market', 'Собрать маршрут для этой страны')}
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
              <strong>{name}</strong>
              <span>{market.currency}</span>
            </figcaption>
            <span className="pg-market-index pg-market-index-end" aria-hidden="true">
              <b>{market.code}</b>
              <i>V</i>
            </span>
          </figure>
        </div>
        <RailFigure market={market.id} />
        <span className="pg-country-tag" aria-hidden="true">
          {market.code}
        </span>
      </header>
      <RailSheet
        market={market.id}
        neighbours={countries
          .filter((other) => other.region === market.region && other !== market)
          .map((other) => ({ id: other.id, name: label(other, language) }))}
      />
      <Providers market={market} />
      <section className="pg-band" aria-labelledby="country-verify">
        <ChapterHead
          n="03"
          label={t('First call', 'Первый звонок')}
          id="country-verify"
          title={t('Ask before', 'Спросите до')}
          accent={t('you sign.', 'подписания.')}
        />
        <div className="pg-verify">
          <div className="pg-verify-brief">
            <p>
              <Kept>{t(context.focus, context.focusRu)}</Kept>
            </p>
            <ul className="pg-verify-sources" aria-label={t('Sources', 'Источники')}>
              {context.sources.map((source) => (
                <li key={source.url}>
                  <a className="pg-link" href={source.url} target="_blank" rel="noreferrer">
                    <Onward words={source.name} way="out" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="pg-verify-checks">
            <h3>
              {guide
                ? t(guide.title, guide.titleRu)
                : t('Questions for any provider', 'Вопросы любому провайдеру')}
            </h3>
            <ol>
              {checks.map((check) => (
                <li key={check}>
                  <span>
                    <Kept>{check}</Kept>
                  </span>
                </li>
              ))}
            </ol>
          </div>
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
          <Link to={`${paymentRfpPath}?country=${market.id}`}>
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
            <Arrow />
          </Link>
          {notes.map((note, i) => (
            <Link key={note.slug} to={'/knowledge/' + note.slug}>
              <span className="pg-contents-mark">
                <i>{String(i + 1).padStart(2, '0')}</i>
                {t('Guide', 'Гайд')}
              </span>
              <div>
                <h2>
                  <Kept>{t(note.title, note.titleRu)}</Kept>
                </h2>
              </div>
              <Arrow />
            </Link>
          ))}
        </div>
      </section>
      <Invitation market={market.id} />
    </>
  );
}

/** Mozambique also has a page in Portuguese, set without the site's own header and footer. */
export default function Country({ portuguese = false }: { portuguese?: boolean }) {
  return portuguese ? <MozambiquePortuguese /> : <CountryPage />;
}
