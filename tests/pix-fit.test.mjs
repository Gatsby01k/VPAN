import assert from 'node:assert/strict';
import test from 'node:test';
import { comparePixProviders } from '../src/pixFit.ts';

test('Pix provider fit describes public models without treating them as company approval', () => {
  const byId = (entity, settlement) =>
    Object.fromEntries(
      comparePixProviders(entity, settlement).map((provider) => [provider.id, provider.fit]),
    );
  assert.deepEqual(byId('foreign', 'abroad'), {
    ebanx: 'documented',
    dlocal: 'confirm',
    adyen: 'local-entity-required',
  });
  assert.equal(byId('foreign', 'local').ebanx, 'confirm');
  assert.equal(byId('local', 'undecided').adyen, 'documented');
  assert.equal(byId('local', 'abroad').adyen, 'confirm');
  assert.equal(byId('local', 'local').ebanx, 'documented');
});
