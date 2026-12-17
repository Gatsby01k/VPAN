import { chipHome, turn, type HeroMotion } from './hero-motion';
import { flare, gradient, stroke } from './hero-wheel';

type Pen = CanvasRenderingContext2D;
const radius = 69;
const step = turn / 8;
const ink = '#210d0a';
const brass = ['#a9530d', '#fff0b3', '#e69733', '#ffefbb', '#a8490b'];
const monogram = new Path2D(
  'M-30 -23H2V-19H-2Q-7 -19 -5 -14L6 11L17 -14Q19 -19 13 -19H10V-23H30V-19' +
    'Q24 -19 21 -12L3 28H-2L-22 -14Q-24 -19 -30 -19Z',
);
const star = new Path2D(
  'M0 -34L6 -10L20 -20L10 -6L32 0L10 6L20 20L6 10L0 34L-6 10L-20 20L-10 6L-32 0L-10 -6L-20 -20L-6 -10Z',
);

function circle(r: number) {
  const path = new Path2D();
  path.arc(0, 0, r, 0, turn);
  return path;
}

const disc = circle(radius);
const centre = circle(47);
const border = circle(41);
const inserts = new Path2D();
const pins = new Path2D();
const engraving = new Path2D();
for (let i = 0; i < 8; i++) {
  const angle = step * i;
  inserts.moveTo(0, 0);
  inserts.arc(0, 0, radius, angle + 0.22, angle + step - 0.22);
  inserts.closePath();
  pins.moveTo(50 * Math.cos(angle), 50 * Math.sin(angle));
  pins.lineTo(65 * Math.cos(angle), 65 * Math.sin(angle));
}
for (let i = 0; i < 28; i++) {
  const a = (Math.PI * i) / 28;
  engraving.moveTo(39 * Math.cos(a), 39 * Math.sin(a));
  engraving.ellipse(0, 0, 39, 26, a, 0, turn);
}

// The patterned edge is a cylinder. The face narrows as its rim comes into
// view, and the ivory inlays continue around the edge even when seen end-on.
function rim(p: Pen, minor: number, offset: number) {
  const depth = Math.abs(offset) * 2;
  const side = new Path2D();
  side.ellipse(0, 0, radius, minor, 0, 0, Math.PI);
  side.ellipse(0, depth, radius, minor, 0, Math.PI, 0, true);
  side.closePath();
  p.save();
  p.scale(1, Math.sign(offset) || 1);
  p.translate(0, -depth / 2);
  stroke(p, side, ink, 5);
  p.clip(side);
  p.fillStyle = '#990035';
  p.fillRect(-radius, 0, 2 * radius, 100);
  for (let i = 0; i < 4; i++) {
    const x = radius * Math.cos(step * i + 0.22);
    const end = radius * Math.cos(step * (i + 1) - 0.22);
    p.fillStyle = '#e8b775';
    p.fillRect(end, 0, x - end, 100);
  }
  p.fillStyle = gradient(p, -radius, 0, radius, 0, [
    '#1d0606',
    '#ffbe6559',
    '#39031370',
    '#110302cf',
    '#fff9b688',
    '#250806',
  ]);
  p.fillRect(-radius, 0, 2 * radius, 100);
  p.beginPath();
  p.ellipse(0, depth * 0.55, radius, minor, 0, 0, Math.PI);
  p.strokeStyle = '#ffcb7290';
  p.lineWidth = 1.5;
  p.stroke();
  p.restore();
}

function face(p: Pen, reverse: boolean) {
  const gold = gradient(p, -26, -45, 17, 50, brass);
  p.fillStyle = gradient(p, -40, -60, 38, 70, ['#ff4384', '#e50054', '#bc003c', '#670029']);
  p.fill(disc);
  p.fillStyle = gradient(p, 0, -65, 12, 67, ['#fffbea', '#ffebbd', '#f6cb8d']);
  p.fill(inserts);
  stroke(p, disc, ink, 4);
  stroke(p, disc, gold, 1.6);
  stroke(p, pins, '#760321', 7);
  stroke(p, pins, gold, 3);
  p.fillStyle = gradient(p, -18, -46, 21, 46, ['#452920', '#140b0a', '#050405', '#2c1107']);
  p.fill(centre);
  stroke(p, centre, ink, 10);
  stroke(p, centre, gold, 5.5);
  stroke(p, border, gold, 1.5);
  stroke(p, engraving, '#ffc96d5c', 0.72);
  const mark = reverse ? star : monogram;
  stroke(p, mark, '#050200', 4);
  p.fillStyle = gradient(p, -9, -25, 7, 31, brass);
  p.fill(mark);
  stroke(p, mark, '#ffefbd', 1);
}

export function paintChip(p: Pen, chip: HeroMotion['chip']) {
  const { x, y, rotation, tilt, scale, shine } = chip;
  const height = (chipHome.y - y) / 214;
  p.save();
  p.translate(chipHome.x - 10 + (x - chipHome.x) * 0.4, chipHome.y + 34);
  p.rotate(-0.28);
  p.scale(1 + height * 0.24, 0.64);
  p.globalAlpha = 0.9 - height * 0.75;
  const shadow = p.createRadialGradient(0, 0, 0, 0, 0, 93);
  shadow.addColorStop(0, '#301001ed');
  shadow.addColorStop(0.52, '#4119019e');
  shadow.addColorStop(1, '#4f1c0000');
  p.fillStyle = shadow;
  p.fillRect(-94, -94, 188, 188);
  p.restore();

  p.save();
  p.translate(x, y);
  p.rotate(rotation);
  p.scale(scale, scale);
  paintToken(p, tilt, shine);
  p.restore();
}

export const tokenRadius = radius;

/** The chip alone, centred on the origin: tilt turns it about its horizontal axis. */
export function paintToken(p: Pen, tilt: number, shine: number) {
  const cosine = Math.cos(tilt);
  const offset = 11 * Math.sin(tilt) * Math.sign(cosine);
  rim(p, radius * Math.abs(cosine), offset);
  p.translate(0, -offset);
  p.scale(1, Math.abs(cosine));
  face(p, cosine < 0);
  flare(p, 32 - 53 * shine, -39, shine * 0.78);
}
