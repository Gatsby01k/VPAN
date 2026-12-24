import { bandPlate, mottoPlate, rotorPlate, type Face, type Pocket } from './engrave.ts';
import { createMesh, createTexture, type Gl } from './gl.ts';
import type { Materials, View } from './materials.ts';
import {
  chain,
  multiply,
  rotation,
  scaling,
  tau,
  translation,
  type Mat4,
  type Vec3,
} from './math.ts';
import { arc, lathe, merge, rod, sphere } from './shapes.ts';

/* The roulette of the cover as a real object: a brass spool that carries the network's cord, with
   the rotor set into its face. The radius is one, the axle points at the viewer. */

/** Radii shared with whatever sits on the wheel or passes through it. */
export const wheel = { pockets: [0.67, 0.42], track: 0.6, pearl: 0.05, drum: 0.87 } as const;
const lamp: Vec3 = [-0.42, 0.72, 0.56];
const basin = 0.392;

type Profile = Parameters<typeof lathe>[0][number];
const half = Math.PI / 2;
/** A round moulding: the profile goes over it from the outside in. */
const bead = (r: number, z: number, size: number, from = -half * 0.9, to = Math.PI * 0.95) =>
  arc([r, z], size, from, to, 9);

type WheelPose = {
  /** The whole wheel in the scene. */
  model: Mat4;
  /** The rotor's turn, in radians. */
  turn: number;
  /** The pearl: its angle round the wheel, its distance from the axle and its height. */
  pearl?: { angle: number; radius: number; height: number };
  /** The lit pocket under the pointer: its angle on the rotor and its strength. */
  glow?: readonly [number, number];
  alpha?: number;
};

