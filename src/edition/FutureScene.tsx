import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { countries, paymentMethodLabel } from '../network';
import { useLocale } from '../locale';
import type { WheelPick } from './wheel-pick';
import { eras, frames, hands, pathOf, presenceOf, weave, type Hand } from './future-route';

/* Where payments are heading, told as one thread: a card deposit to an operator abroad passes
   many hands, local instant systems, linked borders and AI agents each take some of them away.
   Every claim links to the official source; no figure here is ours. */
type Country = (typeof countries)[number];
type Engine = { set(era: number): void; destroy(): void };

const sourceOf = (id: string) => countries.find((country) => country.id === id)?.source ?? '';
const sources = {
  fsb: {
    href: 'https://www.fsb.org/2021/10/targets-for-addressing-the-four-challenges-of-cross-border-payments-final-report/',
    name: ['Financial Stability Board', 'Совет по финансовой стабильности'],
  },
  pix: { href: sourceOf('brazil'), name: ['Banco Central do Brasil · Pix', 'Банк Бразилии · Pix'] },
  upi: { href: sourceOf('india'), name: ['NPCI · UPI', 'NPCI · UPI'] },
  nexus: {
    href: 'https://www.bis.org/project/nexus',
    name: ['BIS · Project Nexus', 'BIS · проект Nexus'],
  },
  visa: {
    href: 'https://developer.visa.com/capabilities/visa-intelligent-commerce/overview',
    name: ['Visa Intelligent Commerce', 'Visa Intelligent Commerce'],
  },
  mastercard: {
    href: 'https://www.mastercard.com/news/press/2025/april/mastercard-unveils-agent-pay-pioneering-agentic-payments-technology-to-power-commerce-in-the-age-of-ai/',
    name: ['Mastercard Agent Pay', 'Mastercard Agent Pay'],
  },
} as const;
type Source = keyof typeof sources;

const chapters: {
  tab: [string, string];
  text: [string, string];
  note?: [string, string];
  sources: Source[];
}[] = [
  {
    tab: ['Card', 'Карта'],
    text: [
      'A card deposit to an operator abroad passes through many hands — each one a contract, a fee and a wait.',
      'Депозит картой оператору за рубежом идёт через много рук — и каждая это договор, комиссия и ожидание.',
    ],
    note: [
      'G20 target: by the end of 2027, three in four cross-border retail payments arrive within an hour.',
      'Цель G20: к концу 2027 года три из четырёх трансграничных розничных платежей доходят за час.',
    ],
    sources: ['fsb'],
  },
  {
    tab: ['Instant rail', 'Мгновенная система'],
    text: [
      'Local instant systems move money in seconds — Pix, UPI, SPEI, M-Pesa. The leg abroad is still a bank wire.',
      'Местные мгновенные системы переводят деньги за секунды — Pix, UPI, SPEI, M-Pesa. Но путь за границу — всё ещё банковский перевод.',
    ],
    sources: ['pix', 'upi'],
  },
  {
    tab: ['Linked rails', 'Связанные системы'],
    text: [
      'Central banks are linking instant systems across borders. Where the law allows, stablecoins cover the rest.',
      'Центробанки связывают мгновенные системы разных стран. Где закон разрешает, остальное покрывают стейблкоины.',
    ],
    sources: ['nexus'],
  },
  {
    tab: ['AI agent', 'ИИ-агент'],
    text: [
      'Visa and Mastercard are launching payments an AI agent makes on a person’s behalf — with a token, not a card number.',
      'Visa и Mastercard запускают платежи, которые ИИ-агент совершает от имени человека, — токеном, а не номером карты.',
    ],
    sources: ['visa', 'mastercard'],
  },
];

const names: Record<Hand, [string, string]> = {
  agent: ['AI agent', 'ИИ-агент'],
  issuer: ['Issuing bank', 'Банк-эмитент'],
  scheme: ['Card scheme', 'Платёжная система'],
  cardFx: ['FX', 'Конвертация'],
  acquirer: ['Acquirer abroad', 'Эквайер за рубежом'],
  gateway: ['Payment gateway', 'Платёжный шлюз'],
  rail: ['Pix · UPI · M-Pesa', 'Pix · UPI · M-Pesa'],
  psp: ['Local PSP', 'Местный PSP'],
  fx: ['FX', 'Конвертация'],
  correspondent: ['Correspondent bank', 'Банк-корреспондент'],
  bridge: ['Nexus · stablecoin', 'Nexus · стейблкоин'],
};

