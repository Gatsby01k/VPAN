import { thread, type Cords } from './cord.ts';
import { lids, type Anatomy, type Figures } from './figure.ts';
import { createTexture, type Gl } from './gl.ts';
import { loadPicture } from './picture.ts';
import type { View } from './materials.ts';
import { clamp, damp, mix, ramp, type Vec3 } from './math.ts';
import type { Box, Shot } from './stage.ts';

/* The strip: five drawings hang along one cord, and the camera walks past them. The page lays the
   strip out and says where each drawing stands; here they are drawn again with living eyes, and
   the cord is led behind them, so the painted cord and the live one are the same thread. */

/* Places on the drawings, in thousandths of their side. */
const portraits: Record<number, Anatomy> = {
  1: {
    size: [1000, 1000],
    head: { pivot: [510, 460], centre: [590, 240], reach: [260, 235] },
    eyes: [
      [528, 303, 37, 40],
      [634, 374, 34, 36],
    ],
    lean: 0.59,
    chest: [440, 560, 170],
  },
  2: {
    size: [1000, 1000],
    eyes: [
      [437, 398, 38, 36],
      [598, 452, 43, 50],
    ],
    lean: 0.3,
    chest: [350, 640, 190],
  },
  3: {
    size: [1000, 1000],
    head: { pivot: [500, 500], centre: [545, 255], reach: [260, 245] },
    eyes: [
      [472, 372, 36, 36],
      [583, 418, 33, 31],
    ],
    lean: 0.39,
    chest: [480, 640, 170],
  },
  5: { size: [1000, 1000] },
};
/** Where the cord goes behind each drawing, and where it comes out. */
const joints = {
  1: { from: [0.1, 0.66], to: [0.78, 0.622], away: [0.945, 0.545] },
  2: { from: [0.06, 0.7], to: [0.82, 0.69], away: null },
  3: { from: [0.13, 0.68], to: [0.84, 0.72], away: null },
} as const;
/* The two arms lie side by side on one sheet: 1120 by 700 units, the grips at the cord's height. */
const sheet = {
  width: 1120,
  height: 700,
  arm: 560,
  grip: [397, 393],
  left: 0,
  right: 560,
} as const;
const reach = { left: 397, right: 560 - 69 } as const;

export type StripShot = {
  /** The heading, and the four portraits by the number of their station. */
  head: Box;
  pictures: Record<1 | 2 | 3 | 5, Box>;
  /** The panel where the two hands meet. */
  meeting: Box;
  /** The whole strip's frame: it stands in the window, then leaves with the page. */
  top: number;
};

/** Which drawings come as light copies: the arms fill the window, the portraits a part of it. */
export type StripCopies = { arms: boolean; portraits: boolean };

