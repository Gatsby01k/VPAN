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
  start: number;
  end: number;
  line: number;
  sag: number;
  tall: boolean;
};

// A wide stage runs left to right and sags downwards; a tall (phone) one runs down and sags left.
export const frames: Record<'wide' | 'tall', Frame> = {
  wide: { width: 1200, height: 236, start: 64, end: 1136, line: 106, sag: 0.46, tall: false },
  tall: { width: 360, height: 540, start: 34, end: 506, line: 118, sag: -0.4, tall: true },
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
    // Slack thread hangs between two eyelets; the longer the span, the deeper it hangs.
    const dip = frame.sag * slack * gap;
    const steps = Math.ceil(gap / 9);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      put(from + gap * t, frame.line + 4 * dip * t * (1 - t));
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
