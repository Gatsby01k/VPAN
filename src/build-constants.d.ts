/* Counted by vite.config.ts from the shared research data at build time. */
type ProviderAnswer = 'documented' | 'confirm' | 'local-entity-required';
declare const __EVIDENCE__: {
  sources: number;
  reviewed: string;
  checks: {
    id: string;
    path: string;
    country: string;
    method: string;
    reviewed: string;
    sources: number;
    /** What a company from abroad gets from each provider, and what a local one gets. */
    providers: { name: string; fit: ProviderAnswer; local: ProviderAnswer }[];
  }[];
  /** The providers of the crypto check, by name. */
  crypto: string[];
};
/* The partner programmes that have a link. */
declare const __PARTNERS__: import('./partnerOffers').PartnerProgram[];
/* One figure for each market, by its id. */
declare const __DIAL__: Record<
  string,
  | {
      n: { en: string; ru: string };
      what: { en: string; ru: string };
      source: { name: string; href: string };
    }
  | undefined
>;
