import test from 'node:test';
import assert from 'node:assert/strict';
import { coverSheets } from '../src/stage/tear.ts';
import { coverAt } from '../src/stage/timing.ts';

const [width, rest, longer] = [1440, 900, 187];

test('a long receipt makes the paper longer at its foot and leaves the tear above alone', () => {
  const [{ edge: before }] = coverSheets(width, rest, false);
  const [{ edge: after }] = coverSheets(width, rest + longer, false, rest);
  const above = before.filter(([, y]) => y < 0.7 * rest);
  assert.ok(above.length > 25);
  assert.deepEqual(after.slice(0, above.length), above);
  const [x, y] = before.at(-1);
  assert.deepEqual(after.at(-1), [x, y + longer]);
  // The new part goes on down from the tear to the corner: no loops, no steps to the side.
  const way = after.filter(([, at]) => at > 0.7 * rest && at < 0.92 * rest + longer);
  assert.ok(way.every(([, at], i) => !i || at > way[i - 1][1]));
  assert.ok(way.every(([at], i) => !i || Math.abs(at - way[i - 1][0]) < 9));
});

test('without a receipt the cover is drawn as before', () => {
  assert.deepEqual(coverSheets(width, rest, false, rest), coverSheets(width, rest, false));
  assert.deepEqual(coverSheets(390, 1200, true, 1000), coverSheets(390, 1200, true));
  for (const top of [120, 0, -300, -900, -1500])
    assert.deepEqual(coverAt({ top, height: rest }), {
      late: 0,
      leaving: Math.min(1, Math.max(0, 1 - (top + rest) / rest)),
    });
});

test('the drawing keeps its place, waits for the new foot and then leaves under it', () => {
  const height = rest + longer;
  for (const from of [0, 140]) {
    // Sending the message moves nothing, and neither does scrolling back up.
    for (const scrolled of [0, from / 2, from])
      assert.equal(coverAt({ top: -scrolled, height }, rest, from).late, 0);
    // The drawing stands still in the window while the paper goes by.
    for (const further of [1, 90, longer])
      assert.equal(coverAt({ top: -from - further, height }, rest, from).late, further);
    // From there on everything stands to the foot of the paper as it does without a receipt.
    for (const further of [longer, 400, 700, 2000]) {
      const { late, leaving } = coverAt({ top: -from - further, height }, rest, from);
      assert.equal(late, longer);
      assert.equal(leaving, coverAt({ top: -from - further + longer, height: rest }).leaving);
    }
  }
});

test('the wheel never sets off before the words on the longer paper have passed it', () => {
  const height = rest + longer;
  for (let scrolled = 0; scrolled <= height; scrolled += 10) {
    const { leaving } = coverAt({ top: -scrolled, height }, rest, 60);
    const usual = coverAt({ top: Math.min(0, longer - scrolled), height: rest }).leaving;
    assert.ok(Math.abs(leaving - usual) < 1e-9);
  }
});
