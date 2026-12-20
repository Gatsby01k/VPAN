import test from 'node:test';
import assert from 'node:assert/strict';
import { countries } from '../src/network.ts';
import {
  paymentRouteLink,
  readPaymentRoute,
  routeCapabilities,
  routeChecks,
} from '../src/paymentRoute.ts';

test('a shared route keeps only taxonomy-backed methods and a known payment scope', () => {
  assert.deepEqual(readPaymentRoute('kenya', 'Pix', 'unsupported', 'foreign'), {
    countryId: 'kenya',
    method: '',
    flow: 'collections',
    registration: 'foreign',
  });
  assert.equal(
    paymentRouteLink('mozambique', 'e-Mola', 'payment-atlas'),
    '/tools?routeMarket=mozambique&routeMethod=e-Mola&entry=payment-atlas#forge',
  );
  assert.equal(paymentRouteLink('unknown', 'M-Pesa', 'unknown'), '/tools#forge');
  assert.deepEqual(routeCapabilities('both'), ['collections', 'payouts']);
  const country = countries.find(({ id }) => id === 'kenya');
  const checks = routeChecks(
    readPaymentRoute('kenya', 'M-Pesa', 'payouts', 'foreign'),
    country,
    'en',
  );
  assert.match(checks[0].text, /foreign entity.*KES/);
  assert.match(checks[1].text, /payout test/);
});
