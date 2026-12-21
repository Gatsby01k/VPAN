import assert from 'node:assert/strict';
import test from 'node:test';
import { readMessage } from '../shared/message.mjs';
import { countries, scopeFromParams } from '../src/network.ts';
import {
  anyMarket,
  answerFromScope,
  answerNeeds,
  answerRoles,
  answerSentence,
  initialAnswer,
  joinAnswer,
  withMarket,
  withRole,
} from '../src/partnerSentence.ts';

test('every sentence the cover can build reads back as its market, method, need and queue', () => {
  for (const language of ['en', 'ru'])
    for (const { id: role } of answerRoles)
      for (const need of answerNeeds)
        for (const country of countries)
          for (const method of country.methods) {
            const sentence = answerSentence(
              { role, need: need.id, market: country.id, method },
              language,
            );
            const hints = readMessage(sentence);
            assert.deepEqual(hints.countries, [country.id], sentence);
            assert.deepEqual(hints.methods, [method], sentence);
            assert.ok(hints.capabilities.includes(need.capability), sentence);
            assert.equal(hints.intake.direction, 'request', sentence);
            // iGaming and OTC go through the entity check; everything else is reviewed.
            const checked = role === 'operator' || need.id === 'liquidity';
            assert.equal(hints.intake.route, checked ? 'check' : 'review', sentence);
          }
});

test('a market left to us names none, and the method drops out of the sentence', () => {
  const answer = withMarket(initialAnswer, anyMarket);
  assert.deepEqual(answer, { ...initialAnswer, market: anyMarket, method: '' });
  assert.equal(
    answerSentence(answer, 'en'),
    'I’m a merchant looking for a PSP in a market you’d suggest.',
  );
  assert.equal(
    answerSentence(answer, 'ru'),
    'Я — мерчант и ищу PSP на рынке, который вы подскажете.',
  );
  assert.deepEqual(readMessage(answerSentence(answer, 'en')).countries, []);
});

test('the cover opens on a sentence and keeps the reader’s own choices', () => {
  assert.equal(
    answerSentence(initialAnswer, 'en'),
    'I’m a merchant looking for a PSP in Brazil for Pix.',
  );
  assert.equal(answerSentence(initialAnswer, 'ru'), 'Я — мерчант и ищу PSP в Бразилии для Pix.');
  assert.equal(
    answerSentence(joinAnswer, 'en'),
    'I’m a PSP looking for merchant introductions in Brazil for Pix.',
  );
  // A market without Pix takes its own first method; one with it keeps it.
  assert.deepEqual(withMarket(initialAnswer, 'kenya'), {
    ...initialAnswer,
    market: 'kenya',
    method: 'M-Pesa',
  });
  // The usual need follows the role until the reader picks one.
  assert.equal(withRole(initialAnswer, 'provider').need, 'merchants');
  assert.equal(withRole({ ...initialAnswer, need: 'payouts' }, 'provider').need, 'payouts');
  assert.equal(
    answerSentence({ ...withMarket(initialAnswer, 'philippines'), role: 'affiliate' }, 'en'),
    'I’m an affiliate looking for a PSP in the Philippines for bank transfers.',
  );
  assert.equal(
    answerSentence({ ...withMarket(initialAnswer, 'kenya'), role: 'operator' }, 'ru'),
    'Я — iGaming-оператор и ищу PSP в Кении для M-Pesa.',
  );
});

test('links from market pages and tools fill the sentence and keep what it cannot say', () => {
  const read = (url, language = 'en') =>
    answerFromScope(
      initialAnswer,
      scopeFromParams(new URL(url, 'https://example.test').searchParams),
      language,
    );
  // A market page's "Local payment partners" card: the visitor is the partner.
  assert.deepEqual(read('/join?country=kenya&companyType=local-partner&industry=payments'), {
    answer: { role: 'provider', need: 'merchants', market: 'kenya', method: 'M-Pesa' },
    rest: '',
  });
  // The RFP worksheet asks for a PSP that pays out, on the method it was filled in for.
  assert.deepEqual(
    read(
      '/find-a-partner?targetType=psp&capabilities=collections,payouts&country=mexico&methods=SPEI',
    ),
    {
      answer: { role: 'merchant', need: 'psp', market: 'mexico', method: 'SPEI' },
      rest: 'Local payouts',
    },
  );
  // An iGaming merchant is an operator; the industry is then already in the sentence.
  assert.deepEqual(read('/find-a-partner?companyType=merchant&industry=igaming'), {
    answer: { ...initialAnswer, role: 'operator' },
    rest: '',
  });
  assert.equal(
    read('/find-a-partner?companyType=merchant&industry=commerce&country=india,brazil', 'ru').rest,
    'Бразилия · Цифровая коммерция',
  );
  // An address without a scope leaves the opening sentence as it is.
  assert.equal(read('/?lang=ru').answer, initialAnswer);
});
