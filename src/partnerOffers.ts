/* The one partner's offer that stands beside a result. The programmes, the readers each one suits
   and the links the owner has been given are in shared/partner-programs.json. A programme without a
   link is not offered at all, and nothing here ever reaches a comparison of providers. */
type Words = { en: string; ru: string };
export type PartnerProgram = {
  id: string;
  name: string;
  needs: string[];
  /** Markets it is offered in; none listed means any. */
  markets: string[];
  /** Industries it does not take, or takes only after a separate approval. */
  notFor: string[];
  text: Words;
  action: Words;
  link: string;
};

export type PartnerNeed =
  'crypto' | 'disputes' | 'identity' | 'routing' | 'tracking' | 'cards' | 'local';
/** Where an offer stands. The desk counts the clicks on it under this name. */
export type OfferPlace =
  | 'crypto-check'
  | 'fee-audit'
  | 'provider-check'
  | 'route-plan'
  | 'deal'
  | 'country'
  | 'receipt'
  | 'thread';
export type Reader = {
  /** What would help this reader, the most pressing first. */
  needs: PartnerNeed[];
  markets?: string[];
  industry?: string;
};

export function partnerOffer(
  { needs, markets = [], industry = '' }: Reader,
  programs: PartnerProgram[],
): PartnerProgram | undefined {
  const suits = (program: PartnerProgram) =>
    program.link !== '' &&
    (!program.markets.length || program.markets.some((id) => markets.includes(id))) &&
    !program.notFor.includes(industry);
  for (const need of needs) {
    const program = programs.find((item) => item.needs.includes(need) && suits(item));
    if (program) return program;
  }
}

/** What a request says about the company behind it, as the form or the shared reader files it. */
type Sender = {
  side?: string;
  industry?: string;
  companyType?: string;
  countries?: string[];
  capabilities?: string[];
};
function senderNeeds({
  side = '',
  industry = '',
  companyType = '',
  capabilities = [],
}: Sender): PartnerNeed[] {
  if (companyType === 'affiliate') return ['tracking'];
  // Payment companies route other people's payments, and answer for whom they take on. The ones
  // who write to us offer a method or ask to meet merchants.
  if (
    companyType === 'psp' ||
    companyType === 'local-partner' ||
    side === 'offer' ||
    capabilities.includes('merchant-access')
  )
    return ['routing', 'identity'];
  if (companyType === 'otc' || companyType === 'liquidity' || industry === 'exchange')
    return ['identity'];
  // Everyone else who wants to be paid can start with what does not need a bank.
  const wantsPayments =
    companyType === 'merchant' ||
    ['igaming', 'commerce'].includes(industry) ||
    ['collections', 'psp', 'local-methods'].some((id) => capabilities.includes(id));
  return wantsPayments ? ['local', 'crypto'] : [];
}
/** Whoever has just sent a request, as the reader of an offer. */
export const requestReader = (request: Sender): Reader => ({
  needs: senderNeeds(request),
  markets: request.countries,
  industry: request.industry,
});
