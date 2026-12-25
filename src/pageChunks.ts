import type { RoutePages } from './App';
import { countries, cryptoFit, paymentCostPath, providerFitPaths } from './network';
import { paymentRfpPath } from './paymentRfp';

/* Pages whose code loads on demand, keyed by route, with the source file of each page. The
   client uses the routes to load a page before hydrating it; the server uses the source files
   to find the stylesheets and scripts a page needs, so that its HTML arrives styled and its code
   starts loading at once. */
export const splitRoutes: Record<string, keyof RoutePages | undefined> = {
  '/find-a-partner': 'ConnectionEngine',
  '/join': 'ConnectionEngine',
  '/admin': 'DealDesk',
  '/thread': 'Thread',
  '/workspace': 'Workspace',
  '/tools': 'Tools',
  '/knowledge': 'Reading',
  '/privacy': 'Reading',
  '/terms': 'Reading',
  [paymentCostPath]: 'PaymentFeeCheck',
  [paymentRfpPath]: 'PaymentRfp',
  ...Object.fromEntries(providerFitPaths.map((path) => [path, 'ProviderFit'] as const)),
  [cryptoFit.path]: 'CryptoFit',
  ...Object.fromEntries(countries.map(({ id }) => ['/markets/' + id, 'Country'] as const)),
};

export const pageSources: Record<keyof RoutePages, string> = {
  ConnectionEngine: 'src/pages/ConnectionEngine.tsx',
  Country: 'src/pages/Country.tsx',
  CryptoFit: 'src/pages/CryptoFit.tsx',
  DealDesk: 'src/pages/DealDesk.tsx',
  PaymentFeeCheck: 'src/pages/PaymentFeeCheck.tsx',
  PaymentRfp: 'src/pages/PaymentRfp.tsx',
  ProviderFit: 'src/pages/ProviderFit.tsx',
  Reading: 'src/pages/Reading.tsx',
  Thread: 'src/pages/Thread.tsx',
  Workspace: 'src/pages/Workspace.tsx',
  Tools: 'src/pages/Tools.tsx',
};

export function splitPage(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  // Guides are published from the database, so their addresses are not known here.
  return splitRoutes[path] ?? (/^\/knowledge\/[^/]+$/.test(path) ? 'Reading' : undefined);
}

type Chunk = { file: string; css?: string[]; imports?: string[]; isEntry?: boolean };

/* What a split page needs beyond the files the entry already links, read from the client build
   manifest. Its stylesheets: a page rendered without them would flash unstyled until its code
   arrived. And its scripts: named in the HTML, they load beside the entry instead of after it. */
export function pageFiles(pathname: string, manifest: Record<string, Chunk>) {
  const page = splitPage(pathname);
  const chunks = (key: string, seen = new Set<string>()) => {
    if (seen.has(key) || !manifest[key]) return seen;
    seen.add(key);
    for (const next of manifest[key].imports ?? []) chunks(next, seen);
    return seen;
  };
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  const linked = entry ? chunks(entry) : new Set<string>();
  const own = page ? [...chunks(pageSources[page])].filter((key) => !linked.has(key)) : [];
  const linkedStyles = new Set([...linked].flatMap((key) => manifest[key].css ?? []));
  const styles = new Set(own.flatMap((key) => manifest[key].css ?? []));
  return {
    styles: [...styles].filter((css) => !linkedStyles.has(css)).map((css) => '/' + css),
    scripts: own.map((key) => '/' + manifest[key].file),
  };
}
