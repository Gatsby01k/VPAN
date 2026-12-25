import { createProgram, type Gl } from './gl.ts';
import { inks, noise } from './glsl.ts';
import type { Mat4, Vec3 } from './math.ts';

/* The materials of the drawn world. Each one is a small program that turns light into the few
   inks of the cover. */

/** What every draw call needs to know about the camera and the picture. */
export type View = {
  viewProject: Mat4;
  eye: Vec3;
  /** The canvas in device pixels. */
  screen: readonly [number, number];
  /** Device pixels to one CSS pixel. */
  pixel: number;
  time: number;
};

const solidVertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
uniform mat4 uViewProject;
uniform mat4 uModel;
out vec3 vAt;
out vec3 vNormal;
out vec3 vLocal;
out vec2 vUv;
void main() {
  vec4 at = uModel * vec4(aPosition, 1.);
  vAt = at.xyz;
  vNormal = mat3(uModel) * aNormal;
  vLocal = aPosition;
  vUv = aUv;
  gl_Position = uViewProject * at;
}`;

/* The black contour: the same mesh a little fatter, seen from behind. */
const contourVertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProject;
uniform mat4 uModel;
uniform vec2 uScreen;
uniform float uLine;
void main() {
  gl_Position = uViewProject * (uModel * vec4(aPosition, 1.));
  vec2 away = (mat3(uViewProject) * (mat3(uModel) * aNormal)).xy;
  gl_Position.xy += normalize(away + 1e-5) * uLine * 2. / uScreen * gl_Position.w;
  gl_Position.z += .0004 * gl_Position.w;
}`;
const contourFragment = /* glsl */ `
${inks}
uniform float uAlpha;
out vec4 colour;
void main() { colour = vec4(INK, 1.) * uAlpha; }`;

const brassFragment = /* glsl */ `
${noise}
${inks}
in vec3 vAt;
in vec3 vNormal;
in vec2 vUv;
uniform vec3 uEye;
uniform vec3 uFray;    // how often the tear repeats round and along the turn, and how deep it goes
uniform float uPatina; // the share of the surface eaten by ink
uniform vec2 uStain;   // the size of the stains
uniform float uWorn;   // hairline scratches round the turn
uniform sampler2D uPlate;
uniform vec2 uPlateScale;
uniform int uCut;      // 0 plain, 1 raised lines over ink, 2 letters cut into metal
uniform float uShade;
uniform float uMatte;  // how much of the reflection is lost to an old, dull surface
uniform float uAlpha;
out vec4 colour;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  if (dot(n, v) < 0.) n = -n;
  float edge = 1. - dot(n, v);
  vec4 tear = grain(vUv * uFray.xy);
  float fray = (tear.r - .5) * 2.;
  float tone = studio(reflect(-v, n), fray * uFray.z);
  float dull = .47 + .2 * dot(n, normalize(vec3(-.42, .72, .56))) + fray * .1;
  tone = mix(tone, dull, uMatte);
  float scratch = grain(vec2(vUv.x * 2., vUv.y * 3.1)).g;
  tone -= uWorn * .34 * cut(.60, scratch) * step(.12, tone);
  tone += uWorn * .2 * cut(.67, grain(vec2(vUv.x * 3. + .37, vUv.y * 2.3)).g);
  float age = grain(vUv * uStain).b * .74 + grain(vUv * uStain * 4.).a * .34;
  float stain = uPatina > 0. ? cut(1. - uPatina, age) : 0.;
  // A thin line of light where the metal turns away: the engraver's rim light.
  tone = mix(tone, max(tone, .52), smoothstep(.80, .88, edge));
  tone *= uShade;
  vec3 c = brass(tone);
  c = mix(c, brass(min(tone, .1)), stain);
  if (uCut > 0) {
    vec3 mark = texture(uPlate, vUv * uPlateScale).rgb;
    if (uCut == 1) {
      vec3 bed = mix(INK, vec3(.17, .115, .045), smoothstep(.2, .9, tone));
      vec3 lit = brass(clamp(tone * .55 + .42, 0., .96));
      c = mix(bed, lit, smoothstep(.2, .55, mark.r) * (1. - stain * .8));
      c = mix(c, INK, smoothstep(.3, .6, mark.g));
    } else c = mix(c, INK * 1.2, smoothstep(.3, .62, mark.g) * .92);
  }
  colour = vec4(c, 1.) * uAlpha;
}`;

