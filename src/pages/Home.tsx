import { useEffect, useState, type Ref } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { useGrowth } from '../growth';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { NLink as Link } from '../components/NetworkLayout';
import { Engraving, HeroImpression } from '../components/CounterpartArt';
import { RegionImpression } from '../components/MarketImpression';
import { paymentCostPath, providerFitPath, regions } from '../network';
import { paymentRfpPath } from '../paymentRfp';
import { paymentRouteLink } from '../paymentRoute';
import { PageThread, ThreadPoint } from '../edition/PageThread';
import { IntroductionScene } from '../edition/IntroductionScene';
import { ProofTags } from '../edition/ProofTags';
import { requestSpin, type WheelPick } from '../edition/wheel-pick';
import '../counterpart-home.css';
import '../edition/tools.css';

function RouletteMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="5.2" />
      <path d="M12 2v4.8M12 17.2V22M2 12h4.8M17.2 12H22M4.9 4.9l3.4 3.4m7.4 7.4 3.4 3.4m0-14.2-3.4 3.4m-7.4 7.4-3.4 3.4" />
      <circle cx="17.6" cy="8.1" r="1.6" className="cover-spin-ball" />
    </svg>
  );
}

export function MessageCover({ draftRef }: { draftRef?: Ref<DraftHandle> }) {
  const { t, language } = useLocale();
  const [picked, setPicked] = useState<WheelPick>();
  useEffect(() => {
    const landed = (event: Event) => setPicked((event as CustomEvent<WheelPick>).detail);
    window.addEventListener('vn:wheel-landed', landed);
    return () => window.removeEventListener('vn:wheel-landed', landed);
  }, []);
  return (
    <section className="world-cover" aria-labelledby="hero-title">
      <Engraving className="cover-engraving" />
      <div className="world-cover-inner">
        <div className="world-cover-title">
          <p className="world-label">
            {t('Private B2B introductions', 'Партнёрства в сфере платежей')}
          </p>
          <h1 id="hero-title">
            <span>{t('Who would you', 'С кем вас')}</span>{' '}
            <em>{t('like to meet?', 'познакомить?')}</em>
          </h1>
        </div>
        <div className="cover-print">
          <HeroImpression />
          <button
            type="button"
            className="cover-spin"
            onClick={requestSpin}
            aria-label={t('Spin for a market', 'Выбрать случайный рынок')}
          >
            <RouletteMark />
            <span aria-live="polite">
              {picked?.label[language] ?? t('Spin for a market', 'Выбрать рынок')}
            </span>
          </button>
        </div>
        <div className="world-cover-invitation">
          <p>
            {t(
              'We connect merchants, payment providers and affiliates across Asia, Latin America and Africa. Both sides approve each introduction.',
              'Помогаем мерчантам, PSP и аффилиатам найти партнёров в Азии, Латинской Америке и Африке. Знакомим с согласия обеих сторон.',
            )}
          </p>
          <PartnerMessage cover draftRef={draftRef} />
        </div>
      </div>
    </section>
  );
}

/* The free tools, one line each. They live on their own pages; the home page only points. */
function ToolsIndex() {
  const { t } = useLocale();
  const { data } = useGrowth();
  const tools = [
    [
      '/tools#deal',
      t('Deal simulator', 'Расчёт сделки'),
      t('How a referral fee is shared', 'Как делится комиссия между партнёрами'),
    ],
    [
      providerFitPath,
      t('Provider check', 'Проверка PSP'),
      t('Who can sign with your company', 'Кто заключит договор с вашей компанией'),
    ],
    [
      paymentRouteLink(),
      t('Route plan', 'План платежей'),
      t('Market, methods and checks in one plan', 'Рынок, методы и проверки в одном плане'),
    ],
    [
      paymentCostPath,
      t('Fee calculator', 'Калькулятор комиссий'),
      t('Your effective rate and break-even', 'Эффективная и предельная ставка'),
    ],
    [
      paymentRfpPath,
      t('PSP quotes', 'Предложения PSP'),
      t('One request, replies side by side', 'Один запрос, ответы рядом'),
    ],
    [
      '/tools#future',
      t('Payments 2030', 'Платежи 2030'),
      t('Cards, local rails, AI agents', 'Карты, местные системы, ИИ-агенты'),
    ],
  ];
  return (
    <section className="tools-index" aria-labelledby="tools-index-title">
      <ThreadPoint kind="end" className="tools-index-end" />
      <header className="tools-index-head">
        <p className="world-label">{t('Free to use', 'Бесплатно')}</p>
        <h2 id="tools-index-title">
          {t('Before the first', 'До первого')} <em>{t('conversation.', 'разговора.')}</em>
        </h2>
        <p className="tools-index-lead">
          {t(
            'Six tools to prepare a request on your own, before anyone is introduced.',
            'Шесть инструментов, чтобы подготовить запрос самому, ещё до знакомства.',
          )}
        </p>
      </header>
      <ol className="tools-index-list">
        {tools.map(([path, name, note], index) => (
          <li key={path}>
            <Link to={path}>
              <span className="tools-index-n">{String(index + 1).padStart(2, '0')}</span>
              <strong>{name}</strong>
              <span>{note}</span>
              <ArrowUpRight size={22} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
      <aside className="tools-index-notes" aria-label={t('Field notes', 'Материалы')}>
        <p className="world-label">{t('Field notes', 'Материалы')}</p>
        <ul>
          {data.articles.slice(0, 3).map((guide) => (
            <li key={guide.slug}>
              <Link to={'/knowledge/' + guide.slug}>{t(guide.title, guide.titleRu)}</Link>
            </li>
          ))}
        </ul>
        <Link to="/knowledge">{t('All field notes', 'Все материалы')}</Link>
      </aside>
    </section>
  );
}

/* One story: the question and the message, where the thread leads after it is sent and what
   each step costs, what has already been checked, then the tools for anyone who wants to work it
   out first. */
/* The tools used to live on this page: links shared before they moved still find them. */
const toolAnchors = ['#deal', '#checks', '#exchange', '#forge', '#route-quote', '#future'];

export default function Home() {
  const { t } = useLocale();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (toolAnchors.includes(hash) || new URLSearchParams(search).has('routeMarket'))
      navigate('/tools' + search + hash, { replace: true });
  }, [hash, search, navigate]);
  return (
    <div className="counterpart-home thread-home">
      <MessageCover />
      <nav className="cover-markets" aria-label={t('Market directory', 'Каталог рынков')}>
        <ThreadPoint kind="dive" />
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
        <ThreadPoint kind="rise" />
      </nav>
      <IntroductionScene />
      <ProofTags />
      <ToolsIndex />
      <PageThread />
    </div>
  );
}
