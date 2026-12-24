/* The inks and the lamp every material shares. The cover is drawn with a few flat inks whose
   borders are torn by hand, so the shaders work the same way: a continuous tone is cut into
   steps, and a noise plate frays the cut. */

export const noise = /* glsl */ `
uniform sampler2D uNoise;
vec4 grain(vec2 at) { return texture(uNoise, at); }
`;

export const inks = /* glsl */ `
const vec3 INK = vec3(.063, .035, .02);
const vec3 PINK = vec3(1., .0, .43);
const vec3 PAPER = vec3(.973, .925, .858);
float cut(float edge, float value) {
  float w = max(fwidth(value) * .8, .004);
  return smoothstep(edge - w, edge + w, value);
}
/* Brass as the cover paints it: ink, burnt sienna, orange, gold, straw and bare paper. */
vec3 brass(float tone) {
  vec3 c = INK;
  c = mix(c, vec3(.33, .145, .03), cut(.16, tone));
  c = mix(c, vec3(.70, .385, .085), cut(.29, tone));
  c = mix(c, vec3(.878, .56, .18), cut(.44, tone));
  c = mix(c, vec3(.945, .70, .335), cut(.62, tone));
  c = mix(c, vec3(.99, .855, .56), cut(.80, tone));
  c = mix(c, vec3(1., .97, .86), cut(.93, tone));
  return c;
}
/* The studio reflected in the metal: a lamp up on the left, a tall window on the right, and a
   dark table whose edge is the ragged horizon in every polished ball. */
float studio(vec3 r, float fray) {
  float up = r.y * .82 + r.z * .3 + r.x * -.12;
  float h = up + fray * .22;
  float tone = .46 + .3 * smoothstep(-.2, 1., h);
  float table = smoothstep(.13, .05, h) * smoothstep(-.62, -.5, h + fray * .1);
  tone = mix(tone, .07, table);
  float below = smoothstep(-.5, -.62, h + fray * .1);
  tone = mix(tone, .5 + .16 * smoothstep(-.7, -1., up), below);
  vec3 lamp = normalize(vec3(-.42, .72, .56));
  float glare = dot(r, lamp) + fray * .018;
  tone = mix(tone, .86, smoothstep(.80, .84, glare));
  tone = mix(tone, 1., smoothstep(.925, .94, glare));
  float window = smoothstep(.13, .09, abs(r.x - .72 + fray * .05)) * smoothstep(-.1, .1, r.y);
  return mix(tone, .9, window * .8);
}
`;
