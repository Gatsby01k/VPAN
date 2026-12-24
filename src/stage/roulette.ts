import { between, clamp, damp, easeInOut, mix, smooth, tau } from './math.ts';

/* How the wheel turns and where the pearl runs. A spin is planned from its end: the pocket is
   drawn first, then the pearl's whole run is laid out so that it comes to rest there. The run
   looks the same at any frame rate, and it can never miss. */

export const pockets = 16;
const step = tau / pockets;
/** Where the pearl runs before it falls, and where it lies. */
const rim = 0.652;
const rest = 0.6;
const bed = -0.018;
/** Seconds: the whole spin, and the moment the pearl leaves the rim. */
const spinTime = 4.6;
const falls = 0.66;

const wrap = (angle: number) => ((angle % tau) + tau) % tau;
/** The shortest way round from one angle to another. */
export const shortWay = (from: number, to: number) => {
  const d = wrap(to - from);
  return d > Math.PI ? d - tau : d;
};

export type Pearl = { angle: number; radius: number; height: number };

export function createRoulette(first = 2, turned = 0.35) {
  let turn = turned;
  let speed = 0;
  let pocket = first;
  let glow = 0;
  let clock = spinTime;
  // One spin: where the rotor and the pearl start, and how far each one travels.
  let run = { turn, travel: 0, lead: 0 };

  const place = (index: number, at = turn) => index * step - at;
  /** The pearl against its pocket, `t` from 0 to 1 through the spin. */
  const pearlAt = (t: number, at: number): Pearl => {
    const settled = place(pocket, at);
    if (t >= 1) return { angle: settled, radius: rest, height: bed };
    const left = (1 - t) ** 2.1;
    // After the fall it still jumps over three pockets, each time a smaller jump.
    const fall = between(falls, 1, t);
    const hops = fall > 0 ? (1 - smooth(fall)) * step * 1.6 : 0;
    const beat = fall * 3.4;
    const hop = fall > 0 && fall < 1 ? Math.abs(Math.sin(beat * Math.PI)) * (1 - fall) ** 1.6 : 0;
    return {
      angle: settled + run.lead * left + hops * 0.4,
      radius: mix(rim, rest, smooth(between(0, 0.42, fall))) - hop * 0.03,
      height: mix(0.012, bed, smooth(between(0, 0.3, fall))) + hop * 0.12,
    };
  };

  return {
    get turn() {
      return turn;
    },
    set turn(angle: number) {
      turn = angle;
    },
    get pocket() {
      return pocket;
    },
    set pocket(index: number) {
      pocket = index;
    },
    get spinning() {
      return clock < spinTime;
    },
    get speed() {
      return speed;
    },
    /** The light in the chosen pocket: its angle on the rotor and its strength. */
    get glow(): readonly [number, number] {
      return [pocket * step, glow];
    },
    get pearl(): Pearl {
      return pearlAt(clock / spinTime, turn);
    },
    /** Sends the pearl round; it will lie in the pocket `index`. The rotor turns `way` round and
        stops with that pocket at the angle `seen`, where the reader can see it. */
    spin(index: number, way: 1 | -1 = 1, seen = 0.4) {
      const now = pearlAt(clock / spinTime, turn);
      pocket = index;
      const least = tau * 0.9;
      const more = wrap(way * (index * step - seen - turn) - least);
      run = { turn, travel: way * (least + more), lead: 0 };
      // The rotor and the pearl go opposite ways; the lead is what the pearl has to lose.
      run.lead = shortWay(place(pocket), now.angle) + way * tau * 5;
      clock = 0;
      speed = 0;
    },
    /** The hand on the rim. */
    twist(delta: number) {
      if (clock < spinTime) return;
      turn += delta;
    },
    /** Lets go of the wheel at this speed, in radians a second. */
    release(velocity: number) {
      if (clock >= spinTime) speed = clamp(velocity, -14, 14);
    },
    /** Moves everything on; answers whether anything still moves. */
    advance(dt: number) {
      let moving = false;
      if (clock < spinTime) {
        clock = Math.min(spinTime, clock + dt);
        const t = clock / spinTime;
        turn = run.turn + run.travel * (1 - (1 - t) ** 2.4);
        moving = true;
      } else if (Math.abs(speed) > 0.002) {
        turn += speed * dt;
        speed *= Math.exp(-1.5 * dt);
        moving = true;
      }
      const lit = clock >= spinTime * 0.93 ? 1 : 0;
      glow = damp(glow, lit, 5, dt);
      return moving || Math.abs(glow - lit) > 0.004;
    },
  };
}
export type Roulette = ReturnType<typeof createRoulette>;

/** Scroll turns the dial like a ratchet: it rests in every pocket and hurries between them. */
const ratchet = (value: number, hold = 0.25) => {
  const whole = Math.floor(value);
  return whole + easeInOut(between(hold, 1 - hold, value - whole));
};
