import { createProgram, type Gl } from './gl.ts';
import { inks, noise } from './glsl.ts';
import { fullVertex } from './materials.ts';

/* The inside of the spool: a shaft wound with the pink cord. Each pixel finds its own place on the
   wall, so the strands stay sharp however fast we fall. At the far end a brass eyelet opens onto
   the page itself: there the picture is left transparent. */

const fragment = /* glsl */ `
${noise}
${inks}
uniform vec2 uScreen;    // device pixels
uniform vec2 uCentre;    // in device pixels from the bottom left
uniform float uEye;      // the opening we look through, in device pixels
uniform float uFocal;
uniform float uDepth;    // how far the way out is, in radii of the shaft
uniform float uTravel;
uniform vec2 uLook;
uniform float uTime;
out vec4 colour;
void main() {
  vec2 at = gl_FragCoord.xy - uCentre;
  float opening = smoothstep(uEye, uEye - 1.5, length(at));
  if (opening <= 0.) discard;
  vec2 p = at / uFocal;
  // The shaft bends a little towards the hand; its end stays where it is.
  float r = max(length(p), 1e-4);
  float z = 1. / r;
  vec2 bend = uLook * .055 * (1. - exp(-z * .16));
  float open = uFocal / uDepth;
  bend *= smoothstep(.0, .5, 1. - min(1., open / (uScreen.y * .5)));
  r = max(length(p - bend), 1e-4);
  z = 1. / r;
  float away = uDepth - z;
  if (away < 0.) {
    colour = vec4(0.);
    return;
  }
  float turn = atan(p.y - bend.y, p.x - bend.x) / 6.28318;
  float s = z + uTravel;
  float twist = turn + s * .018;
  float strand = s * 2.3 + twist;
  float wide = fwidth(s * 2.3);
  float across = fract(strand) * 2. - 1.;
  float round = sqrt(max(0., 1. - across * across));
  // The lamp stands behind us, a little to the left; the page shines in from the front.
  float side = dot(normalize(p - bend + 1e-5), normalize(vec2(-.55, .8))) * .5 + .5;
  float lamp = exp(-z * .20) * (.35 + .75 * side);
  float page = exp(-away * .62) * 1.25;
  float light = lamp + page * (.55 + .45 * smoothstep(-.6, .8, across));
  float tone = round * light + (grain(vec2(twist * 9., strand * .5)).r - .5) * .16;
  vec3 c = mix(vec3(.10, .0, .04), vec3(.42, .008, .19), cut(.12, tone));
  c = mix(c, vec3(.76, .015, .35), cut(.28, tone));
  c = mix(c, vec3(1., .05, .47), cut(.50, tone));
  c = mix(c, vec3(1., .44, .70), cut(.80, tone));
  float stitch = fract(twist * 46. + across * .42);
  float dash = smoothstep(.32, .26, abs(stitch - .5) * 1.15) * smoothstep(.6, .4, abs(across + .1));
  c = mix(c, vec3(1., .60, .79), dash * .55 * smoothstep(.2, .5, tone));
  // Far strands melt into one tone instead of flickering.
  vec3 mean = mix(vec3(.16, .0, .07), vec3(.86, .02, .40), clamp(light * .8, 0., 1.));
  c = mix(c, mean, smoothstep(.25, .7, wide));
  c *= mix(.12, 1., clamp(light * 1.6, 0., 1.));
  // The eyelet at the way out.
  float rim = smoothstep(.16, .14, away / uDepth * 2.2);
  float ring = clamp(away / uDepth * 2.2 / .15, 0., 1.);
  float glint = sin(ring * 3.1416) * (.38 + .62 * side) + (grain(vec2(turn * 3., .2)).r - .5) * .25;
  c = mix(c, brass(clamp(glint, 0., 1.)), rim);
  c = mix(c, INK, smoothstep(.10, .0, abs(ring - 1.)) * rim * .9);
  colour = vec4(c, 1.) * opening;
}`;

type TunnelPose = {
  centre: readonly [number, number];
  eye: number;
  focal: number;
  depth: number;
  look: readonly [number, number];
  time: number;
};

export function createTunnel(gl: Gl, noiseTexture: WebGLTexture) {
  const program = createProgram(gl, fullVertex, fragment);
  const nothing = gl.createVertexArray();
  return {
    /** Sizes are device pixels. Nothing is painted where the way out is. */
    draw(screen: readonly [number, number], { centre, eye, focal, depth, look, time }: TunnelPose) {
      program.use({
        uNoise: noiseTexture,
        uScreen: screen,
        uCentre: centre,
        uEye: eye,
        uFocal: focal,
        uDepth: depth,
        uTravel: 90 - depth + time * 0.05,
        uLook: look,
        uTime: time,
      });
      gl.bindVertexArray(nothing);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
  };
}
