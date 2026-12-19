import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleared, conditions, initialTerms, statement } from '../src/deal.ts';
import { exampleFor } from '../src/examples.ts';
import { countries } from '../src/network.ts';
import { readMessage } from '../shared/message.mjs';

test('payout requires all four gates and never consumes the network residual', () => {
  for (let n = 0; n < 16; n++) {
    const gates = Object.fromEntries(conditions.map((key, i) => [key, Boolean(n & (1 << i))]));
    const split = statement(initialTerms, gates);
    assert.equal(split.gross, 1000000);
    assert.equal(split.partner, 250000);
    assert.equal(split.subPartner, 100000);
    assert.equal(split.network, 650000);
    assert.equal(split.payable, n === 15 ? 350000 : 0);
    assert.equal(split.held + split.payable, split.earned);
    assert.deepEqual(
      split.blocked,
      conditions.filter((k) => !gates[k]),
    );
  }
});
test('shares floor independently, support fractional rates and keep the cent in the fee', () => {
  const terms = { ...initialTerms, affiliate: '33,33', subPartner: '66.67', gross: '100,01' };
  const result = statement(terms, cleared);
  assert.equal(result.network, 1);
  assert.equal(result.partner, 3333);
  assert.equal(result.subPartner, 6667);
  assert.equal(statement({ ...terms, gross: '0.01' }, cleared).network, 1);
  assert.equal(
    statement({ ...terms, affiliate: '100', subPartner: '0', gross: '999999999.99' }, cleared)
      .payable,
    99999999999,
  );
});
test('malformed amounts, excessive precision and conflicting splits do not produce quotes', () => {
  for (const gross of ['', '1e2', '1,000.00', '5.300', '-1', '0', '1000000000', '1,2.0']) {
    assert.deepEqual(statement({ ...initialTerms, gross }, cleared), { error: 'amount' });
  }
  for (const affiliate of ['', '1e1', '-5', '100.01', '20.005']) {
    assert.deepEqual(statement({ ...initialTerms, affiliate }, cleared), { error: 'rate' });
  }
  assert.deepEqual(statement({ ...initialTerms, affiliate: '90.01' }, cleared), { error: 'cap' });
});
test('both languages and all three examples reach the correct queue in each wheel market', () => {
  for (const market of countries)
    for (const lang of ['ru', 'en'])
      for (const role of ['merchant', 'provider', 'affiliate']) {
        const message = exampleFor(role, lang, market.id);
        const hints = readMessage(message);
        assert.deepEqual(hints.countries, [market.id], message);
        assert.deepEqual(hints.methods, [market.methods[0]], message);
        assert.equal(hints.side, role === 'merchant' ? 'need' : 'offer', message);
        assert.equal(hints.intake.route, 'review', message);
        assert.ok(
          hints.capabilities.includes(role === 'affiliate' ? 'merchant-access' : 'collections'),
          message,
        );
        assert.equal(hints.capabilities.includes('payouts'), false, message);
      }
});

test('the fee currency in a drafted simulation does not change the target market', () => {
  assert.deepEqual(
    readMessage('India · UPI. My example assumes a gross VlaDDoS fee of BRL 4,500.00').countries,
    ['india'],
  );
  assert.deepEqual(
    readMessage(
      'Бразилия · Pix. Пример расчёта при комиссии VlaDDoS 10 000,00 KES до распределения',
    ).countries,
    ['brazil'],
  );
  assert.deepEqual(readMessage('We need a PSP for INR acceptance.').countries, ['india']);
});
