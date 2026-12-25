import { pocketCodes } from '../components/wheel-pockets.ts';
import { createCloth } from './cloth.ts';
import { createCords, thread } from './cord.ts';
import type { Face } from './engrave.ts';
import { createFigures, lids, type Anatomy } from './figure.ts';
import { breathe, createTexture, programsReady, type Gl } from './gl.ts';
import { loadPicture } from './picture.ts';
import { createMaterials, createNoise, type View } from './materials.ts';
import {
  chain,
  clamp,
  damp,
  facing,
  lookAt,
  mix,
  mix3,
  multiply,
  perspective,
  ramp,
  rotation,
  scaling,
  tau,
  translation,
  type Vec3,
} from './math.ts';
import { createGrip } from './grip.ts';
import { createProps } from './props.ts';
import { createReel, type Lettering } from './reel.ts';
import { createStrip, type Strip, type StripCopies, type StripShot } from './strip.ts';
import { createRoulette, shortWay, type Pearl } from './roulette.ts';
import { coverSheets, type Spot } from './tear.ts';
import { coverAt, passageAt } from './timing.ts';
import { createTunnel } from './tunnel.ts';
import { createWheel, pocketAngle, wheel as wheelShape } from './wheel.ts';

/* The stage of the home page: one canvas under the text that draws the cloth, the boy, the wheel
   and the cord. The page tells it where its sections stand; the stage never moves the page. One
   unit is one CSS pixel at the depth of the page itself. */

export type Box = { left: number; top: number; width: number; height: number };
/** The cover. With a long receipt on it: how tall it stood before, and how far its drawing has stayed
    behind the page (`coverAt`). */
export type Cover = Box & { rest?: number; late?: number };
export type Shot = {
  /** The window, in CSS pixels. */
  width: number;
  height: number;
  /** A narrow window gets the composition of a tall page. */
  tall: boolean;
  time: number;
  dt: number;
  /** The pointer in the window, or nothing. */
  hand: Spot | null;
  cover: Cover | null;
  /** The line under the reply field, and the button at its end. */
  field?: Box | null;
  /** How tight the cord is pulled: 1 while the reader writes the reply address. */
  pull?: number;
  /** The dial: where its frame stands, the market it shows and the names as the page sets them. */
  dial?: { top: number; at: number; letters: Lettering } | null;
  /** The way through the eye of the wheel: the section and how far the reader is in it. */
  passage?: { top: number; progress: number } | null;
  /** The drawings along the cord, once the way through is open. */
  strip?: StripShot | null;
  /** One layer of the cover alone: how cover-cloth.webp and cover-group.webp were printed. */
  layer?: 'cloth' | 'group';
};

const sit: Anatomy = {
  size: [772, 672],
  head: { pivot: [486, 214], centre: [420, 110], reach: [150, 135] },
  eyes: [
    [414, 171, 14, 15],
    [469, 132, 16, 17],
  ],
  lean: -0.62,
  chest: [540, 250, 150],
};

/* The picture is composed for a window of 1440 by 900 and for a phone 390 wide. */
type Plan = {
  boy: { x: number; y: number; width: number };
  wheel: { x: number; y: number; r: number; normal: Vec3 };
  eyelet: readonly [number, number];
};
const corner = 752;
const wide: Plan = {
  boy: { x: 330, y: 575, width: 640 },
  wheel: { x: 600, y: 850, r: 292, normal: [0.5, 0.72, 0.47] },
  eyelet: [806, 700],
};
const tall: Plan = {
  boy: { x: 176, y: 430, width: 410 },
  wheel: { x: 268, y: 556, r: 152, normal: [0.42, 0.74, 0.52] },
  eyelet: [340, 602],
};

/** The wheel in the window: its middle and radius in CSS pixels. */
type Pose = { x: number; y: number; r: number; normal: Vec3; turn: number; pearl: Pearl };

