import test from 'node:test';
import assert from 'node:assert/strict';
import { change, chartMarks, everyDay, grouped, waitsFor } from '../src/traffic.ts';

test('every day of the period has its column, also a day when nobody came', () => {
  const week = everyDay({
    days: 7,
    since: '2026-12-28',
    daily: [
      { day: '2026-12-28', views: 4 },
      { day: '2027-01-02', views: 9 },
    ],
  });
  assert.deepEqual(
    week.map(({ day, views }) => [day.slice(5), views]),
    [
      ['12-28', 4],
      ['12-29', 0],
      ['12-30', 0],
      ['12-31', 0],
      ['01-01', 0],
      ['01-02', 9],
      ['01-03', 0],
    ],
  );
  const quarter = everyDay({ days: 90, since: '2026-09-27', daily: [] });
  assert.equal(quarter.length, 90);
  assert.equal(quarter.at(-1).day, '2026-12-25');
});

test('the lines behind the columns stand at round whole numbers, above the highest column', () => {
  for (const [most, marks] of [
    [1, [0, 1, 2]],
    [2, [0, 1, 2]],
    [3, [0, 2, 4]],
    [5, [0, 3, 6]],
    [9, [0, 5, 10]],
    [11, [0, 6, 12]],
    [47, [0, 30, 60]],
    [63, [0, 40, 80]],
    [130, [0, 80, 160]],
    [1840, [0, 1000, 2000]],
  ])
    assert.deepEqual(chartMarks(most), marks, String(most));
  for (let most = 1; most < 3000; most++) {
    const [, middle, top] = chartMarks(most);
    assert.ok(
      Number.isInteger(middle) && top >= most && top <= Math.max(2, most * 2),
      String(most),
    );
  }
});

test('the change is a whole percent, and nothing is made of a period with nothing before it', () => {
  assert.equal(change(150, 100), 50);
  assert.equal(change(75, 100), -25);
  assert.equal(change(1003, 1000), 0);
  assert.equal(change(0, 40), -100);
  assert.equal(change(12, 0), null);
  assert.equal(change(12, null), null);
});

test('clicks on one provider from several pages make one line, the largest first', () => {
  const lines = grouped(
    [
      { target: 'Xendit', path: '/markets/indonesia', clicks: 4 },
      { target: 'ClicPay', path: '/markets/mozambique', clicks: 5 },
      { target: 'Xendit', path: '/markets/philippines', clicks: 3 },
    ],
    ({ target }) => target,
    ({ clicks }) => clicks,
  );
  assert.deepEqual(
    lines.map(({ name, count, rows }) => [name, count, rows.length]),
    [
      ['Xendit', 7, 2],
      ['ClicPay', 5, 1],
    ],
  );
});

test('a guide waits only for its own sources, whether they failed or were never read', () => {
  const sources = [
    { id: 'npci', status: 'unavailable' },
    { id: 'spei', status: 'ok' },
    { id: 'daraja', status: 'pending' },
  ];
  const waits = (...sourceIds) => waitsFor({ sourceIds }, sources).map(({ id }) => id);
  assert.deepEqual(waits('npci'), ['npci']);
  assert.deepEqual(waits('spei'), []);
  assert.deepEqual(waits('spei', 'daraja'), ['daraja']);
});
