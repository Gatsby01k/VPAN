import { Suspense, type ComponentType } from 'react';
import { Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { documentLanguage, LocaleProvider, useLocale } from './locale';
import { Header, Footer, RouteEffects } from './components/Layout';
import { Network, Industries, Contact, NotFound } from './pages/NetworkPages';
import Home from './pages/Home';
import { Markets, About } from './pages/RetainedExplore';
import { GrowthProvider, type GrowthData } from './growth';
import { cryptoFit, paymentCostPath, providerFitPaths, publicRoutes } from './network';
import { paymentRfpPath } from './paymentRfp';
import type { ReadingPage } from './pages/Reading';

export type RoutePages = {
  ConnectionEngine: ComponentType;
  Country: ComponentType<{ portuguese?: boolean }>;
  CryptoFit: ComponentType;
  DealDesk: ComponentType;
  PaymentFeeCheck: ComponentType;
  PaymentRfp: ComponentType;
  ProviderFit: ComponentType;
  Reading: ComponentType<{ page: ReadingPage }>;
  Thread: ComponentType;
  Workspace: ComponentType;
  Tools: ComponentType;
};

function LegacyRoute({ offer = false }: { offer?: boolean }) {
  const location = useLocation();
  return <Navigate replace to={(offer ? '/join' : '/find-a-partner') + location.search} />;
}
function Pages({ routePages }: { routePages: RoutePages }) {
  const {
    ConnectionEngine,
    Country,
    CryptoFit,
    DealDesk,
    PaymentFeeCheck,
    PaymentRfp,
    ProviderFit,
    Reading,
    Thread,
    Workspace,
    Tools,
  } = routePages;
  const location = useLocation();
  const { t } = useLocale();
  const pagePath = location.pathname.replace(/\/+$/, '') || '/';
  const knownPage = publicRoutes.includes(pagePath);
  const countryPage = knownPage && pagePath.startsWith('/markets/');
  if (documentLanguage(location.pathname, location.search) === 'pt')
    return (
      <>
        <RouteEffects />
        <Suspense fallback={null}>
          <Country portuguese />
        </Suspense>
      </>
    );
  return (
    <>
      <Header />
      <RouteEffects />
      <main
        id="main"
        tabIndex={-1}
        data-public-page={
          pagePath === '/admin'
            ? undefined
            : pagePath === '/thread'
              ? 'thread'
              : pagePath === '/workspace'
                ? 'workspace'
                : countryPage
                  ? 'country'
                  : /^\/knowledge\/[^/]+$/.test(pagePath)
                    ? 'article'
                    : pagePath === '/join' || pagePath === '/find-a-partner'
                      ? 'message'
                      : knownPage
                        ? pagePath.slice(1) || 'home'
                        : '404'
        }
      >
        <Suspense
          fallback={
            <p className="wrap" role="status">
              {t('Loading page…', 'Страница загружается…')}
            </p>
          }
        >
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/network" element={<Network />} />
            <Route path="/industries" element={<Industries />} />
            <Route path="/markets" element={<Markets />} />
            <Route path="/markets/:slug" element={<Country />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/find-a-partner" element={<ConnectionEngine key={location.pathname} />} />
            <Route path="/join" element={<ConnectionEngine key={location.pathname} />} />
            <Route path="/privacy" element={<Reading page="privacy" />} />
            <Route path="/terms" element={<Reading page="terms" />} />
            <Route path="/knowledge" element={<Reading page="library" />} />
            <Route path="/knowledge/:slug" element={<Reading page="note" />} />
            <Route path={paymentCostPath} element={<PaymentFeeCheck />} />
            <Route path={paymentRfpPath} element={<PaymentRfp />} />
            {providerFitPaths.map((path) => (
              <Route
                key={path}
                path={path}
                element={path === cryptoFit.path ? <CryptoFit /> : <ProviderFit />}
              />
            ))}
            <Route path="/admin" element={<DealDesk />} />
            <Route path="/thread" element={<Thread />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/tools" element={<Tools />} />
            <Route path="/affiliates" element={<LegacyRoute offer />} />
            <Route path="/teams" element={<LegacyRoute offer />} />
            <Route path="/payment-partners" element={<LegacyRoute offer />} />
            <Route path="/merchants" element={<LegacyRoute />} />
            <Route path="/apply" element={<LegacyApply />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
function LegacyApply() {
  const { search } = useLocation();
  const role = new URLSearchParams(search).get('role');
  return <LegacyRoute offer={['affiliate', 'team', 'provider', 'regional'].includes(role || '')} />;
}
export default function App({
  initialGrowth,
  routePages,
}: {
  initialGrowth?: GrowthData;
  routePages: RoutePages;
}) {
  return (
    <LocaleProvider>
      <GrowthProvider initial={initialGrowth}>
        <Pages routePages={routePages} />
      </GrowthProvider>
    </LocaleProvider>
  );
}
