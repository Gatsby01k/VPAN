import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import type { GrowthData } from './growth';
import ConnectionEngine from './pages/ConnectionEngine';
import DealDesk from './pages/DealDesk';
import { PaymentFeeCheck } from './pages/PaymentFeeCheck';
import { PaymentRfp } from './pages/PaymentRfp';
import { ProviderFit } from './pages/ProviderFit';
import Thread from './pages/Thread';
import Workspace from './pages/Workspace';

// The synchronous renderer needs the page components available before it renders.
const routePages = {
  ConnectionEngine,
  DealDesk,
  PaymentFeeCheck,
  PaymentRfp,
  ProviderFit,
  Thread,
  Workspace,
};

export function renderPage(url: string, initialGrowth?: GrowthData) {
  return renderToString(
    <MemoryRouter initialEntries={[url]}>
      <App initialGrowth={initialGrowth} routePages={routePages} />
    </MemoryRouter>,
  );
}
export { networkMeta as pageMeta } from './network';
export { pageSeo } from './pageSeo';
