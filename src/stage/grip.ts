import { facing, mix, type Vec3 } from './math.ts';
import { shortWay, type Roulette } from './roulette.ts';

/* The reader's hand on the wheel. It turns the rotor as far as the hand goes round; let go at speed
   or tapped, the wheel is thrown and the pearl runs. */
export type Held = { x: number; y: number; r: number; normal: Vec3 };

export function createGrip(roulette: Roulette) {
  let wheel: Held | null = null;
  let last = { angle: 0, time: 0 };
  let speed = 0;
  let path = 0;

  /** Where the hand is on the wheel's own face, as an angle: the wheel leans, the window is flat. */
  function angleAt(x: number, y: number, { x: cx, y: cy, r, normal }: Held) {
    const m = facing(normal);
    const [dx, dy] = [(x - cx) / r, (cy - y) / r];
    const area = m[0] * m[5] - m[4] * m[1];
    return Math.atan2((m[0] * dy - m[1] * dx) / area, (m[5] * dx - m[4] * dy) / area);
  }

  return {
    /** The stage tells where the wheel stands, or that it is out of reach. */
    place(pose: Held | null) {
      wheel = pose;
    },
    take(x: number, y: number, time: number) {
      if (!wheel || roulette.spinning) return false;
      last = { angle: angleAt(x, y, wheel), time };
      speed = path = 0;
      roulette.release(0);
      return true;
    },
    turn(x: number, y: number, time: number) {
      if (!wheel) return;
      const angle = angleAt(x, y, wheel);
      const step = shortWay(last.angle, angle);
      roulette.twist(step);
      speed = mix(speed, step / Math.max(0.004, (time - last.time) / 1000), 0.4);
      path += Math.abs(step);
      last = { angle, time };
    },
    /** Lets go: answers which way the wheel was thrown, or 0 when it only rolls on. */
    drop(time: number): -1 | 0 | 1 {
      // A hand that stopped before it let go throws nothing.
      if (time - last.time > 90) speed = 0;
      if (path < 0.05) return 1;
      if (Math.abs(speed) > 3) return speed < 0 ? -1 : 1;
      roulette.release(speed);
      return 0;
    },
  };
}
