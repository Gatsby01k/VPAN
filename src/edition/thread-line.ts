import { paintToken, tokenRadius } from '../components/hero-chip';
import { clamp, stepSpring, type Spring } from '../components/thread-physics';
import { loadPicture, type Drawing } from '../stage/picture';
import { paintEyelet, paintRosette } from './future-art';
import { paintCord, paintDust, paintSpray, paintWhipping } from './thread-art';

/* A request's five stations as grommets on the cloth. The cord is laced through every station
   the request has reached and hangs from the last one, weighted by the cover's chip. A sealed
   request wears the chip over its fifth grommet; a closed one ends in a plain wrap of cord.
   With no request (station 0) the cloth shows the way alone: five grommets, no cord. */
type Sprite = { canvas: HTMLCanvasElement; reach: number };
type Layout = {
  tall: boolean;
  width: number;
  height: number;
  /** The cord's line across the stage, the first grommet along it and the gap to the next. */
  line: number;
  first: number;
  gap: number;
  eyelet: number;
  rope: number;
  chip: number;
  tail: number;
};
export const lineLayouts: Record<'wide' | 'tall', Layout> = {
  wide: {
    tall: false,
    width: 1200,
    height: 250,
    line: 62,
    first: 120,
    gap: 240,
    eyelet: 31,
    rope: 18,
    chip: 27,
    tail: 88,
  },
  tall: {
    tall: true,
    width: 96,
    height: 660,
    line: 44,
    first: 66,
    gap: 132,
    eyelet: 21,
    rope: 12,
    chip: 15,
    tail: 50,
  },
};
const stations = 5;
// The painted cloth reaches this far past the stage, so halos and the swinging chip stay whole.
const pad = 30;

