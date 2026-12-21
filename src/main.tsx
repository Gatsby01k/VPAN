import { lazy, StrictMode, type ComponentType } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App, { type RoutePages } from './App';
import './fonts.css';
import './system.css';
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
import { emptyGrowth, type GrowthData } from './growth';
import { documentLanguage, useLocale } from './locale';
import { splitPage } from './pageChunks';

const pageLoaders: { [K in keyof RoutePages]: () => Promise<{ default: RoutePages[K] }> } = {
  ConnectionEngine: () => import('./pages/ConnectionEngine'),
  Country: () => import('./pages/Country'),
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
  en: 'Reload the page to retry loading the controls.',
  ru: 'Перезагрузите страницу, чтобы повторить загрузку элементов управления.',
};

function RouteLoadError() {
  const { language } = useLocale();
  return (
    <p className="wrap" role="alert">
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
  DealDesk: lazyPage('DealDesk'),
  PaymentFeeCheck: lazyPage('PaymentFeeCheck'),
  PaymentRfp: lazyPage('PaymentRfp'),
  ProviderFit: lazyPage('ProviderFit'),
  Reading: lazyPage('Reading'),
  Thread: lazyPage('Thread'),
  Workspace: lazyPage('Workspace'),
  Tools: lazyPage('Tools'),
};

const root = document.getElementById('root')!;
let initialGrowth: GrowthData = emptyGrowth;
try {
  const raw = document.getElementById('vladdos-bootstrap')?.textContent;
  if (raw) initialGrowth = JSON.parse(raw);
} catch {
  /* The API can load public content after hydration. */
}
const language = documentLanguage(window.location.pathname, window.location.search);

function mount(routePages: RoutePages) {
  const app = (
    <StrictMode>
      <BrowserRouter>
        <App initialGrowth={initialGrowth} routePages={routePages} />
      </BrowserRouter>
    </StrictMode>
  );
  // Static hosts can serve the English fallback document for an unknown Russian URL.
  if (document.documentElement.lang === language && root.firstElementChild) hydrateRoot(root, app);
  else createRoot(root).render(app);
}

const initialPage = splitPage(window.location.pathname);
if (initialPage) {
  // Keep the existing HTML visible while the initial route loads its client code.
  void pageLoaders[initialPage]().then(
    ({ default: Page }) => mount({ ...deferredPages, [initialPage]: Page }),
    (error: unknown) => {
      console.error(error);
      const notice = document.createElement('p');
      notice.className = 'wrap';
      notice.setAttribute('role', 'alert');
      notice.textContent = loadError[language === 'ru' ? 'ru' : 'en'];
      (root.querySelector('main') ?? root).prepend(notice);
    },
  );
} else {
  mount(deferredPages);
}
