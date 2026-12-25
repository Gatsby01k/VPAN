import { lids, portraitShader, portraitUniforms, type Anatomy } from './figure.ts';
import { createProgram, createTexture, programsReady, type Gl } from './gl.ts';
import { loadPicture } from './picture.ts';
import { noise } from './glsl.ts';
import { clamp, damp } from './math.ts';
import { createNoise } from './materials.ts';

/* The plates of the inner pages, alive. Each one is a finished drawing that the page prints as a
   picture; this lays a canvas of the same shape over it, where the boy looks at the reader's hand,
   blinks and breathes. A new plate is painted over the last one with a stroke of the brush. */

/* Places on the plates, which are drawn 1536 by 1024 unless they say otherwise. */
type Drawing = Omit<Anatomy, 'size' | 'eyes'> &
  Required<Pick<Anatomy, 'eyes'>> & { size?: Anatomy['size'] };
const sizeOf = (drawing: Drawing) => drawing.size ?? ([1536, 1024] as const);
const plates = {
  network: {
    head: { pivot: [400, 520], centre: [430, 260], reach: [280, 255] },
    eyes: [
      [400, 325, 31, 32],
      [517, 373, 29, 27],
    ],
    lean: 0.39,
    chest: [430, 650, 210],
  },
  markets: {
    head: { pivot: [300, 460], centre: [290, 215], reach: [200, 225] },
    eyes: [
      [253, 275, 29, 26],
      [341, 315, 23, 22],
    ],
    lean: 0.42,
    chest: [240, 620, 180],
  },
  about: {
    head: { pivot: [270, 500], centre: [230, 350], reach: [190, 150] },
    eyes: [
      [290, 394, 24, 21],
      [366, 376, 13, 20],
    ],
    lean: -0.23,
    chest: [290, 640, 150],
  },
  industries: {
    head: { pivot: [235, 505], centre: [215, 365], reach: [170, 150] },
    eyes: [
      [248, 423, 22, 21],
      [317, 400, 13, 20],
    ],
    lean: -0.32,
    chest: [230, 620, 140],
  },
  knowledge: {
    head: { pivot: [380, 400], centre: [410, 230], reach: [185, 170] },
    eyes: [
      [383, 295, 23, 22],
      [455, 329, 19, 16],
    ],
    lean: 0.44,
    chest: [370, 520, 140],
  },
  'provider-fit': {
    head: { pivot: [425, 405], centre: [460, 235], reach: [200, 175] },
    eyes: [
      [430, 297, 24, 22],
      [510, 337, 21, 15],
    ],
    lean: 0.46,
    chest: [380, 520, 140],
  },
  fees: {
    head: { pivot: [320, 480], centre: [320, 300], reach: [215, 185] },
    eyes: [
      [336, 378, 31, 23],
      [434, 361, 19, 25],
    ],
    lean: -0.18,
    chest: [320, 610, 160],
  },
  rfp: {
    head: { pivot: [440, 415], centre: [500, 220], reach: [200, 190] },
    eyes: [
      [443, 277, 26, 24],
      [529, 325, 23, 18],
    ],
    lean: 0.51,
    chest: [430, 560, 140],
  },
  '404': {
    head: { pivot: [340, 500], centre: [420, 270], reach: [215, 225] },
    eyes: [
      [375, 348, 31, 29],
      [469, 383, 25, 21],
    ],
    lean: 0.36,
    chest: [330, 640, 180],
  },
  contact: {
    size: [1586, 992],
    head: { pivot: [330, 412], centre: [462, 212], reach: [225, 195] },
    eyes: [
      [388, 272, 29, 28],
      [478, 340, 27, 24],
    ],
    lean: 0.64,
    chest: [300, 600, 150],
    skin: [0.992, 0.737, 0.46],
  },
  /** The boy with the can, who stands on the foot of every page. */
  wall: {
    size: [680, 954],
    head: { pivot: [255, 285], centre: [300, 150], reach: [165, 150] },
    eyes: [
      [292, 183, 20, 18],
      [351, 212, 15, 14],
    ],
    lean: 0.45,
    chest: [305, 378, 110],
  },
} satisfies Record<string, Drawing>;
type PlateName = keyof typeof plates;
export const isPlate = (name: string | undefined): name is PlateName => !!name && name in plates;

