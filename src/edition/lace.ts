/* Geometry of the lacing in the introduction scene, in the 520 × 440 units of its plate.
   Shared by the server-rendered (fully laced) plate and the scroll-driven one. */

export const laceRows = [86, 162, 238, 314] as const;
export const laceColumns = [186, 334] as const;
export const lacePull = 24;
const entry = { x: 260, y: -10 };
const knot = { x: 260, y: 392 };
const STEP = 4;

/** Points of the lace and the point index where each of the four stitches ends.
    `pull` runs from 0 (the two cards apart, the lace slack) to 1 (drawn together). */
export function laceGeometry(pull: number) {
  const left = laceColumns[0] + lacePull * pull,
    right = laceColumns[1] - lacePull * pull,
    sag = 14 * (1 - pull);
  const points: number[] = [entry.x, entry.y];
  const ends: number[] = [];
  const curve = (cx: number, cy: number, x: number, y: number) => {
    const x0 = points[points.length - 2],
      y0 = points[points.length - 1];
    const rough = Math.hypot(cx - x0, cy - y0) + Math.hypot(x - cx, y - cy);
    const count = Math.max(2, Math.ceil(rough / STEP));
    for (let k = 1; k <= count; k++) {
      const t = k / count,
        u = 1 - t;
      points.push(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y);
    }
  };
  laceRows.forEach((y, i) => {
    if (i === 0) curve(left - 26, 34, left, y);
    else {
      const y0 = laceRows[i - 1];
      curve((left + right) / 2, (y0 + y) / 2, left, y);
    }
    curve(entry.x, y + sag, right, y);
    if (i === laceRows.length - 1) curve(right + 8, knot.y - 30, knot.x, knot.y);
    ends.push(points.length / 2 - 1);
  });
  return { points, ends };
}

export function lacePath(pull: number) {
  const { points } = laceGeometry(pull);
  let d = 'M' + points[0] + ' ' + points[1];
  for (let i = 2; i < points.length; i += 2)
    d += 'L' + points[i].toFixed(1) + ' ' + points[i + 1].toFixed(1);
  return d;
}
