import { useEffect, useRef, useState, type Ref } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { NLink as Link } from '../components/NetworkLayout';
import { PaymentRoutePlanner } from '../components/PaymentRoutePlanner';
import { Engraving, HeroImpression } from '../components/CounterpartArt';
import { KnowledgeTeaser } from '../components/KnowledgeTeaser';
import { RegionImpression } from '../components/MarketImpression';
import { regions } from '../network';
import { paymentRouteLink } from '../paymentRoute';
import { PageThread, ThreadPoint } from '../edition/PageThread';
import { FutureScene } from '../edition/FutureScene';
import { StitchScene } from '../edition/StitchScene';
import { PaymentChecks } from '../edition/PaymentChecks';
import { DealSimulator } from '../edition/DealSimulator';
import { requestSpin, type WheelPick } from '../edition/wheel-pick';
import '../counterpart-home.css';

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

export default function Home() {
  const { t } = useLocale();
  const { hash, search } = useLocation();
  const draftRef = useRef<DraftHandle>(null);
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
    <div className="counterpart-home thread-home">
      <MessageCover draftRef={draftRef} />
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

      <DealSimulator addDraft={(line) => draftRef.current?.add(line) ?? false} />
      <PaymentChecks />
      <div className="thread-under">
        <ThreadPoint kind="dive" />
        <details ref={planner} id="exchange" className="vn-planner">
          <summary>{t('Payment route planner', 'Планирование платежей')}</summary>
          <PaymentRoutePlanner />
        </details>
        <FutureScene />
      </div>

      <StitchScene />
      <KnowledgeTeaser />
      <PageThread />
    </div>
  );
}
