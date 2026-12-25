import { plate } from '../components/hero-motion';
import { paintFace, type Look } from '../components/hero-portrait';
import type { Drawing } from '../stage/picture';
import { flare, gradient, stroke } from '../components/hero-wheel';
import type { Frame } from './future-route';

/* The pieces of the Payments 2030 stage, painted in the cover's hand: inked outlines, engraved
   brass, pink enamel, the illustrated braided cord and the boy from the cover in a medallion. */
type Pen = CanvasRenderingContext2D;
const turn = Math.PI * 2;
const ink = '#140a07';
const brass = ['#8a4a0e', '#ffe7a6', '#d18b2d', '#fff3c9', '#93500d'];
const polished = ['#fffbe6', '#f3c66c', '#9a5a12', '#3d1f05'];
const pink = '#ff1f7a';

/** A repeatable stream of numbers, so the splatter and patina never move between frames. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circle(r: number) {
  const path = new Path2D();
  path.arc(0, 0, r, 0, turn);
  return path;
}

function band(outer: number, inner: number) {
  const path = new Path2D();
  path.arc(0, 0, outer, 0, turn);
  path.arc(0, 0, inner, turn, 0, true);
  return path;
}

// Dark grime that collects in the engraving, as on the cover's wheel.
function patina(p: Pen, seed: number, inner: number, outer: number, count: number) {
  const random = seeded(seed);
  p.fillStyle = '#1d0c0457';
  for (let i = 0; i < count; i++) {
    const angle = random() * turn;
    const distance = inner + random() * (outer - inner);
    const size = (outer - inner) * (0.18 + random() * 0.4);
    p.beginPath();
    p.ellipse(
      distance * Math.cos(angle),
      distance * Math.sin(angle),
      size,
      size * (0.35 + random() * 0.4),
      angle + Math.PI / 2,
      0,
      turn,
    );
    p.fill();
  }
}

/** One hand on the route: a brass grommet the cord runs through. `half` paints only the side
 *  that lies over the cord, so the cord seems to pass under it and over the other side. */
export function paintEyelet(p: Pen, r: number, half: 'left' | 'top' | null) {
  const lip = r * 0.74;
  const hole = r * 0.56;
  const flange = band(r, lip);
  p.save();
  if (half) {
    p.beginPath();
    if (half === 'left') p.rect(-r * 1.3, -r * 1.3, r * 1.3, r * 2.6);
    else p.rect(-r * 1.3, -r * 1.3, r * 2.6, r * 1.3);
    p.clip();
  } else {
    const shade = p.createRadialGradient(r * 0.1, r * 0.22, hole, r * 0.1, r * 0.22, r * 1.36);
    shade.addColorStop(0, '#000000c4');
    shade.addColorStop(1, '#00000000');
    p.fillStyle = shade;
    p.fillRect(-r * 1.6, -r * 1.6, r * 3.2, r * 3.2);
    const depth = p.createRadialGradient(-hole * 0.3, -hole * 0.4, 0, 0, 0, hole);
    depth.addColorStop(0, '#3a2116');
    depth.addColorStop(1, '#050303');
    p.fillStyle = depth;
    p.fill(circle(hole));
  }
  stroke(p, circle(r), ink, r * 0.1);
  p.fillStyle = gradient(p, -r, -r, r, r, brass);
  p.fill(flange);
  p.save();
  p.clip(flange);
  // Guilloché lace engraved into the flange.
  p.lineWidth = Math.max(0.4, r * 0.02);
  p.strokeStyle = '#4a2504a8';
  for (let i = 0; i < 16; i++) {
    p.beginPath();
    p.ellipse(0, 0, r * 0.99, r * 0.8, (Math.PI * i) / 16, 0, turn);
    p.stroke();
  }
  patina(p, 11, lip, r, 7);
  p.restore();
  // The rolled lip around the hole is polished brighter than the flange.
  p.fillStyle = gradient(p, -lip, -lip, lip * 0.85, lip * 0.85, polished);
  p.fill(band(lip, hole));
  stroke(p, circle(lip), ink, r * 0.05);
  stroke(p, circle(hole), ink, r * 0.07);
  p.beginPath();
  p.arc(0, 0, (lip + hole) / 2, Math.PI * 1.04, Math.PI * 1.46);
  p.lineCap = 'round';
  p.lineWidth = r * 0.055;
  p.strokeStyle = '#fffbe9d9';
  p.stroke();
  p.restore();
}

