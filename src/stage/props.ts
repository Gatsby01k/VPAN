import { createMesh, createProgram, type Gl, type Mesh, type Uniform } from './gl.ts';
import type { Materials, View } from './materials.ts';
import { chain, multiply, rotation, scaling, translation, type Mat4, type Vec3 } from './math.ts';
import { arc, grid, lathe } from './shapes.ts';

/* Small things the scenes share: a soft shadow on the paper and the brass eyelet the cord is sewn
   through. */

const shadeVertex = /* glsl */ `
layout(location = 0) in vec3 aPosition;
uniform mat4 uViewProject;
uniform mat4 uModel;
out vec2 vAt;
void main() {
  vAt = aPosition.xy * 2.;
  gl_Position = uViewProject * (uModel * vec4(aPosition, 1.));
}`;
const shadeFragment = /* glsl */ `
in vec2 vAt;
uniform float uAlpha;
uniform vec3 uTint;
out vec4 colour;
void main() {
  float r = dot(vAt, vAt);
  float a = pow(max(0., 1. - r), 1.6) * uAlpha;
  colour = vec4(uTint * a, a);
}`;

export function createProps(gl: Gl, materials: Materials, noise: WebGLTexture) {
  const shade = createProgram(gl, shadeVertex, shadeFragment);
  const flat = createMesh(gl, grid(1, 1));
  const half = Math.PI / 2;
  const ring = createMesh(
    gl,
    lathe([arc([0.77, 0], 0.23, -half * 0.6, Math.PI + half * 0.7, 18)], 72),
  );
  const hole = createMesh(
    gl,
    lathe(
      [
        [
          [0.66, -0.02],
          [0, -0.02],
        ],
      ],
      48,
    ),
  );
  // A plumb bob: a ring to tie it by, a turned body and a point.
  const plumb = createMesh(
    gl,
    lathe(
      [
        arc([0, 0.96], 0.12, -half, half, 10),
        [
          [0.07, 0.86],
          [0.1, 0.8],
          [0.1, 0.72],
        ],
        arc([0.16, 0.66], 0.06, -half, half, 8),
        [
          [0.13, 0.6],
          [0.3, 0.44],
          [0.36, 0.26],
          [0.33, 0.06],
          [0.2, -0.3],
          [0.08, -0.72],
          [0, -1],
        ],
      ],
      40,
    ),
  );
  const polish = {
    uFray: [2, 0.6, 0.5],
    uPatina: 0,
    uStain: [2, 2],
    uWorn: 0.4,
    uCut: 0,
    uPlateScale: [1, 1],
    uShade: 1,
    uMatte: 0,
  };
  const outline = (common: Record<string, Uniform>, view: View, mesh: Mesh) => {
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    materials.contour.use({ ...common, uScreen: view.screen, uLine: 1.25 * view.pixel });
    mesh.draw();
    gl.disable(gl.CULL_FACE);
  };
  return {
    /** The brass weight at the end of the cord; `model` puts its point down the y axis. */
    plumb(view: View, model: Mat4, alpha = 1) {
      const common = {
        uViewProject: view.viewProject,
        uEye: view.eye,
        uNoise: noise,
        uAlpha: alpha,
        uModel: multiply(model, rotation('x', -half)),
      };
      materials.brass.use({ ...common, ...polish, uPlate: noise });
      plumb.draw();
      outline(common, view, plumb);
    },
    /** A soft shadow lying where `model` puts a square one unit wide. */
    shade(view: View, model: Mat4, strength: number, tint: Vec3 = [0.16, 0.07, 0.03]) {
      shade.use({ uViewProject: view.viewProject, uModel: model, uAlpha: strength, uTint: tint });
      flat.draw();
    },
    /** A brass eyelet, `radius` units from its middle to its rim. */
    eyelet(view: View, at: Vec3, radius: number, turn: Mat4, { alpha = 1, open = false } = {}) {
      const model = chain(translation(...at), turn, scaling(radius));
      const common = {
        uViewProject: view.viewProject,
        uEye: view.eye,
        uNoise: noise,
        uAlpha: alpha,
        uModel: model,
      };
      if (!open) {
        materials.contour.use({ ...common, uScreen: view.screen, uLine: 0 });
        hole.draw();
      }
      materials.brass.use({ ...common, ...polish, uPlate: noise });
      ring.draw();
      outline(common, view, ring);
    },
  };
}
export type Props = ReturnType<typeof createProps>;
