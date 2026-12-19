import { flare } from '../components/hero-wheel';
import { clamp } from '../components/thread-physics';
import {
  loadImage,
  paintCollar,
  paintCord,
  paintTag,
  paintWhipping,
  tag,
  tagFonts,
  type TagText,
} from './thread-art';

/* The moment a request is sent: a brass tag engraved with its reference. Where the page's own
   thread can reach it, the needle sews the cord into the tag's grommet and the tag swings
   from it; anywhere else the tag is lowered on a loop of the same cord. Either way it
   settles, and stirs again when the pointer brushes past it. */
type Stage = { width: number; height: number; hole: number };
const lowered: Stage = { width: 420, height: 284, hole: 70 };
// Kept in step with thread.css, which places the page thread's point on the hole.
const threaded: Stage = { width: 420, height: 236, hole: 78 };
// A lowered tag's cord is held this far above its stage.
const held = 34;
// page-thread.ts listens for this and lays its cord through the points again,
const threadPoints = 'vn:thread-points';
// and says with this that its needle has reached the grommet.
const threadTied = 'vn:thread-tied';

export function mountThreadTag(root: HTMLElement, text: TagText) {
  const canvas = root.querySelector('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const p = pen;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hung = root.hasAttribute('data-hung');
  const stage = hung ? threaded : lowered;
  const reach = stage.hole + held;

  let zoom = 1;
  let strip: HTMLImageElement | null = null;
  let raf = 0;
  let last = 0;
  let gone = false;
  // A lowered tag: how far its cord has paid out, and the cord's angle.
  let length = -150;
  let speed = 0;
  let theta = -0.4;
  let omega = 0;
  // The plate's own angle: on its loop, or about the grommet the page thread holds.
  let psi = hung ? -0.42 : -0.66;
  let psiSpeed = 0;
  let glint = 0;
  let landed = false;
  // A hung tag appears as the thread's needle reaches it, or after this long without one.
  let wait = hung ? 1.8 : 0;

  const rest = () => {
    length = reach;
    speed = theta = omega = psi = psiSpeed = glint = wait = 0;
    landed = true;
  };

  const draw = () => {
    if (!strip || wait > 0) return;
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, canvas.width, canvas.height);
    p.setTransform(zoom, 0, 0, zoom, 0, 0);
    const hole = hung
      ? { x: stage.width / 2, y: stage.hole }
      : {
          x: stage.width / 2 + length * Math.sin(theta),
          y: -held + length * Math.cos(theta),
        };
    p.save();
    p.translate(hole.x, hole.y);
    p.rotate(-psi);
    paintTag(p, text, psi, Math.abs(psiSpeed) * 0.45);
    if (!hung) paintCollar(p, strip);
    flare(p, 98, -4, glint * 0.62);
    p.restore();
    if (!hung) {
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
    }
    root.setAttribute('data-drawn', '');
  };

  const step = (dt: number) => {
    if (wait > 0) {
      wait -= dt;
      return;
    }
    if (hung) {
      // A plate on a pin: it falls from where it was caught and swings out.
      psiSpeed += (-46 * Math.sin(psi) - psiSpeed * 2.1) * dt;
      psi += psiSpeed * dt;
      if (!landed && psi >= 0) {
        landed = true;
        glint = 1;
      }
    } else {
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
    }
    glint = Math.max(0, glint - dt * 0.9);
  };

  const still = () =>
    landed &&
    glint === 0 &&
    Math.abs(length - reach) < (hung ? Infinity : 0.2) &&
    Math.abs(speed) < (hung ? Infinity : 0.5) &&
    Math.abs(theta) < (hung ? Infinity : 0.002) &&
    Math.abs(omega) < (hung ? Infinity : 0.004) &&
    Math.abs(psi - (hung ? 0 : theta)) < 0.002 &&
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
    const push = clamp(event.movementX, -24, 24);
    if (hung) psiSpeed += push * 0.007;
    else omega += push * 0.006;
    wake();
  };
  const arrive = () => {
    wait = 0;
    wake();
  };
  sizes.observe(root);
  root.addEventListener('pointermove', brush);
  reduced.addEventListener('change', wake);
  if (hung) window.addEventListener(threadTied, arrive);
  Promise.all([
    loadImage('/assets/editorial/rope-strip.webp'),
    // The engraving waits for its typefaces, but never for long.
    Promise.race([
      Promise.all(tagFonts.map((font) => document.fonts.load(font, text.reference))),
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]).catch(() => undefined),
  ])
    .then(([image]) => {
      if (gone) return;
      strip = image;
      if (hung) {
        // The grommet becomes one of the page thread's points, and the needle sets off.
        root.setAttribute('data-tied', '');
        window.dispatchEvent(new Event(threadPoints));
      }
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
      window.removeEventListener(threadTied, arrive);
      root.removeAttribute('data-drawn');
      if (root.hasAttribute('data-tied')) {
        root.removeAttribute('data-tied');
        window.dispatchEvent(new Event(threadPoints));
      }
    },
  };
}
