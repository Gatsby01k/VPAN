/* Draws the site's small signs with one pen: src/components/ink-paths.ts, and the six tools in
   public/assets/tools.svg.

   A line here is a spine with a width that swells and thins along the way, as the ink does in the
   drawings; it leaves as a filled outline, so it keeps its shape at any size. To change an icon,
   change its lines below and run: node scripts/draw-icons.mjs */
import { writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';

/* ——— How wide the pen lies: half-widths in the 24-unit box ——— */
const swell =
  (from, to, bend = 0.8) =>
  (t) =>
    from + (to - from) * t ** bend;
const belly = (tail, middle, tip) => (t) => {
  const end = t < 0.5 ? tail : tip;
  return end + (middle - end) * Math.sin(t * Math.PI);
};

/* ——— Where it goes ——— */
/** From one point to another, pulled towards a third on the way. */
const line = (a, b, c) => (t) => {
  const u = 1 - t;
  return c
    ? [0, 1].map((k) => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k])
    : [0, 1].map((k) => a[k] + (b[k] - a[k]) * t);
};
/** Along an ellipse, between two angles in degrees; clockwise when the second is larger. */
const round =
  ([x, y], [rx, ry], from, to) =>
  (t) => {
    const angle = ((from + (to - from) * t) * Math.PI) / 180;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  };

/* ——— The outline ——— */
/** Points are kept to a tenth of a unit; the arrow, which is shown large, to a hundredth. */
let grain = 10;
const snap = (value) => Math.round(value * grain);
const print = (value) => String(value / grain).replace(/^(-?)0\./, '$1.');
const pair = (dx, dy) => print(dx) + (dy < 0 ? '' : ' ') + print(dy);
const move = ([x, y]) => 'M' + pair(snap(x), snap(y));
/** A curve through the points, each piece written from where the last one really ended. */
function through(points, ring = false) {
  const at = (i) =>
    ring
      ? points[(i + points.length) % points.length]
      : points[Math.min(points.length - 1, Math.max(0, i))];
  // A handle no longer than a third of its piece, or the short ends curl.
  const handle = (from, to, reach) => {
    const [dx, dy] = [(to[0] - from[0]) / 6, (to[1] - from[1]) / 6];
    const k = Math.min(1, reach / (Math.hypot(dx, dy) || 1));
    return [dx * k, dy * k];
  };
  let [x, y] = points[0].map(snap);
  let path = 'c';
  for (let i = 0; i < points.length - (ring ? 0 : 1); i++) {
    const [before, from, to, after] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const reach = Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.36;
    const [out, into] = [handle(before, to, reach), handle(from, after, reach)];
    for (const [px, py] of [
      [from[0] + out[0], from[1] + out[1]],
      [to[0] - into[0], to[1] - into[1]],
      to,
    ]) {
      const step = pair(snap(px) - x, snap(py) - y);
      path += (path === 'c' || step.startsWith('-') ? '' : ' ') + step;
    }
    [x, y] = to.map(snap);
  }
  return path;
}
/** All shapes run the same way round, so ink laid over ink stays solid. */
function closed(points) {
  const area = points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    return sum + x * ny - nx * y;
  }, 0);
  const ring = area < 0 ? [...points].reverse() : points;
  return move(ring[0]) + through(ring, true) + 'z';
}
const heading = (spine, t) => {
  const [a, b] = [spine(Math.max(0, t - 0.01)), spine(Math.min(1, t + 0.01))];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};
/** One edge of a line: the spine moved sideways by the width it has there. */
const edge = (spine, width, side, steps) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const [x, y] = spine(t);
    const [dx, dy] = heading(spine, t);
    return [x - dy * width(t) * side, y + dx * width(t) * side];
  });
