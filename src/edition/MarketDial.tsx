import type { CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { NLink as Link } from '../components/NetworkLayout';
import { housePocket, pocketCodes } from '../components/wheel-pockets';
import { useLocale } from '../locale';
import { countries, label } from '../network';
import { bound } from '../wording';
import { lineWidth } from './letters';
import { TornEdges } from './TornEdges';
import { pickForPocket } from './wheel-pick';

/* The wheel as a dial of markets: one click for each pocket, and one figure each market's own
   sources publish about how people pay there. Printed, it is a list of all fifteen; when the film
   plays, the reader turns the wheel by scrolling and one market shows at a time. */
const order = pocketCodes
  .filter((code) => code !== housePocket)
  .map((code) => countries.find((market) => market.code === code)!);

/** Hands the market to the cover's sentence, as the pearl does, and takes the reader there. */
function choose(code: string) {
  window.dispatchEvent(new CustomEvent('vn:wheel-landed', { detail: pickForPocket(code) }));
  const letter = document.querySelector<HTMLElement>('.vn-letter');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  letter?.scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'center' });
}

export function MarketDial() {
  const { t, language } = useLocale();
  const say = (words: { en: string; ru: string }) =>
    language === 'ru' ? bound(words.ru) : words.en;
  return (
    <section className="dial" data-act="dial" id="markets" aria-labelledby="dial-title">
      <i className="brush" aria-hidden="true" />
      <TornEdges />
      <div className="dial-frame">
        <h2 id="dial-title">
          {t('Fifteen markets.', 'Пятнадцать рынков.')}{' '}
          <em>{t('We know how each one pays.', 'Знаем, как платят в каждом.')}</em>
        </h2>
        <ol className="dial-list">
          {order.map((market) => {
            const figure = __DIAL__[market.id];
            const name = label(market, language);
            return (
              <li key={market.id} data-market={market.code} id={'dial-' + market.id}>
                <h3 style={{ '--wide': lineWidth(name).toFixed(2) } as CSSProperties}>{name}</h3>
                {figure && (
                  <div className="dial-figure">
                    <p>
                      <strong>{say(figure.n)}</strong> <span>{say(figure.what)}</span>
                    </p>
                    <a href={figure.source.href} target="_blank" rel="noreferrer">
                      {figure.source.name}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </div>
                )}
                <div className="dial-acts">
                  <button type="button" className="btn" onClick={() => choose(market.code)}>
                    {t('Find me a partner here', 'Найти партнёра здесь')}
                  </button>
                  <Link to={'/markets/' + market.id}>
                    {t('How people pay', 'Как здесь платят')}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ol>
        <nav className="dial-codes" aria-label={t('Markets on the wheel', 'Рынки на рулетке')}>
          {order.map((market, i) => (
            <a key={market.id} href={'#dial-' + market.id} data-stop={i}>
              <span aria-hidden="true">{market.code}</span>
              <span className="sr-only">{label(market, language)}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
