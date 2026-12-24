import type { Geometry } from './gl.ts';
import { tau } from './math.ts';

/* Meshes built from their description when a scene opens: nothing is downloaded. */
type Point = readonly [number, number];

function geometry(position: number[], normal: number[], uv: number[], index: number[]): Geometry {
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    uv: new Float32Array(uv),
    index: position.length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index),
  };
}

export function merge(...parts: Geometry[]): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const part of parts) {
    const start = position.length / 3;
    for (const value of part.position) position.push(value);
    for (const value of part.normal) normal.push(value);
    for (const value of part.uv) uv.push(value);
    for (const value of part.index) index.push(value + start);
  }
  return geometry(position, normal, uv, index);
}

/** Turns profiles of [radius, height] about the z axis. Each profile is one smooth surface, and
    where two meet there is a hard edge, as on turned brass. uv holds the turn and the length
    along the profile. */
export function lathe(profiles: readonly (readonly Point[])[], segments = 96): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const profile of profiles) {
    const start = position.length / 3;
    const lengths = [0];
    for (let i = 1; i < profile.length; i++)
      lengths.push(
        lengths[i - 1] +
          Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]),
      );
    const total = lengths[lengths.length - 1] || 1;
    profile.forEach(([radius, height], i) => {
      const before = profile[Math.max(0, i - 1)];
      const after = profile[Math.min(profile.length - 1, i + 1)];
      // The profile runs from the back of the piece to its front and then to the axle, so the
      // outside is on its right.
      const dr = after[0] - before[0];
      const dz = after[1] - before[1];
      const length = Math.hypot(dr, dz) || 1;
      const nr = dz / length;
      const nz = -dr / length;
      for (let j = 0; j <= segments; j++) {
        const angle = (j / segments) * tau;
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        position.push(radius * c, radius * s, height);
        normal.push(nr * c, nr * s, nz);
        uv.push(j / segments, lengths[i] / total);
      }
    });
    const row = segments + 1;
    for (let i = 0; i < profile.length - 1; i++)
      for (let j = 0; j < segments; j++) {
        const a = start + i * row + j;
        const b = a + row;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  return geometry(position, normal, uv, index);
}

/** Part of a circle as a profile, from one angle to another. */
export function arc(centre: Point, radius: number, from: number, to: number, steps = 8): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [centre[0] + Math.cos(angle) * radius, centre[1] + Math.sin(angle) * radius] as const;
  });
}

export function sphere(radius = 1, rings = 24): Geometry {
  return lathe([arc([0, 0], radius, -Math.PI / 2, Math.PI / 2, rings)], rings * 2);
}

/** A rod along the x axis with its ends open. */
export function rod(from: number, to: number, radius: number, segments = 20): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= 1; i++)
    for (let j = 0; j <= segments; j++) {
      const angle = (j / segments) * tau;
      position.push(i ? to : from, Math.cos(angle) * radius, Math.sin(angle) * radius);
      normal.push(0, Math.cos(angle), Math.sin(angle));
      uv.push(j / segments, i);
    }
  for (let j = 0; j < segments; j++) {
    const b = j + segments + 1;
    index.push(j, j + 1, b, b, j + 1, b + 1);
  }
  return geometry(position, normal, uv, index);
}

/** A flat grid one unit across, centred, facing the viewer. uv starts at the top left. */
export function grid(columns: number, rows: number): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= columns; j++) {
      const u = j / columns;
      const v = i / rows;
      position.push(u - 0.5, 0.5 - v, 0);
      normal.push(0, 0, 1);
      uv.push(u, v);
    }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j;
      const b = a + columns + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return geometry(position, normal, uv, index);
}

/** The skin of a cord: uv holds the turn and the place along its length. Its shape comes from
    the vertex shader, which reads the cord's points. */
export function sleeve(length: number, sides: number): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= length; i++)
    for (let j = 0; j <= sides; j++) {
      const angle = (j / sides) * tau;
      position.push(Math.cos(angle), Math.sin(angle), i);
      normal.push(Math.cos(angle), Math.sin(angle), 0);
      uv.push(j / sides, i / length);
    }
  for (let i = 0; i < length; i++)
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  return geometry(position, normal, uv, index);
}

/** A plate cut from sheet metal: an outline with a thickness and a bevelled face. uv is the flat
    picture on the face. */
export function plate(outline: readonly Point[], depth: number, bevel: number): Geometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const xs = outline.map(([x]) => x);
  const ys = outline.map(([, y]) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const place = (x: number, y: number) =>
    uv.push((x - left) / (right - left), (high - y) / (high - low));
  const count = outline.length;
  const outward = outline.map((_, i) => {
    const before = outline[(i + count - 1) % count];
    const after = outline[(i + 1) % count];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    return [dy / length, -dx / length] as const;
  });
  // The face, as a fan from its centre: the outlines used here are convex enough for it.
  const centre = [(left + right) / 2, (low + high) / 2] as const;
  for (const side of [1, -1]) {
    const start = position.length / 3;
    position.push(centre[0], centre[1], (side * depth) / 2);
    normal.push(0, 0, side);
    place(...centre);
    outline.forEach(([x, y], i) => {
      position.push(x - outward[i][0] * bevel, y - outward[i][1] * bevel, (side * depth) / 2);
      normal.push(0, 0, side);
      place(x - outward[i][0] * bevel, y - outward[i][1] * bevel);
    });
    for (let i = 0; i < count; i++) {
      const a = start + 1 + i;
      const b = start + 1 + ((i + 1) % count);
      if (side > 0) index.push(start, a, b);
      else index.push(start, b, a);
    }
  }
  // The edge: bevel, wall, bevel.
  const levels = [
    [bevel, depth / 2, 0.7, 0.7],
    [0, depth / 2 - bevel, 1, 0],
    [0, bevel - depth / 2, 1, 0],
    [bevel, -depth / 2, 0.7, -0.7],
  ] as const;
  const start = position.length / 3;
  for (const [inset, z, nr, nz] of levels)
    for (let i = 0; i <= count; i++) {
      const [x, y] = outline[i % count];
      const [ox, oy] = outward[i % count];
      position.push(x - ox * inset, y - oy * inset, z);
      normal.push(ox * nr, oy * nr, nz);
      place(x - ox * inset, y - oy * inset);
    }
  const row = count + 1;
  for (let level = 0; level < levels.length - 1; level++)
    for (let i = 0; i < count; i++) {
      const a = start + level * row + i;
      const b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return geometry(position, normal, uv, index);
}
