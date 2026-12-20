import type { RoutePages } from './App';
import { paymentCostPath, providerFitPaths } from './network';
import { paymentRfpPath } from './paymentRfp';

/* Pages whose code loads on demand, keyed by route, with the source file of each page. The
   client uses the routes to load a page before hydrating it; the server uses the source files
   to find the stylesheets a page needs, so that its HTML arrives styled. */
export const splitRoutes: Record<string, keyof RoutePages | undefined> = {
  '/find-a-partner': 'ConnectionEngine',
  '/join': 'ConnectionEngine',
  '/admin': 'DealDesk',
  '/thread': 'Thread',
  '/workspace': 'Workspace',
  '/tools': 'Tools',
  [paymentCostPath]: 'PaymentFeeCheck',
  [paymentRfpPath]: 'PaymentRfp',
  ...Object.fromEntries(providerFitPaths.map((path) => [path, 'ProviderFit'] as const)),
};

export const pageSources: Record<keyof RoutePages, string> = {
  ConnectionEngine: 'src/pages/ConnectionEngine.tsx',
  DealDesk: 'src/pages/DealDesk.tsx',
  PaymentFeeCheck: 'src/pages/PaymentFeeCheck.tsx',
  PaymentRfp: 'src/pages/PaymentRfp.tsx',
  ProviderFit: 'src/pages/ProviderFit.tsx',
  Thread: 'src/pages/Thread.tsx',
  Workspace: 'src/pages/Workspace.tsx',
  Tools: 'src/pages/Tools.tsx',
};

export const splitPage = (pathname: string) =>
  splitRoutes[pathname.toLowerCase().replace(/\/+$/, '')];

type Chunk = { file: string; css?: string[]; imports?: string[]; isEntry?: boolean };

/* The stylesheets a split page needs beyond those the entry already links, read from the
   client build manifest. A page rendered without them would flash unstyled until its code
   arrived. */
export function pageStyles(pathname: string, manifest: Record<string, Chunk>) {
  const page = splitPage(pathname);
  if (!page || !manifest[pageSources[page]]) return [];
  const collect = (key: string, into: Set<string>, seen = new Set<string>()) => {
    if (seen.has(key) || !manifest[key]) return into;
    seen.add(key);
    for (const css of manifest[key].css ?? []) into.add(css);
    for (const next of manifest[key].imports ?? []) collect(next, into, seen);
    return into;
  };
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  const linked = entry ? collect(entry, new Set()) : new Set<string>();
  return [...collect(pageSources[page], new Set())]
    .filter((css) => !linked.has(css))
    .map((css) => '/' + css);
}