export function createWheel(
  gl: Gl,
  materials: Materials,
  noise: WebGLTexture,
  plates: { face: Face; motto: string; pockets: readonly Pocket[]; size?: number },
) {
  const segments = 160;
  const wall: Profile = [
    [0.985, -0.3],
    [0.992, -0.19],
    [0.985, -0.08],
  ];
  const rearWall: Profile = [
    [0.985, -0.95],
    [0.99, -0.86],
    [0.985, -0.78],
  ];
  const stained = createMesh(gl, lathe([wall, rearWall], segments));
  const polished = createMesh(
    gl,
    lathe(
      [
        bead(0.965, -0.32, 0.034, -Math.PI * 0.7, half),
        [
          [0.955, -0.35],
          [0.9, -0.36],
          [wheel.drum - 0.02, -0.36],
        ],
        bead(0.972, -0.052, 0.03, -half * 0.8, Math.PI * 0.86),
        bead(0.808, 0.025, 0.013),
        bead(0.712, 0.028, 0.028, -0.5, Math.PI),
        bead(0.674, -0.066, 0.012),
        // The rear flange.
        bead(0.965, -0.765, 0.03, -half * 0.8, Math.PI * 0.86),
        [
          [0.945, -0.744],
          [0.9, -0.725],
          [wheel.drum - 0.02, -0.72],
        ],
        bead(0.965, -0.965, 0.03, -Math.PI * 0.7, half),
      ],
      segments,
    ),
  );
  const band = createMesh(
    gl,
    lathe(
      [
        [
          [0.962, -0.034],
          [0.884, 0.003],
          [0.812, 0.03],
        ],
      ],
      segments,
    ),
  );
  const motto = createMesh(
    gl,
    lathe(
      [
        [
          [0.802, 0.03],
          [0.73, 0.04],
        ],
      ],
      segments,
    ),
  );
  const well = createMesh(
    gl,
    lathe(
      [
        [
          [0.686, 0.028],
          [0.682, -0.03],
          [0.68, -0.072],
        ],
      ],
      segments,
    ),
  );
  const drum = createMesh(
    gl,
    lathe(
      [
        [
          [wheel.drum, -0.72],
          [wheel.drum, -0.36],
        ],
      ],
      segments,
    ),
  );
  const enamel = createMesh(
    gl,
    lathe(
      [
        [
          [wheel.pockets[0], -0.06],
          [0.54, -0.076],
          [wheel.pockets[1], -0.085],
        ],
        [
          [basin, -0.085],
          [0.26, -0.062],
          [0.1, -0.03],
        ],
      ],
      96,
    ),
  );
  const ring = createMesh(gl, lathe([bead(0.406, -0.078, 0.0155)], 128));
  // The turnstile: four arms with round ends and a stepped hub with an eye of black glass.
  const arm = [0, 1, 2, 3].map((i) => rotation('z', i * half));
  const rodShape = createMesh(gl, rod(0.075, 0.262, 0.0285, 28));
  const collar = createMesh(
    gl,
    lathe(
      [
        bead(0.027, 0, 0.0085, -half, half),
        [
          [0.027, 0.0085],
          [0.0, 0.0085],
        ],
      ],
      40,
    ),
  );
  const knob = createMesh(gl, sphere(0.056, 26));
  const hub = createMesh(
    gl,
    lathe(
      [
        [
          [0.118, -0.05],
          [0.12, -0.01],
        ],
        bead(0.108, 0.004, 0.0145, -0.6, half * 1.2),
        arc([0.0, -0.018], 0.104, 0.3, 1.32, 12),
        bead(0.031, 0.081, 0.0065, -0.8, Math.PI),
      ],
      72,
    ),
  );
  const eye = createMesh(gl, lathe([arc([0, 0.064], 0.032, 0.35, half, 8)], 48));
  const pearl = createMesh(gl, sphere(1, 30));
  const cast = createMesh(gl, merge(...[rod(0.0, 0.27, 0.03, 10)]));
  const ballCast = createMesh(gl, sphere(1, 12));

  const bandTexture = createTexture(gl, bandPlate(plates.face), { repeat: true });
  const mottoTexture = createTexture(gl, mottoPlate(plates.face, plates.motto), { repeat: true });
  const rotorTexture = createTexture(
    gl,
    rotorPlate(
      plates.face,
      plates.pockets,
      [wheel.pockets[0], wheel.pockets[1], basin],
      plates.size,
    ),
  );

  const raise = 0.012;
  const lie = rotation('y', half);
  const polish = {
    uPatina: 0,
    uStain: [2, 2],
    uWorn: 0,
    uCut: 0,
    uPlateScale: [1, 1],
    uShade: 1,
    uMatte: 0,
  };

  return {
    draw(view: View, { model, turn, pearl: ball, glow = [0, 0], alpha = 1 }: WheelPose) {
      const rotor = multiply(model, rotation('z', turn));
      const common = {
        uViewProject: view.viewProject,
        uEye: view.eye,
        uNoise: noise,
        uAlpha: alpha,
      };
      // The lamp stays with the room, so the wheel sees it from wherever it is turned.
      const light: Vec3 = [
        (model[0] * lamp[0] + model[1] * lamp[1] + model[2] * lamp[2]) /
          Math.hypot(model[0], model[1], model[2]),
        (model[4] * lamp[0] + model[5] * lamp[1] + model[6] * lamp[2]) /
          Math.hypot(model[4], model[5], model[6]),
        (model[8] * lamp[0] + model[9] * lamp[1] + model[10] * lamp[2]) /
          Math.hypot(model[8], model[9], model[10]),
      ];

      const { brass, enamel: lacquer, wound, pearl: nacre, contour, cast: shadow } = materials;
      wound.use({ ...common, uModel: model, uTurns: 11 });
      drum.draw();
      brass.use({
        ...common,
        ...polish,
        uModel: model,
        uPlate: bandTexture,
        uFray: [3, 1, 0.5],
        uPatina: 0.44,
        uStain: [6, 0.5],
        uWorn: 1,
        uMatte: 0.62,
      });
      stained.draw();
      brass.use({ uPatina: 0.14, uStain: [6, 0.1], uFray: [5, 0.3, 0.32], uWorn: 0.7, uMatte: 0 });
      polished.draw();
      brass.use({ uShade: 0.36, uPatina: 0.42 });
      well.draw();
      brass.use({
        uShade: 1,
        uCut: 1,
        uPlate: bandTexture,
        uPlateScale: [-4, 1],
        uPatina: 0.2,
        uStain: [5, 0.25],
        uWorn: 0,
        uFray: [4, 0.4, 0.4],
      });
      band.draw();
      brass.use({
        uCut: 2,
        uPlate: mottoTexture,
        uPlateScale: [-2, 1],
        uPatina: 0.09,
        uStain: [8, 0.12],
        uWorn: 0.5,
      });
      motto.draw();

      lacquer.use({
        ...common,
        uModel: rotor,
        uPlate: rotorTexture,
        uOuter: wheel.pockets[0],
        uTurn: [Math.cos(turn), Math.sin(turn)],
        uLight: light,
        uGlow: glow,
      });
      enamel.draw();
      brass.use({
        ...common,
        ...polish,
        uPlate: bandTexture,
        uModel: rotor,
        uFray: [6, 0.4, 0.3],
        uWorn: 0.4,
      });
      ring.draw();

      gl.enable(gl.BLEND);
      gl.depthFunc(gl.LESS);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      const armAt = arm.map((m) => chain(rotation('z', turn), m, translation(0, 0, raise)));
      for (const part of armAt) {
        shadow.use({ ...common, uModel: model, uPart: part, uLight: light });
        cast.draw();
        shadow.use({ uPart: chain(part, translation(0.3, 0, 0), scaling(0.056)) });
        ballCast.draw();
      }
      shadow.use({
        uPart: chain(rotation('z', turn), translation(0, 0, 0.02), scaling(0.118, 0.118, 0.05)),
      });
      ballCast.draw();
      const ballAt = ball && [
        Math.sin(ball.angle) * ball.radius,
        Math.cos(ball.angle) * ball.radius,
        ball.height,
      ];
      if (ballAt) {
        shadow.use({
          uPart: chain(translation(ballAt[0], ballAt[1], ballAt[2]), scaling(wheel.pearl)),
        });
        ballCast.draw();
      }
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);

      brass.use({ ...common, ...polish, uPlate: bandTexture, uFray: [1, 1, 0.75] });
      for (const part of armAt) {
        const base = multiply(model, part);
        brass.use({ uModel: base, uFray: [2, 0.22, 0.5] });
        rodShape.draw();
        for (const x of [0.092, 0.25]) {
          brass.use({ uModel: chain(base, translation(x, 0, 0), lie) });
          collar.draw();
        }
        brass.use({ uModel: chain(base, translation(0.3, 0, 0)), uFray: [1, 1, 0.8] });
        knob.draw();
      }
      brass.use({ uModel: rotor, uFray: [2, 0.5, 0.6] });
      hub.draw();
      materials.glass.use({ ...common, uModel: rotor });
      eye.draw();
      if (ballAt) {
        nacre.use({
          ...common,
          uModel: chain(model, translation(ballAt[0], ballAt[1], ballAt[2]), scaling(wheel.pearl)),
        });
        pearl.draw();
      }

      // Ink contours, drawn last so they stay outside the shapes.
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      contour.use({ ...common, uScreen: view.screen, uLine: 1.5 * view.pixel, uModel: model });
      stained.draw();
      polished.draw();
      contour.use({ uModel: rotor });
      hub.draw();
      for (const part of armAt) {
        const base = multiply(model, part);
        contour.use({ uModel: base });
        rodShape.draw();
        contour.use({ uModel: chain(base, translation(0.3, 0, 0)) });
        knob.draw();
      }
      if (ballAt) {
        contour.use({
          uModel: chain(model, translation(ballAt[0], ballAt[1], ballAt[2]), scaling(wheel.pearl)),
        });
        pearl.draw();
      }
      gl.disable(gl.CULL_FACE);
    },
  };
}
/** The angle of a pocket on the rotor; the house pocket stands at the top. */
export const pocketAngle = (index: number, count = 16) => (index / count) * tau;
