import assert from 'node:assert/strict';
import test from 'node:test';
import { providerFitLink, providerFitReviews } from '../src/network.ts';
import { compareProviders, providerEvidence, readFitSetup } from '../src/providerFit.ts';

const fitByProvider = (review, entity, settlement) =>
  Object.fromEntries(
    compareProviders(providerEvidence[review], { entity, settlement }).map((provider) => [
      provider.id,
      provider.fit,
    ]),
  );

test('the Pix check preserves the distinct entity and settlement models', () => {
  assert.deepEqual(fitByProvider('brazil-pix', 'foreign', 'abroad'), {
    ebanx: 'documented',
    dlocal: 'confirm',
    adyen: 'local-entity-required',
  });
  assert.equal(fitByProvider('brazil-pix', 'foreign', 'local').ebanx, 'confirm');
  assert.equal(fitByProvider('brazil-pix', 'local', 'undecided').adyen, 'documented');
  assert.equal(fitByProvider('brazil-pix', 'local', 'abroad').adyen, 'confirm');
  assert.equal(fitByProvider('brazil-pix', 'local', 'local').ebanx, 'documented');
});

test('UPI and M-Pesa comparison requires evidence for both selected dimensions', () => {
  assert.deepEqual(fitByProvider('india-upi', 'foreign', 'abroad'), {
    cashfree: 'documented',
    razorpay: 'documented',
    adyen: 'local-entity-required',
  });
  assert.equal(fitByProvider('india-upi', 'foreign', 'local').cashfree, 'confirm');
  assert.equal(fitByProvider('india-upi', 'local', 'local').adyen, 'documented');
  assert.deepEqual(fitByProvider('kenya-mpesa', 'local', 'local'), {
    paystack: 'documented',
    flutterwave: 'documented',
    dlocal: 'confirm',
  });
  assert.ok(
    Object.values(fitByProvider('kenya-mpesa', 'foreign', 'abroad')).every(
      (status) => status === 'confirm',
    ),
  );
  assert.deepEqual(fitByProvider('unreviewed', 'local', 'local'), {});
});

test('scope links match an exact method, preserve catalogue alternatives and reject invalid parameters', () => {
  for (const { id, country, method, path } of providerFitReviews) {
    assert.ok(providerEvidence[id]?.providers.length);
    assert.equal(providerFitLink(country, method), path);
  }
  assert.equal(providerFitLink('india'), '/payment-provider-fit/india-upi');
  assert.equal(providerFitLink('india', 'NEFT'), '/payment-provider-fit?market=india&method=NEFT');
  assert.equal(providerFitLink('india', 'Pix'), '/payment-provider-fit?market=india');
  assert.equal(providerFitLink('unknown', 'UPI'), '/payment-provider-fit');
  assert.deepEqual(readFitSetup(new URLSearchParams('entity=local&settlement=abroad')), {
    entity: 'local',
    settlement: 'abroad',
  });
  assert.deepEqual(readFitSetup(new URLSearchParams('entity=bad&settlement=bad')), {
    entity: 'foreign',
    settlement: 'undecided',
  });
});
