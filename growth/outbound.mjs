import cryptoFit from '../shared/crypto-fit.json' with { type: 'json' };
import marketContext from '../shared/market-context.json' with { type: 'json' };
import mozambique from '../shared/mozambique.json' with { type: 'json' };
import partners from '../shared/partner-programs.json' with { type: 'json' };
import paymentRails from '../shared/payment-rails.json' with { type: 'json' };
import pixFit from '../shared/pix-fit.json' with { type: 'json' };
import providerFit from '../shared/provider-fit-evidence.json' with { type: 'json' };
import taxonomy from '../shared/taxonomy.json' with { type: 'json' };
import { sources } from './catalog.mjs';

/* The pages this site links to, and the name a click on each is counted under. A provider's own
   documents count under the provider, any other source under its host. An address the site does not
   publish is not counted, so nobody can write a name of their own into the desk. */
const names = new Map();
const cite = (url, name) => {
  if (typeof url === 'string' && /^https?:\/\//.test(url) && !names.has(url))
    names.set(url, name || new URL(url).hostname.replace(/^www\./, ''));
};
for (const { providers } of [pixFit, cryptoFit, ...Object.values(providerFit)])
  for (const provider of providers)
    for (const source of provider.sources) cite(source.url, provider.name);
for (const provider of mozambique.providers) cite(provider.url, provider.name);
const visit = (value) => {
  if (typeof value === 'string') cite(value);
  else if (value && typeof value === 'object') Object.values(value).forEach(visit);
};
[marketContext, paymentRails, taxonomy.countries, sources].forEach(visit);

export const outboundName = (url) => names.get(url) || '';

export const partnerPrograms = partners.programs;