const enamelFragment = /* glsl */ `
${noise}
${inks}
in vec3 vAt;
in vec3 vNormal;
in vec3 vLocal;
uniform vec3 uEye;
uniform sampler2D uPlate;
uniform float uOuter;
uniform vec2 uTurn;    // cosine and sine of the rotor's turn
uniform vec3 uLight;   // the lamp in the wheel's own space
uniform vec2 uGlow;    // the lit pocket: its angle and strength
uniform float uAlpha;
out vec4 colour;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  vec3 r = reflect(-v, n);
  float radius = length(vLocal.xy);
  vec3 p = texture(uPlate, vLocal.xy * vec2(.5, -.5) / uOuter + .5).rgb;
  float fray = (grain(vLocal.xy * 1.7).r - .5) * 2.;
  float tone = studio(r, fray * .5);
  vec2 still = mat2(uTurn.x, uTurn.y, -uTurn.y, uTurn.x) * vLocal.xy / max(radius, 1e-4);
  // Lacquer: nearly black, with a soft sheen that turns against the wheel.
  float sheen = pow(max(0., dot(still, normalize(vec2(-.5, .85)))), 5.) + .5 * pow(max(0., dot(still, normalize(vec2(.6, -.8)))), 9.);
  float dust = grain(vLocal.xy * 6.).a;
  vec3 black = vec3(.046, .042, .042) + vec3(.075, .07, .068) * (sheen * .9 + p.b * 1.6) * (.6 + dust * .7);
  float isPink = smoothstep(.35, .65, p.g);
  float isGold = smoothstep(.75, .95, p.b);
  float lines = smoothstep(.3, .7, p.r);
  vec3 pink = mix(vec3(.80, .0, .33), vec3(1., .02, .44), smoothstep(.1, .7, .45 + sheen * .5 + (dust - .5) * .5));
  vec3 c = mix(black, pink, isPink * (1. - isGold));
  c = mix(c, brass(.3 + tone * .55), isGold * (1. - isPink));
  c = mix(c, INK, isGold * isPink);
  c = mix(c, mix(brass(clamp(tone * .5 + .42, .45, .95)), PAPER, isPink), lines);
  // The wall of the well throws its shadow over the pockets on the lamp's side.
  float wall = smoothstep(.0, .07, uOuter - radius - .055 * max(0., dot(still, normalize(uLight.xy + 1e-5))));
  c *= mix(.3, 1., wall);
  // The pocket under the pointer lights up.
  float lit = dot(normalize(vLocal.xy + 1e-5), vec2(sin(uGlow.x), cos(uGlow.x)));
  float pocket = smoothstep(cos(.2), cos(.185), lit) * step(.40, radius);
  c = mix(c, c * 1.12 + vec3(.05, .03, .02), pocket * uGlow.y);
  colour = vec4(c, 1.) * uAlpha;
}`;

const woundFragment = /* glsl */ `
${noise}
${inks}
in vec3 vAt;
in vec3 vNormal;
in vec2 vUv;
uniform vec3 uEye;
uniform float uTurns;
uniform float uAlpha;
out vec4 colour;
void main() {
  float strand = vUv.y * uTurns + vUv.x;
  float across = fract(strand) * 2. - 1.;
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  float round = sqrt(max(0., 1. - across * across));
  float light = dot(n, normalize(vec3(-.42, .72, .56))) * .5 + .5;
  float tone = round * (.35 + .75 * light) + (grain(vec2(vUv.x * 9., strand)).r - .5) * .18;
  vec3 c = mix(vec3(.16, .0, .06), vec3(.55, .012, .25), cut(.34, tone));
  c = mix(c, vec3(.86, .025, .40), cut(.55, tone));
  c = mix(c, vec3(1., .14, .53), cut(.86, tone));
  // The braid: short light stitches laid across the strand.
  float stitch = fract(vUv.x * 110. + across * .42);
  float dash = smoothstep(.30, .26, abs(stitch - .5) * 1.1) * smoothstep(.55, .4, abs(across + .12));
  c = mix(c, vec3(1., .45, .70), dash * .34 * smoothstep(.4, .8, tone));
  float shelter = smoothstep(.0, .16, vUv.y) * smoothstep(1., .84, vUv.y);
  c *= mix(.35, 1., shelter);
  colour = vec4(c, 1.) * uAlpha;
}`;

const pearlFragment = /* glsl */ `
${noise}
${inks}
in vec3 vAt;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uAlpha;
out vec4 colour;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  vec3 lamp = normalize(vec3(-.42, .72, .56));
  float fray = (grain(n.xy * .4).r - .5) * .12;
  float light = dot(n, lamp) + fray;
  vec3 c = mix(vec3(.56, .50, .44), vec3(.80, .75, .67), cut(-.45, light));
  c = mix(c, vec3(.93, .89, .82), cut(-.02, light));
  c = mix(c, vec3(.985, .965, .92), cut(.45, light));
  c = mix(c, vec3(1.), cut(.962, dot(reflect(-v, n), lamp) + fray * .3));
  c = mix(c, vec3(.99, .93, .84), smoothstep(.72, .86, 1. - dot(n, v)) * .8);
  colour = vec4(c, 1.) * uAlpha;
}`;

