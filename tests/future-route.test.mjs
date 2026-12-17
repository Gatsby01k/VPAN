import test from 'node:test';
import assert from 'node:assert/strict';
import { eras, frames, hands, pointAt, presenceOf, weave } from '../src/edition/future-route.ts';

test('each era of the money route has fewer hands and a shorter thread, in the order money meets them', () => {
  for (const frame of Object.values(frames)) {
    const routes = eras.map((era, index) => weave(presenceOf(index), era.slack, frame));
    for (let i = 1; i < eras.length; i++) {
      assert.ok(eras[i].hands.length < eras[i - 1].hands.length);
      assert.ok(routes[i].length < routes[i - 1].length);
    }
    for (const era of eras) {
      const order = era.hands.map((hand) => hands.indexOf(hand));
      assert.ok(
        order.every((position, i) => position >= 0 && (i === 0 || position > order[i - 1])),
      );
    }
    // The last era is nearly a straight line from the player to the operator.
    assert.ok(routes.at(-1).length - (frame.end - frame.start) < 6);
  }
});

test('present hands are evenly spaced, absent ones add nothing, and the coin meets each hand at its mark', () => {
  for (const frame of Object.values(frames)) {
    for (const [index, era] of eras.entries()) {
      const presence = presenceOf(index);
      const route = weave(presence, era.slack, frame);
      const gap = (frame.end - frame.start) / (era.hands.length + 1);
      const shown = route.along.filter((_, i) => presence[i]);
      shown.forEach((at, i) => assert.ok(Math.abs(at - (frame.start + gap * (i + 1))) < 1e-9));
      presence.forEach((present, i) => {
        if (!present) return;
        const point = pointAt(route, route.marks[i]);
        const [along, across] = frame.tall ? [point.y, point.x] : [point.x, point.y];
        assert.ok(Math.abs(along - route.along[i]) < 1e-6);
        assert.ok(Math.abs(across - frame.line) < 1e-6);
      });
      const end = pointAt(route, route.length + 50);
      assert.deepEqual(frame.tall ? [end.x, end.y] : [end.y, end.x], [frame.line, frame.end]);
    }
  }
});
