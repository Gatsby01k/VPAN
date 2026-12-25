import { createMesh, createProgram, type Gl } from './gl.ts';
import type { View } from './materials.ts';
import { chain, ramp, rotation, scaling, translation, type Vec3 } from './math.ts';
import { grid } from './shapes.ts';

/* The boy. A cut-out drawing stands in the scene like a stage flat, and the shader bends it: the
   head leans round the neck, the eyes follow, the lids close, the chest rises. */

/** Places on a drawing, in its own pixels. */
export type Anatomy = {
  size: readonly [number, number];
  /** The head turns round the pivot; the ellipse says what counts as head. */
  head?: {
    pivot: readonly [number, number];
    centre: readonly [number, number];
    reach: readonly [number, number];
  };
  /** Centre and radii of each eye. */
  eyes?: readonly (readonly [number, number, number, number])[];
  /** The face's lean on the drawing, so the lids close along it. */
  lean?: number;
  /** The chest's centre and radius. */
  chest?: readonly [number, number, number];
  skin?: Vec3;
};

type Gesture = {
  /** The head's extra lean in radians. */
  nod?: number;
  /** Where the eyes look, each axis from -1 to 1. */
  look?: readonly [number, number];
  /** How far the lids are closed. */
  blink?: number;
  /** The breath, from -1 to 1. */
  breath?: number;
};

const vertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
layout(location = 2) in vec2 aUv;
uniform mat4 uViewProject;
uniform mat4 uModel;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = uViewProject * (uModel * vec4(aPosition, 1.));
}`;

/** The shader's part that bends a drawing: `portrait` reads it at a place, in shares of its size. */
export const portraitShader = /* glsl */ `
uniform sampler2D uPicture;
uniform vec2 uSize;
uniform vec4 uHead;     // centre and reach
uniform vec3 uPivot;    // the neck, and the lean of the head
uniform vec4 uEyeA;
uniform vec4 uEyeB;
uniform vec4 uSight;    // where the eyes look, the lids, the lean of the face
uniform vec4 uChest;    // centre, radius, breath
uniform vec3 uSkin;
mat2 turn(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
vec2 glance(vec2 p, vec4 eye) {
  if (eye.z <= 0.) return p;
  vec2 d = (p - eye.xy) / eye.zw;
  float inside = smoothstep(1.02, .52, length(d));
  return p - uSight.xy * eye.zw * .30 * inside;
}
void lid(inout vec4 c, vec2 p, vec4 eye) {
  if (eye.z <= 0. || uSight.z <= 0.) return;
  vec2 d = turn(-uSight.w) * (p - eye.xy) / (eye.zw * 1.16);
  float r = length(d);
  if (r > 1.) return;
  float edge = mix(-1.1, .52, uSight.z) + d.x * d.x * .28;
  float over = smoothstep(edge + .06, edge - .04, d.y) * smoothstep(1., .9, r);
  c.rgb = mix(c.rgb, uSkin * c.a, over);
  float lash = smoothstep(.13, .06, abs(d.y - edge)) * smoothstep(1., .9, r);
  c.rgb = mix(c.rgb, vec3(.05, .03, .03) * c.a, lash);
}
vec4 portrait(vec2 at, vec4 part) {
  vec2 p = at * uSize;
  vec2 b = (p - uChest.xy) / max(uChest.z, 1.);
  p.y += uChest.w * uSize.y * .0055 * exp(-dot(b, b) * 1.4);
  vec2 h = (p - uHead.xy) / max(uHead.zw, vec2(1.));
  float held = smoothstep(1.25, .8, length(h));
  p = uPivot.xy + turn(-uPivot.z * held) * (p - uPivot.xy);
  vec2 q = glance(glance(p, uEyeA), uEyeB);
  // A little sharper than the card would choose: a drawing in ink must not go soft when it shrinks.
  vec4 c = texture(uPicture, part.xy + q / uSize * part.zw, -.5);
  lid(c, p, uEyeA);
  lid(c, p, uEyeB);
  return c;
}
`;

const none = [0, 0, 0, 0] as const;
/** What `portraitShader` needs to know to draw this drawing in this moment. */
export const portraitUniforms = (
  { size, head, eyes = [], lean = 0, chest, skin = [1, 0.75, 0.486] }: Anatomy,
  { nod = 0, look = [0, 0], blink = 0, breath = 0 }: Gesture,
) => ({
  uSize: size,
  uHead: head ? [...head.centre, ...head.reach] : [-1e5, -1e5, 1, 1],
  uPivot: head ? [...head.pivot, nod] : [0, 0, 0],
  uEyeA: eyes[0] ?? none,
  uEyeB: eyes[1] ?? none,
  uSight: [look[0], look[1], blink, lean],
  uChest: chest ? [...chest, breath] : [0, 0, 1, 0],
  uSkin: skin,
});

/** The lids at this moment, `since` seconds after a blink began. */
export const lids = (since: number) =>
  since <= 0 || since >= 0.2 ? 0 : ramp(0, 0.07, since) * (1 - ramp(0.09, 0.2, since));

const fragment = /* glsl */ `
${portraitShader}
in vec2 vUv;
uniform vec4 uPart;     // the part of the sheet this drawing takes: its corner and its size
uniform float uDusk;
uniform float uAlpha;
out vec4 colour;
void main() {
  vec4 c = portrait(vUv, uPart);
  c.rgb *= 1. - uDusk;
  colour = c * uAlpha;
  if (colour.a < .003) discard;
}`;

export function createFigures(gl: Gl) {
  const program = createProgram(gl, vertex, fragment);
  const flat = createMesh(gl, grid(1, 1));
  const whole = [0, 0, 1, 1] as const;
  return {
    /** Draws a drawing `width` units wide with its middle at `at`. */
    draw(
      view: View,
      picture: { texture: WebGLTexture; anatomy: Anatomy },
      place: {
        at: Vec3;
        width: number;
        turn?: number;
        alpha?: number;
        dusk?: number;
        /** The part of the sheet the drawing takes, in shares: its corner and its size. */
        part?: readonly [number, number, number, number];
      },
      gesture: Gesture = {},
    ) {
      const { size } = picture.anatomy;
      const height = (place.width * size[1]) / size[0];
      program.use({
        uViewProject: view.viewProject,
        uModel: chain(
          translation(...place.at),
          rotation('z', place.turn ?? 0),
          scaling(place.width, height, 1),
        ),
        uPicture: picture.texture,
        ...portraitUniforms(picture.anatomy, gesture),
        uPart: place.part ?? whole,
        uDusk: place.dusk ?? 0,
        uAlpha: place.alpha ?? 1,
      });
      flat.draw();
    },
  };
}
export type Figures = ReturnType<typeof createFigures>;