/** One line of the pen. */
function ink(spine, width, steps = 2) {
  const tip = (t) => {
    const [x, y] = spine(t);
    const [dx, dy] = heading(spine, t);
    const reach = width(t) * (t ? 0.8 : -0.8);
    return [x + dx * reach, y + dy * reach];
  };
  return closed([
    tip(0),
    ...edge(spine, width, 1, steps),
    tip(1),
    ...edge(spine, width, -1, steps).reverse(),
  ]);
}
/** Two lines that meet in one sharp point: the head of an arrow, a chevron. */
function point(first, second, width, steps = 2) {
  const meet = (a, b) => {
    const [d1, d2] = [heading(first, 1), heading(second, 1)];
    const [p, q] = [edge(first, width, a, 1).at(-1), edge(second, width, b, 1).at(-1)];
    const k = ((q[0] - p[0]) * d2[1] - (q[1] - p[1]) * d2[0]) / (d1[0] * d2[1] - d1[1] * d2[0]);
    return [p[0] + d1[0] * k, p[1] + d1[1] * k];
  };
  const [outer, inner] = [meet(-1, 1), meet(1, -1)];
  const side = (spine, way, corner) => [...edge(spine, width, way, steps).slice(0, -1), corner];
  const back = side(second, 1, outer).reverse();
  const start = side(second, -1, inner);
  const [from, to] = [back.at(-1), start[0]];
  return (
    move(side(first, -1, outer)[0]) +
    through(side(first, -1, outer)) +
    through(back) +
    'l' +
    pair(snap(to[0]) - snap(from[0]), snap(to[1]) - snap(from[1])) +
    through(start) +
    through(side(first, 1, inner).reverse()) +
    'z'
  );
}
/** A blot, never quite round. */
const blot = ([x, y], size) =>
  closed(
    [1, 0.93, 1.05, 0.96, 1.03, 0.94, 1.04, 0.97].map((r, i) => {
      const angle = (i / 8) * Math.PI * 2 + 0.3;
      return [x + Math.cos(angle) * size * r, y + Math.sin(angle) * size * r];
    }),
  );

/* ——— Parts that several icons share ——— */
const barb = (t) => 0.42 + 0.72 * t ** 0.7;
const head = (x, y, size = 1) => {
  const at = (px, py) => [x + px * size, y + py * size];
  return point(
    line(at(-9.6, -8), at(-7, -2.6), at(-2.7, 0)),
    line(at(-8.5, 8.1), at(-6.6, 2.8), at(-2.7, 0)),
    (t) => barb(t) * (size < 1 ? 0.94 : 1),
  );
};
const headDown = (x, y, size = 1) => {
  const at = (px, py) => [x + px * size, y + py * size];
  return point(
    line(at(8, -9.6), at(2.6, -7), at(0, -2.7)),
    line(at(-8.1, -8.5), at(-2.8, -6.6), at(0, -2.7)),
    (t) => barb(t) * 0.94,
  );
};
const box = (x0, y0, x1, y1, w) => [
  ink(line([x0 - 0.5, y0 + 0.1], [(x0 + x1) / 2, y0 - 0.35], [x1 + 0.3, y0]), swell(0.45, w)),
  ink(line([x1, y0 - 0.4], [x1 + 0.25, (y0 + y1) / 2], [x1 - 0.1, y1 + 0.4]), swell(0.5, w)),
  ink(line([x1 + 0.4, y1], [(x0 + x1) / 2, y1 + 0.35], [x0 - 0.2, y1 - 0.1]), swell(0.5, w)),
  ink(line([x0, y1 + 0.4], [x0 - 0.25, (y0 + y1) / 2], [x0 + 0.1, y0 - 0.5]), swell(0.55, w)),
];
const ring = (centre, radius, thin, thick, from = -128, to = 246) =>
  ink(
    round(centre, radius, from, to),
    (t) => thin + (thick - thin) * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.8,
    10,
  );