/** The engraved brass frame of a medallion; its window (0.8 of the radius) stays empty. */
export function paintBezel(p: Pen, r: number, seed: number) {
  const window = r * 0.8;
  const shade = p.createRadialGradient(0, r * 0.12, window, 0, r * 0.12, r * 1.24);
  shade.addColorStop(0, '#000000cc');
  shade.addColorStop(1, '#00000000');
  p.fillStyle = shade;
  p.fillRect(-r * 1.4, -r * 1.4, r * 2.8, r * 2.8);
  const ring = band(r, window);
  stroke(p, circle(r), ink, r * 0.06);
  p.fillStyle = gradient(p, -r, -r, r, r, brass);
  p.fill(ring);
  p.save();
  p.clip(ring);
  // A milled edge, then interlaced waves as on a banknote's border.
  p.beginPath();
  for (let i = 0; i < 150; i++) {
    const angle = (i / 150) * turn;
    p.moveTo(r * 0.935 * Math.cos(angle), r * 0.935 * Math.sin(angle));
    p.lineTo(r * Math.cos(angle), r * Math.sin(angle));
  }
  p.lineWidth = Math.max(0.5, r * 0.011);
  p.strokeStyle = '#3d1e04a6';
  p.stroke();
  p.lineWidth = Math.max(0.4, r * 0.007);
  p.strokeStyle = '#5a2e06b8';
  for (let k = 0; k < 4; k++) {
    p.beginPath();
    for (let s = 0; s <= 480; s++) {
      const angle = (s / 480) * turn;
      const radius = r * 0.868 + r * 0.034 * Math.sin(20 * angle + (k * Math.PI) / 2);
      if (s) p.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
      else p.moveTo(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    p.stroke();
  }
  patina(p, seed, window, r, 16);
  p.restore();
  stroke(p, circle(r * 0.935), '#2a1405b3', r * 0.012);
  p.fillStyle = gradient(p, -window, -window, window, window, polished);
  p.fill(band(window * 1.06, window));
  stroke(p, circle(window * 1.06), ink, r * 0.018);
  stroke(p, circle(window), ink, r * 0.035);
}

/** The cover's boy, framed in the player's medallion, looking where `look` says. */
export function paintPlayer(p: Pen, image: Drawing, window: number, look: Look) {
  p.save();
  p.clip(circle(window));
  p.fillStyle = '#0c090a';
  p.fillRect(-window, -window, window * 2, window * 2);
  const k = window / 112;
  p.scale(k, k);
  p.translate(-486, -128);
  const from = image.width / plate.width;
  p.drawImage(image, 300 * from, 0, 380 * from, 300 * from, 300, 0, 380, 300);
  paintFace(p, image, look);
  p.restore();
  inset(p, window);
}

// Depth inside a medallion's window, and a glint across its glass.
function inset(p: Pen, window: number) {
  const depth = p.createRadialGradient(0, 0, window * 0.72, 0, 0, window);
  depth.addColorStop(0, '#00000000');
  depth.addColorStop(1, '#000000b0');
  p.fillStyle = depth;
  p.fill(circle(window));
  p.save();
  p.clip(circle(window));
  const glass = p.createLinearGradient(-window, -window, window * 0.2, window * 0.2);
  glass.addColorStop(0, '#fff6e01f');
  glass.addColorStop(0.5, '#fff6e00a');
  glass.addColorStop(0.51, '#fff6e000');
  p.fillStyle = glass;
  p.fillRect(-window, -window, window * 2, window * 2);
  p.restore();
}

const pockets = 16;

/** The operator's roulette, seen from above: pink and black pockets, a brass house pocket,
 *  the turret and the pearl. `angle` turns the rotor; `light` brightens the pearl's flare. */
export function paintRoulette(p: Pen, window: number, angle: number, light: number) {
  const r = window;
  p.save();
  p.clip(circle(r));
  const bowl = p.createRadialGradient(0, 0, r * 0.5, 0, 0, r);
  bowl.addColorStop(0, '#2c1508');
  bowl.addColorStop(1, '#0b0503');
  p.fillStyle = bowl;
  p.fillRect(-r, -r, r * 2, r * 2);
  // The ball track: a dark brass slope.
  p.fillStyle = gradient(p, -r, -r, r, r, ['#6a3a0c', '#c48b35', '#4a2706', '#a8732a', '#3d1f05']);
  p.fill(band(r, r * 0.86));
  stroke(p, circle(r * 0.86), ink, r * 0.03);
  p.rotate(angle);
  const step = turn / pockets;
  const outer = r * 0.84;
  const inner = r * 0.56;
  for (let i = 0; i < pockets; i++) {
    const wedge = new Path2D();
    wedge.arc(0, 0, outer, i * step, (i + 1) * step);
    wedge.arc(0, 0, inner, (i + 1) * step, i * step, true);
    wedge.closePath();
    const middle = (i + 0.5) * step;
    const x = Math.cos(middle);
    const y = Math.sin(middle);
    p.fillStyle =
      i === 0
        ? gradient(p, x * inner, y * inner, x * outer, y * outer, ['#6b3c0b', '#e3b25a', '#5f3507'])
        : i % 2
          ? gradient(p, x * inner, y * inner, x * outer, y * outer, [
              '#ff4f96',
              '#e5005a',
              '#8e0034',
            ])
          : gradient(p, x * inner, y * inner, x * outer, y * outer, [
              '#2a1714',
              '#110a09',
              '#050303',
            ]);
    p.fill(wedge);
  }
  const frets = new Path2D();
  for (let i = 0; i < pockets; i++) {
    const a = i * step;
    frets.moveTo(inner * Math.cos(a), inner * Math.sin(a));
    frets.lineTo(r * 0.86 * Math.cos(a), r * 0.86 * Math.sin(a));
  }
  stroke(p, frets, ink, r * 0.045);
  stroke(p, frets, gradient(p, -r, -r, r, r, brass), r * 0.018);
  stroke(p, circle(outer), ink, r * 0.04);
  stroke(p, circle(outer), '#e8b65a', r * 0.014);
  stroke(p, circle(inner), ink, r * 0.05);
  stroke(p, circle(inner), '#e8b65a', r * 0.018);
  // The cone, with brass ridges between the turret's arms.
  const cone = p.createRadialGradient(-r * 0.12, -r * 0.14, 0, 0, 0, inner);
  cone.addColorStop(0, '#2b1d19');
  cone.addColorStop(1, '#060404');
  p.fillStyle = cone;
  p.fill(circle(inner * 0.97));
  const ridges = new Path2D();
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (turn / 8);
    ridges.moveTo(r * 0.16 * Math.cos(a), r * 0.16 * Math.sin(a));
    ridges.lineTo(inner * 0.94 * Math.cos(a), inner * 0.94 * Math.sin(a));
  }
  stroke(p, ridges, '#d59b4352', r * 0.012);
  // The turret: four arms ending in balls around a central knob.
  for (let i = 0; i < 4; i++) {
    const a = i * (turn / 4) + turn / 8;
    p.save();
    p.rotate(a);
    const arm = new Path2D();
    arm.roundRect(r * 0.08, -r * 0.034, r * 0.34, r * 0.068, r * 0.034);
    stroke(p, arm, ink, r * 0.03);
    p.fillStyle = gradient(p, 0, -r * 0.04, 0, r * 0.04, ['#fff2c2', '#d69a3c', '#6d3a08']);
    p.fill(arm);
    ball(p, r * 0.46, 0, r * 0.068, a);
    p.restore();
  }
  ball(p, 0, 0, r * 0.13, 0);
  // The pearl rests in the pocket after the house pocket and turns with the rotor.
  const at = 1.5 * step;
  const px = r * 0.7 * Math.cos(at);
  const py = r * 0.7 * Math.sin(at);
  p.restore();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x = px * cos - py * sin;
  const y = px * sin + py * cos;
  const pearl = p.createRadialGradient(x - r * 0.03, y - r * 0.035, 0, x, y, r * 0.075);
  pearl.addColorStop(0, '#ffffff');
  pearl.addColorStop(0.55, '#efe6dc');
  pearl.addColorStop(1, '#8f8178');
  p.fillStyle = '#00000080';
  p.beginPath();
  p.arc(x + r * 0.015, y + r * 0.025, r * 0.075, 0, turn);
  p.fill();
  p.fillStyle = pearl;
  p.beginPath();
  p.arc(x, y, r * 0.07, 0, turn);
  p.fill();
  inset(p, window);
  if (light > 0.01) {
    p.save();
    p.translate(x, y);
    p.scale(r / 110, r / 110);
    flare(p, 0, 0, light);
    p.restore();
  }
}

// A polished brass ball lit from the upper left, whatever arm it sits on.
function ball(p: Pen, x: number, y: number, radius: number, rotation: number) {
  p.save();
  p.translate(x, y);
  p.rotate(-rotation);
  const shine = p.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.05, 0, 0, radius);
  shine.addColorStop(0, '#fffbe6');
  shine.addColorStop(0.45, '#e9b24f');
  shine.addColorStop(1, '#6a3707');
  stroke(p, circle(radius), ink, radius * 0.3);
  p.fillStyle = shine;
  p.fill(circle(radius));
  p.restore();
}

