/* Where the black cloth ends and the paper begins. One line does three jobs: the stage hangs the
   frayed edge along it, the cover's headline changes ink where it crosses it, and the page has
   the same split before any script runs. Nothing here touches the DOM. */
export type Spot = readonly [number, number];

/** A sheet of cloth: its torn edge, and the way the cloth lies from it. */
export type Sheet = {
  edge: Spot[];
  /** Points that continue the sheet's outline without a torn edge, before it and after it. */
  lead?: Spot[];
  tail?: Spot[];
  away: Spot;
  /** The paper beyond this edge lies over the picture, this far down. */
  front?: number;
};

/* A wide cover is torn from the top right to the bottom left, behind the wheel, and then along
   its foot. Shares of the cover's width and height. */
const wide: readonly Spot[] = [
  [0.668, -0.14],
  [0.664, -0.02],
  [0.651, 0.09],
  [0.645, 0.18],
  [0.626, 0.28],
  [0.614, 0.37],
  [0.59, 0.46],
  [0.578, 0.55],
  [0.561, 0.64],
  [0.545, 0.72],
  [0.529, 0.8],
  [0.522, 0.87],
  [0.532, 0.93],
  [0.562, 0.962],
  [0.62, 0.976],
  [0.7, 0.972],
  [0.79, 0.982],
  [0.87, 0.975],
  [0.95, 0.984],
  [1.04, 0.976],
  [1.14, 0.982],
];

/* A tall cover is torn the same way from the top right. Its lower half is another sheet of paper
   that lies over the picture, so the boy sits inside the tear and the text stands on a quiet
   ground. Both coordinates are shares of the cover's width: everything above the note is. */
const tall: readonly Spot[] = [
  [0.905, -0.25],
  [0.893, -0.06],
  [0.878, 0.08],
  [0.852, 0.2],
  [0.858, 0.31],
  [0.83, 0.43],
  [0.836, 0.55],
  [0.808, 0.67],
  [0.79, 0.8],
  [0.8, 0.93],
  [0.772, 1.06],
  [0.78, 1.2],
  [0.75, 1.36],
  [0.75, 1.56],
  [0.74, 1.8],
];
const tallFront: readonly Spot[] = [
  [-0.3, 1.392],
  [-0.12, 1.4],
  [0.02, 1.386],
  [0.15, 1.398],
  [0.28, 1.418],
  [0.42, 1.41],
  [0.55, 1.436],
  [0.68, 1.43],
  [0.8, 1.452],
  [0.92, 1.444],
  [1.04, 1.468],
  [1.18, 1.462],
  [1.35, 1.48],
];
/** Under a tall cover's form the cloth begins again, this far from its foot. */
const tallFoot: readonly Spot[] = [
  [-0.3, -0.035],
  [-0.1, -0.02],
  [0.08, -0.034],
  [0.25, -0.022],
  [0.42, -0.036],
  [0.58, -0.024],
  [0.76, -0.038],
  [0.93, -0.026],
  [1.1, -0.036],
  [1.3, -0.03],
];

/** A smooth line through the points, sampled at an even step along the way. */
export function follow(points: readonly Spot[], step: number): Spot[] {
  const dense: Spot[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(points.length - 1, i + 2)];
    for (let j = 0; j < 12; j++) {
      const t = j / 12;
      const at = (k: 0 | 1) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * t +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      dense.push([at(0), at(1)]);
    }
  }
  dense.push(points[points.length - 1]);
  const out: Spot[] = [dense[0]];
  let left = step;
  for (let i = 1; i < dense.length; i++) {
    let [x, y] = dense[i - 1];
    let length = Math.hypot(dense[i][0] - x, dense[i][1] - y);
    while (length >= left && length > 0) {
      const t = left / length;
      x += (dense[i][0] - x) * t;
      y += (dense[i][1] - y) * t;
      out.push([x, y]);
      length = Math.hypot(dense[i][0] - x, dense[i][1] - y);
      left = step;
    }
    left -= length;
  }
  out.push(dense[dense.length - 1]);
  return out;
}

const place = (points: readonly Spot[], sx: number, sy: number, top = 0): Spot[] =>
  points.map(([x, y]) => [x * sx, top + y * sy]);

/** The cloth of a cover this size, in pixels from its top left corner. A cover that has grown since
    it stood `rest` high is longer at its foot only: the tear above keeps its place. */
export function coverSheets(
  width: number,
  height: number,
  isTall: boolean,
  rest = height,
): Sheet[] {
  const step = (isTall ? width * 2.2 : rest) / 44;
  if (isTall)
    return [
      { edge: follow(place(tall, width, width), step), away: [-1, 0] },
      {
        edge: follow(place(tallFront, width, width), step),
        away: [0, -1],
        // It ends well above the foot, where the cloth of the next section begins.
        front: height - width * 1.75,
      },
      { edge: follow(place(tallFoot, width, width, height), step), away: [0, 1] },
    ];
  const line = place(wide, width, rest).map(([x, y]): Spot => [
    x,
    y > rest * 0.9 ? y + height - rest : y,
  ]);
  const edge = follow(line, step);
  const [last] = edge.slice(-1);
  return [
    {
      edge,
      lead: [[-width * 4, edge[0][1]]],
      tail: [[last[0] + 9000, last[1]]],
      away: [-0.7071, 0.7071],
    },
  ];
}

const round = (value: number) => +value.toFixed(2);

/* The headline is printed twice, in cream on the cloth and in ink on the paper, and each copy is
   cut along the tear. Written as shares, so the cut follows the cover at any size. */
export function tearClip(side: 'cloth' | 'paper', isTall: boolean) {
  const unit = isTall ? 'vw' : '%';
  const line = follow(isTall ? tall : wide, isTall ? 0.05 : 0.03).map(
    ([x, y]) => `${round(x * 100)}% ${round(y * 100)}${unit}`,
  );
  // Off the page on the side that keeps its copy.
  const [first, last] = isTall
    ? side === 'cloth'
      ? ['-20% -25vw', '-20% 180vw']
      : ['130% -25vw', '130% 180vw']
    : side === 'cloth'
      ? ['-20% -14%', '-20% 140%']
      : ['130% -14%', '130% 98%'];
  // The wide line turns along the foot of the cover: the cloth below it closes round the corner.
  const corner = !isTall && side === 'cloth' ? ['114% 140%'] : [];
  return `polygon(${[first, ...line, ...corner, last].join(',')})`;
}
