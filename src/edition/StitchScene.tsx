import { useEffect, useRef } from 'react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import { ThreadPoint } from './PageThread';
import { laceColumns, lacePath, laceRows } from './lace';

/* How an introduction happens, told as a lacing: each step threads one more pair of eyelets
   between your card and the partner's, the third pulls the two together, and the last one
   seals the knot. Each step names what it costs, from the real commercial terms. */
const steps = [
  {
    n: '01',
    title: ['You write to us', 'Вы пишете нам'],
    copy: [
      'Name the market and the partner you need. A message commits you to nothing.',
      'Назовите рынок и какой партнёр нужен. Сообщение ни к чему не обязывает.',
    ],
    price: ['Free', 'Бесплатно'],
    terms: ['The message and every tool on the site', 'Сообщение и все инструменты сайта'],
  },
  {
    n: '02',
    title: ['Terms first', 'Сначала условия'],
    copy: [
      'Who pays, on what base and when is written down before anyone is introduced.',
      'Кто платит, с какой базы и когда — фиксируем письменно до любого знакомства.',
    ],
    price: ['Fixed fee, agreed upfront', 'Фиксированная цена заранее'],
    terms: [
      'Only if you commission research for a market',
      'Только если заказываете поиск по рынку',
    ],
  },
  {
    n: '03',
    title: ['The introduction', 'Знакомство'],
    copy: [
      'When both sides agree, we connect the people involved. Not before.',
      'Когда обе стороны согласны, мы знакомим людей. Не раньше.',
    ],
    price: ['Success fee', 'Вознаграждение за результат'],
    terms: [
      'Tied to an agreed and evidenced milestone',
      'За согласованный и подтверждённый результат',
    ],
  },
  {
    n: '04',
    title: ['Follow-through', 'Сопровождение'],
    copy: [
      'We track the agreed milestones until the work holds.',
      'Следим за согласованными этапами, пока сотрудничество не заработает.',
    ],
    price: ['Revenue share, if agreed', 'Revenue share, если договорились'],
    terms: [
      'A share of eligible partner revenue; term and reporting in writing',
      'Доля от дохода партнёра; срок и отчётность — письменно',
    ],
  },
] as const;

const needle =
  'M-5 0C-5-2.2-3-2.3 0-2.1L31-1.3C40-1 46-.35 50 0 46 .35 40 1 31 1.3L0 2.1C-3 2.3-5 2.2-5 0Z';

export function StitchScene() {
  const { t } = useLocale();
  const scene = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = scene.current;
    if (!element) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    import('./stitch-scene')
      .then(({ mountStitchScene }) => {
        if (!cancelled) dispose = mountStitchScene(element);
      })
      .catch(() => {
        // The laced plate and the four steps are already complete without motion.
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);
  return (
    <section ref={scene} className="stitch-scene" id="how-it-works" aria-labelledby="stitch-title">
      <div className="stitch-track">
        <div className="stitch-stage">
          <header className="stitch-head">
            <p className="stitch-kicker">
              {t('How an introduction happens', 'Как проходит знакомство')}
            </p>
            <h2 id="stitch-title">
              {t('Two sides.', 'Две стороны.')} <em>{t('One thread.', 'Одна нить.')}</em>
            </h2>
          </header>
          <ol className="stitch-steps">
            {steps.map((step) => (
              <li key={step.n}>
                <span className="stitch-n" aria-hidden="true">
                  {step.n}
                </span>
                <h3>{t(step.title[0], step.title[1])}</h3>
                <p>{t(step.copy[0], step.copy[1])}</p>
                <p className="stitch-price">
                  <strong>{t(step.price[0], step.price[1])}</strong>
                  <span>{t(step.terms[0], step.terms[1])}</span>
                </p>
              </li>
            ))}
          </ol>
          <div className="stitch-visual" aria-hidden="true">
            <div className="stitch-card stitch-you">
              <strong>{t('You', 'Вы')}</strong>
              <span>{t('A merchant, PSP or platform', 'Мерчант, PSP или платформа')}</span>
            </div>
            <div className="stitch-card stitch-partner">
              <strong>{t('The partner', 'Партнёр')}</strong>
              <span>{t('A provider, bank or local agent', 'Провайдер, банк или агент')}</span>
            </div>
            <svg className="stitch-lace" viewBox="0 0 520 440" focusable="false">
              <defs>
                <linearGradient id="stitch-brass" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#f8dca0" />
                  <stop offset=".45" stopColor="#c48c43" />
                  <stop offset="1" stopColor="#6b4118" />
                </linearGradient>
                <linearGradient id="stitch-steel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fbf6ec" />
                  <stop offset=".55" stopColor="#bdb3a2" />
                  <stop offset="1" stopColor="#6c6255" />
                </linearGradient>
                <radialGradient id="stitch-wax" cx=".38" cy=".34" r=".75">
                  <stop offset="0" stopColor="#e2337f" />
                  <stop offset=".55" stopColor="#a8004a" />
                  <stop offset="1" stopColor="#5e0026" />
                </radialGradient>
              </defs>
              {(['left', 'right'] as const).map((side) => (
                <g key={side} className={'stitch-eyelets stitch-eyelets-' + side}>
                  {laceRows.map((y) => (
                    <g
                      key={y}
                      transform={`translate(${laceColumns[side === 'left' ? 0 : 1]} ${y})`}
                    >
                      <circle r="9" className="stitch-eyelet-ring" />
                      <circle r="4.4" className="stitch-eyelet-hole" />
                    </g>
                  ))}
                </g>
              ))}
              <path className="stitch-lace-shade" d={lacePath(1)} />
              <path className="stitch-lace-cord" d={lacePath(1)} />
              <path className="stitch-lace-sheen" d={lacePath(1)} />
              <g transform="translate(260 392)">
                <g className="stitch-seal">
                  <path
                    className="stitch-seal-wax"
                    d="M0-31c8 0 12 4 18 4 7 3 7 9 10 15 3 7 1 12 2 18-1 8-6 11-10 16-6 4-11 4-18 7-8 0-12-3-19-5-6-4-9-8-12-14-3-7-1-12-2-18 1-7 5-11 9-16 6-5 13-4 22-7Z"
                  />
                  <circle r="19" className="stitch-seal-ring" />
                  <path d="m-9-9 9 19 9-19M-12-9h7m10 0h7" className="stitch-seal-v" />
                </g>
              </g>
              <g className="stitch-needle" data-off="">
                <path d={needle} className="stitch-needle-shadow" transform="translate(2.4 3.4)" />
                <path d={needle} className="stitch-needle-body" />
                <ellipse cx="2.6" cy="0" rx="3.6" ry=".75" className="stitch-needle-eye" />
              </g>
            </svg>
          </div>
          <div className="stitch-meter" aria-hidden="true">
            {steps.map((step) => (
              <i key={step.n} />
            ))}
          </div>
        </div>
      </div>
      <p className="stitch-note">
        {t(
          'VlaDDoS sources and introduces businesses. Providers onboard and serve clients directly; we do not hold client funds, execute payments or claim a financial licence.',
          'VlaDDoS ищет и знакомит компании. Провайдеры сами подключают клиентов и оказывают услуги; мы не храним средства, не проводим платежи и не заявляем финансовую лицензию.',
        )}{' '}
        <Link to="/network#commercial-model">
          {t('Full commercial terms', 'Все условия работы')}
        </Link>
      </p>
      <ThreadPoint kind="rise" />
    </section>
  );
}