const vertex = /* glsl */ `
out vec2 vUv;
void main() {
  vec2 at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vUv = vec2(at.x, 1. - at.y);
  gl_Position = vec4(at * 2. - 1., 0., 1.);
}`;
const fragment = /* glsl */ `
${noise}
${portraitShader}
in vec2 vUv;
uniform vec2 uHand;    // where the reader stands, each axis from -1 to 1
uniform float uStroke; // how far the brush has gone
uniform float uReach;  // the drawing ends here; the rest of the plate is bare paper
out vec4 colour;
void main() {
  // The boy stands nearer than the cloth behind him, so he moves a little more.
  vec2 d = (vUv * uSize - uHead.xy) / (uHead.zw * vec2(1.9, 2.4));
  vec2 near = uHand * vec2(7., 5.) * exp(-dot(d, d)) / uSize;
  vec4 c = portrait(vUv - near, vec4(0., 0., 1., 1.));
  float alpha = smoothstep(uReach + .05, uReach, vUv.x);
  if (uStroke < 1.) {
    // Bristles: each one runs its own way ahead of the brush or behind it.
    vec2 p = vec2(vUv.x * 1.5, vUv.y);
    float along = dot(p, vec2(.86, -.51));
    float across = dot(p, vec2(.51, .86));
    float hair = grain(vec2(across * .9, along * .03)).r - .5;
    float lock = textureLod(uNoise, vec2(across * .16, along * .02), 3.).g - .5;
    float wet = uStroke * 2.9 - .95 - along - hair * .34 - lock * 1.1;
    float w = max(fwidth(wet), .002);
    alpha *= smoothstep(-w, w, wet);
    float paint = 1. - smoothstep(.34 - w, .34 + w, wet + (grain(p * .8).b - .5) * .12);
    // The brush is lifted before the bare paper, one bristle sooner and another later.
    float lift = vUv.x - uReach + .055 - hair * .07 - lock * .16;
    float l = max(fwidth(lift), .001);
    c = mix(c, vec4(1., .0, .43, 1.), paint * smoothstep(l, -l, lift));
  }
  colour = c * alpha;
}`;

/** Gives the canvas the plate's own proportions, so the page crops both alike, and answers with the
    plate's scale on the page. Covers grow and shrink a little as the page scrolls, and a canvas that
    changes size makes the page wait, so one that is somewhat too large is left as it is. */
function fit(canvas: HTMLCanvasElement, box: DOMRect, size: readonly [number, number]) {
  const scale = Math.max(box.width / size[0], box.height / size[1]);
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const wide = Math.max(size[0] / 2.5, Math.min(1536, size[0] * scale * ratio));
  const step = Math.ceil((wide / size[0]) * 16) / 16;
  const [width, height] = size.map((side) => Math.round(side * step));
  const alike =
    Math.abs(canvas.width * size[1] - canvas.height * size[0]) <= size[0] + size[1] &&
    canvas.width >= width &&
    canvas.width < width * 1.25;
  if (!alike) [canvas.width, canvas.height] = [width, height];
  return scale;
}

export type LivingPlate = { show(name: PlateName, image: HTMLImageElement): void; stop(): void };

/** Lays a living copy over `image`, which shows the plate `name`. The canvas takes the picture's
    place in its parent, so the page's own styles set both. Answers null where it cannot be drawn. */
