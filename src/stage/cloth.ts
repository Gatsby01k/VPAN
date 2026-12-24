import { createProgram, type Gl } from './gl.ts';
import { inks, noise } from './glsl.ts';
import type { Sheet, Spot } from './tear.ts';

/* The black cloth of the covers, hung on the page. The weave, the folds and the sheen are computed,
   so the cloth stays sharp at any size and stirs under the hand; the paint and the frayed edge come
   from the drawings. All lengths are CSS pixels from the sheet's own top left corner, so the cloth
   scrolls with the words printed on it. */

type ClothPose = {
  /** The sheet's top left corner in the window. */
  origin: Spot;
  /** Where the paint lies on it. */
  shift: Spot;
  /** Below this line the brush ran dry. */
  dry: number;
  /** The hand on the cloth: its place on the sheet, its reach and how hard it presses. */
  touch: readonly [number, number, number, number];
  time: number;
  alpha: number;
};

const vertex = /* glsl */ `
layout(location = 0) in vec4 aPlace;
uniform vec2 uSize;
uniform vec2 uOrigin;
out vec2 vAt;
out vec2 vUv;
void main() {
  vAt = aPlace.xy;
  vUv = aPlace.zw;
  gl_Position = vec4((aPlace.xy + uOrigin) / uSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;

const clothFragment = /* glsl */ `
${noise}
${inks}
in vec2 vAt;
uniform vec2 uShift;
uniform float uDry;
uniform vec4 uTouch;
uniform float uAlpha;
uniform float uTime;
uniform float uScale;     // the size of the drawing on this window
uniform sampler2D uStrokes;
out vec4 colour;

/* Folds that fall from the upper right to the lower left, as the cover hangs them. The noise is
   read from a small copy of its sheet, where only the slow swell is left. */
float drape(vec2 p) {
  vec2 q = mat2(.88, -.47, .47, .88) * p;
  float bend = textureLod(uNoise, q * vec2(.11, .16) + vec2(uTime * .003, 0.), 5.5).b - .5;
  float warp = textureLod(uNoise, q * vec2(.05, .21) + .4, 5.).r - .5;
  float a = q.y * 5.2 + bend * 7. + q.x * .5;
  float b = q.y * 9.7 + warp * 11. - q.x * .8;
  // Narrow crests and wide valleys: satin that hangs, not water.
  float wide = pow(.5 + .5 * sin(a), 1.8);
  float narrow = pow(.5 + .5 * sin(b), 3.);
  vec2 d = (p * 900. - uTouch.xy) / uTouch.z;
  float hand = exp(-dot(d, d)) * uTouch.w;
  return wide * .7 + narrow * .32 - hand;
}

