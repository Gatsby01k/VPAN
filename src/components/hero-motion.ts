import { clamp, stepSpring, type Point, type Spring } from './thread-physics.ts';

export const plate = { width: 1586, height: 992 };
export const turn = Math.PI * 2;
const tilt = 0.671;
const cos = Math.cos(tilt),
  sin = Math.sin(tilt);

// Local axes of the brass wheel. Its minor axis is foreshortened, while
// height above the track projects towards the upper right of the picture.
export function project(angle: number, radius: number, height = 0) {
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius * 0.446 - height * 0.895;
  return { x: cos * x - sin * y, y: sin * x + cos * y };
}

// Undo the projection for direct manipulation, omitting the axle where
// tiny pointer movements would otherwise produce near half-turns.
export function bearing(x: number, y: number) {
  const u = cos * x + sin * y;
  const v = (cos * y - sin * x) / 0.446;
  return Math.hypot(u, v) < 45 ? null : Math.atan2(v, u);
}

export function rotationDelta(start: number, end: number) {
  return Math.atan2(Math.sin(end - start), Math.cos(end - start));
}

export function pearl(angle: number, rolling: number) {
  // The inner gold rail is 207 units from the axle. The contact point
  // stays on the enamel even after the ball loses speed.
  const radius = 226 + 23 * clamp(rolling);
  const contact = project(angle, radius);
  const position = project(angle, radius, 34);
  return {
    x: 903 + position.x,
    y: 717 + position.y,
    contactX: 903 + contact.x,
    contactY: 717 + contact.y,
    scale: 0.93 + 0.075 * Math.sin(angle),
    behind: Math.sin(angle) < 0,
  };
}

export function blink(t: number) {
  if (t <= 0 || t >= 0.185) return 0;
  const phase = t < 0.07 ? t / 0.07 : (0.185 - t) / 0.115;
  return phase * phase * (3 - 2 * phase);
}

const axis = (value = 0): Spring => ({ value, velocity: 0 });

export function createHeroMotion() {
  const eyes = { x: axis(0.78), y: axis(-0.25) };
  const head = { x: axis(), y: axis() };
  const hand = axis();
  const rotor = axis();
  const ball = axis(0.31);
  const rolling = axis();
  let axleOffset = 0;
  let beadOffset = 0;
  let pointer: Point | null = null;
  let scroll = 0;

  return {
    eyes,
    head,
    hand,
    rotor,
    ball,
    rolling,
    look(point: Point | null, progress: number) {
      pointer = point;
      scroll = clamp(progress);
    },
    spin(initial = false) {
      // Don't queue an unbounded spin when a user repeatedly taps.
      if (Math.abs(beadOffset - 10.8 * scroll - ball.value) > 3.5) return;
      axleOffset += initial ? Math.PI / 2 : Math.PI;
      beadOffset -= turn;
    },
    twist(delta: number) {
      axleOffset += delta;
      beadOffset -= delta * 0.72;
    },
    advance(dt: number, held = false) {
      const dx = pointer ? pointer.x - 490 : 0;
      const dy = pointer ? pointer.y - 148 : 0;
      const distance = Math.hypot(dx, dy, 140);
      const x = pointer ? dx / distance : 0.78;
      const y = pointer ? dy / distance : -0.25 + 1.1 * scroll;
      const pan = pointer ? clamp((pointer.x - 805) / 760, -1, 1) : 0;
      const lift = pointer ? clamp((pointer.y - 440) / 510, -1, 1) : 0;
      const steer = 1.07 * pan + 0.37 * lift;
      let moving = false;
      function follow(s: Spring, target: number, rate: number) {
        stepSpring(s, target, dt, rate);
        if (Math.abs(s.value - target) < 0.00015 && Math.abs(s.velocity) < 0.001) {
          s.value = target;
          s.velocity = 0;
        } else moving = true;
      }
      // Eyes lead the neck. The pearl takes longer to settle than the axle.
      follow(eyes.x, x, 27);
      follow(eyes.y, y, 27);
      follow(head.x, pointer ? x * 0.66 + pan * 0.34 : 0, 10);
      follow(head.y, pointer ? y : Math.min(1, scroll * 3), 11);
      follow(rotor, axleOffset + 6.8 * scroll + steer, held ? 26 : 9);
      follow(ball, 0.31 + beadOffset - 10.8 * scroll - 1.8 * steer, 6.8);
      follow(rolling, clamp(Math.abs(ball.velocity) / 3.6), 10);
      follow(hand, clamp(Math.abs(rotor.velocity) * 0.22 + 0.19 * lift + 0.25 * scroll), 13);
      return moving;
    },
  };
}

export type HeroMotion = ReturnType<typeof createHeroMotion>;
