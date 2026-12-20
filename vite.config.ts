import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import marketContext from './shared/market-context.json' with { type: 'json' };
import providerEvidence from './shared/provider-fit-evidence.json' with { type: 'json' };
import pixFit from './shared/pix-fit.json' with { type: 'json' };
import mozambique from './shared/mozambique.json' with { type: 'json' };
import providerCatalog from './shared/provider-fit-catalog.json' with { type: 'json' };
import { compareProviders, providerEvidence as fitReviews } from './src/providerFit.ts';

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
  for (const data of [marketContext, providerEvidence, pixFit, mozambique]) visit(data);
  // The published provider checks as a company from abroad reads them: who documents a way to
  // work with it, who needs a local entity and who has to be asked.
  const checks = providerCatalog.reviews.map(({ id, path, country, method }) => {
    const review = fitReviews[id];
    const providers = compareProviders(review, { entity: 'foreign', settlement: 'undecided' });
    return {
      id,
      path,
      country,
      method,
      reviewed: review?.reviewed ?? '',
      sources: new Set(providers.flatMap(({ sources }) => sources.map(({ url }) => url))).size,
      providers: providers.map(({ name, fit }) => ({ name, fit })),
    };
  });
  return { sources: urls.size, reviewed: dates.sort().at(-1) ?? '', checks };
}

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
function preloadCriticalFonts(): Plugin {
  return {
    name: 'vladdos-preload-critical-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.bundle) return html;
        const files = Object.keys(context.bundle).filter((file) => file.endsWith('.woff2'));
        return {
          html,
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
  plugins: [react(), preloadCriticalFonts()],
  define: { __EVIDENCE__: JSON.stringify(evidence()) },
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
