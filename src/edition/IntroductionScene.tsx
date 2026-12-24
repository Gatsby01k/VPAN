import type { CSSProperties } from 'react';
import { NLink as Link } from '../components/NetworkLayout';
import { useLocale } from '../locale';
import './introduction.css';

/* How an introduction happens, told by the five stations every request passes: the same
   drawings and names a client later follows in their own thread. What it costs stands apart, in
   four lines from the commercial terms, so no step reads as a price. */
const stations = [
  {
    name: ['Tag tied', 'Бирка привязана'],
    copy: [
      'You name the market and the partner you need. A message commits you to nothing.',
      'Вы называете рынок и нужного партнёра. Сообщение ни к чему не обязывает.',
    ],
  },
  {
    name: ['Brief under the loupe', 'Бриф под лупой'],
    copy: [
      'We read it, check the details and put the brief together.',
      'Читаем, сверяем детали и собираем бриф.',
    ],
  },
  {
    name: ['Brief confirmed', 'Бриф подтверждён'],
    copy: [
      'Your company is verified and the terms are written down: who pays, on what base and when.',
      'Компания проверена, условия записаны: кто платит, с какой базы и когда.',
    ],
  },
  {
    name: ['Introduction', 'Знакомство'],
    copy: [
      'Only once both sides agree to talk. Not before.',
      'Только когда обе стороны согласны на разговор. Не раньше.',
    ],
  },
  {
    name: ['Seal set', 'Печать поставлена'],
    copy: [
      'The sides reach an agreement, and the result goes on record.',
      'Стороны договорились, результат зафиксирован.',
    ],
  },
] as const;
const numerals = ['I', 'II', 'III', 'IV', 'V'];

const costs = [
  {
    price: ['Free', 'Бесплатно'],
    terms: ['The message and every tool on the site', 'Сообщение и все инструменты сайта'],
  },
  {
    price: ['Fixed fee, agreed upfront', 'Фиксированная цена заранее'],
    terms: [
      'Only if you commission research for a market',
      'Только если заказываете поиск по рынку',
    ],
  },
  {
    price: ['Success fee', 'Вознаграждение за результат'],
    terms: [
      'Tied to an agreed and evidenced milestone',
      'За согласованный и подтверждённый результат',
    ],
  },
  {
    price: ['Revenue share, if agreed', 'Revenue share, если договорились'],
    terms: [
      'A share of eligible partner revenue; term and reporting in writing',
      'Доля от дохода партнёра; срок и отчётность — письменно',
    ],
  },
] as const;

/* The stage draws the portraits from these same files (stage/strip.ts). The hands are one picture
   in print and two arms on the stage. */
const pictureOf = (n: number) =>
  n === 4
    ? {
        src: '/assets/workspace/station-4-480.webp',
        srcSet:
          '/assets/workspace/station-4-300.webp 300w, /assets/workspace/station-4-480.webp 480w',
        sizes: '(max-width: 740px) 78vw, 30vw',
      }
    : {
        src: `/assets/film/station-${n}-s.webp`,
        srcSet: `/assets/film/station-${n}-s.webp 600w, /assets/film/station-${n}.webp 960w`,
        // Print shows them small, and the light copy is sharp enough even on a dense phone.
        sizes: '(max-width: 740px) 50vw, 20vw',
      };

export function IntroductionScene() {
  const { t } = useLocale();
  return (
    <section className="intro-scene" aria-labelledby="intro-title">
      <div className="intro-film" data-act="passage">
        <i className="intro-anchor" id="how-it-works" aria-hidden="true" />
        <div className="intro-frame">
          <div className="intro-track" data-track>
            <header className="intro-head">
              <p className="intro-kicker">
                {t('How an introduction happens', 'Как проходит знакомство')}
              </p>
              <h2 id="intro-title">
                {t('Two sides.', 'Две стороны.')} <em>{t('One thread.', 'Одна нить.')}</em>
              </h2>
              <p className="intro-lead">
                {t(
                  'Every request passes the same five stations, and you can follow each one in your thread.',
                  'Каждая заявка проходит одни и те же пять станций, и за каждой можно следить в своей нити.',
                )}
              </p>
            </header>
            <ol className="intro-stations">
              {stations.map((station, i) => (
                <li key={station.name[0]}>
                  <img
                    {...pictureOf(i + 1)}
                    width={480}
                    height={480}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <h3>
                    <span className="intro-n" aria-hidden="true">
                      {numerals[i]}
                    </span>
                    <span>{t(station.name[0], station.name[1])}</span>
                  </h3>
                  <p>{t(station.copy[0], station.copy[1])}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <div className="intro-costs">
        <header>
          <h3>{t('What it costs', 'Сколько это стоит')}</h3>
          <p>
            {t(
              'The message and the tools are free. Anything else is agreed in writing first.',
              'Сообщение и инструменты бесплатны. Всё остальное — только по письменной договорённости.',
            )}
          </p>
        </header>
        <dl>
          {costs.map((cost, i) => (
            <div key={cost.price[0]} data-reveal style={{ '--i': i } as CSSProperties}>
              <dt>{t(cost.price[0], cost.price[1])}</dt>
              <dd>{t(cost.terms[0], cost.terms[1])}</dd>
            </div>
          ))}
        </dl>
        <p className="intro-note">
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