export async function playPlate(
  image: HTMLImageElement,
  name: PlateName,
  reach = 0.66,
): Promise<LivingPlate | null> {
  const canvas = document.createElement('canvas');
  // Sized before its context: a canvas that grows later makes the page wait for the graphics card.
  fit(canvas, image.getBoundingClientRect(), sizeOf(plates[name]));
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  }) as Gl | null;
  if (!gl) return null;
  await image.decode();
  const program = createProgram(gl, vertex, fragment);
  const grains = createNoise(gl);
  // Every plate is asked for once; the one asked for last is the one that shows.
  const prints = new Map<PlateName, Promise<WebGLTexture>>();
  const printOf = (key: PlateName, { currentSrc, src }: HTMLImageElement) => {
    const print =
      prints.get(key) ??
      loadPicture(currentSrc || src).then((drawing) => createTexture(gl, drawing));
    prints.set(key, print);
    return print;
  };
  let picture = await printOf(name, image);
  await programsReady(gl);
  grains.paint();
  // The printed picture may still be coming in; the living one takes over when it stands still.
  const entrance = image.getAnimations().filter(({ timeline }) => timeline === document.timeline);
  await Promise.allSettled(entrance.map((animation) => animation.finished));
  const events = new AbortController();
  const quiet = { passive: true, signal: events.signal } as const;
  canvas.className = 'plate-live';
  canvas.setAttribute('aria-hidden', 'true');
  const empty = gl.createVertexArray();

  let current = name;
  let wanted = name;
  let last: { name: PlateName; picture: WebGLTexture } | null = null;
  let stroke = 1;
  let frame = 0;
  let before = 0;
  let clock = 0;
  let blinkAt = 1.8;
  let seen = true;
  let hand: [number, number] | null = null;
  const look = { x: 0.3, y: 0.1, nod: 0, hx: 0, hy: 0 };

  function draw(key: PlateName, texture: WebGLTexture, share: number, blink: number) {
    const drawing: Drawing = plates[key];
    program.use({
      uPicture: texture,
      uNoise: grains.texture,
      ...portraitUniforms(
        { ...drawing, size: sizeOf(drawing) },
        {
          look: [look.x, look.y],
          nod: look.nod + Math.sin(clock * 0.9) * 0.005,
          blink,
          breath: Math.sin(clock * 1.35) * 0.7,
        },
      ),
      uHand: [look.hx, look.hy],
      uStroke: share,
      uReach: reach,
    });
    gl!.bindVertexArray(empty);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
    gl!.bindVertexArray(null);
  }

  function play(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - (before || now)) / 1000);
    before = now;
    clock += dt;
    const size = sizeOf(plates[current]);
    // The first frame is drawn before the canvas is on the page: the picture stands where it will.
    const box = (canvas.parentNode ? canvas : image).getBoundingClientRect();
    const scale = fit(canvas, box, size);
    const face = plates[current].eyes[0];
    let [tx, ty] = [0.35, 0.05];
    if (hand) {
      const [ox, oy] = getComputedStyle(canvas).objectPosition.split(' ').map(parseFloat);
      const x = box.left + ((box.width - size[0] * scale) * (ox || 0)) / 100 + face[0] * scale;
      const y = box.top + ((box.height - size[1] * scale) * (oy || 0)) / 100 + face[1] * scale;
      const [dx, dy] = [hand[0] - x, hand[1] - y];
      const far = Math.hypot(dx, dy, 190 * scale);
      [tx, ty] = [dx / far, dy / far];
    }
    look.x = damp(look.x, tx * 0.95, 10, dt);
    look.y = damp(look.y, ty * 0.9, 10, dt);
    look.nod = damp(look.nod, clamp(tx, -1, 1) * -0.018 + clamp(ty, -1, 1) * 0.022, 4, dt);
    look.hx = damp(look.hx, hand ? clamp((hand[0] / innerWidth) * 2 - 1, -1, 1) : 0, 4, dt);
    look.hy = damp(look.hy, hand ? clamp((hand[1] / innerHeight) * 2 - 1, -1, 1) : 0, 4, dt);
    if (clock > blinkAt + 0.2) blinkAt = clock + 2.4 + ((clock * 7.7) % 3.2);
    const blink = lids(clock - blinkAt);

    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    if (stroke < 1) {
      stroke = Math.min(1, stroke + dt / 0.85);
      if (last) draw(last.name, last.picture, 1, 0);
    }
    draw(current, picture, stroke, blink);
    if (!canvas.parentNode) image.after(canvas);
    wake();
  }
  const wake = () => {
    if (!frame && seen && !document.hidden) frame = requestAnimationFrame(play);
  };

  const watch = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    before = 0;
    wake();
  });
  watch.observe(image);
  document.addEventListener('visibilitychange', () => ((before = 0), wake()), quiet);
  addEventListener('pointermove', (event) => (hand = [event.clientX, event.clientY]), quiet);
  addEventListener('pointerup', (event) => event.pointerType !== 'mouse' && (hand = null), quiet);
  document.documentElement.addEventListener('pointerleave', () => (hand = null), quiet);
  const stop = () => {
    events.abort();
    watch.disconnect();
    cancelAnimationFrame(frame);
    canvas.remove();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
  canvas.addEventListener('webglcontextlost', stop, { signal: events.signal });
  wake();
  return {
    show(next, printed) {
      wanted = next;
      void printOf(next, printed).then((texture) => {
        if (next !== wanted || next === current) return;
        last = { name: current, picture };
        [current, picture] = [next, texture];
        stroke = 0;
        wake();
      });
    },
    stop,
  };
}
