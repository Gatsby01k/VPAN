import { lazy, StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App, { type RoutePages } from './App';
import './commercial.css';
import './pages/payment-rfp.css';
import './fonts.css';
import './styles.css';
import './editorial.css';
import './audit.css';
import './network.css';
import './network-integration.css';
import './evolution.css';
import './commercial-public.css';
import './counterpart-public.css';
import './counterpart-editions.css';
import './counterpart-finishing.css';
import './contact-edition.css';
import './pages/payment-fee.css';
import './pages/provider-fit.css';
import './edition/edition.css';
import './edition/thread.css';
import './edition/workspace.css';
import { emptyGrowth, type GrowthData } from './growth';
import { documentLanguage, useLocale } from './locale';
import { paymentCostPath, providerFitPaths } from './network';
import { paymentRfpPath } from './paymentRfp';

const pageLoaders = {
  ConnectionEngine: () => import('./pages/ConnectionEngine'),
  DealDesk: () => import('./pages/DealDesk'),
  PaymentFeeCheck: () =>
    import('./pages/PaymentFeeCheck').then(({ PaymentFeeCheck }) => ({ default: PaymentFeeCheck })),
  PaymentRfp: () =>
    import('./pages/PaymentRfp').then(({ PaymentRfp }) => ({ default: PaymentRfp })),
  ProviderFit: () =>
    import('./pages/ProviderFit').then(({ ProviderFit }) => ({ default: ProviderFit })),
  Thread: () => import('./pages/Thread'),
  Workspace: () => import('./pages/Workspace'),
};
const splitRoutes: Record<string, keyof RoutePages | undefined> = {
  '/find-a-partner': 'ConnectionEngine',
  '/join': 'ConnectionEngine',
  '/admin': 'DealDesk',
  '/thread': 'Thread',
  '/workspace': 'Workspace',
  [paymentCostPath]: 'PaymentFeeCheck',
  [paymentRfpPath]: 'PaymentRfp',
  ...Object.fromEntries(providerFitPaths.map((path) => [path, 'ProviderFit'] as const)),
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

function lazyPage(page: keyof RoutePages) {
  return lazy(() =>
    pageLoaders[page]().catch((error: unknown) => {
      console.error(error);
      return { default: RouteLoadError };
    }),
  );
}

const deferredPages: RoutePages = {
  ConnectionEngine: lazyPage('ConnectionEngine'),
  DealDesk: lazyPage('DealDesk'),
  PaymentFeeCheck: lazyPage('PaymentFeeCheck'),
  PaymentRfp: lazyPage('PaymentRfp'),
  ProviderFit: lazyPage('ProviderFit'),
  Thread: lazyPage('Thread'),
  Workspace: lazyPage('Workspace'),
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

const initialPage = splitRoutes[window.location.pathname.toLowerCase().replace(/\/+$/, '')];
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
