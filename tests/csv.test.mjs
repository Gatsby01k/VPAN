import assert from 'node:assert/strict';
import test from 'node:test';
import { csvText } from '../src/csv.ts';

test('a table becomes a spreadsheet file Excel opens in either language', () => {
  const rows = [
    ['Provider', 'Note'],
    ['A', 'Says "yes", in writing'],
    ['B', 2.5],
  ];
  assert.equal(csvText(rows, 'en'), '\ufeffProvider,Note\r\nA,"Says ""yes"", in writing"\r\nB,2.5');
  // Russian Excel splits on semicolons, so a semicolon inside a cell is quoted instead.
  assert.equal(csvText([['a;b', 'c']], 'ru'), '\ufeff"a;b";c');
});
