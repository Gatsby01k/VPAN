import { lazy, StrictMode, type ComponentType } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App, { type RoutePages } from './App';
import './fonts.css';
import './system.css';
import './cloth.css';
import './styles.css';
import './editorial.css';
import './audit.css';
import './evolution.css';
import './counterpart-public.css';
import './counterpart-editions.css';
import './counterpart-finishing.css';
import './contact-edition.css';
import './edition/edition.css';
import './edition/thread.css';
// The inner pages' cover and chapters come last, so they win over the older page rules.
import './edition/pages.css';
import { whenIdle } from './edition/living-plate';
import { emptyGrowth, type GrowthData } from './growth';
import { documentLanguage, useLocale } from './locale';
import { splitPage } from './pageChunks';

const pageLoaders: { [K in keyof RoutePages]: () => Promise<{ default: RoutePages[K] }> } = {
  ConnectionEngine: () => import('./pages/ConnectionEngine'),
  Country: () => import('./pages/Country'),
  CryptoFit: () => import('./pages/CryptoFit'),
  DealDesk: () => import('./pages/DealDesk'),
  PaymentFeeCheck: () =>
    import('./pages/PaymentFeeCheck').then(({ PaymentFeeCheck }) => ({ default: PaymentFeeCheck })),
  PaymentRfp: () =>
    import('./pages/PaymentRfp').then(({ PaymentRfp }) => ({ default: PaymentRfp })),
  ProviderFit: () =>
    import('./pages/ProviderFit').then(({ ProviderFit }) => ({ default: ProviderFit })),
  Reading: () => import('./pages/Reading'),
  Thread: () => import('./pages/Thread'),
  Workspace: () => import('./pages/Workspace'),
  Tools: () => import('./pages/Tools'),
};
const loadError = {
  en: 'This page did not load completely. Reload it, or write to hello@vladdos.com.',
  ru: 'Страница загрузилась не полностью. Перезагрузите её или напишите на hello@vladdos.com.',
};

function RouteLoadError() {
  const { language } = useLocale();
  return (
    <p className="wrap page-notice" role="alert">
      {loadError[language]}
    </p>
  );
}

function lazyPage<K extends keyof RoutePages>(page: K) {
  const load = pageLoaders[page] as () => Promise<{ default: ComponentType }>;
  return lazy(() =>
    load().catch((error: unknown) => {
      console.error(error);
      return { default: RouteLoadError };
    }),
  ) as ComponentType as RoutePages[K];
}

const deferredPages: RoutePages = {
  ConnectionEngine: lazyPage('ConnectionEngine'),
  Country: lazyPage('Country'),
  CryptoFit: lazyPage('CryptoFit'),
  DealDesk: lazyPage('DealDesk'),
  PaymentFeeCheck: lazyPage('PaymentFeeCheck'),
  PaymentRfp: lazyPage('PaymentRfp'),
  ProviderFit: lazyPage('ProviderFit'),
  Reading: lazyPage('Reading'),
  Thread: lazyPage('Thread'),
  Workspace: lazyPage('Workspace'),
  Tools: lazyPage('Tools'),
};

// The cover comes first. Of the edges, the frames and the paint further down (cloth.css), those near
// the window get their pictures once the page rests, and all the others when the reader sets off.
const underway = new AbortController();
const { signal } = underway;
const settle = () => {
  underway.abort();
  document.documentElement.setAttribute('data-settled', '');
};
const look = () => {
  if (signal.aborted) return;
  for (const part of document.querySelectorAll('.torn, .brush, .sheet, .window, .pg-cloth')) {
    const { top, height } = part.getBoundingClientRect();
    // On the film the stage draws the edge of the dial.
    if (height && top < innerHeight * 1.5 && !part.closest('[data-film] .dial'))
      part.setAttribute('data-near', '');
  }
};
for (const sign of ['scroll', 'pointerdown', 'keydown', 'beforeprint'])
  addEventListener(sign, settle, { passive: true, signal });
whenIdle(look);
addEventListener('resize', look, { signal });

const root = document.getElementById('root')!;
let initialGrowth: GrowthData = emptyGrowth;
try {
  const raw = document.getElementById('vladdos-bootstrap')?.textContent;
  if (raw) initialGrowth = JSON.parse(raw);
} catch {
  /* The API can load public content after hydration. */
}
const language = documentLanguage(window.location.pathname, window.location.search);

function notice() {
  const text = document.createElement('p');
  text.className = 'wrap page-notice';
  text.setAttribute('role', 'alert');
  text.textContent =
    loadError[documentLanguage(location.pathname, location.search) === 'ru' ? 'ru' : 'en'];
  (root.querySelector('main') ?? root).prepend(text);
}

/* When a script fails, React clears the page. The words the server has for this address go back
   in its place: they can be read, and their links work. */
let restored = false;
async function restore(error: unknown) {
  console.error(error);
  if (restored) return;
  restored = true;
  try {
    const page = await (await fetch(location.href)).text();
    const words = new DOMParser().parseFromString(page, 'text/html').getElementById('root');
    root.innerHTML = words?.innerHTML ?? '';
  } catch {
    /* Offline: the notice alone. */
  }
  notice();
}
const onUncaughtError = (error: unknown) => void restore(error);

function mount(routePages: RoutePages) {
  const app = (
    <StrictMode>
      <BrowserRouter>
        <App initialGrowth={initialGrowth} routePages={routePages} />
      </BrowserRouter>
    </StrictMode>
  );
  // Static hosts can serve the English fallback document for an unknown Russian URL.
  if (document.documentElement.lang === language && root.firstElementChild)
    hydrateRoot(root, app, { onUncaughtError });
  else createRoot(root, { onUncaughtError }).render(app);
}

const initialPage = splitPage(window.location.pathname);
if (initialPage) {
  // Keep the existing HTML visible while the initial route loads its client code.
  void pageLoaders[initialPage]().then(
    ({ default: Page }) => mount({ ...deferredPages, [initialPage]: Page }),
    (error: unknown) => {
      console.error(error);
      notice();
    },
  );
} else {
  mount(deferredPages);
}
