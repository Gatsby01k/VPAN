import { paintChip } from './hero-chip';
import {
  bearing,
  blink,
  chipHome,
  createHeroMotion,
  pearl,
  plate,
  rotationDelta,
} from './hero-motion';
import { pickForPocket, type WheelPick } from '../edition/wheel-pick';
import { pocketCodes, pocketOffset } from './wheel-pockets';
import { paintPortrait } from './hero-portrait';
import { engraving, paintWheel } from './hero-wheel';
import { clamp, type Point } from './thread-physics';

// Rasterize just the moving details. The static print is always underneath.
function surface(x: number, y: number, w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const p = canvas.getContext('2d');
  if (!p?.roundRect) return;
  const css = canvas.style;
  css.left = (x / plate.width) * 100 + '%';
  css.top = (y / plate.height) * 100 + '%';
  css.width = (w / plate.width) * 100 + '%';
  css.height = (h / plate.height) * 100 + '%';
  return {
    canvas,
    resize(scale: number) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      p.setTransform(
        canvas.width / w,
        0,
        0,
        canvas.height / h,
        (-x * canvas.width) / w,
        (-y * canvas.height) / h,
      );
    },
    clear() {
      p.clearRect(x, y, w, h);
      return p;
    },
  };
}

// The face the wheel's codes are engraved in, once it has arrived.
const engraved = () => document.fonts.load(engraving(), pocketCodes.join(''));

/** With `still` the scene is a picture: the wheel's market codes, its pearl and the chip are
 *  painted once at rest, and nothing listens or moves. That is the cover under reduced motion. */