type StageKit = {
  face: Face;
  motto: string;
  /** The window it opens in, and how many screen pixels make a CSS pixel there. */
  window: { width: number; height: number; tall: boolean; ratio: number };
};

/* The drawings have light copies for phones and for plain screens. The boy's is 900 pixels wide;
   while he is no wider than that on the screen, the other copies are sharp enough too. */
function copyFor({ width, height, tall: isTall, ratio }: StageKit['window']) {
  const scale = isTall ? width / 390 : Math.min(width / 1440, height / 900);
  const boy = (isTall ? tall : wide).boy.width * scale * ratio;
  return width < 700 || boy <= 900 ? '-s' : '';
}

/** Gives the canvas its pixels. A canvas that changes size makes the page wait for the graphics
 *  card, so it gets them before its context and keeps them. */
function fit(canvas: HTMLCanvasElement, width: number, height: number, ratio: number) {
  const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width === w && canvas.height === h) return;
  canvas.width = w;
  canvas.height = h;
}

export async function createStage(canvas: HTMLCanvasElement, kit: StageKit) {
  const { face, motto } = kit;
  fit(canvas, kit.window.width, kit.window.height, kit.window.ratio);
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  }) as Gl | null;
  if (!context) return null;
  const gl = context;
  const copy = copyFor(kit.window);
  const pictures = await Promise.all(
    ['tear', 'paint', 'boy-sit'].map((name) => loadPicture(`/assets/film/${name}${copy}.webp`)),
  );
  await breathe();
  const materials = createMaterials(gl);
  const { texture: noise, paint: paintNoise } = createNoise(gl);
  await breathe();
  const cloth = createCloth(gl, noise, {
    edge: createTexture(gl, pictures[0], { repeat: 'mirror' }),
    strokes: createTexture(gl, pictures[1], { repeat: true }),
  });
  const boy = { texture: createTexture(gl, pictures[2]), anatomy: sit };
  await breathe();
  const wheel = createWheel(gl, materials, noise, {
    face,
    motto,
    pockets: pocketCodes.map((code, i) => ({
      code,
      colour: i === 0 ? 'gold' : i % 2 ? 'pink' : 'black',
    })),
  });
  await breathe();
  const figures = createFigures(gl);
  const cords = createCords(gl, noise);
  const props = createProps(gl, materials, noise);
  const reel = createReel(gl);
  const tunnel = createTunnel(gl, noise);
  const roulette = createRoulette();
  const grip = createGrip(roulette);
  await programsReady(gl);
  paintNoise();

  let hung = '';
  let pixel = 1;
  let pull = 0;
  let blinkAt = 2.4;
  let wink = -1;
  let light = -1;
  const gaze = { x: 0.2, y: 0.1, nod: 0 };
  const touch = { x: 0, y: 0, press: 0 };
  const look = { x: 0, y: 0 };
  const plumb = { angle: 0, speed: 0, seen: 0 };
  let strip: Strip | null = null;
  let fetching: Promise<void> | null = null;

  const resize = (width: number, height: number, ratio: number) => {
    pixel = ratio;
    fit(canvas, width, height, ratio);
  };

  /** The group on the cover: the boy, the wheel and the cord stand together. */
  function coverGroup(shot: Shot, { left, top, width, height, rest = height, late = 0 }: Cover) {
    const { width: W, height: H } = shot;
    const S = shot.tall ? width / 390 : Math.min(width / 1440, rest / 900);
    // On a wide page it stands on the cover's foot and keeps to the tear's lowest corner.
    const gx = left + (shot.tall ? 0 : width * 0.522 - corner * S);
    const gy = top + (shot.tall ? 0 : late + rest - 900 * S);
    return {
      S,
      plan: shot.tall ? tall : wide,
      gx,
      gy,
      at: (x: number, y: number, z = 0): Vec3 => [gx + x * S - W / 2, H / 2 - gy - y * S, z * S],
    };
  }

  /** A point of the window, `z` pixels in front of the page. */
  const inWindow = (shot: Shot, x: number, y: number, z = 0): Vec3 => [
    x - shot.width / 2,
    shot.height / 2 - y,
    z,
  ];

  function coverPose(shot: Shot, box: Cover): Pose {
    const { plan, S, gx, gy } = coverGroup(shot, box);
    const { x, y, r, normal } = plan.wheel;
    return {
      x: gx + x * S,
      y: gy + y * S,
      r: r * S,
      normal,
      turn: roulette.turn,
      pearl: roulette.pearl,
    };
  }

  /** The pearl in the window. */
  function pearlSpot({ x, y, r, normal, pearl }: Pose): Spot {
    const m = facing(normal);
    const [u, v] = [Math.sin(pearl.angle) * pearl.radius, Math.cos(pearl.angle) * pearl.radius];
    return [x + r * (m[0] * u + m[4] * v), y - r * (m[1] * u + m[5] * v)];
  }

  /** The dial: the wheel stands at the foot of the window, the chosen pocket at its top. The left
      side is kept for the words. */
  function dialPose({ width: W, height: H, tall: isTall }: Shot, market: number): Pose {
    const between = market - Math.floor(market);
    const hop = Math.sin(between * Math.PI);
    const r = isTall ? Math.min(W * 0.84, H * 0.46) : Math.min(H * 0.68, W * 0.44);
    return {
      x: W * (isTall ? 0.77 : 0.695),
      y: isTall ? H * 1.02 : H + r * 0.1,
      r,
      normal: [0, 0.5, 0.866],
      turn: pocketAngle(market + 1),
      // The pearl stays under the point; the wheel turns beneath it and it hops the wall.
      pearl: {
        angle: Math.sin(between * tau) * 0.05,
        radius: wheelShape.track + 0.05 - hop * 0.03,
        height: -0.005 + hop * 0.06,
      },
    };
  }

  function blend(a: Pose, b: Pose, t: number): Pose {
    if (t <= 0) return a;
    if (t >= 1) return b;
    const arc = Math.sin(t * Math.PI);
    return {
      x: mix(a.x, b.x, t),
      y: mix(a.y, b.y, t),
      r: mix(a.r, b.r, t),
      normal: mix3(a.normal, b.normal, t),
      turn: a.turn + (shortWay(a.turn, b.turn) + tau) * t,
      pearl: {
        angle: a.pearl.angle + (shortWay(a.pearl.angle, b.pearl.angle) - tau * 2) * t,
        radius: mix(a.pearl.radius, b.pearl.radius, t) + arc * 0.05,
        height: mix(a.pearl.height, b.pearl.height, t) + arc * 0.03,
      },
    };
  }

  const modelOf = (shot: Shot, { x, y, r, normal }: Pose, z = 0) =>
    chain(translation(...inWindow(shot, x, y, z)), facing(normal), scaling(r));

  function drawWheel(view: View, shot: Shot, pose: Pose, glow = roulette.glow, z = 0) {
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    wheel.draw(view, { model: modelOf(shot, pose, z), turn: pose.turn, pearl: pose.pearl, glow });
    gl.disable(gl.DEPTH_TEST);
  }

  function drawCloth(shot: Shot, box: Cover) {
    const { width, height, left, top, rest, late = 0 } = box;
    const { dt, hand } = shot;
    const { S, gx, gy } = coverGroup(shot, box);
    const key = `${width}x${height}x${rest}${shot.tall}`;
    if (hung !== key) {
      hung = key;
      cloth.hang(coverSheets(width, height, shot.tall, rest), S * (shot.tall ? 0.72 : 1));
    }
    // The hand presses the cloth where it moves.
    if (hand) {
      const [x, y] = [hand[0] - left, hand[1] - top];
      const moved = Math.hypot(x - touch.x, y - touch.y) / Math.max(dt, 0.008);
      touch.press = damp(touch.press, clamp(moved / 900) * 0.9, 6, dt);
      touch.x = damp(touch.x, x, 14, dt);
      touch.y = damp(touch.y, y, 14, dt);
    } else touch.press = damp(touch.press, 0, 3, dt);
    cloth.body([shot.width, shot.height], {
      origin: [left, top],
      shift: [gx - left - 60 * S, gy - late - top + (shot.tall ? 172 : 40) * S],
      dry: 1e5,
      touch: [touch.x, touch.y, 210 * S, touch.press],
      time: shot.time,
      alpha: 1,
    });
  }

  function drawBoy(view: View, shot: Shot, box: Cover, shadow: number) {
    const { time, dt, hand } = shot;
    const { plan, S, at } = coverGroup(shot, box);
    const { boy: b, wheel: w } = plan;
    // The wheel's shadow falls on the paper and on the cloth alike.
    props.shade(
      view,
      chain(
        translation(...at(w.x + w.r * 0.34, w.y + w.r * 0.1)),
        scaling(w.r * 2.5 * S, w.r * 1.7 * S, 1),
      ),
      shadow,
    );
    const eyes = at(b.x + b.width * 0.086, b.y - b.width * 0.273);
    // While the pearl runs he cannot take his eyes off it.
    const seen = roulette.spinning ? pearlSpot(coverPose(shot, box)) : hand;
    const spot = seen ? inWindow(shot, ...seen) : null;
    const dx = spot ? spot[0] - eyes[0] : 220 * S;
    const dy = spot ? spot[1] - eyes[1] : -160 * S;
    const far = Math.hypot(dx, dy, 180 * S);
    const lean = spot
      ? clamp(-dx / (900 * S), -1, 1) * 0.045 + clamp(-dy / (900 * S), -1, 1) * 0.03
      : 0;
    gaze.x = damp(gaze.x, dx / far, 11, dt);
    gaze.y = damp(gaze.y, -dy / far, 11, dt);
    gaze.nod = damp(gaze.nod, lean, 4, dt);
    if (time > blinkAt + 0.2) blinkAt = time + 2.2 + ((time * 7.3) % 3.4);
    if (wink > -1) wink += dt;
    if (wink > 1) wink = -1;
    figures.draw(
      view,
      boy,
      { at: at(b.x, b.y), width: b.width * S },
      {
        look: [gaze.x, gaze.y],
        nod: gaze.nod + Math.sin(time * 0.9) * 0.006,
        blink: Math.max(lids(time - blinkAt), lids(wink * 0.6)),
        breath: Math.sin(time * 1.35),
      },
    );
  }

  /** The cord leaves his hand, dives through an eyelet in the paper and comes up under the reply. */
  function drawCoverCord(view: View, shot: Shot, box: Cover) {
    const { plan, S, at } = coverGroup(shot, box);
    const { boy: b } = plan;
    const [ex, ey] = plan.eyelet;
    const sway = Math.sin(shot.time * 0.8) * 3;
    const slack = 1 - pull * 0.75;
    const beam = (length: number): [number, number] =>
      light < 0 ? [0, 0] : [mix(1, -0.3, light) * length, 1];
    // The painted cord ends where his fist closes on it; ours goes on from there.
    const [hx, hy] = [b.x + b.width * 0.3385, b.y + b.width * 0.0915];
    cords.shape(
      0,
      thread(
        shot.tall
          ? [
              at(hx, hy, 60),
              at(hx + 12, hy - 7, 70),
              at(hx + 30, hy - 12 - 5 * slack, 74),
              at(ex + 9, mix(hy, ey, 0.2) + sway * 0.3, 58),
              at(ex + 11, mix(hy, ey, 0.6) + sway * 0.3, 40),
              at(ex + 1, ey - 16, 22),
              at(ex, ey, -10),
            ]
          : [
              at(hx, hy, 60),
              at(hx + 26, hy - 15, 84),
              at(618, 602 - 8 * slack, 98),
              at(676, 600 + sway * 0.5 - 16 * slack, 80),
              at(734, 612 + sway - 24 * slack, 54),
              at(784, 640 + sway * 0.6 - 18 * slack, 34),
              at(ex, ey - 24, 26),
              at(ex, ey, -14),
            ],
      ),
    );
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    props.eyelet(view, at(ex, ey), (shot.tall ? 10 : 15) * S, facing([-0.18, 0.62, 0.76]));
    cords.draw(view, 0, { radius: (shot.tall ? 2.7 : 4.2) * S, pulse: beam(cords.length(0)) });
    const { field } = shot;
    if (field) {
      const page = (x: number, y: number, z: number) => inWindow(shot, x, y, z);
      const y = field.top + field.height;
      const x0 = field.left - (shot.tall ? 4 : 20) * S;
      const x1 = field.left + field.width;
      const sag = (6 * (1 - pull) + sway * 0.25) * S;
      cords.shape(
        1,
        thread([
          page(x0, y, -12 * S),
          page(x0 + 4, y - 3 * S, 8 * S),
          page(x0 + 26 * S, y + 1, 7 * S),
          page(mix(x0, x1, 0.35), y + sag, 5 * S),
          page(mix(x0, x1, 0.7), y + sag * 0.8, 5 * S),
          page(x1 + 3, y, 5 * S),
        ]),
      );
      props.eyelet(view, page(x0, y, 0), (shot.tall ? 7.5 : 11) * S, facing([-0.1, 0.5, 0.86]));
      cords.draw(view, 1, { radius: (shot.tall ? 2.1 : 2.9) * S, pulse: beam(cords.length(1)) });
    }
    gl.disable(gl.DEPTH_TEST);
  }

  /** The names behind the wheel, and the cord with its weight that points at the pocket. The cord
      comes out from under the cover's paper and is sewn through every name. */
  function drawNames(view: View, shot: Shot, { x: px, y, r, normal }: Pose) {
    const { dial, width: W, height: H, dt, time } = shot;
    if (!dial) return;
    const { letters, at: market, top: frame } = dial;
    const size: Spot = [W, H];
    // Every wall that passes flicks the weight; it swings back like a pendulum.
    const kick = (market - plumb.seen) / Math.max(dt, 0.004);
    plumb.seen = market;
    plumb.speed += clamp(kick, -9, 9) * dt * 26;
    plumb.speed += (-46 * plumb.angle - 3.4 * plumb.speed) * dt;
    plumb.angle = clamp(plumb.angle + plumb.speed * dt, -1.1, 1.1);
    const swing = plumb.angle + Math.sin(time * 1.1) * 0.02;
    const small = shot.tall ? Math.min(W / 390, 1.4) * 0.72 : Math.min(W / 1440, H / 900);
    const long = 40 * small;
    // The weight stays over the rim; while the page brings the dial in, the cord is paid out.
    const rim = y - r * normal[2] * 0.735 - long * 1.9 + Math.min(0, frame);
    const start = frame - 60;
    const end = Math.max(rim, frame + 110 * small);
    const way = end - start;
    const page = (f: number, share: number, z: number) =>
      inWindow(shot, mix(px, W * 0.93, share) + swing * f * 26 * small, start + way * f, z);
    cords.shape(
      2,
      thread([
        page(0, 1, 40),
        page(0.2, 0.94, 20),
        page(0.42, 0.74, 0),
        page(0.62, 0.42, 20),
        page(0.8, 0.13, 80),
        page(0.93, 0.01, 120),
        page(1, 0, 130),
      ]),
    );
    // Over, under and over the letters: the cord is sewn through the name.
    const first = clamp((letters.y - letters.size * 0.38 - start) / way, 0, 0.9);
    const last = clamp((letters.y + letters.size * 0.1 - start) / way, first, 0.95);
    const [a, b, c] = [mix(first, last, 0.28), mix(first, last, 0.66), last];
    const cord = { radius: 5.2 * small };
    if (frame > 0) {
      gl.enable(gl.SCISSOR_TEST);
      const line = frame - (shot.tall ? W * 0.03 : H * 0.022);
      gl.scissor(0, 0, canvas.width, Math.max(0, canvas.height - Math.round(line * pixel)));
    }
    cords.draw(view, 2, { ...cord, to: a });
    cords.draw(view, 2, { ...cord, from: b, to: c });
    reel.draw(view, letters, size, market, [0.973, 0.937, 0.882]);
    cords.draw(view, 2, { ...cord, from: a, to: b });
    cords.draw(view, 2, { ...cord, from: c });
    gl.disable(gl.SCISSOR_TEST);
    return () => {
      gl.enable(gl.DEPTH_TEST);
      props.plumb(
        view,
        chain(
          translation(...inWindow(shot, px + swing * 26 * small, end, 130)),
          rotation('z', swing * 0.9),
          translation(0, -long * 0.9, 0),
          scaling(long),
        ),
      );
      gl.disable(gl.DEPTH_TEST);
    };
  }

  function drawPassage(view: View, shot: Shot, progress: number) {
    const { width: W, height: H } = shot;
    const at = passageAt(progress, W, H);
    if (at.out) return;
    tunnel.draw(view.screen, {
      centre: [(W / 2) * pixel, view.screen[1] - (H / 2) * pixel],
      eye: at.inside ? 1e5 : at.eye * pixel,
      focal: at.focal * pixel,
      depth: at.depth,
      look: [look.x, look.y],
      time: shot.time,
    });
  }

  return {
    gl,
    roulette,
    grip,
    resize,
    /** Fetches the drawings of the strip; the page calls it before the reader gets there. */
    prepare(copies: StripCopies) {
      fetching ??= createStrip(gl, figures, cords, copies).then(
        (ready) => void (strip = ready),
        // Without them the page shows its own pictures.
        () => {},
      );
      return fetching;
    },
    get prepared() {
      return !!strip;
    },
    /** Prints one name of the dial ahead of its turn; answers whether any is left. */
    printName: (letters: Lettering) => reel.print(letters),
    /** The letter is on its way: light runs back along the cord and the boy winks. */
    sent() {
      light = 0;
      wink = -0.7;
    },
    /** Draws one moment; answers whether anything is still moving. */
    draw(shot: Shot) {
      const { width: W, height: H, dt, cover, dial, passage, hand } = shot;
      const dist = H * 2.6;
      const eye: Vec3 = [0, 0, dist];
      const view: View = {
        viewProject: multiply(
          perspective(2 * Math.atan(0.5 / 2.6), W / H, 50, 80000),
          lookAt(eye, [0, 0, 0]),
        ),
        eye,
        screen: [canvas.width, canvas.height],
        pixel,
        time: shot.time,
      };
      const moving = roulette.advance(dt);
      pull = damp(pull, shot.pull ?? 0, 5, dt);
      if (light >= 0 && (light += dt * 0.9) > 1.3) light = -1;
      look.x = damp(look.x, hand ? hand[0] / W - 0.5 : 0, 5, dt);
      look.y = damp(look.y, hand ? 0.5 - hand[1] / H : 0, 5, dt);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);

      const inTunnel = !!passage && passageAt(passage.progress, W, H).inside;
      if (!inTunnel) {
        const onCover = !!cover && cover.top + cover.height > 0;
        const near = onCover && cover.top + (cover.late ?? 0) > -0.2 * H;
        grip.place(near ? coverPose(shot, cover) : null);
        const leaving = cover ? coverAt(cover, cover.rest).leaving : 1;
        const arrived = shot.tall
          ? dial
            ? ramp(H * 0.9, H * 0.1, dial.top)
            : 0
          : ramp(0.16, 0.94, leaving);
        const goal = dial || passage ? dialPose(shot, dial?.at ?? 14) : null;
        // The cloth is one sheet from the cover to the eye of the wheel, and it moves with the page.
        if (cover && shot.layer !== 'group') drawCloth(shot, cover);
        // The cloth is darker where the market's figure is read.
        if (dial)
          props.shade(
            view,
            shot.tall
              ? chain(
                  translation(...inWindow(shot, W * 0.3, Math.max(0, dial.top) + H * 0.43)),
                  scaling(W * 1.9, H * 0.46, 1),
                )
              : chain(
                  translation(...inWindow(shot, W * 0.13, Math.max(0, dial.top) + H * 0.74)),
                  scaling(W * 0.72, H * 1.05, 1),
                ),
            0.82,
            [0.03, 0.026, 0.028],
          );
        // The words of the header and of the dial's top line lie on a dark band.
        if (dial)
          props.shade(
            view,
            chain(
              translation(
                ...inWindow(shot, W / 2, Math.max(0, dial.top) + H * (shot.tall ? 0.06 : -0.02)),
              ),
              scaling(W * 2.6, H * 0.5, 1),
            ),
            0.9 * ramp(H * 0.34, H * 0.05, dial.top),
            [0.03, 0.026, 0.028],
          );
        const weight = goal ? drawNames(view, shot, goal) : undefined;
        if (cover && shot.layer !== 'group') cloth.edges([W, H], [cover.left, cover.top]);
        if (shot.layer === 'cloth') return false;
        if (onCover) drawBoy(view, shot, cover, shot.tall ? 0.5 : 0.5 * (1 - arrived));
        let pose = goal;
        let glow: readonly [number, number] = [goal?.turn ?? 0, 1];
        if (shot.tall) {
          if (onCover) {
            drawWheel(view, shot, coverPose(shot, cover));
            cloth.cover([W, H], [cover.left, cover.top]);
            drawCoverCord(view, shot, cover);
          }
          if (pose) pose.y += (1 - arrived) * H * 0.7;
        } else if (cover && leaving < 1) {
          const start = coverPose(shot, cover);
          pose = pose ? blend(start, pose, arrived) : start;
          glow = arrived < 0.5 ? roulette.glow : [pocketAngle(1), arrived];
        }
        let deep = 0;
        if (pose && passage) {
          // The wheel comes to the middle, faces the reader and lets them in through its eye.
          const near = ramp(H, 0, passage.top);
          const { eye: opening } = passageAt(passage.progress, W, H);
          pose = {
            ...pose,
            x: mix(pose.x, W / 2, near),
            y: mix(pose.y, H / 2, near),
            r: Math.max(mix(pose.r, 0.55 * H, near), near >= 1 ? opening / 0.03 : 0),
            normal: mix3(pose.normal, [0, 0, 1], near),
            turn: pose.turn + near * 0.9 + passage.progress * 9,
          };
          deep = -0.075 * pose.r * near;
        }
        if (pose && (!shot.tall || dial || passage)) {
          const { x, y, r, normal } = pose;
          if (goal)
            props.shade(
              view,
              chain(
                translation(...inWindow(shot, x, y + r * 0.02)),
                scaling(r * 2.75, r * 2.75 * normal[2], 1),
              ),
              0.75 * arrived,
            );
          drawWheel(view, shot, pose, glow, deep);
        }
        if (!passage || passage.top > H * 0.6) weight?.();
        if (onCover && !shot.tall) drawCoverCord(view, shot, cover);
      }
      if (shot.strip && strip) strip.draw(view, shot, shot.strip);
      if (passage && passage.top <= 1) drawPassage(view, shot, passage.progress);
      return moving || Math.abs(plumb.speed) > 0.01;
    },
  };
}
export type Stage = NonNullable<Awaited<ReturnType<typeof createStage>>>;
