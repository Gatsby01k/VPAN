import assert from 'node:assert/strict';
import test from 'node:test';
import { bound, longDate, plain } from '../src/wording.ts';

const shown = (text) => bound(text).replaceAll('\u00a0', '_');

test('a Russian line never ends on a short word, a number or before a dash', () => {
  for (const [text, set] of [
    [
      'Операторы и поставщики, в том числе в Африке',
      'Операторы и_поставщики, в_том числе в_Африке',
    ],
    ['И в 2025 году тоже', 'И_в_2025_году тоже'],
    ['Pix — для 3 провайдеров', 'Pix_— для 3_провайдеров'],
    ['Там же, то же и он же', 'Там же, то_же и_он_же'],
    ['Компания в ', 'Компания в_'],
    ['«в Индии» (и в Кении)', '«в_Индии» (и_в_Кении)'],
    ['1,5 % от 1 500 споров и 75 000 USD', '1,5_% от_1_500_споров и_75_000_USD'],
    ['24 PSP и 6 API', '24_PSP и_6_API'],
    // An abbreviation is a word of its own: gluing it on makes a piece too long for a column.
    ['ЦБ не ограничивает, а ИИ в деле', 'ЦБ не_ограничивает, а_ИИ в_деле'],
  ])
    assert.equal(shown(text), set);
  // Words of three letters and more and Latin text are left to wrap.
  for (const text of ['для мерчанта без юрлица', 'PSP or a bank in Brazil'])
    assert.equal(bound(text), text);
});

test('a file or a search box gets ordinary spaces back, and amounts keep their digit groups', () => {
  for (const text of ['И в 2025 году тоже', 'Pix — для 3 провайдеров, там же'])
    assert.equal(plain(bound(text)), text);
  assert.equal(plain('10\u00a0000,00 за 6\u00a0декабря'), '10\u00a0000,00 за 6 декабря');
  assert.equal(plain(longDate('2026-12-06', 'ru')), '6 декабря 2026');
});