export function mountThreadLine(root: HTMLElement, state: { station: number; closed: boolean }) {
  const canvas = root.querySelector('canvas');
  const pen = canvas?.getContext('2d');
  if (!canvas || !pen) return;
  const p = pen;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 760px)');
  const reachedCount = clamp(Math.round(state.station), 0, stations);
  const blank = reachedCount === 0;
  const sealed = !state.closed && reachedCount === stations;

  let layout = lineLayouts.wide;
  let zoom = 1;
  let strip: Drawing | null = null;
  let art: { back: Sprite; front: Sprite; rosette: Sprite; cloth: HTMLCanvasElement } | null = null;
  let raf = 0;
  let last = 0;
  let gone = false;
  let visible = false;
  // The cord's leading end along the line, then how far its tail has dropped and swung.
  let head = -pad;
  let arrived = false;
  const tail: Spring = { value: 0, velocity: 0 };
  let swing = 0;
  let swingSpeed = 0;
  let tilt = 0;
  let shine = 0;
  const glow = Array.from({ length: stations }, () => 0);

  const mark = (i: number) => layout.first + layout.gap * i;
  const at = (along: number, across = 0) =>
    layout.tall ? { x: layout.line + across, y: along } : { x: along, y: layout.line + across };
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
  const put = (piece: Sprite, x: number, y: number) =>
    p.drawImage(piece.canvas, x - piece.reach, y - piece.reach, piece.reach * 2, piece.reach * 2);

  const resize = (width: number) => {
    layout = narrow.matches ? lineLayouts.tall : lineLayouts.wide;
    root.toggleAttribute('data-tall', layout.tall);
    if (width < 1) return;
    const unit = layout.tall ? 1 : width / layout.width;
    zoom = unit * Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round((layout.width + 2 * pad) * zoom);
    canvas.height = Math.round((layout.height + 2 * pad) * zoom);
    root.style.setProperty('--pad', (pad * unit).toFixed(2) + 'px');
    const cloth = document.createElement('canvas');
    cloth.width = canvas.width;
    cloth.height = canvas.height;
    const q = cloth.getContext('2d');
    if (q) {
      q.scale(zoom, zoom);
      paintDust(q, layout.width + 2 * pad, layout.height + 2 * pad, layout.tall ? 47 : 29);
      const here = at(mark(reachedCount - 1));
      if (!blank)
        paintSpray(
          q,
          here.x + pad + (layout.tall ? 34 : 70),
          here.y + pad + (layout.tall ? 46 : 96),
          layout.tall ? 46 : 120,
          layout.tall ? 26 : 70,
          -0.42,
          13,
        );
    }
    art = {
      back: sprite(layout.eyelet * 1.6, (s) => paintEyelet(s, layout.eyelet, null)),
      front: sprite(layout.eyelet * 1.6, (s) =>
        paintEyelet(s, layout.eyelet, layout.tall ? 'top' : 'left'),
      ),
      rosette: sprite(layout.eyelet * 2.3, (s) => paintRosette(s, layout.eyelet * 2.2)),
      cloth,
    };
  };

  const halo = (x: number, y: number, radius: number, strength: number) => {
    const light = p.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(255, 205, 110, ${0.5 * strength})`);
    light.addColorStop(0.45, `rgba(255, 40, 130, ${0.2 * strength})`);
    light.addColorStop(1, 'rgba(255, 40, 130, 0)');
    p.fillStyle = light;
    p.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  };

  const draw = () => {
    if (!art || !strip) return;
    const goal = mark(reachedCount - 1);
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.clearRect(0, 0, canvas.width, canvas.height);
    p.drawImage(art.cloth, 0, 0);
    p.setTransform(zoom, 0, 0, zoom, pad * zoom, pad * zoom);
    // The way ahead, pricked out on the cloth before the cord reaches it.
    if (head < mark(stations - 1)) {
      const from = at(Math.max(head, mark(0)));
      const to = at(mark(stations - 1));
      p.save();
      p.setLineDash([1.5, layout.tall ? 7 : 11]);
      p.lineCap = 'round';
      p.lineWidth = layout.tall ? 1.6 : 2.2;
      p.strokeStyle = '#e3b86661';
      p.beginPath();
      p.moveTo(from.x, from.y);
      p.lineTo(to.x, to.y);
      p.stroke();
      p.restore();
    }
    for (let i = 0; i < stations; i++) {
      const spot = at(mark(i));
      const laced = head >= mark(i) - 0.5;
      if (laced) put(art.rosette, spot.x, spot.y);
      p.globalAlpha = laced ? 1 : 0.42;
      put(art.back, spot.x, spot.y);
      p.globalAlpha = 1;
    }
    root.setAttribute('data-drawn', '');
    if (blank) return;
    // The cord from off the cloth to its leading end, then the tail that hangs from it.
    const end = at(head);
    const hang = arrived && !sealed ? layout.tail * (state.closed ? 0.56 : 1) * tail.value : 0;
    const fall = { x: Math.sin(swing), y: Math.cos(swing) };
    const tip = { x: end.x + hang * fall.x, y: end.y + hang * fall.y };
    const start = at(-pad - 12);
    const cord = [start.x, start.y];
    if (hang > 1 && !layout.tall) {
      // Across the cloth the cord turns over the grommet's lip instead of folding at its centre.
      const bend = Math.min(layout.rope * 1.25, hang * 0.7);
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const before = (1 - t) * (1 - t);
        const after = t * t;
        cord.push(end.x - before * bend + after * bend * fall.x, end.y + after * bend * fall.y);
      }
    } else cord.push(end.x, end.y);
    if (hang > 1) cord.push(tip.x, tip.y);
    paintCord(p, strip, cord, layout.rope);
    for (let i = 0; i < stations; i++) {
      if (head < mark(i) - 0.5) continue;
      const spot = at(mark(i));
      put(art.front, spot.x, spot.y);
    }
    if (state.closed) {
      p.save();
      p.translate(tip.x, tip.y);
      p.rotate(-swing + Math.PI / 2);
      paintWhipping(p, layout.rope * 1.5, layout.rope * 1.24);
      p.restore();
    } else {
      // Travelling, the chip rides the leading end; arrived, it weighs the tail down.
      const drop = arrived && !sealed ? layout.chip * 0.86 * tail.value : 0;
      p.save();
      p.translate(tip.x + drop * Math.sin(swing), tip.y + drop * Math.cos(swing));
      p.rotate(-swing);
      const size = (layout.chip * (sealed && arrived ? 1.18 : 1)) / tokenRadius;
      p.scale(size, size);
      paintToken(p, tilt, shine);
      p.restore();
    }
    p.save();
    p.globalCompositeOperation = 'lighter';
    for (let i = 0; i < stations; i++) {
      const spot = at(mark(i));
      const strength = Math.max(glow[i], arrived && i === reachedCount - 1 ? 0.42 : 0);
      if (strength > 0.02) halo(spot.x, spot.y, layout.eyelet * 2.1, strength);
    }
    p.restore();
    if (head >= goal) root.setAttribute('data-arrived', '');
  };

  const settle = () => {
    if (blank) return;
    head = mark(reachedCount - 1);
    arrived = true;
    tail.value = 1;
    tail.velocity = swing = swingSpeed = tilt = shine = 0;
    glow.fill(0);
  };

  const step = (dt: number) => {
    const goal = mark(reachedCount - 1);
    if (blank) return;
    if (!arrived) {
      const pace = clamp((goal - head) * 3.4, 150, layout.tall ? 640 : 1280);
      const from = head;
      head = Math.min(goal, head + pace * dt);
      tilt += (dt * pace) / (layout.chip * 3.2);
      for (let i = 0; i < reachedCount; i++) if (from < mark(i) && head >= mark(i)) glow[i] = 1;
      if (head >= goal) {
        arrived = true;
        shine = 1;
        swingSpeed = layout.tall ? 1.3 : 2.1;
      }
    } else {
      stepSpring(tail, 1, dt, 7);
      swingSpeed += (-34 * Math.sin(swing) - swingSpeed * 1.35) * dt;
      swing += swingSpeed * dt;
      // At rest the chip settles face up.
      const face = Math.ceil(tilt / (Math.PI * 2) - 0.02) * Math.PI * 2;
      tilt += (face - tilt) * (1 - Math.exp(-dt * 9));
    }
    for (let i = 0; i < stations; i++) glow[i] = Math.max(0, glow[i] - dt * 1.3);
    shine = Math.max(0, shine - dt * 1.6);
  };

  const still = () =>
    blank ||
    (arrived &&
      shine === 0 &&
      glow.every((value) => value === 0) &&
      Math.abs(tail.value - 1) < 0.002 &&
      Math.abs(swing) < 0.002 &&
      Math.abs(swingSpeed) < 0.004 &&
      Math.abs(Math.sin(tilt)) < 0.004);

  const tick = (now: number) => {
    raf = 0;
    if (reduced.matches) settle();
    else step(last ? Math.min(0.05, (now - last) / 1000) : 1 / 60);
    last = now;
    draw();
    if (visible && !reduced.matches && !still()) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf && strip && art && !gone) raf = requestAnimationFrame(tick);
  };

  const sizes = new ResizeObserver(([entry]) => {
    resize(entry.contentRect.width);
    if (raf) return;
    if (reduced.matches || still()) {
      if (reduced.matches) settle();
      draw();
    } else wake();
  });
  const watch = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  // A pointer brushing past sets the chip swinging again.
  const brush = (event: PointerEvent) => {
    if (reduced.matches || !arrived || sealed || blank) return;
    swingSpeed += clamp(event.movementX, -24, 24) * 0.008;
    wake();
  };
  sizes.observe(root);
  watch.observe(root);
  root.addEventListener('pointermove', brush);
  reduced.addEventListener('change', wake);
  loadPicture('/assets/editorial/rope-strip.webp')
    .then((image) => {
      if (gone) return;
      strip = image;
      wake();
    })
    .catch(() => {
      // The printed list of stations stays in place of the painted line.
    });

  return {
    destroy() {
      gone = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      watch.disconnect();
      root.removeEventListener('pointermove', brush);
      reduced.removeEventListener('change', wake);
      for (const name of ['data-drawn', 'data-arrived', 'data-tall']) root.removeAttribute(name);
      root.style.removeProperty('--pad');
    },
  };
}