/** Lays the illustrated braided cord along the route, one short slice per segment. */
export function paintRope(
  p: Pen,
  strip: Drawing,
  points: readonly number[],
  lengths: readonly number[],
  thickness: number,
) {
  const path = new Path2D();
  for (let i = 0; i < points.length; i += 2) {
    if (i) path.lineTo(points[i], points[i + 1]);
    else path.moveTo(points[i], points[i + 1]);
  }
  p.save();
  p.lineCap = 'round';
  p.lineJoin = 'round';
  p.translate(thickness * 0.12, thickness * 0.34);
  stroke(p, path, '#00000073', thickness * 1.25);
  p.restore();
  p.save();
  p.lineCap = 'round';
  p.lineJoin = 'round';
  stroke(p, path, '#3a0016', thickness + 2.4);
  // The braid's own colour underneath, so a tight bend never opens onto the dark outline.
  stroke(p, path, '#c0105a', thickness - 1.5);
  p.restore();
  const tile = strip.width;
  const texel = strip.height / thickness;
  for (let i = 2; i < points.length; i += 2) {
    const x0 = points[i - 2];
    const y0 = points[i - 1];
    const dx = points[i] - x0;
    const dy = points[i + 1] - y0;
    const length = Math.hypot(dx, dy);
    if (length < 0.01) continue;
    const from = lengths[(i - 2) / 2];
    p.save();
    p.translate(x0, y0);
    p.rotate(Math.atan2(dy, dx));
    // Slices overlap a little so the bends show no seams.
    const span = length + 2.2;
    let u = (from * texel) % tile;
    let done = 0;
    while (done < span) {
      const piece = Math.min(span - done, (tile - u) / texel);
      p.drawImage(
        strip,
        u,
        0,
        Math.max(0.5, piece * texel),
        strip.height,
        done - 1.1,
        -thickness / 2,
        piece,
        thickness,
      );
      done += piece;
      u = 0;
    }
    p.restore();
  }
}