// The first picture, before any script runs: the card route, as the server prints it.
const wide = frames.wide;
const first = weave(presenceOf(0), eras[0].slack, wide);
const firstPath = pathOf(first.points);
const ring = (x: number, scale: number) =>
  `translate(${x.toFixed(1)} ${wide.line}) scale(${scale})`;
const percent = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;
const dwell = [4600, 3600, 3000];

export function FutureScene() {
  const { t, language } = useLocale();
  const scene = useRef<HTMLElement>(null);
  const engine = useRef<Engine | null>(null);
  const current = useRef(0);
  const touched = useRef(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [era, setEra] = useState(0);
  const [market, setMarket] = useState<Country | null>(null);
  current.current = era;

  useEffect(() => {
    const element = scene.current;
    if (!element) return;
    let cancelled = false;
    import('./future-scene')
      .then(({ mountFutureScene }) => {
        if (cancelled) return;
        engine.current = mountFutureScene(element, current.current) ?? null;
      })
      .catch(() => {
        // Without the engine the scene keeps its printed route and still switches eras.
      });
    return () => {
      cancelled = true;
      engine.current?.destroy();
      engine.current = null;
    };
  }, []);

  useEffect(() => {
    engine.current?.set(era);
  }, [era]);

  // Once the scene is in view, the eras play through by themselves until the reader takes over.
  const [inView, setInView] = useState(false);
  useEffect(() => {
    // Watch the picture rather than the whole section, which can be taller than a phone screen.
    const stage = scene.current?.querySelector('.future-stage');
    if (!stage) return;
    const watch = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.6,
    });
    watch.observe(stage);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!inView || still || touched.current || era >= chapters.length - 1) return;
    const timer = window.setTimeout(() => {
      if (!touched.current) setEra(era + 1);
    }, dwell[era]);
    return () => window.clearTimeout(timer);
  }, [era, inView]);

  // The cover's roulette names a market; its route then shows that market's own rail.
  useEffect(() => {
    const landed = (event: Event) => {
      const { id } = (event as CustomEvent<WheelPick>).detail;
      setMarket(countries.find((country) => country.id === id) ?? null);
    };
    window.addEventListener('vn:wheel-landed', landed);
    return () => window.removeEventListener('vn:wheel-landed', landed);
  }, []);

  const choose = (index: number) => {
    touched.current = true;
    setEra(index);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowRight: era + 1,
      ArrowLeft: era - 1,
      Home: 0,
      End: chapters.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const index = (moves[event.key] + chapters.length) % chapters.length;
    choose(index);
    tabs.current[index]?.focus();
  };
  const toComposer = () => {
    const field = document.querySelector<HTMLTextAreaElement>(
      '.world-cover textarea[name="message"]',
    );
    if (!field) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    field.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
    field.focus({ preventScroll: true });
  };

  const name = (hand: Hand) => {
    if (market && hand === 'rail') return paymentMethodLabel(market.methods[0], language);
    if (market && hand === 'fx') return `${t('FX', 'Конвертация')} · ${market.currency}`;
    return t(...names[hand]);
  };
  const routeOf = (index: number) =>
    [t('Player', 'Игрок'), ...eras[index].hands.map(name), t('Operator', 'Оператор')].join(' → ');

  return (
    <section ref={scene} className="future-scene" id="future" aria-labelledby="future-title">
      <header className="future-head">
        <p className="future-kicker">{t('Payments, 2030', 'Платежи, 2030')}</p>
        <h2 id="future-title">
          {t('The route gets', 'Путь денег')} <em>{t('shorter.', 'короче.')}</em>
        </h2>
      </header>

      <div className="future-stage" aria-hidden="true">
        <svg
          className="future-route"
          viewBox={`0 0 ${wide.width} ${wide.height}`}
          focusable="false"
        >
          <defs>
            <linearGradient id="fr-brass" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fff0c2" />
              <stop offset="0.38" stopColor="#d79a35" />
              <stop offset="0.68" stopColor="#7c4812" />
              <stop offset="1" stopColor="#f0c76e" />
            </linearGradient>
            <radialGradient id="fr-gold" cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" stopColor="#fff8dc" />
              <stop offset="0.42" stopColor="#f3c45e" />
              <stop offset="1" stopColor="#94590e" />
            </radialGradient>
          </defs>
          {(['player', 'operator'] as const).map((at) => (
            <g
              key={at}
              data-end="back"
              data-at={at}
              transform={ring(at === 'player' ? wide.start : wide.end, 1)}
            >
              <circle className="fr-ring-edge" r="15" />
              <circle className="fr-ring fr-ring-wide" r="15" />
            </g>
          ))}
          {hands.map((hand, i) => (
            <g key={hand} data-back="" transform={ring(first.along[i], presenceOf(0)[i])}>
              <circle data-halo="" className="fr-halo" r="24" />
              <circle className="fr-ring-edge" r="10" />
              <circle className="fr-ring" r="10" />
            </g>
          ))}
          <path data-cord="" className="fr-shade" d={firstPath} />
          <path data-cord="" className="fr-cord" d={firstPath} />
          <path data-cord="" className="fr-sheen" d={firstPath} />
          {hands.map((hand, i) => (
            <g key={hand} data-front="" transform={ring(first.along[i], presenceOf(0)[i])}>
              <path className="fr-ring-edge" d="M0 -10A10 10 0 0 0 0 10" />
              <path className="fr-ring" d="M0 -10A10 10 0 0 0 0 10" />
            </g>
          ))}
          {(['player', 'operator'] as const).map((at) => (
            <g
              key={at}
              data-end="front"
              data-at={at}
              transform={ring(at === 'player' ? wide.start : wide.end, 1)}
            >
              <path className="fr-ring-edge" d="M0 -15A15 15 0 0 0 0 15" />
              <path className="fr-ring fr-ring-wide" d="M0 -15A15 15 0 0 0 0 15" />
            </g>
          ))}
          <g className="fr-coin">
            <circle r="9" fill="url(#fr-gold)" />
            <circle className="fr-coin-rim" r="5.8" />
          </g>
        </svg>
        {hands.map((hand, i) => (
          <span
            key={hand}
            className="future-hand"
            data-hand={hand}
            style={{
              left: percent(first.along[i], wide.width),
              top: percent(wide.line, wide.height),
              opacity: presenceOf(0)[i],
            }}
          >
            {name(hand)}
          </span>
        ))}
        {(['player', 'operator'] as const).map((at) => (
          <span
            key={at}
            className="future-end"
            data-end-label={at}
            style={{
              left: percent(at === 'player' ? wide.start : wide.end, wide.width),
              top: percent(wide.line, wide.height),
            }}
          >
            {at === 'player' ? t('Player', 'Игрок') : t('Operator', 'Оператор')}
          </span>
        ))}
      </div>

      <div
        className="future-eras"
        role="tablist"
        aria-label={t('How the route changes', 'Как меняется маршрут')}
        onKeyDown={onKeyDown}
      >
        <span className="future-mark" aria-hidden="true">
          {t('Today', 'Сегодня')}
        </span>
        {chapters.map((chapter, i) => (
          <button
            key={chapter.tab[0]}
            ref={(button) => {
              tabs.current[i] = button;
            }}
            type="button"
            role="tab"
            id={`future-tab-${i}`}
            aria-selected={era === i}
            aria-controls={`future-panel-${i}`}
            tabIndex={era === i ? 0 : -1}
            onClick={() => choose(i)}
          >
            {t(...chapter.tab)}
          </button>
        ))}
        <span className="future-mark" aria-hidden="true">
          2030
        </span>
      </div>

      <div className="future-panels">
        {chapters.map((chapter, i) => (
          <div
            key={chapter.tab[0]}
            className="future-panel"
            role="tabpanel"
            id={`future-panel-${i}`}
            aria-labelledby={`future-tab-${i}`}
            hidden={era !== i}
          >
            <p className="future-text">{t(...chapter.text)}</p>
            <p className="sr-only">{routeOf(i)}</p>
            {i === 1 && market && (
              <p className="future-market">
                {t('Your market', 'Ваш рынок')}: {t(market.en, market.ru)} ·{' '}
                {paymentMethodLabel(market.methods[0], language)} ·{' '}
                <a href={market.source} target="_blank" rel="noreferrer">
                  {t('official source', 'официальный источник')}
                </a>
              </p>
            )}
            {chapter.note && <p className="future-note">{t(...chapter.note)}</p>}
            <p className="future-sources">
              {t('Source', 'Источник')}:{' '}
              {chapter.sources.map((key, n) => (
                <span key={key}>
                  {n > 0 && ', '}
                  <a href={sources[key].href} target="_blank" rel="noreferrer">
                    {t(sources[key].name[0], sources[key].name[1])}
                  </a>
                </span>
              ))}
            </p>
          </div>
        ))}
        <p className="future-close">
          {t(
            'Every shorter route still starts with a local partner.',
            'Любой короткий маршрут начинается с местного партнёра.',
          )}{' '}
          <button type="button" className="future-cta" onClick={toComposer}>
            {t('Find the partner', 'Найти партнёра')} <span aria-hidden="true">→</span>
          </button>
        </p>
      </div>
    </section>
  );
}
