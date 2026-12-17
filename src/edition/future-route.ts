/* The money route from a player to an operator, drawn as a thread through the hands it passes.
   Each era of payments drops some of those hands and pulls the thread tighter. */

// Every hand any era uses, in the order money meets them, so one era can turn into the next.
export const hands = [
  'agent',
  'issuer',
  'scheme',
  'cardFx',
  'acquirer',
  'gateway',
  'rail',
  'psp',
  'fx',
  'correspondent',
  'bridge',
] as const;
export type Hand = (typeof hands)[number];

export const eras: { hands: readonly Hand[]; slack: number }[] = [
  { hands: ['issuer', 'scheme', 'cardFx', 'acquirer', 'gateway'], slack: 1 },
  { hands: ['rail', 'psp', 'fx', 'correspondent'], slack: 0.62 },
  { hands: ['rail', 'psp', 'bridge'], slack: 0.32 },
  { hands: ['agent', 'rail'], slack: 0.05 },
];

export type Frame = {
  width: number;
  height: number;
  /** Where the cord leaves the player's medallion and enters the operator's, along the route. */
  start: number;
  end: number;
  /** The medallions' centres, along the route. */
  player: number;
  operator: number;
  /** The route's resting line across the stage, and how far a slack cord hangs from it. */
  line: number;
  sag: number;
  tall: boolean;
  medallion: number;
  eyelet: number;
  rope: number;
  chip: number;
};

// A wide stage runs left to right and sags downwards; a tall (phone) one runs down and sags left.
// Sizes are in the stage's own units; the cord's ends hide under the two medallions.
export const frames: Record<'wide' | 'tall', Frame> = {
  wide: {
    width: 1200,
    height: 310,
    start: 160,
    end: 1040,
    player: 104,
    operator: 1096,
    line: 150,
    sag: 0.36,
    tall: false,
    medallion: 80,
    eyelet: 34,
    rope: 22,
    chip: 17,
  },
  tall: {
    width: 360,
    height: 660,
    start: 110,
    end: 550,
    player: 70,
    operator: 590,
    line: 116,
    sag: -0.33,
    tall: true,
    medallion: 56,
    eyelet: 25,
    rope: 15,
    chip: 12.5,
  },
};

export const presenceOf = (era: number) =>
  hands.map((hand) => (eras[era].hands.includes(hand) ? 1 : 0));

export type Route = ReturnType<typeof weave>;

/** The thread's points, its length so far at each point, and where each hand sits along it. */
export function weave(presence: readonly number[], slack: number, frame: Frame) {
  const total = presence.reduce((sum, p) => sum + p, 0) + 1;
  const span = frame.end - frame.start;
  // A hand that is absent sits on the one before it, so it adds nothing to the thread.
  let filled = 0;
  const along = presence.map((p) => {
    filled += p;
    return frame.start + (span * filled) / total;
  });
  const stops = [frame.start, ...along, frame.end];
  const points: number[] = [];
  const lengths: number[] = [];
  const marks: number[] = [];
  let length = 0;
  const put = (u: number, v: number) => {
    const x = frame.tall ? v : u;
    const y = frame.tall ? u : v;
    if (points.length)
      length += Math.hypot(x - points[points.length - 2], y - points[points.length - 1]);
    points.push(x, y);
    lengths.push(length);
  };
  put(stops[0], frame.line);
  for (let k = 1; k < stops.length; k++) {
    const from = stops[k - 1];
    const gap = stops[k] - from;
    // Slack cord hangs between two eyelets; the longer the span, the deeper it hangs. It leaves
    // each eyelet level and rounds out at the bottom, so the braid never folds on itself.
    const dip = frame.sag * slack * gap;
    const steps = Math.ceil(gap / 4);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      put(from + gap * t, frame.line + dip * (4 * t * (1 - t)) ** 1.5);
    }
    if (k <= presence.length) marks.push(length);
  }
  return { points, lengths, length, along, marks };
}

export function pathOf(points: readonly number[]) {
  let d = '';
  for (let i = 0; i < points.length; i += 2)
    d += (i ? 'L' : 'M') + points[i].toFixed(1) + ' ' + points[i + 1].toFixed(1);
  return d;
}

/** The point a given length along the thread. */
export function pointAt(route: Route, distance: number) {
  const { points, lengths } = route;
  let high = lengths.length - 1;
  if (distance <= 0 || high < 1) return { x: points[0], y: points[1] };
  if (distance >= lengths[high]) return { x: points[2 * high], y: points[2 * high + 1] };
  let low = 0;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (lengths[middle] < distance) low = middle;
    else high = middle;
  }
  const t = (distance - lengths[low]) / (lengths[high] - lengths[low] || 1);
  return {
    x: points[2 * low] + (points[2 * high] - points[2 * low]) * t,
    y: points[2 * low + 1] + (points[2 * high + 1] - points[2 * low + 1]) * t,
  };
}

/** The point and direction a given length along the thread. */
export function poseAt(route: Route, distance: number) {
  const { points, lengths } = route;
  const last = lengths.length - 1;
  const at = Math.min(Math.max(distance, 0), lengths[last]);
  let low = 0;
  let high = last;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (lengths[middle] < at) low = middle;
    else high = middle;
  }
  const dx = points[2 * high] - points[2 * low];
  const dy = points[2 * high + 1] - points[2 * low + 1];
  const t = (at - lengths[low]) / (lengths[high] - lengths[low] || 1);
  return {
    x: points[2 * low] + dx * t,
    y: points[2 * low + 1] + dy * t,
    angle: Math.atan2(dy, dx),
  };
}
