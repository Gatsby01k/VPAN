import { clamp, stepSpring, type Point, type Spring } from './thread-physics.ts';

export const plate = { width: 1586, height: 992 };
export const turn = Math.PI * 2;
export const chipHome = { x: 1010, y: 456 };
const flight = 0.72;
const rebound = 0.2;
const reveal = flight + 1.04;
const finish = reveal + 0.56;
const tilt = 0.671;
const cos = Math.cos(tilt),
  sin = Math.sin(tilt);
// The rotor's plane as a canvas transform: wheel units in, plate units out.
export const plane = [cos, sin, -sin * 0.446, cos * 0.446] as const;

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

// A full flip, then a much smaller hop on impact. At the apex the reverse
// faces the viewer. Both ends of the flight share the same point on the paper.
function chipPose(time: number, hover: number) {
  const t = clamp(time / flight);
  const arc = 4 * t * (1 - t);
  const hop = clamp((time - flight) / rebound);
  const bounce = 4 * hop * (1 - hop);
  const lift = hover * (1 - arc);
  return {
    x: chipHome.x - 96 * arc,
    y: chipHome.y - 214 * arc - 16 * bounce - 11 * lift,
    tilt: turn * t + (0.64 - 0.27 * lift) * (1 - arc) + 0.23 * bounce,
    rotation: -0.39 + 0.26 * lift + 0.68 * arc - 0.14 * bounce,
    scale: 1 + 0.13 * arc + 0.05 * lift,
    shine: lift + arc,
  };
}

const axis = (value = 0): Spring => ({ value, velocity: 0 });

export function createHeroMotion() {
  const eyes = { x: axis(0.78), y: axis(-0.25) };
  const head = { x: axis(), y: axis() };
  const hand = axis();
  const rotor = axis();
  const ball = axis(0.31);
  const rolling = axis();
  const hover = axis();
  let tossTime = finish;
  let chip = chipPose(tossTime, 0);
  let axleOffset = 0;
  let beadOffset = 0;
  let pointer: Point | null = null;
  let scroll = 0;
  let steering = 0;
  // While a pick is shown the pearl sits in its pocket and turns with the rotor.
  const glow = axis();
  let marked = -1;
  let showing = false;
  let lock: number | null = null;
  const release = () => {
    if (lock === null) return;
    beadOffset = ball.value - 0.31 + 10.8 * scroll + 1.8 * steering;
    lock = null;
  };
  const unmark = () => {
    showing = false;
    release();
  };

  return {
    eyes,
    head,
    hand,
    rotor,
    ball,
    rolling,
    glow,
    get marked() {
      return marked;
    },
    get showing() {
      return showing;
    },
    /** The pocket under the pearl, counting from the rotor's first pocket. */
    pocketAt(count: number, offset: number) {
      const step = turn / count;
      const index = Math.floor((ball.value - rotor.value - offset) / step);
      return ((index % count) + count) % count;
    },
    mark(index: number, count: number, offset: number) {
      const step = turn / count;
      const centre = offset + (index + 0.5) * step;
      const relative = ball.value - rotor.value;
      lock = centre + turn * Math.round((relative - centre) / turn);
      marked = index;
      showing = true;
    },
    unmark,
    get chip() {
      return chip;
    },
    get wink() {
      return blink((tossTime - reveal) * 0.68);
    },
    get glintProgress() {
      return clamp((tossTime - reveal) / (finish - reveal));
    },
    toss() {
      if (tossTime < finish) return;
      tossTime = 0;
    },
    look(point: Point | null, progress: number) {
      pointer = point;
      scroll = clamp(progress);
    },
    spin(initial = false) {
      unmark();
      // Don't queue an unbounded spin when a user repeatedly taps.
      if (Math.abs(beadOffset - 10.8 * scroll - ball.value) > 3.5) return;
      axleOffset += initial ? Math.PI / 2 : Math.PI;
      // A reader's spin travels an extra, random distance, so any pocket can come up.
      beadOffset -= turn + (initial ? 0 : Math.random() * turn);
    },
    twist(delta: number) {
      unmark();
      axleOffset += delta;
      beadOffset -= delta * 0.72;
    },
    advance(dt: number, held = false) {
      const previous = tossTime;
      tossTime = Math.min(finish, previous + dt);
      let moving = previous < finish;
      function follow(s: Spring, target: number, rate: number, seconds = dt) {
        stepSpring(s, target, seconds, rate);
        if (Math.abs(s.value - target) < 0.00015 && Math.abs(s.velocity) < 0.001) {
          s.value = target;
          s.velocity = 0;
        } else moving = true;
      }

      const previousHover = hover.value;
      const near = pointer && Math.hypot(pointer.x - chipHome.x, pointer.y - chipHome.y) < 76;
      follow(hover, near ? 1 : 0, 18);
      if (previous < flight + rebound || previousHover !== hover.value) {
        chip = chipPose(tossTime, hover.value);
      }
      const aim = tossTime < flight ? chip : tossTime < reveal ? { x: 903, y: 717 } : pointer;
      const dx = aim ? aim.x - 490 : 0;
      const dy = aim ? aim.y - 148 : 0;
      const distance = Math.hypot(dx, dy, 140);
      const x = aim ? dx / distance : 0.78;
      const y = aim ? dy / distance : -0.25 + 1.1 * scroll;
      const pan = pointer ? clamp((pointer.x - 805) / 760, -1, 1) : 0;
      const lift = pointer ? clamp((pointer.y - 440) / 510, -1, 1) : 0;
      const steer = 1.07 * pan + 0.37 * lift;
      steering = steer;
      // Eyes lead the neck. The pearl takes longer to settle than the axle.
      follow(eyes.x, x, 27);
      follow(eyes.y, y, 27);
      follow(head.x, aim ? x * 0.66 + pan * 0.34 : 0, 10);
      follow(head.y, aim ? y : Math.min(1, scroll * 3), 11);
      function spinFor(seconds: number) {
        follow(rotor, axleOffset + 6.8 * scroll + steer, held ? 26 : 9, seconds);
        follow(
          ball,
          lock === null ? 0.31 + beadOffset - 10.8 * scroll - 1.8 * steer : rotor.value + lock,
          lock === null ? 6.8 : 9,
          seconds,
        );
      }
      // Split the frame at impact so the launch is independent of refresh rate.
      // A hand already gripping the wheel takes priority over the toss.
      if (previous < flight && tossTime >= flight && !held) {
        spinFor(flight - previous);
        unmark();
        axleOffset += turn + 0.44;
        beadOffset -= 2 * turn + 0.91;
        spinFor(tossTime - flight);
      } else spinFor(dt);
      follow(rolling, clamp(Math.abs(ball.velocity) / 3.6), 10);
      follow(glow, showing ? 1 : 0, 6);
      follow(hand, clamp(Math.abs(rotor.velocity) * 0.22 + 0.19 * lift + 0.25 * scroll), 13);
      return moving;
    },
  };
}

export type HeroMotion = ReturnType<typeof createHeroMotion>;
