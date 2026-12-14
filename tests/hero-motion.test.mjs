import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bearing,
  blink,
  createHeroMotion,
  pearl,
  project,
  rotationDelta,
  turn,
} from '../src/components/hero-motion.ts';

function step(scene, seconds, hz = 60) {
  let moving;
  for (let i = 0; i < Math.round(seconds * hz); i++) moving = scene.advance(1 / hz);
  return moving;
}

test('the gaze leads the head, relaxes on exit and the blink closes and reopens', () => {
  const scene = createHeroMotion();
  scene.look({ x: 6, y: 180 }, 0);
  step(scene, 0.1);
  assert.ok(scene.eyes.x.value < scene.head.x.value && scene.head.x.value < 0);
  scene.look(null, 0);
  assert.equal(step(scene, 3), false);
  assert.deepEqual(scene.head.x, { value: 0, velocity: 0 });
  assert.equal(scene.eyes.x.value, createHeroMotion().eyes.x.value);
  assert.deepEqual([-1, 0, 0.07, 0.185, 1].map(blink), [0, 0, 1, 0, 0]);
});

test('the eye, rotor and pearl respond consistently at different refresh rates', () => {
  const frames = [30, 60, 120].map((hz) => {
    const scene = createHeroMotion();
    scene.look({ x: 1400, y: 50 }, 0.3);
    step(scene, 0.2, hz);
    return [scene.eyes.x.value, scene.rotor.value, scene.ball.value];
  });
  for (const row of frames) {
    row.forEach((value, i) => assert.ok(Math.abs(value - frames[0][i]) < 1e-6));
  }
});

test('scroll drives opposite rotations and reversing the scroll returns the plate to rest', () => {
  const scene = createHeroMotion();
  const rest = scene.ball.value;
  scene.look(null, 0.5);
  step(scene, 0.15);
  assert.ok(scene.rotor.velocity > 0 && scene.ball.velocity < 0);
  assert.ok(scene.hand.value > 0 && scene.rolling.value > 0);
  step(scene, 0.9);
  assert.ok(Math.abs(scene.ball.velocity) > Math.abs(scene.rotor.velocity));
  scene.look(null, 0);
  assert.equal(step(scene, 3), false);
  assert.equal(scene.rotor.value, 0);
  assert.equal(scene.ball.value, rest);
  assert.equal(scene.rolling.value, 0);
  assert.equal(scene.hand.value, 0);
});

test('the rolling contact stays between the gold rails, with the pearl above its shadow', () => {
  for (let i = 0; i < 180; i++) {
    const a = (turn * i) / 180;
    const inner = project(a, 207);
    const outer = project(a, 300);
    for (const speed of [0, 0.5, 1]) {
      const ball = pearl(a, speed);
      const radius = Math.hypot(ball.contactX - 903, ball.contactY - 717);
      assert.ok(radius > Math.hypot(inner.x, inner.y) && radius < Math.hypot(outer.x, outer.y));
      assert.ok(ball.x > ball.contactX && ball.y < ball.contactY);
    }
  }
});

test('gripping the foreshortened rim tracks both ways across the angle seam and ignores the axle', () => {
  assert.equal(bearing(0, 0), null);
  for (const sign of [1, -1]) {
    const scene = createHeroMotion();
    let last = 0;
    for (let i = 1; i <= 120; i++) {
      const { x, y } = project((sign * turn * i) / 120, 240);
      const angle = bearing(x, y);
      const delta = rotationDelta(last, angle);
      assert.ok(Math.abs(delta - (sign * turn) / 120) < 1e-8);
      scene.twist(delta);
      scene.advance(1 / 60, true);
      last = angle;
    }
    assert.equal(step(scene, 3), false);
    assert.ok(Math.abs(scene.rotor.value - sign * turn) < 1e-8);
  }
});

test('rapid taps produce one bounded spin and the wrist settles without a permanent animation loop', () => {
  const scene = createHeroMotion();
  for (let i = 0; i < 20; i++) scene.spin();
  assert.equal(step(scene, 3), false);
  assert.equal(scene.rotor.value, Math.PI);
  assert.equal(scene.ball.value, 0.31 - turn);
  assert.equal(scene.hand.velocity, 0);
});