/* ——— The icons ——— */
const icons = {
  check: [
    ink(line([3.4, 12.9], [6.6, 14.6], [9.1, 18.6]), swell(0.5, 1.45)),
    ink(line([8.8, 19], [13, 10.6], [21, 4.4]), swell(1.4, 0.42, 0.9)),
  ],
  chevron: [
    point(line([4.2, 8.2], [8.6, 10.6], [12, 15]), line([19.8, 7.8], [15.6, 10.4], [12, 15]), barb),
  ],
  close: [
    ink(line([4.6, 4.9], [12.5, 11.4], [19.5, 19.4]), belly(0.45, 1.1, 0.72)),
    ink(line([19.6, 4.4], [11.6, 11.8], [4.5, 19.6]), belly(0.45, 1.1, 0.72)),
  ],
  copy: [
    ...box(8.6, 8.4, 20.6, 21, 0.95),
    ink(line([15.8, 3.3], [9, 2.8], [3, 3.2]), swell(0.45, 0.95)),
    ink(line([3.4, 2.8], [3, 9], [3.3, 15.9]), swell(0.95, 0.45)),
  ],
  corner: [
    ink(line([4.4, 3], [3.6, 14.9], [7, 14.9]), swell(0.42, 0.95), 4),
    ink(line([6.2, 14.95], [12, 14.4], [18.8, 14.95]), swell(0.95, 1.1)),
    head(22, 14.95, 0.76),
  ],
  download: [
    ink(line([12.6, 2], [11.4, 7], [12.05, 13]), swell(0.42, 1.05)),
    headDown(12.05, 16.2, 0.72),
    ink(line([3.1, 15.6], [2.9, 18.4], [3.3, 21]), swell(0.45, 0.95)),
    ink(line([2.9, 20.7], [12, 21.3], [21.1, 20.6]), belly(0.7, 1.05, 0.7)),
    ink(line([20.8, 15.4], [21.1, 18.4], [20.7, 21]), swell(0.45, 0.95)),
  ],
  globe: [
    ring([12, 12], [9.4, 9.4], 0.5, 1, -120, 254),
    ink(round([12.4, 12], [4.5, 9.2], 262, 98), belly(0.4, 0.85, 0.4), 4),
    ink(round([11.6, 12], [4.5, 9.2], -82, 82), belly(0.4, 0.85, 0.4), 4),
    ink(line([2.9, 12.4], [12, 13.2], [21.1, 11.9]), belly(0.4, 0.85, 0.5)),
  ],
  leave: [
    ink(line([10, 3.1], [6, 2.7], [3.2, 3.1]), swell(0.45, 0.95)),
    ink(line([3.6, 2.7], [3.2, 12], [3.6, 21.2]), swell(0.95, 0.95)),
    ink(line([3.2, 20.9], [6, 21.3], [10.2, 20.8]), swell(0.95, 0.45)),
    ink(line([8.2, 12.7], [13, 11.3], [19.4, 12.05]), swell(0.42, 1.1)),
    head(22.4, 12.05, 0.74),
  ],
  lock: [
    ...box(4.6, 10.6, 19.4, 21, 1.05),
    ink(round([12, 10.4], [4.7, 7.4], 178, 362), belly(0.75, 1.05, 0.75), 5),
    ink(line([12, 14.6], [12.1, 17.4]), swell(1.35, 0.5), 1),
  ],
  menu: [
    ink(line([2.4, 6.1], [12, 5.2], [21.6, 5.9]), belly(0.45, 1.1, 0.75)),
    ink(line([2.6, 12.2], [11, 11.6], [21.4, 12.2]), belly(0.6, 1.1, 0.5)),
    ink(line([2.4, 18.3], [12, 17.8], [21.6, 18.1]), belly(0.45, 1.1, 0.75)),
  ],
  open: [
    ...box(4.6, 10.6, 19.4, 21, 1.05),
    ink(round([12, 8.8], [4.7, 6.6], 178, 335), belly(0.75, 1.05, 0.45), 5),
    ink(line([12, 14.6], [12.1, 17.4]), swell(1.35, 0.5), 1),
  ],
  print: [
    ink(line([6.8, 8.4], [6.4, 5], [6.8, 2.6]), swell(0.5, 0.95)),
    ink(line([6.4, 3], [12, 2.5], [17.6, 3]), swell(0.6, 0.95)),
    ink(line([17.3, 2.6], [17.6, 5], [17.3, 8.4]), swell(0.9, 0.5)),
    ink(line([2.6, 8.7], [12, 8.1], [21.6, 8.6]), swell(0.5, 1.05)),
    ink(line([21.2, 8.3], [21.5, 13], [21.1, 17.6]), swell(1, 0.6)),
    ink(line([2.9, 8.4], [2.5, 13], [2.9, 17.7]), swell(1, 0.6)),
    ...box(6.8, 14, 17.3, 21.4, 0.9),
  ],
  search: [
    ring([10.1, 10.1], [6.9, 6.9], 0.5, 1.12),
    ink(line([15.2, 15.1], [18, 17.6], [21.2, 21.2]), swell(0.85, 1.5)),
  ],
  send: [
    ink(line([21.8, 2.5], [12, 7.4], [2.2, 10.4]), swell(0.8, 0.5)),
    ink(line([2, 10], [6, 12.6], [10.3, 13.6]), swell(0.5, 0.95)),
    ink(line([10.2, 13.2], [11.6, 18], [14.2, 21.8]), swell(0.9, 0.5)),
    ink(line([13.8, 22], [18.6, 12], [21.8, 2.3]), swell(0.5, 1.05)),
    ink(line([10.4, 13.6], [16, 8.6], [21.4, 2.8]), swell(0.8, 0.4)),
  ],
  turn: [
    ink(round([12.5, 12.6], [8.8, 8.8], -152, 156), (t) => 1.12 - 0.7 * t ** 1.4, 8),
    point(
      line([3.6, 2.2], [3.2, 5.8], [4.1, 8.4]),
      line([10.2, 9.2], [6.8, 9.4], [4.1, 8.4]),
      (t) => 0.42 + 0.62 * t ** 0.7,
    ),
  ],
};