const glassFragment = /* glsl */ `
${inks}
in vec3 vAt;
in vec3 vNormal;
uniform vec3 uEye;
uniform float uAlpha;
out vec4 colour;
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(uEye - vAt);
  float glare = dot(reflect(-v, n), normalize(vec3(-.42, .72, .56)));
  vec3 c = mix(INK * .6, vec3(.42, .2, .05), cut(.42, -reflect(-v, n).y + .1));
  c = mix(c, vec3(.95, .72, .42), cut(.86, glare));
  c = mix(c, vec3(1., .98, .94), cut(.94, glare));
  colour = vec4(c, 1.) * uAlpha;
}`;

/* The shadow a piece throws on the bed of the wheel: every point slides along the lamp's ray
   until it lies on the enamel, whose height depends on the distance from the axle. */
const castVertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProject;
uniform mat4 uModel;   // the wheel
uniform mat4 uPart;    // the piece inside the wheel
uniform vec3 uLight;
float bed(float r) {
  return r > .405 ? mix(-.085, -.06, (r - .42) / .25) : mix(-.03, -.085, smoothstep(.1, .4, r));
}
void main() {
  vec3 p = (uPart * vec4(aPosition, 1.)).xyz;
  vec2 slope = uLight.xy / max(uLight.z, .35);
  vec2 q = p.xy - slope * (p.z - bed(length(p.xy)));
  q = p.xy - slope * (p.z - bed(length(q)));
  gl_Position = uViewProject * uModel * vec4(q, bed(length(q)) + .0035, 1.);
}`;
const castFragment = /* glsl */ `
uniform float uAlpha;
out vec4 colour;
void main() { colour = vec4(vec3(.02, .008, .004), 1.) * .66 * uAlpha; }`;

export type Materials = ReturnType<typeof createMaterials>;
export function createMaterials(gl: Gl) {
  return {
    brass: createProgram(gl, solidVertex, brassFragment),
    enamel: createProgram(gl, solidVertex, enamelFragment),
    wound: createProgram(gl, solidVertex, woundFragment),
    pearl: createProgram(gl, solidVertex, pearlFragment),
    glass: createProgram(gl, solidVertex, glassFragment),
    contour: createProgram(gl, contourVertex, contourFragment),
    cast: createProgram(gl, castVertex, castFragment),
  };
}

/** Four sheets of cloudy noise in one repeating picture, drawn by the graphics card itself. They are
 *  bare until painted, and painting waits for the program: call it once `programsReady` has. */
export function createNoise(gl: Gl, size = 512) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texStorage2D(gl.TEXTURE_2D, Math.log2(size) + 1, gl.RGBA8, size, size);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const program = createProgram(
    gl,
    fullVertex,
    /* glsl */ `
in vec2 vUv;
out vec4 colour;
float hash(vec2 p, float seed) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973) + seed);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float value(vec2 p, float period, float seed) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float a = hash(mod(i, period), seed), b = hash(mod(i + vec2(1, 0), period), seed);
  float c = hash(mod(i + vec2(0, 1), period), seed), d = hash(mod(i + vec2(1, 1), period), seed);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float cloud(vec2 uv, vec2 scale, int octaves, float seed) {
  float sum = 0., weight = .5, total = 0.;
  for (int i = 0; i < octaves; i++) {
    // One period for both axes keeps the sheet seamless when the scales are whole numbers.
    vec2 p = uv * scale;
    vec2 k = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    float a = hash(mod(k, scale), seed), b = hash(mod(k + vec2(1, 0), scale), seed);
    float c = hash(mod(k + vec2(0, 1), scale), seed), d = hash(mod(k + vec2(1, 1), scale), seed);
    sum += weight * mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    total += weight;
    weight *= .52;
    scale *= 2.;
    seed += 7.13;
  }
  return sum / total;
}
void main() {
  colour = vec4(
    cloud(vUv, vec2(7., 5.), 6, .11),
    cloud(vUv, vec2(3., 64.), 3, .37),
    cloud(vUv, vec2(5., 5.), 7, .59),
    cloud(vUv, vec2(32., 32.), 4, .83));
  // Stretched so that every sheet uses the whole range.
  colour = clamp((colour - .5) * 1.75 + .5, 0., 1.);
}`,
  );
  const paint = () => {
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.viewport(0, 0, size, size);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    program.use({});
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteProgram(program.handle);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  return { texture, paint };
}

/** One triangle that covers the picture; needs no buffers. */
export const fullVertex = /* glsl */ `
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;
