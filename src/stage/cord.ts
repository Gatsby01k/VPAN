import { createDataTexture, createMesh, createProgram, type Gl } from './gl.ts';
import { inks, noise } from './glsl.ts';
import type { View } from './materials.ts';
import type { Vec3 } from './math.ts';
import { sleeve } from './shapes.ts';

/* The thread. One braided cord runs through the whole page; here it is a round sleeve pulled over
   a line of points. The braid is computed, so it is as sharp in a close-up as on a hairline. */

const samples = 256;
const rows = 8;

type CordLook = {
  radius: number;
  /** How much of the cord is drawn, from its start and to its end. */
  from?: number;
  to?: number;
  /** Moves the braid along the cord, as when it is pulled through an eyelet. */
  travel?: number;
  alpha?: number;
  /** A pulse of light: its place along the cord and its strength. */
  pulse?: readonly [number, number];
  contour?: number;
};

// The line before it is spaced evenly: x, y, z and its length so far.
let dense = new Float64Array(4096);
const far = (p: Vec3, q: Vec3) => {
  const [x, y, z] = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  return Math.sqrt(x * x + y * y + z * z);
};
/** A smooth line through the given points, resampled evenly along its length. It is laid anew on
    every frame, so it is worked out in one buffer. */
export function thread(points: readonly Vec3[], count = samples): Vec3[] {
  const last = points.length - 1;
  const steps = Math.max(4, Math.ceil((count * 2) / points.length));
  const end = last * steps * 4;
  if (dense.length < end + 4) dense = new Float64Array(end + 4);
  // Centripetal spacing: the line does not overshoot between points at uneven distances.
  const gap = (p: Vec3, q: Vec3) => Math.sqrt(far(p, q)) || 1e-3;
  for (let i = 0; i < last; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const d = points[Math.min(last, i + 2)];
    const [ab, bc, cd] = [gap(a, b), gap(b, c), gap(c, d)];
    for (let k = 0; k < 3; k++) {
      const [p, q] = [b[k], c[k]];
      const m = i ? bc * ((p - a[k]) / ab - (q - a[k]) / (ab + bc) + (q - p) / bc) : q - p;
      const n =
        i < last - 1 ? bc * ((q - p) / bc - (d[k] - p) / (bc + cd) + (d[k] - q) / cd) : q - p;
      const cubic = 2 * (p - q) + m + n;
      const square = 3 * (q - p) - 2 * m - n;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        dense[(i * steps + j) * 4 + k] = ((cubic * t + square) * t + m) * t + p;
      }
    }
  }
  for (let k = 0; k < 3; k++) dense[end + k] = points[last][k];
  dense[3] = 0;
  for (let o = 4; o <= end; o += 4) {
    const x = dense[o] - dense[o - 4];
    const y = dense[o + 1] - dense[o - 3];
    const z = dense[o + 2] - dense[o - 2];
    dense[o + 3] = dense[o - 1] + Math.sqrt(x * x + y * y + z * z);
  }
  const out: Vec3[] = [];
  let o = 0;
  for (let i = 0; i < count; i++) {
    const want = (dense[end + 3] * i) / (count - 1);
    while (o < end - 4 && dense[o + 7] < want) o += 4;
    const t = (want - dense[o + 3]) / (dense[o + 7] - dense[o + 3] || 1);
    out.push([
      dense[o] + (dense[o + 4] - dense[o]) * t,
      dense[o + 1] + (dense[o + 5] - dense[o + 1]) * t,
      dense[o + 2] + (dense[o + 6] - dense[o + 2]) * t,
    ]);
  }
  return out;
}

const vertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec2 aUv;
uniform mat4 uViewProject;
uniform sampler2D uPoints;
uniform float uRow;
uniform float uRadius;
uniform float uGrow;
uniform vec2 uSpan;
out vec3 vAt;
out vec3 vNormal;
out vec3 vSide;
out vec2 vUv;    // the turn round the cord, the length along it
vec4 point(float i) { return texelFetch(uPoints, ivec2(int(clamp(i, 0., ${samples - 1}.)), int(uRow)), 0); }
void main() {
  float i = mix(uSpan.x, uSpan.y, aUv.y) * ${samples - 1}.;
  float k = floor(i), f = i - k;
  vec4 a = point(k - 1.), b = point(k), c = point(k + 1.), d = point(k + 2.);
  vec4 here = mix(b, c, f);
  vec3 along = normalize(mix(c.xyz - a.xyz, d.xyz - b.xyz, f) + vec3(1e-4, 0., 0.));
  vec3 side = normalize(cross(vec3(0., 0., 1.), along) + vec3(0., 1e-4, 0.));
  vec3 up = cross(along, side);
  vNormal = side * aPosition.x + up * aPosition.y;
  vSide = side;
  vAt = here.xyz + vNormal * (uRadius + uGrow);
  vUv = vec2(aUv.x, here.w);
  gl_Position = uViewProject * vec4(vAt, 1.);
  gl_Position.z += (uGrow > 0. ? .0006 : 0.) * gl_Position.w;
}`;

const fragment = /* glsl */ `
${noise}
${inks}
in vec3 vAt;
in vec3 vNormal;
in vec3 vSide;
in vec2 vUv;
uniform vec3 uEye;
uniform float uRadius;
uniform float uPixels;   // the cord's thickness on the screen
uniform float uTravel;
uniform float uAlpha;
uniform vec2 uPulse;
out vec4 colour;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  float s = (vUv.y - uTravel) / uRadius;
  float across = dot(n, normalize(vSide)) ;             // -1 on one edge, 1 on the other
  float facing = max(0., dot(n, v));
  float light = dot(n, normalize(vec3(-.42, .72, .56))) * .5 + .5;
  // Herringbone: strands climb from both edges and meet in the middle, each one over the last.
  float wing = asin(clamp(across, -1., 1.)) / 1.5708;
  float lane = abs(wing) * 2.;
  float row = floor(lane);
  float flip = mod(row, 2.) * 2. - 1.;
  float in_ = fract(lane) * 2. - 1.;
  float stripe = s * .62 + flip * in_ * .36 + row * .5 + (wing > 0. ? .25 : 0.);
  float strand = fract(stripe) * 2. - 1.;
  float swell = sqrt(max(0., 1. - strand * strand)) * sqrt(max(0., 1. - in_ * in_ * .72));
  float tone = swell * (.52 + .55 * light) * (.62 + .38 * facing) + (grain(vec2(vUv.y * .013, vUv.x * 2.)).r - .5) * .12;
  vec3 braid = mix(vec3(.42, .0, .17), vec3(.78, .012, .34), cut(.15, tone));
  braid = mix(braid, vec3(.97, .03, .44), cut(.27, tone));
  braid = mix(braid, vec3(1., .13, .50), cut(.60, tone));
  braid = mix(braid, vec3(1., .60, .78), cut(.82, tone));
  // A thin cord is a pink line with a lit back and light stitches.
  float body = (.25 + .75 * light) * (.35 + .65 * facing);
  vec3 thin = mix(vec3(.50, .01, .23), vec3(.90, .02, .41), smoothstep(.28, .5, body));
  thin = mix(thin, vec3(1., .10, .50), smoothstep(.62, .85, body));
  float dash = step(.42, fract(s * .115)) * smoothstep(.34, .18, abs(across + .10 + .16 * sin(s * .36)));
  thin = mix(thin, vec3(1., .72, .87), dash * .85);
  vec3 c = mix(thin, braid, smoothstep(9., 20., uPixels));
  float glow = exp(-pow((vUv.y - uPulse.x) / (uRadius * 14.), 2.)) * uPulse.y;
  c = mix(c, vec3(1., .93, .84), glow * .85);
  colour = vec4(c, 1.) * uAlpha;
}`;

export function createCords(gl: Gl, noiseTexture: WebGLTexture) {
  const program = createProgram(gl, vertex, fragment);
  const contour = createProgram(
    gl,
    vertex,
    `${inks}
uniform float uAlpha;
out vec4 colour;
void main() { colour = vec4(INK, 1.) * uAlpha; }`,
  );
  const skin = createMesh(gl, sleeve(samples - 1, 12));
  const store = createDataTexture(gl, samples, rows);
  const data = new Float32Array(samples * 4);
  const lengths = new Float32Array(rows);
  return {
    /** Gives cord number `row` a new shape; the points must come from `thread`. */
    shape(row: number, points: readonly Vec3[]) {
      let length = 0;
      for (let i = 0; i < samples; i++) {
        const p = points[Math.min(points.length - 1, i)];
        length += far(p, points[Math.max(0, i - 1)]);
        data[i * 4] = p[0];
        data[i * 4 + 1] = p[1];
        data[i * 4 + 2] = p[2];
        data[i * 4 + 3] = length;
      }
      lengths[row] = length;
      store.write(row, data);
      return length;
    },
    length: (row: number) => lengths[row],
    /** `scale` turns the scene's units into device pixels at the cord's distance. */
    draw(view: View, row: number, look: CordLook, scale = view.pixel) {
      const { radius, from = 0, to = 1, travel = 0, alpha = 1, pulse = [0, 0] } = look;
      if (to <= from || alpha <= 0) return;
      const common = {
        uViewProject: view.viewProject,
        uPoints: store.texture,
        uRow: row,
        uSpan: [from, to],
        uRadius: radius,
        uAlpha: alpha,
      };
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      contour.use({ ...common, uGrow: look.contour ?? Math.max(1.1, radius * 0.09) });
      skin.draw();
      gl.disable(gl.CULL_FACE);
      program.use({
        ...common,
        uGrow: 0,
        uNoise: noiseTexture,
        uEye: view.eye,
        uPixels: radius * 2 * scale,
        uTravel: travel,
        uPulse: pulse,
      });
      skin.draw();
    },
  };
}
export type Cords = ReturnType<typeof createCords>;