export async function createStrip(gl: Gl, figures: Figures, cords: Cords, light: StripCopies) {
  const numbers = [1, 2, 3, 5] as const;
  const load = (name: string, copy: boolean) =>
    loadPicture(`/assets/film/${name}${copy ? '-s' : ''}.webp`);
  const [arms, ...drawings] = await Promise.all([
    load('arms', light.arms),
    ...numbers.map((n) => load(`station-${n}`, light.portraits)),
  ]);
  const hands = { texture: createTexture(gl, arms), anatomy: { size: [560, 700] } as Anatomy };
  const pictures = new Map(
    numbers.map((n, i) => [n, { texture: createTexture(gl, drawings[i]), anatomy: portraits[n] }]),
  );
  const gaze = { x: 0, y: 0 };
  const string = { pluck: 0, side: 0, taut: 0, pulse: -1 };
  let blinkAt = 1.6;

  return {
    draw(view: View, shot: Shot, strip: StripShot) {
      const { width: W, height: H, time, dt, hand, tall } = shot;
      const at = (x: number, y: number, z = 0): Vec3 => [x - W / 2, H / 2 - y, z];
      const { meeting } = strip;
      const radius = tall ? Math.max(4.4, W * 0.0125) : Math.min(W * 0.0062, H * 0.0105);

      // How far the hands have come in, and with them how tight the cord is.
      const away = Math.abs(meeting.left + meeting.width / 2 - W / 2) / W;
      const grip = 1 - ramp(0.1, 0.4, away);
      const scale = tall ? Math.min(W / 1120, H / 1500) : Math.min(W / 1560, H / 860);
      const line = strip.top + H * 0.5;
      const hidden = (1 - grip) * 1.06;
      const pull = Math.sin(time * 1.7) * 2 * grip * scale;
      // The sleeves go on past the window's sides, so the word has room between the fists.
      const past = (tall ? 40 : 56) * scale;
      const left = -reach.left * hidden * scale - pull - past;
      const right = W + reach.right * hidden * scale + pull + past;
      const [gripLeft, gripRight] = [left + reach.left * scale, right - reach.right * scale];

      // The cord hums when the hand crosses it.
      string.taut = damp(string.taut, grip, 9, dt);
      if (hand) {
        const side = Math.sign(hand[1] - line);
        if (string.side && side !== string.side && string.taut > 0.7) string.pluck = 1;
        string.side = side;
      }
      if (string.taut > 0.96 && string.pulse < 0) string.pulse = 0;
      if (string.taut < 0.5) string.pulse = -1;
      if (string.pulse >= 0) string.pulse += dt;
      string.pluck = damp(string.pluck, 0, 2.6, dt);

      const sway = (phase: number) => Math.sin(time * 0.7 + phase) * 3;
      const points: Vec3[] = [];
      const on = (box: Box, [x, y]: readonly [number, number], z = 0) =>
        points.push(at(box.left + box.width * x, box.top + box.height * y, z));
      const { head } = strip;
      const base = head.top + head.height;
      points.push(at(Math.min(-80, head.left - 300), base + H * 0.02));
      points.push(at(head.left - W * 0.02, base + H * 0.045 + sway(0)));
      points.push(at(head.left + head.width * 0.5, base + H * 0.02 + sway(1)));
      points.push(at(head.left + head.width, base + H * 0.05 + sway(2)));
      for (const n of [1, 2, 3] as const) {
        const box = strip.pictures[n];
        const { from, to, away: loose } = joints[n];
        on(box, from);
        on(box, [mix(from[0], to[0], 0.5), Math.max(from[1], to[1]) + 0.02]);
        on(box, to);
        if (loose) on(box, loose);
        const next = n === 3 ? null : strip.pictures[(n + 1) as 2 | 3];
        const end = box.left + box.width;
        if (next)
          points.push(at(mix(end, next.left, 0.5), box.top + box.height * 0.63 + sway(n) * 2));
      }
      // Across the meeting the cord hangs loose until two hands take it.
      const hang = (1 - string.taut) * H * (tall ? 0.075 : 0.16);
      const [x0, x1] = [
        mix(meeting.left + meeting.width * 0.16, gripLeft, string.taut),
        mix(meeting.left + meeting.width * 0.84, gripRight, string.taut),
      ];
      const steps = 8;
      points.push(at(x0 - W * 0.1, line + hang * 0.3));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const belly = Math.sin(t * Math.PI);
        const hum = Math.sin(time * 46) * string.pluck * belly * radius * 1.6;
        points.push(at(mix(x0, x1, t), line + hang * (0.3 + belly) + hum));
      }
      points.push(at(x1 + W * 0.1, line + hang * 0.3));
      const seal = strip.pictures[5];
      on(seal, [0.02, 0.31]);
      on(seal, [0.2, 0.3]);
      on(seal, [0.44, 0.3]);
      cords.shape(3, thread(points));

      // Light runs from hand to hand at the moment the cord is taken.
      const from =
        cords.length(3) * clamp((x0 - points[0][0] - W / 2) / (seal.left - points[0][0] - W / 2));
      const run = clamp(string.pulse / 0.9);
      const pulse: [number, number] =
        run > 0 && run < 1 ? [from + (x1 - x0) * run, Math.sin(run * Math.PI)] : [0, 0];
      cords.draw(view, 3, { radius, pulse });

      // The drawings lie over the cord. They look at the hand and lean a little as they pass.
      const look = hand ?? [W * 0.62, H * 0.4];
      if (time > blinkAt + 0.2) blinkAt = time + 2.6 + ((time * 5.1) % 3.1);
      const blink = lids(time - blinkAt);
      for (const n of numbers) {
        const box = strip.pictures[n];
        const middle = box.left + box.width / 2;
        if (middle < -box.width || middle > W + box.width) continue;
        const face = [box.left + box.width * 0.56, box.top + box.height * 0.36];
        const far = Math.hypot(look[0] - face[0], look[1] - face[1], box.width * 0.35);
        gaze.x = damp(gaze.x, (look[0] - face[0]) / far, 8, dt);
        gaze.y = damp(gaze.y, (look[1] - face[1]) / far, 8, dt);
        const pass = (middle - W / 2) / W;
        figures.draw(
          view,
          pictures.get(n)!,
          {
            at: at(middle + pass * box.width * 0.05, box.top + box.height / 2),
            width: box.width,
            turn: n === 5 ? Math.sin(time * 0.9) * 0.012 - pass * 0.05 : -pass * 0.045,
          },
          {
            look: [gaze.x * 0.9, gaze.y * 0.9],
            nod: clamp((look[0] - middle) / W, -1, 1) * -0.03 + Math.sin(time * 0.8 + n) * 0.006,
            blink,
            breath: Math.sin(time * 1.35 + n),
          },
        );
      }
      if (grip > 0.002) {
        const width = sheet.arm * scale;
        const top = line - sheet.grip[1] * scale;
        const y = top + (sheet.height * scale) / 2;
        const half = [0.5, 1] as const;
        figures.draw(view, hands, {
          at: at(left + width / 2, y, 1),
          width,
          part: [0, 0, ...half],
        });
        figures.draw(view, hands, {
          at: at(right - width / 2, y, 1),
          width,
          part: [0.5, 0, ...half],
        });
      }
    },
  };
}
export type Strip = Awaited<ReturnType<typeof createStrip>>;
