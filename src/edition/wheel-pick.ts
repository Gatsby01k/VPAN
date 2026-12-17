import { countries } from '../network';
import { housePocket } from '../components/wheel-pockets';

/* The cover's roulette picks a market for the reader: the pocket the pearl lands in names one of
   the markets the network covers, written with its first local payment method the way the message
   field's own example is. */

// Russian takes the genitive ("рынок Бразилии"); Portuguese needs its preposition and article.
const genitive: Record<string, string> = {
  india: 'Индии',
  indonesia: 'Индонезии',
  philippines: 'Филиппин',
  thailand: 'Таиланда',
  brazil: 'Бразилии',
  mexico: 'Мексики',
  colombia: 'Колумбии',
  peru: 'Перу',
  mozambique: 'Мозамбика',
  kenya: 'Кении',
  ghana: 'Ганы',
  nigeria: 'Нигерии',
  tanzania: 'Танзании',
  uganda: 'Уганды',
  'south-africa': 'ЮАР',
};
const inPortuguese: Record<string, string> = {
  india: 'na Índia',
  indonesia: 'na Indonésia',
  philippines: 'nas Filipinas',
  thailand: 'na Tailândia',
  brazil: 'no Brasil',
  mexico: 'no México',
  colombia: 'na Colômbia',
  peru: 'no Peru',
  mozambique: 'em Moçambique',
  kenya: 'no Quênia',
  ghana: 'em Gana',
  nigeria: 'na Nigéria',
  tanzania: 'na Tanzânia',
  uganda: 'em Uganda',
  'south-africa': 'na África do Sul',
};

export type WheelPick = {
  id: string;
  label: { en: string; ru: string };
  sentence: { en: string; ru: string; pt: string };
};

// The house pocket names no market: the reader asks where to begin instead.
const housePick: WheelPick = {
  id: 'house',
  label: { en: 'V · We’ll suggest one', ru: 'V · Рынок подскажем' },
  sentence: {
    en: 'We’re choosing our next market and would like advice on where to start.',
    ru: 'Выбираем следующий рынок и хотим совета, с какого начать.',
    pt: 'Estamos escolhendo o próximo mercado e queremos um conselho sobre por onde começar.',
  },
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
  const bank = method === 'Bank transfers';
  return {
    id: country.id,
    label: {
      en: `${country.en} · ${method}`,
      ru: `${country.ru} · ${bank ? 'банковские переводы' : method}`,
    },
    sentence: {
      en: `We’re launching in ${country.en} and looking for a local partner for ${bank ? 'bank transfers' : method}.`,
      ru: `Выходим на рынок ${genitive[country.id] ?? country.ru} и ищем местного партнёра для ${bank ? 'банковских переводов' : method}.`,
      pt: `Vamos lançar ${inPortuguese[country.id] ?? 'em ' + country.en} e procuramos um parceiro local para ${bank ? 'transferências bancárias' : 'pagamentos por ' + method}.`,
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