void main() {
  vec2 at = vAt;
  vec2 p = at / 900.;
  float e = .01;
  float h = drape(p);
  vec2 g = vec2(drape(p + vec2(e, 0.)) - h, drape(p + vec2(0., e)) - h) / e;
  float slope = dot(g, normalize(vec2(-.5, -.86)));
  float lit = smoothstep(.2, 3.4, slope);
  float deep = smoothstep(-.4, -3.2, slope);
  vec3 c = vec3(.043, .040, .042);
  c = mix(c, vec3(.018, .016, .018), deep * .8);
  c = mix(c, vec3(.128, .122, .126), lit * .85);
  // The weave: threads crossing at a slant, and the bright knots where a crest catches the lamp.
  vec2 w = mat2(.83, -.56, .56, .83) * at / uScale;
  vec2 cell = floor(w / vec2(3.4, 2.6));
  vec2 inside = fract(w / vec2(3.4, 2.6)) - .5;
  vec4 dice = texelFetch(uNoise, ivec2(mod(cell * vec2(7., 13.) + cell.yx * 3., 512.)), 0);
  float luck = fract(dice.a * 7.31 + dice.r * 3.17 + dice.g * 11.9);
  float knot = smoothstep(.40, .14, length(inside * vec2(.72, 1.2)));
  c *= .8 + .32 * knot;
  c += vec3(.46, .44, .43) * knot * step(1. - .012 - .30 * lit * lit, luck) * (.22 + .5 * lit);
  // Paint. The mask is soft; cutting it here keeps the edge of every drop sharp. It is the picture's
  // brightness, which WebP keeps finer than colour; the gold is what blue has over green.
  vec2 s = (at - uShift) / (uScale * vec2(1700., 1062.5));
  vec3 mark = texture(uStrokes, s).rgb;
  mark = vec3(mark.g, clamp((mark.b - mark.g) / max(1. - mark.g, .2), 0., 1.), 0.);
  float left = smoothstep(uDry, uDry - 520. * uScale, at.y + at.x * .35);
  float paint = cut(.46, mark.r * mix(.0, 1.12, left));
  vec3 pink = mix(vec3(.90, .0, .37), vec3(1., .0, .44), smoothstep(.45, .8, mark.r));
  pink *= .93 + .12 * lit - .2 * deep;
  c = mix(c, pink, paint);
  // The gold thins out at the seams of the drawing, or its halves would meet as an emblem.
  vec2 seam = smoothstep(.02, .1, .5 - abs(fract(s) - .5));
  float gold = smoothstep(.35, .6, mark.g * left * seam.x * seam.y);
  c = mix(c, vec3(.80, .58, .24), gold * .85 * (1. - paint));
  colour = vec4(c, 1.) * uAlpha;
}`;

const edgeFragment = /* glsl */ `
in vec2 vUv;
uniform sampler2D uEdge;  // colour on the left half, coverage on the right
uniform float uAlpha;
out vec4 colour;
void main() {
  vec2 at = vec2(clamp(vUv.x, .006, .994) * .5, vUv.y);
  float a = smoothstep(.02, .98, texture(uEdge, at + vec2(.5, 0.)).g) * uAlpha;
  colour = vec4(texture(uEdge, at).rgb * a, a);
}`;

/** The way from one point of the line to another; past its ends the last points count. */
function span(line: readonly Spot[], to: number, from: number): [number, number] {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  return [at(to)[0] - at(from)[0], at(to)[1] - at(from)[1]];
}

/** How far the drawing of the edge reaches over the cloth and over the paper, and its length. */
const reach = { cloth: 120, paper: 84, length: 1139 } as const;

export function createCloth(
  gl: Gl,
  noiseTexture: WebGLTexture,
  textures: { edge: WebGLTexture; strokes: WebGLTexture },
) {
  const body = createProgram(gl, vertex, clothFragment);
  const fringe = createProgram(gl, vertex, edgeFragment);
  type Strip = { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number };
  let hung: { body: Strip; fringe: Strip; front: boolean }[] = [];
  let scale = 1;
  const strip = (data: number[]): Strip => {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    return { vao, buffer, count: data.length / 4 };
  };
  const lay = ({ vao, count }: Strip) => {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, count);
  };
  return {
    /** Hangs these sheets; `size` is the scale of the drawing. */
    hang(sheets: readonly Sheet[], size: number) {
      for (const { body: a, fringe: b } of hung)
        for (const { vao, buffer } of [a, b]) {
          gl.deleteVertexArray(vao);
          gl.deleteBuffer(buffer);
        }
      scale = size;
      hung = sheets.map(({ edge, lead = [], tail = [], away, front = 0 }, n) => {
        // A sheet that lies in front is cut out beyond its edge; the others are cloth up to it.
        const far = front ? -front : 12000;
        const fill = [...lead, ...edge, ...tail].flatMap(([x, y]) => [
          ...[x, y, 0, 0],
          ...[x + away[0] * far, y + away[1] * far, 0, 0],
        ]);
        // The frayed band is wide, so it follows the line's general direction, not each notch: the
        // sides of a band that turned with every notch would cross each other.
        const calm = Math.max(2, Math.round((110 * size) / Math.hypot(...span(edge, 1, 0))));
        let along = n * 370;
        const fray = edge.flatMap(([x, y], i) => {
          const [dx, dy] = span(edge, i + calm, i - calm);
          const length = Math.hypot(dx, dy) || 1;
          // The normal points from the cloth to the paper.
          const side = (dy * away[0] - dx * away[1]) / length > 0 ? -1 : 1;
          const nx = (dy / length) * side;
          const ny = (-dx / length) * side;
          if (i) along += Math.hypot(...span(edge, i, i - 1)) / size;
          const v = along / reach.length;
          const [cloth, paper] = [reach.cloth * size, reach.paper * size];
          return [
            ...[x - nx * cloth, y - ny * cloth, 0, v],
            ...[x + nx * paper, y + ny * paper, 1, v],
          ];
        });
        return { body: strip(fill), fringe: strip(fray), front: front > 0 };
      });
    },
    /** The cloth itself. What lies on it comes next, and then its frayed edges. */
    body(size: Spot, { origin, shift, dry, touch, time, alpha }: ClothPose) {
      body.use({
        uSize: size,
        uOrigin: origin,
        uAlpha: alpha,
        uNoise: noiseTexture,
        uStrokes: textures.strokes,
        uShift: shift,
        uDry: dry,
        uTouch: touch,
        uTime: time,
        uScale: scale,
      });
      for (const sheet of hung) if (!sheet.front) lay(sheet.body);
      gl.bindVertexArray(null);
    },
    edges(size: Spot, origin: Spot) {
      fringe.use({ uSize: size, uOrigin: origin, uAlpha: 1, uEdge: textures.edge });
      for (const sheet of hung) if (!sheet.front) lay(sheet.fringe);
      gl.bindVertexArray(null);
    },
    /** Lays the paper that covers part of the picture: it clears the canvas down to the page. */
    cover(size: Spot, origin: Spot) {
      const common = { uSize: size, uOrigin: origin, uAlpha: 1, uEdge: textures.edge };
      gl.blendFunc(gl.ZERO, gl.ZERO);
      fringe.use(common);
      for (const sheet of hung) if (sheet.front) lay(sheet.body);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const sheet of hung) if (sheet.front) lay(sheet.fringe);
      gl.bindVertexArray(null);
    },
  };
}
