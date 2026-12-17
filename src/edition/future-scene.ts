import { paintToken, tokenRadius } from '../components/hero-chip';
import { blink } from '../components/hero-motion';
import { clamp, stepSpring, type Spring } from '../components/thread-physics';
import {
  paintBackdrop,
  paintBezel,
  paintEyelet,
  paintPlayer,
  paintRope,
  paintRosette,
  paintRoulette,
} from './future-art';
import { eras, frames, hands, poseAt, presenceOf, weave, type Frame } from './future-route';

/* Animates the money route on its cloth: hands an era no longer needs shrink away, the cord
   draws tight, and the cover's chip runs from the boy to the wheel, waiting at every hand it
   meets. The boy watches it go; the wheel spins up when it arrives. */
type Sprite = { canvas: HTMLCanvasElement; reach: number };
// The painted cloth reaches this far past the stage, so halos and ink are never cut off.
const pad = 36;

function load(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

// The cover has already loaded its plate; borrow it rather than fetch the boy again.
async function coverPlate() {
  const printed = document.querySelector<HTMLImageElement>('.hero-impression img');
  if (printed) {
    try {
      await printed.decode();
      if (printed.naturalWidth) return printed;
    } catch {
      // Fall through to a copy of our own.
    }
  }
  return load('/assets/editorial/hero-900.webp');
}

export function mountFutureScene(root: HTMLElement, initialEra: number) {
  const stage = root.querySelector<HTMLElement>('.future-stage');
  const canvas = stage?.querySelector<HTMLCanvasElement>('.future-canvas');
  const pen = canvas?.getContext('2d');
  if (!stage || !canvas || !pen) return;
  const p = pen;
  const surface = canvas;
  const labels = [...stage.querySelectorAll<HTMLElement>('[data-hand]')];
  const endLabels = [...stage.querySelectorAll<HTMLElement>('[data-end-label]')];
  if (labels.length !== hands.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 640px)');

  let frame: Frame = frames.wide;
  let era = initialEra;
  const presence: Spring[] = presenceOf(era).map((value) => ({ value, velocity: 0 }));
  const slack: Spring = { value: eras[era].slack, velocity: 0 };
  const glow = hands.map(() => 0);
  const lookX: Spring = { value: 0.7, velocity: 0 };
  const lookY: Spring = { value: 0.15, velocity: 0 };
  const roll: Spring = { value: 0, velocity: 0 };
  let route = weave(
    presence.map((spring) => spring.value),
    slack.value,
    frame,
  );
  let travelled = 0;
  let wait = 0.8;
  let tilt = 0;
  let shine = 0;
  let arrival = 0;
  let wheel = 0;
  let spin = 0.45;
  let winking = 0;
  let blinkIn = 2.4;
  let blinking = -1;

  let zoom = 1;
  let unit = 1;
  let art: {
    rosette: Sprite;
    back: Sprite;
    front: Sprite;
    bezels: [Sprite, Sprite];
    backdrop: HTMLCanvasElement;
  } | null = null;
  let cover: HTMLImageElement | null = null;
  let cord: HTMLImageElement | null = null;
  let raf = 0;
  let last = 0;
  let visible = false;

  const at = (along: number, across = 0) =>
    frame.tall ? { x: frame.line + across, y: along } : { x: along, y: frame.line + across };
  const place = (element: HTMLElement, along: number) => {
    const { x, y } = at(along);
    element.style.left = (x / frame.width) * 100 + '%';
    element.style.top = (y / frame.height) * 100 + '%';
  };
  const sprite = (reach: number, paint: (q: CanvasRenderingContext2D) => void): Sprite => {
    const image = document.createElement('canvas');
    const side = Math.max(2, Math.ceil(reach * 2 * zoom));
    image.width = side;
    image.height = side;
    const q = image.getContext('2d');
    if (q) {
      q.translate(side / 2, side / 2);
      q.scale(zoom, zoom);
      paint(q);
    }
    return { canvas: image, reach: side / zoom / 2 };
  };
  const put = (piece: Sprite, x: number, y: number, scale: number) => {
    const reach = piece.reach * scale;
    p.drawImage(piece.canvas, x - reach, y - reach, reach * 2, reach * 2);
  };

  const layout = (width: number) => {
    frame = narrow.matches ? frames.tall : frames.wide;
    root.toggleAttribute('data-tall', frame.tall);
    if (width < 1) return;
    unit = width / frame.width;
    zoom = unit * Math.min(2, window.devicePixelRatio || 1);
    surface.width = Math.round((frame.width + 2 * pad) * zoom);
    surface.height = Math.round((frame.height + 2 * pad) * zoom);
    stage.style.setProperty('--pad', (pad * unit).toFixed(2) + 'px');
    stage.style.setProperty('--eyelet', (frame.eyelet * unit).toFixed(1) + 'px');
    stage.style.setProperty('--medallion', (frame.medallion * unit).toFixed(1) + 'px');
    const half = frame.tall ? 'top' : 'left';
    const backdrop = document.createElement('canvas');
    backdrop.width = surface.width;
    backdrop.height = surface.height;
    const q = backdrop.getContext('2d');
    if (q) {
      q.setTransform(zoom, 0, 0, zoom, pad * zoom, pad * zoom);
      paintBackdrop(q, frame, pad);
    }
    art = {
      rosette: sprite(frame.eyelet * 2.3, (s) => paintRosette(s, frame.eyelet * 2.2)),
      back: sprite(frame.eyelet * 1.6, (s) => paintEyelet(s, frame.eyelet, null)),
      front: sprite(frame.eyelet * 1.6, (s) => paintEyelet(s, frame.eyelet, half)),
      bezels: [
        sprite(frame.medallion * 1.45, (s) => paintBezel(s, frame.medallion, 3)),
        sprite(frame.medallion * 1.45, (s) => paintBezel(s, frame.medallion, 8)),
      ],
      backdrop,
    };
    endLabels.forEach((label, i) => place(label, i ? frame.operator : frame.player));
  };

  // A warm light where a hand takes its turn with the chip.
  const halo = (x: number, y: number, radius: number, strength: number) => {
    const light = p.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(255, 205, 110, ${0.5 * strength})`);
    light.addColorStop(0.45, `rgba(255, 40, 130, ${0.2 * strength})`);
    light.addColorStop(1, 'rgba(255, 40, 130, 0)');
    p.fillStyle = light;
    p.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };

  const draw = (still: boolean) => {
    if (!art || !cover || !cord) return;
    const shown = presence.map((spring) => clamp(spring.value));
    route = weave(shown, slack.value, frame);
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, surface.width, surface.height);
    p.drawImage(art.backdrop, 0, 0);
    p.setTransform(zoom, 0, 0, zoom, pad * zoom, pad * zoom);
    const spots = route.along.map((along) => at(along));
    shown.forEach((amount, i) => {
      if (amount < 0.02) return;
      p.globalAlpha = amount;
      put(art!.rosette, spots[i].x, spots[i].y, 0.7 + 0.3 * amount);
    });
    p.globalAlpha = 1;
    // A hand that leaves fades and narrows rather than shrinking to a knot on the cord.
    const fade = shown.map((amount) => amount * amount * (3 - 2 * amount));
    const size = shown.map((amount, i) => (0.55 + 0.45 * amount) * (1 + 0.08 * glow[i]));
    shown.forEach((amount, i) => {
      if (amount < 0.02) return;
      p.globalAlpha = fade[i];
      put(art!.back, spots[i].x, spots[i].y, size[i]);
    });
    p.globalAlpha = 1;
    paintRope(p, cord, route.points, route.lengths, frame.rope);
    const chip = poseAt(route, travelled);
    if (!still) {
      p.save();
      p.translate(chip.x, chip.y);
      p.rotate(roll.value);
      const size = frame.chip / tokenRadius;
      p.scale(size, size);
      paintToken(p, tilt, shine);
      p.restore();
    }
    shown.forEach((amount, i) => {
      if (amount < 0.02) return;
      p.globalAlpha = fade[i];
      put(art!.front, spots[i].x, spots[i].y, size[i]);
    });
    p.globalAlpha = 1;
    p.save();
    p.globalCompositeOperation = 'lighter';
    shown.forEach((amount, i) => {
      if (glow[i] > 0.02 && amount > 0.5) halo(spots[i].x, spots[i].y, frame.eyelet * 1.9, glow[i]);
    });
    p.restore();
    const player = at(frame.player);
    const operator = at(frame.operator);
    put(art.bezels[0], player.x, player.y, 1);
    p.save();
    p.translate(player.x, player.y);
    paintPlayer(p, cover, frame.medallion * 0.8, {
      headX: lookX.value * 0.3,
      headY: lookY.value * 0.25,
      eyeX: lookX.value,
      eyeY: lookY.value,
      closed: blinking >= 0 ? blink(blinking) : 0,
      wink: winking > 0 ? Math.sin(Math.PI * Math.min(1, winking / 0.5)) : 0,
    });
    p.restore();
    const swell = 1 + 0.035 * arrival;
    put(art.bezels[1], operator.x, operator.y, swell);
    p.save();
    p.translate(operator.x, operator.y);
    p.scale(swell, swell);
    paintRoulette(p, frame.medallion * 0.8, wheel, arrival);
    p.restore();
    shown.forEach((amount, i) => {
      // A name fades out well before its eyelet closes, so names never crowd mid-change.
      labels[i].style.opacity = (clamp((amount - 0.4) / 0.6) ** 2).toFixed(3);
      labels[i].toggleAttribute('data-lit', glow[i] > 0.35);
      place(labels[i], route.along[i]);
    });
    if (!root.hasAttribute('data-drawn')) root.setAttribute('data-drawn', '');
  };

  // The chip is faster on a tighter cord and waits less at each hand.
  const travel = (dt: number) => {
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && travelled >= route.length) travelled = 0;
      return 0;
    }
    const speed = (frame.tall ? 0.62 : 1) * (430 + 820 * (1 - slack.value));
    const from = travelled;
    travelled += speed * dt;
    for (let i = 0; i < hands.length; i++) {
      const mark = route.marks[i];
      if (presence[i].value > 0.6 && from < mark && travelled >= mark) {
        travelled = mark;
        wait = 0.72 * (0.14 + 0.86 * slack.value);
        glow[i] = 1;
        shine = 1;
        return speed;
      }
    }
    if (travelled >= route.length) {
      travelled = route.length;
      wait = 1.2;
      arrival = 1;
      spin = 7.5;
      winking = 0.5;
    }
    return speed;
  };

  const tick = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const still = reduced.matches;
    const targets = presenceOf(era);
    presence.forEach((spring, i) => {
      if (still) {
        spring.value = targets[i];
        spring.velocity = 0;
      } else stepSpring(spring, targets[i], dt, 8);
    });
    if (still) slack.value = eras[era].slack;
    else stepSpring(slack, eras[era].slack, dt, 6);
    if (!still) {
      const speed = travel(dt);
      const chip = poseAt(route, travelled);
      // Moving, the chip spins about the cord; resting, it settles face up.
      if (speed) tilt += (dt * speed) / (frame.chip * 3.2);
      else {
        const rest = Math.ceil(tilt / (Math.PI * 2) - 0.02) * Math.PI * 2;
        tilt += (rest - tilt) * (1 - Math.exp(-dt * 14));
      }
      const lean = chip.angle - (frame.tall ? Math.PI / 2 : 0);
      stepSpring(roll, speed ? lean * 0.5 : 0, dt, 6);
      const player = at(frame.player);
      const dx = chip.x - player.x;
      const dy = chip.y - player.y;
      stepSpring(lookX, clamp(dx / (frame.tall ? 140 : 420), -1, 1), dt, 5);
      stepSpring(lookY, clamp(dy / (frame.tall ? 420 : 160), -1, 1), dt, 5);
      if (blinking >= 0) {
        blinking += dt;
        if (blinking > 0.19) {
          blinking = -1;
          blinkIn = 2.2 + Math.random() * 3.4;
        }
      } else if ((blinkIn -= dt) <= 0) blinking = 0;
      winking = Math.max(0, winking - dt);
      wheel += spin * dt;
      spin += (0.45 - spin) * (1 - Math.exp(-dt * 0.9));
    }
    for (let i = 0; i < glow.length; i++) glow[i] = Math.max(0, glow[i] - dt * 1.5);
    shine = Math.max(0, shine - dt * 2.2);
    arrival = Math.max(0, arrival - dt * 1.1);
    draw(still);
    if (visible && !still) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const live = () => {
    root.toggleAttribute('data-live', !reduced.matches);
    wake();
  };
  const sizes = new ResizeObserver(([entry]) => {
    layout(entry.contentRect.width);
    wake();
  });
  const watch = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    },
    { rootMargin: '160px 0px' },
  );
  // The cloth's brush stroke loads only as the reader comes near.
  const near = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      root.setAttribute('data-seen', '');
      near.disconnect();
    },
    { rootMargin: '900px 0px' },
  );
  sizes.observe(stage);
  watch.observe(stage);
  near.observe(root);
  reduced.addEventListener('change', live);
  live();
  let gone = false;
  Promise.all([coverPlate(), load('/assets/editorial/rope-strip.webp')])
    .then(([plate, strip]) => {
      if (gone) return;
      cover = plate;
      cord = strip;
      wake();
    })
    .catch(() => {
      // The printed route stays in place of the painted one.
    });

  return {
    set(next: number) {
      if (next === era) return;
      era = next;
      travelled = 0;
      wait = 0.45;
      wake();
    },
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      watch.disconnect();
      near.disconnect();
      reduced.removeEventListener('change', live);
      for (const name of ['data-live', 'data-tall', 'data-drawn', 'data-seen'])
        root.removeAttribute(name);
    },
  };
}
