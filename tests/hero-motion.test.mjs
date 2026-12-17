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
import { housePocket, pocketCodes, pocketOffset } from '../src/components/wheel-pockets.ts';
import taxonomy from '../shared/taxonomy.json' with { type: 'json' };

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
  const random = Math.random;
  Math.random = () => 0.5;
  try {
    for (let i = 0; i < 20; i++) scene.spin();
  } finally {
    Math.random = random;
  }
  assert.equal(step(scene, 3), false);
  assert.equal(scene.rotor.value, Math.PI);
  // One reader's spin: a full turn plus a random part of another, never a second spin.
  assert.equal(scene.ball.value, 0.31 - 1.5 * turn);
  assert.equal(scene.hand.velocity, 0);
});

test('the wheel has a pocket for every market and the house, and a spin can land in any of them', () => {
  const codes = taxonomy.countries.map((country) => country.code);
  assert.deepEqual([...pocketCodes].sort(), [housePocket, ...codes].sort());
  const random = Math.random;
  const seen = new Set();
  try {
    for (let i = 0; i < 64; i++) {
      Math.random = () => (i + 0.5) / 64;
      const scene = createHeroMotion();
      scene.spin();
      step(scene, 3);
      seen.add(scene.pocketAt(pocketCodes.length, pocketOffset));
    }
  } finally {
    Math.random = random;
  }
  assert.equal(seen.size, pocketCodes.length);
});

test('a marked pearl sits in the centre of its pocket, rides the rotor and leaves without a jump', () => {
  const scene = createHeroMotion();
  const count = pocketCodes.length;
  const width = turn / count;
  scene.spin();
  step(scene, 3);
  const pocket = scene.pocketAt(count, pocketOffset);
  scene.mark(pocket, count, pocketOffset);
  assert.equal(step(scene, 3), false);
  const inside = scene.ball.value - scene.rotor.value - pocketOffset - pocket * width;
  assert.ok(Math.abs((((inside % turn) + turn) % turn) - width / 2) < 1e-6);
  assert.equal(scene.glow.value, 1);
  // Scrolling turns the rotor; the pearl stays in the same pocket.
  scene.look(null, 0.4);
  step(scene, 3);
  assert.equal(scene.pocketAt(count, pocketOffset), pocket);
  const resting = scene.ball.value;
  scene.unmark();
  step(scene, 1 / 60);
  assert.ok(Math.abs(scene.ball.value - resting) < 0.01);
  assert.equal(step(scene, 3), false);
  assert.equal(scene.glow.value, 0);
  assert.equal(scene.showing, false);
});

test('the chip lifts on hover, shows its reverse at the apex and returns to the paper', () => {
  const scene = createHeroMotion();
  const home = scene.chip;
  scene.look(home, 0);
  assert.equal(step(scene, 2.5), false);
  assert.ok(scene.chip.y < home.y && scene.chip.scale > home.scale);
  scene.look(null, 0);
  assert.equal(step(scene, 2.5), false);
  assert.deepEqual(scene.chip, home);
  scene.toss();
  step(scene, 0.36, 100);
  assert.ok(scene.chip.y < home.y - 200);
  assert.ok(Math.cos(scene.chip.tilt) < -0.99);
  assert.equal(scene.rotor.value, 0);
  step(scene, 0.45, 100);
  assert.ok(scene.chip.y < home.y);
  assert.ok(scene.rotor.velocity > 0 && scene.ball.velocity < 0);
  step(scene, 0.25, 100);
  assert.deepEqual(scene.chip, home);
});

test('one impact launches a single spin at 30, 60 and 120 Hz, followed by a wink and a flash', () => {
  const frames = [30, 60, 120].map((hz) => {
    const scene = createHeroMotion();
    scene.toss();
    step(scene, 0.6, hz);
    scene.toss();
    step(scene, 0.3, hz);
    const result = [scene.rotor.value, scene.ball.value];
    assert.ok(result[0] > 1 && result[1] < -2);
    assert.equal(scene.glintProgress, 0);
    step(scene, 1, hz);
    assert.ok(scene.wink > 0.8);
    assert.ok(scene.glintProgress > 0 && scene.glintProgress < 1);
    assert.equal(step(scene, 2, hz), false);
    assert.equal(scene.wink, 0);
    assert.equal(scene.glintProgress, 1);
    assert.ok(scene.rotor.value > turn && scene.rotor.value < 1.5 * turn);
    assert.ok(scene.ball.value < -2 * turn);
    return result;
  });
  for (const [rotor, ball] of frames) {
    assert.ok(Math.abs(rotor - frames[0][0]) < 1e-6);
    assert.ok(Math.abs(ball - frames[0][1]) < 1e-6);
  }
});

test('the chip cannot pull a held wheel away from the pointer', () => {
  const scene = createHeroMotion();
  scene.toss();
  for (let i = 0; i < 60; i++) scene.advance(1 / 60, true);
  assert.equal(step(scene, 3), false);
  assert.equal(scene.rotor.value, 0);
  assert.equal(scene.ball.value, createHeroMotion().ball.value);
  scene.toss();
  step(scene, 1);
  assert.ok(scene.rotor.velocity > 0);
});
