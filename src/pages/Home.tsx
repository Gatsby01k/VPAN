import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { PartnerMessage } from '../components/PartnerMessage';
import { NLink as Link } from '../components/NetworkLayout';
import { PaymentRoutePlanner } from '../components/PaymentRoutePlanner';
import { ThreadLink } from '../components/Editorial';
import { CounterSeal, Engraving, HeroImpression, StitchMark } from '../components/CounterpartArt';
import { KnowledgeTeaser } from '../components/KnowledgeTeaser';
import { PaymentAtlas } from '../components/PaymentAtlas';
import { RegionImpression } from '../components/MarketImpression';
import { countries, label, providerFitPath, providerFitReviews, regions } from '../network';
import { paymentRouteLink } from '../paymentRoute';
import '../counterpart-home.css';

const milestones = [
  [
    'Qualification',
    'Квалификация',
    'We clarify the company, the market, the need and the capabilities on offer.',
    'Уточняем компанию, рынок, задачу и предлагаемые возможности.',
  ],
  [
    'Permission & terms',
    'Разрешение и условия',
    'We agree what can be shared, who is responsible and how the work is paid.',
    'Согласуем, что можно раскрыть, кто за что отвечает и как оплачивается работа.',
  ],
  [
    'Introduction',
    'Знакомство',
    'When there is a credible fit and permission on both sides, we connect the people involved.',
    'При обоснованном соответствии и согласии обеих сторон знакомим участников.',
  ],
  [
    'Follow-through',
    'Развитие сделки',
    'We follow the discussion and track agreed milestones and outcomes.',
    'Следим за обсуждением, согласованными этапами и результатами.',
  ],
] as const;

export function MessageCover() {
  const { t } = useLocale();
  return (
    <section className="world-cover" aria-labelledby="hero-title">
      <Engraving className="cover-engraving" />
      <div className="world-cover-inner">
        <div className="world-cover-title">
          <p className="world-label">{t('Private B2B introductions', 'Деловые знакомства')}</p>
          <h1 id="hero-title">
            <span>{t('Who would you', 'С кем вас')}</span>{' '}
            <em>{t('like to meet?', 'познакомить?')}</em>
          </h1>
        </div>
        <div className="cover-print">
          <HeroImpression />
        </div>
        <div className="world-cover-invitation">
          <p>
            {t(
              'Tell us about your business and the partner you have in mind. You can paste an existing message.',
              'Расскажите о своём бизнесе и с кем хотите работать. Можно вставить готовое сообщение.',
            )}
          </p>
          <PartnerMessage />
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { t, language } = useLocale();
  const { hash, search } = useLocation();
  const planner = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (
      planner.current &&
      (['#forge', '#exchange', '#route-quote'].includes(hash) ||
        new URLSearchParams(search).has('routeMarket'))
    )
      planner.current.open = true;
  }, [hash, search]);
  return (
    <div className="counterpart-home">
      <MessageCover />
      <nav className="cover-markets" aria-label={t('Market directory', 'Каталог рынков')}>
        <div className="cover-market-inner">
          <Link to="/markets" className="cover-market-index">
            {t('Market directory', 'Каталог рынков')}
            <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
          {regions.map((region) => (
            <Link key={region.id} to={'/markets?region=' + region.id} className="cover-market-stop">
              <RegionImpression region={region.id} />
              <span>{t(region.en, region.ru)}</span>
            </Link>
          ))}
          <Link className="cover-planner" to={paymentRouteLink()}>
            {t('Plan a route', 'Построить маршрут')}
            <ArrowUpRight size={19} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <details ref={planner} id="exchange" className="vn-planner">
        <summary>{t('Payment route planner', 'Планирование платежей')}</summary>
        <PaymentRoutePlanner />
      </details>
      <nav
        className="cover-tool-links wrap"
        aria-label={t('Payment checks', 'Проверки подключения')}
      >
        <Link className="cover-route-link" to={providerFitPath} animate={false}>
          {t('Check providers', 'Проверить PSP')} <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
        {providerFitReviews.map(({ country, method, path }) => (
          <Link className="cover-route-link" key={path} to={path} animate={false}>
            <span>
              {label(
                countries.find(({ id }) => id === country),
                language,
              )}
            </span>{' '}
            <strong>{method}</strong>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      <PaymentAtlas />

      <section className="world-procedure" id="how-it-works" aria-labelledby="process-title">
        <div className="procedure-title">
          <p className="world-label">{t('The procedure', 'Процедура')}</p>
          <h2 id="process-title">{t('Before we introduce.', 'До знакомства.')}</h2>
          <ThreadLink to="/network#commercial-model" variant="utility">
            {t('Read the commercial terms', 'Как устроена оплата')}
          </ThreadLink>
          <CounterSeal className="procedure-seal" />
        </div>
        <ol className="procedure-stitches">
          {milestones.map(([en, ru, description, descriptionRu], i) => (
            <li key={en}>
              <span aria-hidden="true">
                <StitchMark stage={i} />
              </span>
              <h3>{t(en, ru)}</h3>
              <p>{t(description, descriptionRu)}</p>
            </li>
          ))}
        </ol>
      </section>

      <KnowledgeTeaser />
    </div>
  );
}
