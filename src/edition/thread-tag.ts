import { flare } from '../components/hero-wheel';
import { clamp } from '../components/thread-physics';
import { loadPicture, type Drawing } from '../stage/picture';
import {
  paintCollar,
  paintCord,
  paintTag,
  paintWhipping,
  tag,
  tagFonts,
  type TagText,
} from './thread-art';

/* The moment a request is sent: a brass tag engraved with its reference is lowered on a loop of
   the cord. It settles, and stirs again when the pointer brushes past it. */
const stage = { width: 420, height: 284, hole: 70 };
// The cord is held this far above the stage.
const held = 34;
const reach = stage.hole + held;

export function mountThreadTag(root: HTMLElement, text: TagText) {
  const canvas = root.querySelector('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const p = pen;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let zoom = 1;
  let strip: Drawing | null = null;
  let raf = 0;
  let last = 0;
  let gone = false;
  // How far the cord has paid out, and its angle.
  let length = -150;
  let speed = 0;
  let theta = -0.4;
  let omega = 0;
  // The plate's own angle on its loop.
  let psi = -0.66;
  let psiSpeed = 0;
  let glint = 0;
  let landed = false;

  const rest = () => {
    length = reach;
    speed = theta = omega = psi = psiSpeed = glint = 0;
    landed = true;
  };

  const draw = () => {
    if (!strip) return;
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, canvas.width, canvas.height);
    p.setTransform(zoom, 0, 0, zoom, 0, 0);
    const hole = {
      x: stage.width / 2 + length * Math.sin(theta),
      y: -held + length * Math.cos(theta),
    };
    p.save();
    p.translate(hole.x, hole.y);
    p.rotate(-psi);
    paintTag(p, text, psi, Math.abs(psiSpeed) * 0.45);
    paintCollar(p, strip);
    flare(p, 98, -4, glint * 0.62);
    p.restore();
    const knot = {
      x: hole.x - tag.collar * Math.sin(psi),
      y: hole.y - tag.collar * Math.cos(psi),
    };
    if (knot.y > -held + 4) {
      // The loop's two ends run up to where the cord is held.
      const nx = Math.cos(psi) * 3.6;
      const ny = -Math.sin(psi) * 3.6;
      for (const side of [-1, 1])
        paintCord(
          p,
          strip,
          [stage.width / 2 + side * 1.4, -held, knot.x + side * nx, knot.y + side * ny],
          6.4,
        );
    }
    p.save();
    p.translate(knot.x, knot.y);
    p.rotate(-psi);
    paintWhipping(p, 17, 11);
    p.restore();
    root.setAttribute('data-drawn', '');
  };

  const step = (dt: number) => {
    speed += (-(length - reach) * 120 - speed * 11) * dt;
    length += speed * dt;
    omega += (-42 * Math.sin(theta) - omega * 1.5) * dt;
    theta += omega * dt;
    psiSpeed += (-(psi - theta) * 70 - psiSpeed * 4.2) * dt;
    psi += psiSpeed * dt;
    if (!landed && Math.abs(length - reach) < 6 && Math.abs(speed) < 60) {
      landed = true;
      glint = 1;
    }
    glint = Math.max(0, glint - dt * 0.9);
  };

  const still = () =>
    landed &&
    glint === 0 &&
    Math.abs(length - reach) < 0.2 &&
    Math.abs(speed) < 0.5 &&
    Math.abs(theta) < 0.002 &&
    Math.abs(omega) < 0.004 &&
    Math.abs(psi - theta) < 0.002 &&
    Math.abs(psiSpeed) < 0.004;

  const tick = (now: number) => {
    raf = 0;
    if (reduced.matches) rest();
    else {
      const elapsed = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      // Two half steps keep the stiff plate spring stable on a slow frame.
      step(elapsed / 2);
      step(elapsed / 2);
    }
    last = now;
    draw();
    if (!reduced.matches && !still()) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf && strip && !gone) raf = requestAnimationFrame(tick);
  };

  const sizes = new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    if (width < 1) return;
    zoom = (width / stage.width) * Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(stage.width * zoom);
    canvas.height = Math.round(stage.height * zoom);
    if (raf) return;
    if (still() || reduced.matches) draw();
    else wake();
  });
  // A pointer brushing past sets the tag swinging again.
  const brush = (event: PointerEvent) => {
    if (reduced.matches || !landed) return;
    omega += clamp(event.movementX, -24, 24) * 0.006;
    wake();
  };
  sizes.observe(root);
  root.addEventListener('pointermove', brush);
  reduced.addEventListener('change', wake);
  Promise.all([
    loadPicture('/assets/editorial/rope-strip.webp'),
    // The engraving waits for its typefaces, but never for long.
    Promise.race([
      Promise.all(tagFonts.map((font) => document.fonts.load(font, text.reference))),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]).catch(() => undefined),
  ])
    .then(([image]) => {
      if (gone) return;
      strip = image;
      wake();
    })
    .catch(() => {
      // The receipt's own text stays in place of the painted tag.
    });

  return {
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      root.removeEventListener('pointermove', brush);
      reduced.removeEventListener('change', wake);
      root.removeAttribute('data-drawn');
    },
  };
}
