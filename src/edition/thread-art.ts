import { gradient, stroke } from '../components/hero-wheel';
import { paintEyelet, paintRope, seeded } from './future-art';

/* The brass tag the cord ties to a request, and the small parts of the thread page, painted in
   the cover's hand: engraved brass, inked outlines and the braided pink cord. */
type Pen = CanvasRenderingContext2D;
const turn = Math.PI * 2;
const ink = '#140a07';
const brass = ['#8a4a0e', '#ffe7a6', '#d18b2d', '#fff3c9', '#93500d'];
const engraved = '#2a1405';
const display = '"Bodoni Moda", "Cormorant", Georgia, serif';
const sans = '"Manrope Variable", Arial, sans-serif';

/** The tag's plate in its own units. The origin is the centre of its hole; the cord's loop
 *  closes `collar` above it. */
export const tag = { width: 280, height: 150, hole: 24, eyelet: 13, collar: 40 } as const;
export type TagText = { reference: string; caption: string };
export const tagFonts = ['700 30px ' + display, '700 11px ' + sans];

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

/** A polyline with its running lengths, as the rope painter wants it. */
export function strand(points: number[]) {
  const lengths = [0];
  for (let i = 2; i < points.length; i += 2)
    lengths.push(
      lengths[lengths.length - 1] +
        Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]),
    );
  return { points, lengths };
}

export function paintCord(p: Pen, strip: HTMLImageElement, points: number[], thickness: number) {
  const line = strand(points);
  paintRope(p, strip, line.points, line.lengths, thickness);
}

// A luggage tag: two corners cut by the hole, two rounded at the foot.
function plate(inset: number) {
  const left = -tag.width / 2 + inset;
  const right = tag.width / 2 - inset;
  const top = -tag.hole + inset;
  const bottom = tag.height - tag.hole - inset;
  const cut = 40 - inset * 0.42;
  const round = 14 - inset * 0.5;
  const path = new Path2D();
  path.moveTo(left + cut, top);
  path.lineTo(right - cut, top);
  path.lineTo(right, top + cut);
  path.lineTo(right, bottom - round);
  path.arcTo(right, bottom, right - round, bottom, round);
  path.lineTo(left + round, bottom);
  path.arcTo(left, bottom, left, bottom - round, round);
  path.lineTo(left, top + cut);
  path.closePath();
  return path;
}

// Letters cut into the brass: a light lower edge, then the dark cut itself.
function engrave(p: Pen, text: string, x: number, y: number) {
  p.fillStyle = '#fff8dcb0';
  p.fillText(text, x + 0.7, y + 0.8);
  p.fillStyle = engraved;
  p.fillText(text, x, y);
}

function spaced(p: Pen, text: string, y: number, font: string, gap: number) {
  p.font = font;
  p.textAlign = 'left';
  p.textBaseline = 'alphabetic';
  const letters = [...text];
  const widths = letters.map((letter) => p.measureText(letter).width);
  let x = -(widths.reduce((sum, width) => sum + width, 0) + gap * (letters.length - 1)) / 2;
  letters.forEach((letter, i) => {
    engrave(p, letter, x, y);
    x += widths[i] + gap;
  });
}

/** The engraved tag, hanging from its hole. `turned` is how far the plate has swung, which
 *  slides the light across it; `stir` brightens that light while the plate still moves. */
export function paintTag(p: Pen, text: TagText, turned: number, stir: number) {
  const { width, height, hole, eyelet } = tag;
  const body = plate(0);
  const scale = Math.hypot(p.getTransform().a, p.getTransform().b);
  p.save();
  p.shadowColor = '#00000080';
  p.shadowBlur = 18 * scale;
  p.shadowOffsetX = 5 * scale;
  p.shadowOffsetY = 10 * scale;
  p.fillStyle = '#5a2f08';
  p.fill(body);
  p.restore();
  p.fillStyle = gradient(p, -width / 2, -hole, width / 2, height - hole, brass);
  p.fill(body);

  p.save();
  p.clip(body);
  // Engine-turned hairlines across the whole plate.
  p.lineWidth = 0.6;
  p.strokeStyle = '#4a25041f';
  for (let row = 0; row < 17; row++) {
    const y = -hole + 6 + row * 9;
    p.beginPath();
    for (let x = -width / 2; x <= width / 2; x += 4) {
      const wave = y + 2.4 * Math.sin(x / 8 + row * 1.9);
      if (x === -width / 2) p.moveTo(x, wave);
      else p.lineTo(x, wave);
    }
    p.stroke();
  }
  // A banknote rosette on either side of the hole.
  p.strokeStyle = '#4a250478';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      p.beginPath();
      p.ellipse(side * 84, 5, 19, 8.5, (Math.PI * i) / 14, 0, turn);
      p.stroke();
    }
  }
  // Grime gathers toward the edges.
  const random = seeded(23);
  p.fillStyle = '#1d0c0438';
  for (let i = 0; i < 24; i++) {
    const side = random() < 0.5 ? -1 : 1;
    p.beginPath();
    p.ellipse(
      side * (width / 2 - random() ** 2 * 44),
      -hole + random() * height,
      3 + random() * 9,
      2 + random() * 4,
      random() * turn,
      0,
      turn,
    );
    p.fill();
  }
  // The room's light slides across the plate as it swings.
  const strength = 0.2 + Math.min(0.55, stir);
  const x = Math.max(-0.9, Math.min(0.9, turned * 1.5)) * width;
  p.save();
  p.globalCompositeOperation = 'lighter';
  p.rotate(0.34);
  const light = p.createLinearGradient(x - 50, 0, x + 50, 0);
  light.addColorStop(0, 'rgba(255, 244, 208, 0)');
  light.addColorStop(0.5, `rgba(255, 244, 208, ${0.5 * strength})`);
  light.addColorStop(1, 'rgba(255, 244, 208, 0)');
  p.fillStyle = light;
  p.fillRect(x - 50, -height * 1.5, 100, height * 3);
  p.restore();
  p.restore();

  stroke(p, body, ink, 4);
  stroke(p, plate(7), '#fff6d2c4', 1.1);
  stroke(p, plate(9.5), '#4a2504c2', 1);
  paintEyelet(p, eyelet, null);

  spaced(p, 'VLADDOS NETWORK', 41, '700 10.5px ' + sans, 2.6);
  // The reference in its three parts. The face's own hyphen is a hairline, so the bars between
  // the parts are cut by hand.
  p.font = tagFonts[0];
  p.textAlign = 'left';
  const parts = text.reference.split('-');
  const bar = 9;
  const space = 6.5;
  const widths = parts.map((part) => p.measureText(part).width);
  const whole =
    widths.reduce((sum, part) => sum + part, 0) + (parts.length - 1) * (bar + 2 * space);
  const fit = Math.min(1, (width - 42) / whole);
  p.save();
  p.translate(0, 79);
  p.scale(fit, fit);
  let cursor = -whole / 2;
  parts.forEach((part, i) => {
    engrave(p, part, cursor, 0);
    cursor += widths[i] + space;
    if (i === parts.length - 1) return;
    p.fillStyle = '#fff8dcb0';
    p.fillRect(cursor + 0.7, -10.2, bar, 2.8);
    p.fillStyle = engraved;
    p.fillRect(cursor, -11, bar, 2.8);
    cursor += bar + space;
  });
  p.restore();
  p.lineWidth = 0.9;
  p.strokeStyle = '#3d1e04b0';
  p.beginPath();
  p.moveTo(-94, 92);
  p.lineTo(-10, 92);
  p.moveTo(10, 92);
  p.lineTo(94, 92);
  p.stroke();
  p.fillStyle = engraved;
  p.fill(new Path2D('M0 88 4 92 0 96 -4 92Z'));
  spaced(p, text.caption.toUpperCase(), 110, '700 10px ' + sans, 2.2);
}

