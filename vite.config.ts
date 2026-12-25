import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import marketContext from './shared/market-context.json' with { type: 'json' };
import providerEvidence from './shared/provider-fit-evidence.json' with { type: 'json' };
import pixFit from './shared/pix-fit.json' with { type: 'json' };
import cryptoFit from './shared/crypto-fit.json' with { type: 'json' };
import mozambique from './shared/mozambique.json' with { type: 'json' };
import partners from './shared/partner-programs.json' with { type: 'json' };
import paymentRails from './shared/payment-rails.json' with { type: 'json' };
import providerCatalog from './shared/provider-fit-catalog.json' with { type: 'json' };
import {
  compareProviders,
  providerEvidence as fitReviews,
  type FitEntity,
} from './src/providerFit.ts';

// Every market and provider fact in the shared research data links the document it comes from. The
// home page states how many there are and when they were last checked, and sums up each provider
// check. All of it is counted here at build time, so the figures always match the data and none of
// the data ships to the page.
function evidence() {
  const urls = new Set<string>();
  const dates: string[] = [];
  const visit = (value: unknown, key = ''): void => {
    if (typeof value === 'string') {
      if (key === 'url' && /^https?:/.test(value)) urls.add(value);
      if ((key === 'reviewed' || key === 'updatedAt') && /^\d{4}-\d\d-\d\d$/.test(value))
        dates.push(value);
    } else if (Array.isArray(value)) value.forEach((item) => visit(item, key));
    else if (value && typeof value === 'object')
      for (const [name, item] of Object.entries(value)) visit(item, name);
  };
  const research = [marketContext, providerEvidence, pixFit, cryptoFit, mozambique, paymentRails];
  research.forEach((data) => visit(data));
  // The published provider checks, read by a company from abroad (`fit`) and by one registered in
  // the market itself (`local`): who documents a way to work with it, who needs a local entity and
  // who has to be asked.
  const checks = providerCatalog.reviews.map(({ id, path, country, method }) => {
    const review = fitReviews[id];
    const readBy = (entity: FitEntity) =>
      compareProviders(review, { entity, settlement: 'undecided' });
    const providers = readBy('foreign');
    const local = new Map(readBy('local').map(({ name, fit }) => [name, fit]));
    return {
      id,
      path,
      country,
      method,
      reviewed: review?.reviewed ?? '',
      sources: new Set(providers.flatMap(({ sources }) => sources.map(({ url }) => url))).size,
      providers: providers.map(({ name, fit }) => ({ name, fit, local: local.get(name) ?? fit })),
    };
  });
  const crypto = cryptoFit.providers.map(({ name }) => name);
  return { sources: urls.size, reviewed: dates.sort().at(-1) ?? '', checks, crypto };
}

// The dial on the home page shows one verified figure for each market. Only those figures and their
// sources go to the page; the rest of the payment-rail research stays with the pages that use it.
type Figure = {
  n: { en: string; ru: string };
  what: { en: string; ru: string };
  source: { name: string; url?: string; press?: string };
};
function dial() {
  const sheets: Record<string, { figure: Figure }> = paymentRails.countries;
  return Object.fromEntries(
    Object.entries(sheets).map(([id, { figure }]) => {
      const { name, url, press } = figure.source;
      return [id, { n: figure.n, what: figure.what, source: { name, href: url ?? press } }];
    }),
  );
}

// A partner's programme goes to the pages once the owner has pasted in its link, and only with what
// the offer itself needs. The owner's desk reads the whole list.
const offeredPrograms = () =>
  partners.programs
    .filter(({ link }) => link)
    .map(({ id, name, needs, markets, notFor, text, action, link }) => {
      return { id, name, needs, markets, notFor, text, action, link };
    });

// The cover headline and body copy use these faces above the fold. Preloading them removes the late
// font request that otherwise waits for the stylesheet to be parsed. Each language preloads its own
// set: the head renderer keeps the tags marked for the page's language and drops the others.
const criticalFonts = {
  en: [
    /bodoni-moda-latin-wght-normal/,
    /bodoni-moda-latin-wght-italic/,
    /manrope-latin-wght-normal/,
  ],
  ru: [
    /manrope-latin-wght-normal/,
    /manrope-cyrillic-wght-normal/,
    /cormorant-garamond-cyrillic-600-normal/,
    /cormorant-garamond-cyrillic-500-italic/,
    // The headline's spaces and the wheel's market codes come from the Latin half of the face.
    /cormorant-garamond-latin-600-normal/,
  ],
};
function orderFirstLoad(): Plugin {
  return {
    name: 'vladdos-order-first-load',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.bundle) return html;
        const files = Object.keys(context.bundle).filter((file) => file.endsWith('.woff2'));
        return {
          // The page reads without its scripts, so on a slow line the cover goes first.
          html: html.replace(
            /<(?=script type="module"|link rel="modulepreload")(\w+)/g,
            '<$1 fetchpriority="low"',
          ),
          tags: Object.entries(criticalFonts).flatMap(([language, fonts]) =>
            files
              .filter((file) => fonts.some((font) => font.test(file)))
              .map((file) => ({
                tag: 'link',
                attrs: {
                  rel: 'preload',
                  as: 'font',
                  type: 'font/woff2',
                  href: '/' + file,
                  crossorigin: '',
                  'data-font-lang': language,
                },
                injectTo: 'head' as const,
              })),
          ),
        };
      },
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), orderFirstLoad()],
  define: {
    __EVIDENCE__: JSON.stringify(evidence()),
    __DIAL__: JSON.stringify(dial()),
    __PARTNERS__: JSON.stringify(offeredPrograms()),
  },
  // Vercel ships the SSR artifact separately from the function's traced dependencies.
  ssr: { noExternal: true },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000', '/health': 'http://127.0.0.1:3000' },
  },
  build: {
    target: 'es2022',
    // The prerender reads it to link the stylesheets of pages whose code loads on demand.
    manifest: !isSsrBuild,
    rolldownOptions: {
      output: { entryFileNames: isSsrBuild ? '[name].mjs' : 'assets/[name]-[hash].mjs' },
    },
  },
}));