/* Signs in two parts, for what moves in them. The plus lays its upright down when it has opened
   something; the arrow's shaft is pulled longer under the pointer, and its head goes with it. */
const plus = [
  ink(line([12.2, 3], [11.7, 12], [12, 21]), belly(0.5, 1.15, 0.75)),
  ink(line([3, 12.3], [12, 11.6], [21, 12]), belly(0.5, 1.15, 0.75)),
];
grain = 100;
const arrow = [ink(line([1.8, 13], [10, 10.9], [20, 12.05]), swell(0.42, 1.12)), head(23.2, 12.05)];
grain = 10;

/* The six tools, each by the thing the boy holds on its cover: the ink, then what is pink. */
const tools = {
  scales: [
    [
      ink(line([12.1, 3.4], [11.7, 12], [12, 20.6]), belly(0.6, 0.95, 0.9)),
      ink(line([3.4, 7.6], [12, 4.6], [20.7, 7.2]), belly(0.45, 1.05, 0.45), 3),
      ink(line([7.2, 21.2], [12, 20.3], [17, 21.1]), belly(0.5, 1.15, 0.5)),
      ink(line([4.4, 7.6], [2.6, 11], [1.7, 14.4]), swell(0.55, 0.4)),
      ink(line([4.4, 7.6], [6, 11], [7.3, 14.3]), swell(0.55, 0.4)),
      ink(round([4.5, 14.1], [3.2, 3.1], 8, 172), belly(0.5, 1.05, 0.5), 4),
      ink(line([19.7, 7.2], [17.9, 10.6], [16.9, 13.9]), swell(0.55, 0.4)),
      ink(line([19.7, 7.2], [21.3, 10.6], [22.4, 13.8]), swell(0.55, 0.4)),
      ink(round([19.6, 13.6], [3.2, 3.1], 8, 172), belly(0.5, 1.05, 0.5), 4),
    ],
    [ink(line([12, 6.2], [14.2, 0.6]), swell(1.05, 0.3), 1), blot([12, 6.1], 1.5)],
  ],
  letter: [
    [
      ...box(2.4, 5.2, 21.6, 19.4, 1),
      ink(line([2.6, 5.6], [6.4, 9.6], [10.2, 12.4]), swell(0.6, 0.9)),
      ink(line([21.4, 5.4], [17.8, 9.4], [14, 12.4]), swell(0.6, 0.9)),
    ],
    [blot([12.1, 13], 3)],
  ],
  key: [
    [
      ring([7.6, 8.2], [4.6, 4.6], 0.6, 1.2),
      ink(line([10.6, 11.6], [15, 15.6], [20.2, 21]), swell(0.85, 1.15)),
      ink(line([15.6, 16.4], [17, 15.2], [18.4, 13.6]), swell(1, 0.6)),
      ink(line([18.2, 19], [19.6, 17.8], [21.2, 16]), swell(1, 0.6)),
    ],
    [ink(line([7.4, 8.4], [15.4, 9.4], [19.6, 1.8]), belly(0.9, 1.15, 0.5), 4)],
  ],
  world: [
    [
      ring([11.4, 9.8], [7.2, 7.2], 0.5, 1.05, -120, 250),
      ink(round([11.4, 9.8], [10.2, 10.2], -38, 118), belly(0.4, 1.05, 0.6), 5),
      ink(line([7, 21.6], [11.6, 20.6], [16.4, 21.5]), belly(0.5, 1.1, 0.5)),
    ],
    [
      ink(line([7.4, 7.4], [9.6, 12.8]), swell(0.55, 0.65), 1),
      ink(line([9.8, 13], [15.4, 7.8]), swell(0.65, 0.5), 1),
      blot([7.3, 7.2], 1.25),
      blot([9.8, 13.1], 1.45),
      blot([15.6, 7.6], 1.25),
    ],
  ],
  clasp: [
    [
      ink(round([8.8, 12], [4.4, 4], 40, 320), belly(0.7, 1.3, 0.7), 7),
      ink(line([12, 9.4], [13.4, 10.4], [13.6, 12.2]), swell(0.8, 0.8)),
      ink(round([15.2, 12], [4.4, 4], -140, 140), belly(0.7, 1.3, 0.7), 7),
      ink(line([12, 14.6], [10.6, 13.6], [10.4, 11.8]), swell(0.8, 0.8)),
    ],
    [
      ink(line([4.4, 12.3], [2.6, 13.2], [0.6, 16.4]), swell(1.2, 0.8)),
      ink(line([19.6, 11.7], [21.4, 10.8], [23.4, 7.6]), swell(1.2, 0.8)),
    ],
  ],
  book: [
    [
      ink(line([12, 6.4], [7.4, 3.4], [2, 4.9]), swell(0.6, 0.95), 3),
      ink(line([2.3, 4.6], [1.9, 11], [2.2, 18.2]), swell(0.95, 0.7)),
      ink(line([2, 18], [7.4, 16.6], [12, 19.6]), swell(0.8, 1), 3),
      ink(line([12, 6.4], [16.6, 3.4], [22, 4.9]), swell(0.6, 0.95), 3),
      ink(line([21.7, 4.6], [22.1, 11], [21.8, 18.2]), swell(0.95, 0.7)),
      ink(line([22, 18], [16.6, 16.6], [12, 19.6]), swell(0.8, 1), 3),
      ink(line([12, 6.2], [11.8, 13], [12, 19.8]), swell(0.6, 0.85)),
    ],
    [
      ink(line([16.4, 4.2], [15.8, 9], [16.4, 14]), swell(1.2, 1.2)),
      ink(line([16.3, 13.4], [15.6, 15], [15, 16.4]), swell(1, 0.4), 1),
      ink(line([16.5, 13.4], [17.2, 14.8], [18, 15.8]), swell(1, 0.4), 1),
    ],
  ],
};

/* ——— Where they go ——— */
const drawn = (d) => `'${d}'`;
const parts = (name, lines) =>
  `export const ${name} = [\n  ${lines.map(drawn).join(',\n  ')},\n] as const;`;
const paths = `/* Drawn by scripts/draw-icons.mjs. Change the lines there, not the outlines here. */
${parts('arrow', arrow)}

${parts('plus', plus)}

export const icons = {
${Object.entries(icons)
  .map(([name, lines]) => `  ${name}: ${drawn(lines.join(''))},`)
  .join('\n')}
};
`;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg">${Object.entries(tools)
  .map(
    ([name, [black, pink]]) =>
      `<symbol id="${name}" viewBox="0 0 24 24"><path fill="currentColor" d="${black.join('')}"/><path fill="var(--tool-thread,#e0005f)" d="${pink.join('')}"/></symbol>`,
  )
  .join('')}</svg>
`;
const root = new URL('..', import.meta.url);
const module = new URL('src/components/ink-paths.ts', root);
const style = await resolveConfig(module);
writeFileSync(module, await format(paths, { ...style, parser: 'typescript' }));
writeFileSync(new URL('public/assets/tools.svg', root), sheet);
