import { countries } from '../network';
import { housePocket } from '../components/wheel-pockets';

/* The cover's roulette picks a market for the reader: the pocket the pearl lands in names one of
   the markets the network covers, with its first local payment method. The cover's sentence takes
   the market as its own word. */

export type WheelPick = {
  id: string;
  label: { en: string; ru: string };
};

// The house pocket names no market: the reader asks where to begin instead.
const housePick: WheelPick = {
  id: 'house',
  label: { en: 'V · We’ll suggest one', ru: 'V · Рынок подскажем' },
};

export function pickForPocket(code: string): WheelPick {
  const country = code === housePocket ? null : countries.find((market) => market.code === code);
  return country ? marketPick(country) : housePick;
}

export function pickMarket(previous?: string): WheelPick {
  const pool = countries.filter((country) => country.id !== previous);
  return marketPick(pool[Math.floor(Math.random() * pool.length)]);
}

function marketPick(country: (typeof countries)[number]): WheelPick {
  const method = country.methods[0];
  return {
    id: country.id,
    label: {
      en: `${country.en} · ${method}`,
      ru: `${country.ru} · ${method === 'Bank transfers' ? 'банковские переводы' : method}`,
    },
  };
}

/** Ask the cover's wheel to spin. When it is off screen or still, the pick lands at once. */
export function requestSpin() {
  const detail = { handled: false };
  window.dispatchEvent(new CustomEvent('vn:wheel-spin', { detail }));
  if (!detail.handled)
    window.dispatchEvent(new CustomEvent('vn:wheel-landed', { detail: pickMarket() }));
}
