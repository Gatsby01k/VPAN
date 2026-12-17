import {
  useEffect,
  useId,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { useLocale } from '../locale';
import { NLink as Link } from '../components/NetworkLayout';
import { SignatureArrow } from '../components/ConnectionProtocol';
import { CounterSeal } from '../components/CounterpartArt';
import { scenarioLink } from '../brief';
import {
  countries,
  label,
  paymentCostPath,
  providerFitPath,
  providerFitReviews,
  regions,
} from '../network';
import { paymentCostBaseline } from '../paymentCost';
import { paymentRfpPath } from '../paymentRfp';
import { paymentRouteLink } from '../paymentRoute';
import { InstrumentGlyph, type Glyph } from './Glyphs';
import { Folio, Lines, Odometer } from './Typeset';

export { Folio, Lines };

/* Figures come from the shared market catalogue, never from marketing claims. */
const localMethods = [
  ...new Set(countries.flatMap((c) => c.methods).filter((m) => m !== 'Bank transfers')),
];
export const catalogue = {
  regions: regions.length,
  markets: countries.length,
  methods: localMethods.length,
  checks: providerFitReviews.length,
};

export function MethodTicker() {
  const { t, language } = useLocale();
  const byRegion = countries.map((country) =>
    (country.methods.filter((m) => m !== 'Bank transfers').length
      ? country.methods.filter((m) => m !== 'Bank transfers')
      : [t('Bank transfers', 'Банковские переводы')]
    ).map((method) => ({
      key: country.id + method,
      region: country.region,
      method,
      market: label(country, language),
      code: country.currency,
    })),
  );
  // Deal the stops region by region, so the band alternates Asia, LatAm and Africa.
  const lanes = [...new Set(countries.map((country) => country.region))].map((region) =>
    byRegion.flat().filter((stop) => stop.region === region),
  );
  const stops = Array.from({ length: Math.max(...lanes.map((lane) => lane.length)) }, (_, i) =>
    lanes.flatMap((lane) => (lane[i] ? [lane[i]] : [])),
  ).flat();
  const row = (hidden: boolean) => (
    <ul className="ed-ticker-row" aria-hidden={hidden || undefined}>
      {stops.map((stop) => (
        <li key={stop.key}>
          <em>{stop.method}</em>
          <span>{stop.market}</span>
          <code>{stop.code}</code>
        </li>
      ))}
    </ul>
  );
  return (
    <section
      className="ed-ticker"
      aria-label={t(
        'Local payment methods we research',
        'Локальные методы оплаты в нашем каталоге',
      )}
    >
      <div className="ed-ticker-track">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

const paths = [
  {
    id: 'need',
    numeral: 'I',
    kicker: ['Merchants, platforms & PSPs', 'Мерчанты, платформы и PSP'],
    title: ['I need a payment partner', 'Мне нужен платёжный партнёр'],
    points: [
      ['Local collections and payouts', 'Локальный приём и выплаты'],
      ['Provider eligibility checked before integration', 'Проверка допустимости до интеграции'],
      ['A sourced shortlist when you need one', 'Шортлист с источниками, когда он нужен'],
    ],
    cta: ['Describe your need', 'Описать задачу'],
    to: scenarioLink('merchant'),
    alt: ['Check providers first', 'Сначала проверить PSP'],
    altTo: providerFitPath,
  },
  {
    id: 'offer',
    numeral: 'II',
    kicker: ['PSPs, aggregators & local operators', 'PSP, агрегаторы и локальные операторы'],
    title: ['I run payment infrastructure', 'У меня платёжная инфраструктура'],
    points: [
      ['Relevant, qualified merchant demand', 'Целевой, проверенный спрос мерчантов'],
      ['International PSP relationships', 'Отношения с международными PSP'],
      ['Responsibilities agreed before introductions', 'Ответственность — до знакомства'],
    ],
    cta: ['Present your coverage', 'Рассказать о покрытии'],
    to: scenarioLink('local-partner'),
    alt: ['See the markets we research', 'Рынки в нашем каталоге'],
    altTo: '/markets',
  },
  {
    id: 'introduce',
    numeral: 'III',
    kicker: ['Affiliates, introducers & strategic partners', 'Аффилиаты, рекомендатели и партнёры'],
    title: ['I introduce business', 'Я привожу бизнес'],
    points: [
      [
        'Register an opportunity before sharing contacts',
        'Фиксация возможности до передачи контактов',
      ],
      ['Attribution and share agreed in writing', 'Авторство и доля — письменно'],
      ['Payouts follow collected fees', 'Выплаты — из полученных комиссий'],
    ],
    cta: ['Register an introduction', 'Зарегистрировать знакомство'],
    to: scenarioLink('affiliate'),
    alt: ['How referral protection works', 'Как защищено авторство'],
    altTo: '/network#commercial-model',
  },
] as const;

export function WaysIn() {
  const { t } = useLocale();
  return (
    <section
      className="ed-section ed-ways"
      id="ways-in"
      aria-labelledby="ways-title"
      data-index-label="Ways in|Входы"
      data-index-n="02"
    >
      <div className="ed-section-head" data-reveal="">
        <Folio n="02">{t('Ways in', 'С чего начать')}</Folio>
        <h2 id="ways-title" className="ed-title">
          <Lines>{t('Three ways in.', 'Три входа.')}</Lines>{' '}
          <em>
            <Lines>{t('One private message.', 'Одно сообщение.')}</Lines>
          </em>
        </h2>
        <p className="ed-lede">
          {t(
            'Tell us which side of the relationship you are on. The message arrives with the right context, and you only share what you choose.',
            'Укажите свою сторону в партнёрстве. Сообщение придёт с нужным контекстом, а раскрываете вы только то, что решите.',
          )}
        </p>
      </div>
      <ol className="ed-tickets">
        {paths.map((path, index) => (
          <li
            key={path.id}
            className="ed-ticket"
            data-reveal=""
            style={{ '--i': index } as CSSProperties}
          >
            <div className="ed-ticket-stub" aria-hidden="true">
              <span>{path.numeral}</span>
              <i />
            </div>
            <div className="ed-ticket-body">
              <p className="ed-ticket-kicker">{t(path.kicker[0], path.kicker[1])}</p>
              <h3>{t(path.title[0], path.title[1])}</h3>
              <ul>
                {path.points.map(([en, ru]) => (
                  <li key={en}>{t(en, ru)}</li>
                ))}
              </ul>
              <div className="ed-ticket-actions">
                <Link className="ed-button" data-magnetic="" to={path.to}>
                  <span>{t(path.cta[0], path.cta[1])}</span>
                  <SignatureArrow />
                </Link>
                <Link className="ed-quiet-link" to={path.altTo}>
                  {t(path.alt[0], path.alt[1])}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* Group digits without relying on the runtime's locale data, so SSR and hydration agree. */
function group(value: number, language: 'en' | 'ru', fraction = 0) {
  const [whole, part] = Math.abs(value).toFixed(fraction).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, language === 'ru' ? ' ' : ',');
  return (value < 0 ? '−' : '') + grouped + (part ? (language === 'ru' ? ',' : '.') + part : '');
}

export function FeePreview() {
  const { t, language } = useLocale();
  const id = useId();
  const [volume, setVolume] = useState('100,000');
  const [fees, setFees] = useState('3,800');
  const baseline = paymentCostBaseline(volume, fees, 2);
  const rate = baseline ? baseline.effectiveRate * 100 : null;
  const ceiling = rate !== null ? Math.max(0.5, Math.round(rate * 10) / 10) : 3.8;
  const [target, setTarget] = useState(2.9);
  const quoted = Math.min(target, ceiling);
  const monthly =
    baseline && rate !== null ? (baseline.volume * Math.max(rate - quoted, 0)) / 100 / 100 : 0;
  // The figures ride in the fragment: the full check reads them, no server ever sees them.
  const params = new URLSearchParams({ currency: 'USD' });
  if (baseline) {
    params.set('volume', String(baseline.volume / 100));
    params.set('fees', String(baseline.fees / 100));
    params.set('rate', String(quoted));
  }
  return (
    <div className="ed-fee" data-state={baseline ? 'ready' : 'empty'}>
      <div className="ed-fee-fields">
        <label htmlFor={id + 'v'}>
          {t('Monthly volume', 'Оборот в месяц')} <small>USD</small>
        </label>
        <input
          id={id + 'v'}
          inputMode="decimal"
          autoComplete="off"
          value={volume}
          onChange={(e) => setVolume(e.target.value)}
        />
        <label htmlFor={id + 'f'}>
          {t('Fees paid', 'Комиссии за месяц')} <small>USD</small>
        </label>
        <input
          id={id + 'f'}
          inputMode="decimal"
          autoComplete="off"
          value={fees}
          onChange={(e) => setFees(e.target.value)}
        />
      </div>
      <div className="ed-fee-readout" aria-live="polite">
        <p>{t('Effective rate', 'Эффективная ставка')}</p>
        <strong>
          {rate === null ? '—' : group(rate, language, rate < 10 ? 2 : 1)}
          <small>%</small>
        </strong>
      </div>
      <div className="ed-fee-what-if">
        <label htmlFor={id + 't'}>
          {t('If a new quote were', 'Если новая ставка')} <b>{group(quoted, language, 1)}%</b>
        </label>
        <input
          id={id + 't'}
          type="range"
          min="0.5"
          max={ceiling}
          step="0.1"
          value={quoted}
          disabled={!baseline}
          onChange={(e) => setTarget(Number(e.target.value))}
          style={
            {
              '--fill': ((quoted - 0.5) / Math.max(ceiling - 0.5, 0.1)) * 100 + '%',
            } as CSSProperties
          }
        />
        <p>
          <span>{t('Saving per month', 'Экономия в месяц')}</span>
          <b>USD {group(monthly, language)}</b>
        </p>
        <p>
          <span>{t('Per year', 'В год')}</span>
          <b>USD {group(monthly * 12, language)}</b>
        </p>
      </div>
      <p className="ed-fee-note">
        {t(
          'An estimate on percentage fees only. The full check adds fixed fees and a break-even rate.',
          'Оценка только по процентной части. Полная проверка учитывает фиксированные сборы и предельную ставку.',
        )}
      </p>
      <Link
        className="ed-button ed-button-brass"
        data-magnetic=""
        to={paymentCostPath + '#' + params}
      >
        <span>{t('Compare a real quote', 'Сравнить реальный тариф')}</span>
        <SignatureArrow />
      </Link>
    </div>
  );
}

const instruments: {
  id: string;
  glyph: Glyph;
  title: [string, string];
  copy: [string, string];
  meta: [string, string];
  to: string;
  cta: [string, string];
}[] = [
  {
    id: 'fit',
    glyph: 'clasp',
    title: ['Provider eligibility', 'Допуск к PSP'],
    copy: [
      'Which PSP can sign with your company, where funds can settle and what to confirm in writing.',
      'Какой PSP может заключить договор с вашей компанией, куда зачисляются средства и что подтвердить письменно.',
    ],
    meta: ['UPI · Pix · M-Pesa reviews published', 'Опубликованы проверки UPI · Pix · M-Pesa'],
    to: providerFitPath,
    cta: ['Check eligibility', 'Проверить'],
  },
  {
    id: 'rfp',
    glyph: 'ledger',
    title: ['RFP & scorecard', 'RFP и сравнение'],
    copy: [
      'Send one structured request to several providers and score their replies side by side.',
      'Один структурированный запрос нескольким провайдерам и сравнение ответов в одной таблице.',
    ],
    meta: ['Template, weights, export', 'Шаблон, веса, экспорт'],
    to: paymentRfpPath,
    cta: ['Build the request', 'Составить запрос'],
  },
  {
    id: 'route',
    glyph: 'compass',
    title: ['Route planner', 'Маршрут платежей'],
    copy: [
      'Market, methods, flow and provider checks combined into one plan you can share.',
      'Рынок, методы, поток и проверки провайдеров — в одном плане, которым можно поделиться.',
    ],
    meta: ['15 markets · collections & payouts', '15 рынков · приём и выплаты'],
    to: paymentRouteLink(),
    cta: ['Plan a route', 'Построить маршрут'],
  },
  {
    id: 'atlas',
    glyph: 'globe',
    title: ['Payment atlas', 'Атлас платежей'],
    copy: [
      'Every local method on one map. Follow the thread from a method to the markets that use it.',
      'Все локальные методы на одной карте: от способа оплаты к странам, где он работает.',
    ],
    meta: ['3 regions · interactive', '3 региона · интерактивно'],
    to: '/#atlas',
    cta: ['Open the atlas', 'Открыть атлас'],
  },
];

export function Instruments({
  planner,
  children,
}: {
  planner: RefObject<HTMLDetailsElement | null>;
  children: ReactNode;
}) {
  const { t } = useLocale();
  return (
    <section
      className="ed-section ed-instruments"
      id="instruments"
      aria-labelledby="instruments-title"
      data-index-label="Instruments|Инструменты"
      data-index-n="04"
    >
      <div className="ed-section-head ed-section-head-split" data-reveal="">
        <div>
          <Folio n="04">{t('Instruments', 'Инструменты')}</Folio>
          <h2 id="instruments-title" className="ed-title">
            <Lines>{t('Check before', 'Проверьте до')}</Lines>{' '}
            <em>
              <Lines>{t('you call anyone.', 'первого звонка.')}</Lines>
            </em>
          </h2>
        </div>
        <dl className="ed-facts">
          <div>
            <dt>{t('Markets', 'Рынков')}</dt>
            <dd>
              <Odometer value={catalogue.markets} />
            </dd>
          </div>
          <div>
            <dt>{t('Local methods', 'Локальных методов')}</dt>
            <dd>
              <Odometer value={catalogue.methods} />
            </dd>
          </div>
          <div>
            <dt>{t('Regions', 'Региона')}</dt>
            <dd>
              <Odometer value={catalogue.regions} />
            </dd>
          </div>
          <div>
            <dt>{t('Free to use', 'Бесплатно')}</dt>
            <dd>
              <span className="ed-facts-word">{t('All', 'Все')}</span>
            </dd>
          </div>
        </dl>
      </div>
      <div className="ed-instrument-grid">
        <article className="ed-instrument ed-instrument-feature" data-reveal="">
          <header>
            <InstrumentGlyph name="scale" />
            <div>
              <h3>{t('Fee check', 'Проверка комиссий')}</h3>
              <p>
                {t(
                  'Two totals from your statement show the rate you really pay — and what a new quote must beat.',
                  'Две суммы из выписки показывают реальную ставку и то, что должен перебить новый тариф.',
                )}
              </p>
            </div>
          </header>
          <FeePreview />
        </article>
        {instruments.map((tool, index) => (
          <article
            key={tool.id}
            className="ed-instrument"
            data-reveal=""
            style={{ '--i': index + 1 } as CSSProperties}
          >
            <InstrumentGlyph name={tool.glyph} />
            <h3>{t(tool.title[0], tool.title[1])}</h3>
            <p>{t(tool.copy[0], tool.copy[1])}</p>
            <small>{t(tool.meta[0], tool.meta[1])}</small>
            <Link
              className="ed-instrument-link"
              to={tool.to}
              animate={!tool.to.startsWith('/#')}
              onClick={
                tool.id === 'route'
                  ? () => {
                      if (planner.current) planner.current.open = true;
                    }
                  : undefined
              }
            >
              <span>{t(tool.cta[0], tool.cta[1])}</span>
              <SignatureArrow />
            </Link>
          </article>
        ))}
      </div>
      {children}
    </section>
  );
}

const tariff = [
  {
    n: '00',
    name: ['Instruments', 'Инструменты'],
    copy: [
      'Eligibility checks, the fee check, the RFP scorecard, the route planner and the atlas. No account needed.',
      'Проверка допуска, комиссий, RFP, маршрут платежей и атлас. Без регистрации.',
    ],
    price: ['Free', 'Бесплатно'],
    to: providerFitPath,
    cta: ['Start a check', 'Начать проверку'],
  },
  {
    n: '01',
    name: ['Sourcing mandate', 'Мандат на поиск'],
    copy: [
      'Paid research for one market: a shortlist with sources, eligibility findings and comparable pricing questions. If nothing fits, you see what we checked.',
      'Платное исследование одного рынка: шортлист с источниками, выводы по допуску и сопоставимые вопросы по цене. Если ничего не подошло — покажем, что проверили.',
    ],
    price: ['Fixed fee, agreed upfront', 'Фиксированная цена заранее'],
    to: paymentRouteLink(),
    cta: ['Request the shortlist price', 'Узнать стоимость шортлиста'],
  },
  {
    n: '02',
    name: ['Introduction', 'Знакомство'],
    copy: [
      'When both sides agree to meet, the payer, fee base and trigger are written down first. Sending a message creates no obligation.',
      'Когда обе стороны согласны, плательщик, база и условие вознаграждения фиксируются заранее. Сообщение ни к чему не обязывает.',
    ],
    price: ['Success fee on an evidenced milestone', 'Вознаграждение за подтверждённый результат'],
    to: '/find-a-partner',
    cta: ['Describe your need', 'Описать задачу'],
  },
  {
    n: '03',
    name: ['Partner revenue share', 'Партнёрская доля'],
    copy: [
      'For introducers and strategic partners: attribution, exclusions, duration and your share in writing. Payouts follow collected fees.',
      'Для рекомендателей и стратегических партнёров: авторство, исключения, срок и доля — письменно. Выплаты — из полученных комиссий.',
    ],
    price: ['Agreed share, defined term', 'Договорная доля на срок'],
    to: scenarioLink('affiliate'),
    cta: ['Register an introduction', 'Зарегистрировать знакомство'],
  },
] as const;

export function Tariff() {
  const { t } = useLocale();
  return (
    <section
      className="ed-section ed-tariff-section counter-dark"
      id="terms"
      aria-labelledby="terms-title"
      data-index-label="Terms|Условия"
      data-index-n="05"
    >
      <div className="ed-tariff-sheet">
        <div className="ed-section-head" data-reveal="">
          <Folio n="05" light>
            {t('Terms', 'Условия')}
          </Folio>
          <h2 id="terms-title" className="ed-title">
            <Lines>{t('How the work is paid.', 'Как оплачивается работа.')}</Lines>{' '}
            <em>
              <Lines>{t('Before anyone is introduced.', 'До любого знакомства.')}</Lines>
            </em>
          </h2>
        </div>
        <ol className="ed-tariff">
          {tariff.map((row, index) => (
            <li key={row.n} data-reveal="" style={{ '--i': index } as CSSProperties}>
              <span className="ed-tariff-n" aria-hidden="true">
                {row.n}
              </span>
              <div className="ed-tariff-name">
                <h3>{t(row.name[0], row.name[1])}</h3>
                <p>{t(row.copy[0], row.copy[1])}</p>
              </div>
              <span className="ed-tariff-leader" aria-hidden="true" />
              <p className="ed-tariff-price">{t(row.price[0], row.price[1])}</p>
              <Link
                className="ed-tariff-cta"
                to={row.to}
                animate={!row.to.startsWith('/#') && !row.to.startsWith('/?')}
              >
                <span>{t(row.cta[0], row.cta[1])}</span>
                <SignatureArrow />
              </Link>
            </li>
          ))}
        </ol>
        <p className="ed-tariff-note">
          {t(
            'VlaDDoS sources and introduces businesses. Providers onboard and serve clients directly; we do not hold client funds, execute payments or claim a financial licence.',
            'VlaDDoS ищет и знакомит компании. Провайдеры сами подключают клиентов и оказывают услуги; мы не храним средства, не проводим платежи и не заявляем финансовую лицензию.',
          )}{' '}
          <Link to="/network#commercial-model">
            {t('Full commercial terms', 'Все условия работы')}
          </Link>
        </p>
      </div>
    </section>
  );
}

const rules = [
  [
    'Permission first.',
    'Сначала — согласие.',
    'No contact details are shared until both sides agree to the introduction.',
    'Контакты не передаются, пока обе стороны не согласятся на знакомство.',
  ],
  [
    'Evidence over claims.',
    'Факты важнее слов.',
    'Capabilities stay unverified until they are checked. We never invent a match, an offer or a metric.',
    'Возможности считаются непроверенными до проверки. Мы не придумываем совпадения, предложения и цифры.',
  ],
  [
    'Terms in writing.',
    'Условия — письменно.',
    'Who pays, on what base, for how long — agreed before the introduction, not after.',
    'Кто платит, с какой базы и как долго — согласуется до знакомства, а не после.',
  ],
  [
    'Minimal data.',
    'Минимум данных.',
    'We never ask for IDs or account details. Your draft is cleared from the browser once it is received.',
    'Мы не просим документы и реквизиты. Черновик удаляется из браузера после получения.',
  ],
] as const;

export function HouseRules() {
  const { t } = useLocale();
  return (
    <section
      className="ed-section ed-rules"
      id="house-rules"
      aria-labelledby="rules-title"
      data-index-label="House rules|Правила"
      data-index-n="07"
    >
      <div className="ed-section-head ed-section-head-split" data-reveal="">
        <div>
          <Folio n="07">{t('House rules', 'Правила дома')}</Folio>
          <h2 id="rules-title" className="ed-title">
            <Lines>{t('Discretion is', 'Деликатность —')}</Lines>{' '}
            <em>
              <Lines>{t('the product.', 'это и есть продукт.')}</Lines>
            </em>
          </h2>
        </div>
        <CounterSeal className="ed-rules-seal" />
      </div>
      <ol className="ed-rule-list">
        {rules.map(([en, ru, copy, copyRu], index) => (
          <li key={en} data-reveal="" style={{ '--i': index } as CSSProperties}>
            <span aria-hidden="true">{['i', 'ii', 'iii', 'iv'][index]}</span>
            <h3>{t(en, ru)}</h3>
            <p>{t(copy, copyRu)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** A quiet index of the edition's sections; it appears once the cover has scrolled away. */
export function EditionIndex() {
  const { language } = useLocale();
  const [items, setItems] = useState<{ id: string; label: string; n: string }[]>([]);
  const [active, setActive] = useState('');
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>('[data-index-label]')];
    setItems(
      sections.map((section) => {
        const [en, ru] = (section.dataset.indexLabel || '').split('|');
        return {
          id: section.id,
          label: language === 'ru' ? ru || en : en,
          n: section.dataset.indexN || '',
        };
      }),
    );
    if (!window.IntersectionObserver) return;
    // The rail belongs to the body of the edition: it stays off the cover and the footer.
    const cover = document.querySelector('.world-cover');
    const footer = document.querySelector('.counter-footer');
    let onCover = !!cover;
    let onFooter = false;
    const coverWatch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.target === cover) onCover = entry.isIntersecting;
          else onFooter = entry.isIntersecting;
        }
        setShown(!onCover && !onFooter);
      },
      { threshold: 0.05 },
    );
    if (cover) coverWatch.observe(cover);
    if (footer) coverWatch.observe(footer);
    const watch = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    sections.forEach((section) => watch.observe(section));
    return () => {
      coverWatch.disconnect();
      watch.disconnect();
    };
  }, [language]);
  if (!items.length) return null;
  return (
    <nav
      className="ed-index"
      data-shown={shown || undefined}
      aria-label={language === 'ru' ? 'Разделы страницы' : 'Page sections'}
    >
      <ol>
        {items.map((item) => (
          <li key={item.id}>
            <a href={'#' + item.id} aria-current={active === item.id ? 'location' : undefined}>
              <span>{item.n}</span>
              <em>{item.label}</em>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