export function mountHero(root: HTMLDivElement, image: HTMLImageElement, still = false) {
  const layer = root.querySelector<HTMLElement>('.hero-motion');
  const control = layer?.querySelector<HTMLButtonElement>('.hero-spin');
  const flip = layer?.querySelector<HTMLButtonElement>('.hero-chip');
  const cover = root.closest<HTMLElement>('.world-cover');
  if (!layer || !control || !flip || !cover) return;
  const portrait = surface(284, 0, 420, 460);
  const wheel = surface(570, 416, 674, 576);
  const chip = surface(810, 136, 306, 438);
  if (!portrait || !wheel || !chip) return;
  if (still) {
    const rest = createHeroMotion();
    layer.append(wheel.canvas, chip.canvas);
    const paint = () => {
      const rect = image.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const scale = clamp(((devicePixelRatio + 0.5) * rect.width) / plate.width, 0.75, 1.5);
      wheel.resize(scale);
      chip.resize(scale);
      paintWheel(wheel.clear(), image, rest);
      paintChip(chip.clear(), rest.chip);
    };
    const sizes = new ResizeObserver(paint);
    sizes.observe(image);
    // Painted once, the codes would keep a fallback face that was standing in for the real one.
    engraved().then(paint, () => {});
    return () => {
      sizes.disconnect();
      wheel.canvas.remove();
      chip.canvas.remove();
    };
  }
  flip.style.left = (chipHome.x / plate.width) * 100 + '%';
  flip.style.top = (chipHome.y / plate.height) * 100 + '%';
  // Where the pearl comes to rest after a reader's spin, the market it picked is shown.
  const tag = document.createElement('span');
  tag.className = 'hero-pick';
  tag.setAttribute('aria-hidden', 'true');
  layer.append(portrait.canvas, wheel.canvas, chip.canvas, tag);
  const state = createHeroMotion();
  const events = new AbortController();
  const passive = { signal: events.signal, passive: true };
  let pointer: Point | null = null;
  let drag: {
    id: number;
    angle: number | null;
    time: number;
    speed: number;
    distance: number;
  } | null = null;
  let dragged = false;
  let frame = 0;
  let timer = 0;
  let last = 0;
  let blinkStart = -1000;
  let exposed = false;
  let resize = true;
  let dirty = true;
  let first = true;
  let pending = false;
  let pickedAt = 0;
  let shown = false;
  let tagTimer = 0;
  const hideTag = () => {
    window.clearTimeout(tagTimer);
    tag.removeAttribute('data-on');
    shown = false;
    state.unmark();
  };
  const launch = () => {
    hideTag();
    pending = true;
    pickedAt = performance.now();
    // The cover's sentence holds its market word in suspense until the pearl lands.
    window.dispatchEvent(new Event('vn:wheel-launch'));
  };
  // The tag rides on the pearl, which turns with the rotor while it sits in its pocket.
  const follow = () => {
    const at = pearl(state.ball.value, state.rolling.value);
    tag.style.left = (at.x / plate.width) * 100 + '%';
    tag.style.top = (at.y / plate.height) * 100 + '%';
  };
  const land = (picked: WheelPick) => {
    tag.textContent = document.documentElement.lang.startsWith('ru')
      ? picked.label.ru
      : picked.label.en;
    follow();
    tag.setAttribute('data-on', '');
    shown = true;
    tagTimer = window.setTimeout(() => {
      hideTag();
      wake();
    }, 4600);
    window.dispatchEvent(new CustomEvent('vn:wheel-landed', { detail: picked }));
  };

  const visible = () => exposed && !document.hidden && !events.signal.aborted;
  const wake = () => {
    if (visible() && !frame) frame = requestAnimationFrame(tick);
  };
  const update = () => {
    dirty = true;
    wake();
  };
  engraved().then(update, () => {});
  const scheduleBlink = (delay: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      blinkStart = performance.now();
      wake();
    }, delay);
  };
  const syncVisibility = () => {
    if (!visible()) {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      frame = last = 0;
      pointer = drag = null;
      return;
    }
    if (first) state.spin(true);
    scheduleBlink(first ? 1050 : 3700);
    first = false;
    update();
  };
  const tick = (now: number) => {
    frame = 0;
    if (!visible()) return;
    const dt = last ? clamp((now - last) / 1000, 0, 0.064) : 1 / 60;
    last = now;
    const redraw = dirty || resize;
    const resized = resize;
    const previousChip = state.chip;
    if (redraw) {
      const rect = image.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      if (resize) {
        const scale = clamp(((devicePixelRatio + 0.5) * rect.width) / plate.width, 0.75, 1.5);
        portrait.resize(scale);
        wheel.resize(scale);
        chip.resize(scale);
      }
      const point =
        pointer && pointer.y >= rect.top && pointer.y <= rect.bottom
          ? {
              x: ((pointer.x - rect.left) * plate.width) / rect.width,
              y: ((pointer.y - rect.top) * plate.height) / rect.height,
            }
          : null;
      state.look(point, window.scrollY / (rect.height * 0.92));
      dirty = resize = false;
    }
    const turning =
      state.rotor.velocity !== 0 || state.ball.velocity !== 0 || state.rolling.velocity !== 0;
    const moving = state.advance(dt, drag !== null);
    if (
      pending &&
      now - pickedAt > 900 &&
      Math.abs(state.ball.velocity) < 0.3 &&
      Math.abs(state.rotor.velocity) < 0.3
    ) {
      pending = false;
      const pocket = state.pocketAt(pocketCodes.length, pocketOffset);
      state.mark(pocket, pocketCodes.length, pocketOffset);
      land(pickForPocket(pocketCodes[pocket]));
    }
    // A toss or a drag lets the pearl out of its pocket; its tag goes with it.
    if (shown && !state.showing) hideTag();
    else if (shown) follow();
    const age = (now - blinkStart) / 1000;
    paintPortrait(portrait.clear(), image, state, blink(age));
    if (redraw || turning || moving) paintWheel(wheel.clear(), image, state);
    if (resized || previousChip !== state.chip) paintChip(chip.clear(), state.chip);
    if (age >= 0.185 && blinkStart >= 0) {
      blinkStart = -1000;
      scheduleBlink(3800 + Math.random() * 2800);
    }
    if (moving || blinkStart >= 0 || pending) wake();
    else last = 0;
  };

  const reset = () => {
    pointer = drag = null;
    update();
  };
  const size = new ResizeObserver(() => {
    resize = true;
    update();
  });
  size.observe(image);
  const viewport = new IntersectionObserver(
    ([entry]) => {
      exposed = entry.isIntersecting;
      syncVisibility();
    },
    { rootMargin: '-60px 0px 0px' },
  );
  viewport.observe(root);
  document.addEventListener('visibilitychange', syncVisibility, passive);
  window.addEventListener('scroll', update, passive);
  window.addEventListener('blur', reset, passive);
  cover.addEventListener(
    'pointermove',
    (event) => {
      if (!event.isPrimary || event.pointerType === 'touch') return;
      pointer = { x: event.clientX, y: event.clientY };
      update();
    },
    passive,
  );
  cover.addEventListener('pointerleave', reset, passive);
  cover.addEventListener('pointercancel', reset, passive);
  flip.addEventListener(
    'click',
    () => {
      state.toss();
      scheduleBlink(3600);
      wake();
    },
    passive,
  );
  function angleOf(event: PointerEvent) {
    const box = image.getBoundingClientRect();
    return bearing(
      ((event.clientX - box.left) * plate.width) / box.width - 903,
      ((event.clientY - box.top) * plate.height) / box.height - 717,
    );
  }
  control.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      drag = {
        id: event.pointerId,
        angle: angleOf(event),
        time: event.timeStamp,
        speed: 0,
        distance: 0,
      };
      control.setPointerCapture(event.pointerId);
    },
    passive,
  );
  control.addEventListener(
    'pointermove',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      const next = angleOf(event);
      if (next !== null && drag.angle !== null) {
        const delta = rotationDelta(drag.angle, next);
        drag.distance += Math.abs(delta);
        dragged = drag.distance > 0.055;
        const dt = Math.max(4, event.timeStamp - drag.time);
        drag.speed = 0.6 * drag.speed + 0.4 * clamp((delta * 1000) / dt, -12, 12);
        state.twist(delta);
        wake();
      } else drag.speed = 0;
      drag.angle = next;
      drag.time = event.timeStamp;
    },
    passive,
  );
  control.addEventListener(
    'pointerup',
    (event) => {
      if (drag?.id !== event.pointerId) return;
      if (dragged) {
        const decay = Math.exp(-(event.timeStamp - drag.time) / 80);
        state.twist(drag.speed * decay * 0.2);
        if (Math.abs(drag.speed * decay) > 3) launch();
        wake();
      }
      drag = null;
    },
    passive,
  );
  control.addEventListener(
    'lostpointercapture',
    () => {
      drag = null;
    },
    passive,
  );
  control.addEventListener(
    'click',
    (event) => {
      if (dragged && event.detail) return;
      state.spin();
      launch();
      scheduleBlink(180);
      wake();
    },
    passive,
  );
  // The invitation's "spin the wheel" asks for the same spin while the wheel is in view.
  window.addEventListener(
    'vn:wheel-spin',
    (event) => {
      if (!visible()) return;
      (event as CustomEvent<{ handled: boolean }>).detail.handled = true;
      state.spin();
      launch();
      scheduleBlink(180);
      wake();
    },
    passive,
  );
  return () => {
    events.abort();
    window.clearTimeout(tagTimer);
    tag.remove();
    size.disconnect();
    viewport.disconnect();
    syncVisibility();
    portrait.canvas.remove();
    wheel.canvas.remove();
    chip.canvas.remove();
  };
}