/** The loop of cord that holds the tag: it comes down over the plate's edge and dives into the
 *  hole, so the lower lip of the grommet is laid back over its end. */
export function paintCollar(p: Pen, strip: HTMLImageElement) {
  const { collar, eyelet } = tag;
  const hole = eyelet * 0.56;
  paintCord(p, strip, [0, -collar, 0, hole * 0.55], 10);
  p.save();
  p.beginPath();
  p.arc(0, 0, hole, 0, turn);
  p.clip();
  const depth = p.createLinearGradient(0, -hole * 0.6, 0, hole * 0.7);
  depth.addColorStop(0, '#05030300');
  depth.addColorStop(1, '#050303f5');
  p.fillStyle = depth;
  p.fillRect(-hole, -hole, hole * 2, hole * 2);
  p.restore();
  p.save();
  p.rotate(Math.PI);
  paintEyelet(p, eyelet, 'top');
  p.restore();
}

/** A tight wrap of cord: where the loop closes above a tag, and the end of a closed thread. */
export function paintWhipping(p: Pen, width: number, height: number) {
  const body = new Path2D();
  body.roundRect(-width / 2, -height / 2, width, height, height * 0.42);
  p.save();
  p.fillStyle = '#00000059';
  p.translate(width * 0.08, height * 0.22);
  p.fill(body);
  p.restore();
  p.fillStyle = gradient(p, 0, -height / 2, 0, height / 2, ['#ff6aa6', '#e3005c', '#8f0038']);
  p.fill(body);
  p.save();
  p.clip(body);
  p.lineWidth = Math.max(0.6, height * 0.08);
  p.strokeStyle = '#5a0024b3';
  for (let i = 1; i < 4; i++) {
    const x = -width / 2 + (width * i) / 4;
    p.beginPath();
    p.moveTo(x - height * 0.18, -height / 2);
    p.lineTo(x + height * 0.18, height / 2);
    p.stroke();
  }
  p.restore();
  stroke(p, body, '#3a0016', Math.max(1, height * 0.12));
}

/** Gold dust caught in the cloth's weave. Static, so it is painted once per size. */
export function paintDust(p: Pen, width: number, height: number, seed: number) {
  const random = seeded(seed);
  p.fillStyle = '#e8c27c';
  for (let i = Math.round((width * height) / 760); i > 0; i--) {
    p.globalAlpha = 0.05 + random() * 0.28;
    p.beginPath();
    p.arc(random() * width, random() * height, 0.3 + random() * 0.55, 0, turn);
    p.fill();
  }
  p.globalAlpha = 1;
}

/** Pink ink thrown across the cloth, as on the cover. */
export function paintSpray(
  p: Pen,
  cx: number,
  cy: number,
  spread: number,
  count: number,
  angle: number,
  seed: number,
) {
  const random = seeded(seed);
  p.fillStyle = '#ff1f7a';
  for (let i = 0; i < count; i++) {
    const along = (random() - 0.5) * 2 * spread;
    const across = (random() - 0.5) * spread * 0.5 * (1 - Math.abs(along) / spread);
    p.globalAlpha = 0.4 + random() * 0.5;
    p.beginPath();
    p.arc(
      cx + along * Math.cos(angle) - across * Math.sin(angle),
      cy + along * Math.sin(angle) + across * Math.cos(angle),
      0.35 + random() ** 5 * 4.2,
      0,
      turn,
    );
    p.fill();
  }
  p.globalAlpha = 1;
}