/** A small banknote rosette that sits behind each hand's eyelet. */
export function paintRosette(p: Pen, r: number) {
  p.lineWidth = Math.max(0.4, r * 0.008);
  p.strokeStyle = '#dcaa5638';
  for (let i = 0; i < 28; i++) {
    p.beginPath();
    p.ellipse(0, 0, r * 0.78, r * 0.42, (Math.PI * i) / 28, 0, turn);
    p.stroke();
  }
  for (let k = 0; k < 3; k++) {
    p.strokeStyle = `rgba(220, 170, 86, ${0.3 - k * 0.08})`;
    p.beginPath();
    for (let s = 0; s <= 360; s++) {
      const angle = (s / 360) * turn;
      const radius = r * (0.86 + k * 0.06) + r * 0.03 * Math.sin(18 * angle + k * 1.7);
      if (s) p.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
      else p.moveTo(radius * Math.cos(angle), radius * Math.sin(angle));
    }
    p.stroke();
  }
}

/** The cloth behind the route: engraved halos, ink splatter and gold dust. Static; `pad` is how
 *  far the cloth reaches past the stage on every side. */
export function paintBackdrop(p: Pen, frame: Frame, pad: number) {
  const { width, height, line, medallion } = frame;
  const at = (along: number, across = 0) =>
    frame.tall ? { x: line + across, y: along } : { x: along, y: line + across };
  // Engraved halos around both medallions.
  for (const end of [frame.player, frame.operator]) {
    const centre = at(end);
    p.save();
    p.translate(centre.x, centre.y);
    p.lineWidth = 0.7;
    for (let k = 0; k < 5; k++) {
      p.strokeStyle = `rgba(222, 170, 82, ${0.3 - k * 0.05})`;
      p.beginPath();
      for (let s = 0; s <= 360; s++) {
        const angle = (s / 360) * turn;
        const radius =
          medallion * (1.12 + k * 0.07) + medallion * 0.035 * Math.sin(24 * angle + k * 1.3);
        if (s) p.lineTo(radius * Math.cos(angle), radius * Math.sin(angle));
        else p.moveTo(radius * Math.cos(angle), radius * Math.sin(angle));
      }
      p.stroke();
    }
    p.restore();
  }
  // Pink ink thrown across the cloth, densest by the medallions.
  const random = seeded(frame.tall ? 41 : 17);
  const spray = (cx: number, cy: number, spread: number, count: number, angle: number) => {
    for (let i = 0; i < count; i++) {
      const along = (random() - 0.5) * 2 * spread;
      const across = (random() - 0.5) * spread * 0.5 * (1 - Math.abs(along) / spread);
      const x = cx + along * Math.cos(angle) - across * Math.sin(angle);
      const y = cy + along * Math.sin(angle) + across * Math.cos(angle);
      const size = 0.35 + random() ** 5 * 4.6;
      p.globalAlpha = 0.45 + random() * 0.5;
      p.fillStyle = pink;
      p.beginPath();
      p.arc(x, y, size, 0, turn);
      p.fill();
    }
  };
  const player = at(frame.player);
  const operator = at(frame.operator);
  const middle = at((frame.start + frame.end) / 2);
  if (frame.tall) {
    spray(player.x + medallion * 1.1, player.y + medallion * 0.4, 90, 70, -0.7);
    spray(operator.x + medallion * 1.2, operator.y - medallion * 0.5, 80, 60, 0.6);
  } else {
    spray(player.x + medallion * 1.15, player.y - medallion * 0.75, 120, 90, -0.42);
    spray(operator.x - medallion * 1.2, operator.y + medallion * 0.7, 110, 80, -0.42);
    spray(middle.x + 40, middle.y + 100, 160, 50, -0.2);
  }
  // Gold dust caught in the weave.
  p.fillStyle = '#e8c27c';
  for (let i = 0; i < 560; i++) {
    p.globalAlpha = 0.06 + random() * 0.3;
    p.beginPath();
    p.arc(
      random() * (width + 2 * pad) - pad,
      random() * (height + 2 * pad) - pad,
      0.3 + random() * 0.55,
      0,
      turn,
    );
    p.fill();
  }
  p.globalAlpha = 1;
}
