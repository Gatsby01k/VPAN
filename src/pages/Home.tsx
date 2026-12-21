import { useEffect, useState, type Ref } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { useGrowth } from '../growth';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { NLink as Link } from '../components/NetworkLayout';
import { Engraving, HeroImpression } from '../components/CounterpartArt';
import { RegionImpression } from '../components/MarketImpression';
import { regions } from '../network';
import { paymentRouteLink } from '../paymentRoute';
import { NextSteps } from '../edition/NextSteps';
import { PageThread, ThreadPoint } from '../edition/PageThread';
import { IntroductionScene } from '../edition/IntroductionScene';
import { ProofTags } from '../edition/ProofTags';
import { ToolSuite } from '../edition/ToolSuite';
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

/* A field note in the words of the person who needs it; its full title is on the note. */
const briefly: Record<string, { title: [string, string]; text: [string, string] } | undefined> = {
  'payment-partner-evaluation': {
    title: ['Judge a PSP', 'Оценить PSP'],
    text: [
      'Five checks before you integrate, from the signing entity to the settlement report.',
      'Пять проверок до подключения: от стороны договора до отчёта по выплатам.',
    ],
  },
  'affiliate-introduction-brief': {
    title: ['Introduce two sides', 'Познакомить стороны'],
    text: [
      'What to collect first, and how to agree whose contact it is.',
      'Что собрать до знакомства и как договориться, чей это контакт.',
    ],
  },
  'payment-reconciliation-checklist': {
    title: ['Match a payout', 'Сверить выплату'],
    text: [
      'Orders, PSP payouts and the bank deposit, with a calculator for the gap.',
      'Заказы, выплаты PSP и поступление в банк. Калькулятор покажет расхождение.',
    ],
  },
};

/* The free tools, one line each. They live on their own pages; the home page only points. */
function ToolsIndex() {
  const { t } = useLocale();
  const { data } = useGrowth();
  return (
    <section className="tools-index" aria-labelledby="tools-index-title">
      <ThreadPoint kind="end" className="tools-index-end" />
      <header className="tools-index-head">
        <p className="world-label">{t('Free, no sign-up', 'Бесплатно, без регистрации')}</p>
        <h2 id="tools-index-title">
          {t('Before the first', 'До первого')} <em>{t('conversation.', 'разговора.')}</em>
        </h2>
        <p className="tools-index-lead">
          {t(
            'Six tools that work on your own figures and hand back a file you can forward. Your numbers stay in your browser.',
            'Шесть инструментов считают на ваших цифрах и отдают файл, который можно переслать. Цифры остаются в браузере.',
          )}
        </p>
      </header>
      <ToolSuite />
      <NextSteps
        title={t('Field notes', 'Материалы')}
        all={{ to: '/knowledge', title: t('All field notes', 'Все материалы') }}
        steps={data.articles.slice(0, 3).map((note) => {
          const brief = briefly[note.slug];
          return {
            to: '/knowledge/' + note.slug,
            title: brief ? t(...brief.title) : t(note.title, note.titleRu),
            text: brief ? t(...brief.text) : t(note.summary, note.summaryRu),
          };
        })}
      />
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
