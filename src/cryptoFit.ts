import evidence from '../shared/crypto-fit.json' with { type: 'json' };
import { countries, inMarket, type Language } from './network.ts';

/* Who takes cryptocurrency for a company like the reader's: read from the providers' own terms and
   help pages, the way the checks of local methods are. */
type Copy = { en: string; ru: string };
export type CryptoSales = 'goods' | 'gaming';
export type CryptoPayout = 'wallet' | 'bank';
export type CryptoProvider = {
  id: string;
  name: string;
  /** Places whose companies the terms turn away, and places to ask about first. */
  refuses: string[];
  asks: string[];
  /** Online games and bets: taken as a matter of course, or only after a separate approval. */
  gaming: string;
  payouts: string[];
  entity: Copy;
  settlement: Copy;
  games: Copy;
  firstQuestion: Copy;
  sources: (Copy & { url: string })[];
};
export const cryptoEvidence: { reviewed: string; providers: CryptoProvider[] } = evidence;

/** Outside the site's own markets: the places the providers' terms single out. */
export const namedPlaces: { id: string; name: Copy; phrase: Copy }[] = [
  {
    id: 'eu',
    name: { en: 'European Union', ru: 'Евросоюз' },
    phrase: { en: 'in the EU', ru: 'в Евросоюзе' },
  },
  {
    id: 'uk',
    name: { en: 'United Kingdom', ru: 'Великобритания' },
    phrase: { en: 'in the UK', ru: 'в Великобритании' },
  },
  {
    id: 'us',
    name: { en: 'United States', ru: 'США' },
    phrase: { en: 'in the US', ru: 'в США' },
  },
  {
    id: 'uae',
    name: { en: 'United Arab Emirates', ru: 'ОАЭ' },
    phrase: { en: 'in the UAE', ru: 'в ОАЭ' },
  },
  {
    id: 'hong-kong',
    name: { en: 'Hong Kong', ru: 'Гонконг' },
    phrase: { en: 'in Hong Kong', ru: 'в Гонконге' },
  },
  {
    id: 'china',
    name: { en: 'Mainland China', ru: 'Материковый Китай' },
    phrase: { en: 'in mainland China', ru: 'в материковом Китае' },
  },
  {
    id: 'russia',
    name: { en: 'Russia', ru: 'Россия' },
    phrase: { en: 'in Russia', ru: 'в России' },
  },
];

/** `company` is one of the site's markets or a named place; empty, it may be anywhere. */
export type CryptoSetup = { company: string; sells: CryptoSales; payout: CryptoPayout };

export function readCryptoSetup(params: URLSearchParams): CryptoSetup {
  const company = params.get('company') ?? '';
  return {
    company: [...countries, ...namedPlaces].some(({ id }) => id === company) ? company : '',
    sells: params.get('sells') === 'gaming' ? 'gaming' : 'goods',
    payout: params.get('payout') === 'bank' ? 'bank' : 'wallet',
  };
}

/** "in Brazil", "in the EU", and "in any country" while none is chosen. */
export function companyPlace(company: string, language: Language) {
  if (countries.some(({ id }) => id === company)) return inMarket(company, language);
  const place = namedPlaces.find(({ id }) => id === company);
  return place ? place.phrase[language] : language === 'ru' ? 'в любой стране' : 'in any country';
}

/* Whether the published terms fit this setup, and if they do not, what stands in the way: the
   company's country, the way the money is paid out, or the kind of business. */
export type CryptoFit = 'documented' | 'confirm' | 'refused';
export type CryptoReason = 'country' | 'payout' | 'business';
const order: Record<CryptoFit, number> = { documented: 0, confirm: 1, refused: 2 };

export function compareCrypto({ company, sells, payout }: CryptoSetup, review = cryptoEvidence) {
  const read = (provider: CryptoProvider): { fit: CryptoFit; reason?: CryptoReason } => {
    if (provider.refuses.includes(company)) return { fit: 'refused', reason: 'country' };
    if (!provider.payouts.includes(payout)) return { fit: 'refused', reason: 'payout' };
    if (provider.asks.includes(company)) return { fit: 'confirm', reason: 'country' };
    if (sells === 'gaming' && provider.gaming !== 'open')
      return { fit: 'confirm', reason: 'business' };
    return { fit: 'documented' };
  };
  return review.providers
    .map((provider) => ({ ...provider, ...read(provider) }))
    .sort((a, b) => order[a.fit] - order[b.fit] || a.name.localeCompare(b.name, 'en'));
}
