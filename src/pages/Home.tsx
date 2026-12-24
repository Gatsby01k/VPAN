import { Suspense, useEffect, useState, type CSSProperties, type Ref } from 'react';
import { preload } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { useGrowth } from '../growth';
import { PartnerMessage, type DraftHandle } from '../components/PartnerMessage';
import { NLink as Link } from '../components/NetworkLayout';
import { NextSteps } from '../edition/NextSteps';
import { IntroductionScene } from '../edition/IntroductionScene';
import { ProofTags } from '../edition/ProofTags';
import { ToolIndex } from '../edition/ToolIndex';
import { Film } from '../edition/Film';
import { MarketDial } from '../edition/MarketDial';
import { tearClip } from '../stage/tear';
import { requestSpin, type WheelPick } from '../edition/wheel-pick';
import '../counterpart-home.css';
import '../film.css';

/* The black cloth ends in one torn line; the headline is printed across it, cream on the cloth and
   ink on the paper. */
const tears = {
  '--tear-cloth': tearClip('cloth', false),
  '--tear-paper': tearClip('paper', false),
  '--tear-cloth-tall': tearClip('cloth', true),
  '--tear-paper-tall': tearClip('paper', true),
} as CSSProperties;

/* The printed cover: the same cloth, boy and wheel the stage draws, so the page is whole before the
   stage arrives and stays whole without it. A tall window gets one picture; a wide one gets the
   cloth, which stretches with the cover, and the group, which keeps its proportions. */
const print = (name: string) => `/assets/film/cover-${name}.webp`;
const phone = '(max-width: 740px)';
const upright = '(max-aspect-ratio: 1/1)';
const nothing = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const covers = [
  [print('tall-s'), phone],
  [print('tall'), `(min-width: 741px) and ${upright}`],
  [print('cloth'), '(min-width: 741px) and (min-aspect-ratio: 1001/1000)'],
  [print('group'), '(min-width: 741px) and (min-aspect-ratio: 1001/1000)'],
] as const;

function CoverPrint() {
  for (const [href, media] of covers) preload(href, { as: 'image', media, fetchPriority: 'high' });
  return (
    <div className="cover-scene" aria-hidden="true">
      <picture>
        <source media={phone} srcSet={print('tall-s')} />
        <source media={upright} srcSet={print('tall')} />
        <img className="cover-cloth" src={print('cloth')} alt="" fetchPriority="high" />
      </picture>
      <picture>
        <source media={`${phone}, ${upright}`} srcSet={nothing} />
        <img className="cover-group" src={print('group')} alt="" fetchPriority="high" />
      </picture>
    </div>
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
  const headline = (
    <>
      <span>{t('Who would you', 'С кем вас')}</span> <em>{t('like to meet?', 'познакомить?')}</em>
    </>
  );
  return (
    <section className="world-cover" data-act="cover" aria-labelledby="hero-title" style={tears}>
      <CoverPrint />
      <h1 id="hero-title" className="cover-headline">
        {headline}
      </h1>
      <p className="cover-headline" data-side="cloth" aria-hidden="true">
        {headline}
      </p>
      <div className="cover-note">
        <p>
          {t(
            'We connect merchants, payment providers and affiliates across Asia, Latin America and Africa. Both sides approve each introduction.',
            'Помогаем мерчантам, PSP и аффилиатам найти партнёров в Азии, Латинской Америке и Африке. Знакомим с согласия обеих сторон.',
          )}
        </p>
        <PartnerMessage cover draftRef={draftRef} />
      </div>
      <div className="cover-play">
        <i className="cover-wheel" aria-hidden="true" />
        <button
          type="button"
          className="cover-spin"
          onClick={requestSpin}
          aria-label={t('Spin for a market', 'Выбрать случайный рынок')}
        >
          <b>{t('Spin', 'Крути')}</b>
          <span>{t('for a market', 'выпадет рынок')}</span>
        </button>
        <span className="sr-only" aria-live="polite">
          {picked?.label[language]}
        </span>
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

/* The free tools, and the notes to read before writing to anyone. */
function ToolsIndex() {
  const { t } = useLocale();
  const { data } = useGrowth();
  return (
    <ToolIndex>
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
    </ToolIndex>
  );
}

/* One film: the question and the message, the markets on the wheel, the way an introduction goes and
   what it costs, what has already been checked, then the tools for anyone who wants to work it out
   first. The tools used to live on this page: links shared before they moved still find them. */
const toolAnchors = ['#deal', '#checks', '#exchange', '#forge', '#route-quote', '#future'];

export default function Home() {
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (toolAnchors.includes(hash) || new URLSearchParams(search).has('routeMarket'))
      navigate('/tools' + search + hash, { replace: true });
  }, [hash, search, navigate]);
  return (
    <Film>
      <MessageCover />
      {/* Each section below the cover comes to life on its own, between two answers to the reader. */}
      <Suspense>
        <MarketDial />
      </Suspense>
      <Suspense>
        <IntroductionScene />
      </Suspense>
      <Suspense>
        <ProofTags />
      </Suspense>
      <Suspense>
        <ToolsIndex />
      </Suspense>
    </Film>
  );
}
