import { pearl, plane, plate, project, turn, type HeroMotion } from './hero-motion';
import { clamp } from './thread-physics';
import { pocketCodes, pocketOffset } from './wheel-pockets';

type Pen = CanvasRenderingContext2D;
const ink = '#160c09';
// Inside edge of the stationary engraved bezel, traced in plate coordinates.
// The hand-drawn lip occludes more of the rotor on its near side.
const lip = new Path2D(
  'M647 566 C648 525 681 504 736 506 C818 508 927 560 1008 630 ' +
    'C1085 695 1147 784 1154 853 C1161 906 1136 936 1088 939 ' +
    'C1007 944 897 880 816 809 C720 726 642 630 647 566Z',
);
const basin = new Path2D();
basin.ellipse(899, 710, 206.5, 94, 0.671, 0, turn);
const hub = new Path2D(
  'M861 696 Q865 687 869 672 C864 654 889 643 913 645 ' +
    'C956 641 976 693 949 716 Q924 739 889 731 Q848 718 861 696Z',
);
const weight = new Path2D('M902 789 C906 756 960 769 958 798 C956 831 897 821 902 789Z');
const bead = new Path2D('M997 816 C1004 769 1081 781 1080 827 C1080 878 988 867 997 816Z');

export function gradient(p: Pen, x0: number, y0: number, x1: number, y1: number, colors: string[]) {
  const g = p.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

export function stroke(p: Pen, path: Path2D, color: string | CanvasGradient, width: number) {
  p.lineWidth = width;
  p.strokeStyle = color;
  p.stroke(path);
}

function inlay(p: Pen, image: HTMLImageElement, shape: Path2D) {
  stroke(p, shape, ink, 4);
  p.save();
  p.clip(shape);
  p.drawImage(image, 0, 0, plate.width, plate.height);
  p.restore();
}

export function flare(p: Pen, x: number, y: number, strength: number) {
  if (strength < 0.01) return;
  p.save();
  p.translate(x, y);
  p.rotate(-0.32);
  p.scale(strength, strength);
  const glow = p.createRadialGradient(0, 0, 0, 0, 0, 38);
  glow.addColorStop(0, '#fff9ea');
  glow.addColorStop(0.22, '#ffcc7552');
  glow.addColorStop(1, '#ff932100');
  p.globalCompositeOperation = 'lighter';
  p.fillStyle = glow;
  p.fillRect(-38, -38, 76, 76);
  p.fillStyle = '#fffbe7cc';
  p.fill(new Path2D('M-33 0 L-2 -2 0 -48 2 -2 33 0 2 2 0 48 -2 2Z'));
  p.restore();
}

// The codes are cut in the display face of the page's language, so a Russian cover needs no Bodoni.
export const engraving = () =>
  document.documentElement.lang === 'ru'
    ? '600 31px Cormorant, Georgia, serif'
    : "600 31px 'Bodoni Moda', Georgia, serif";

// Market codes are engraved in the rotor's own plane, tops towards the rim as on a real wheel.
function engrave(p: Pen, startAngle: number, step: number) {
  p.save();
  p.translate(903, 717);
  p.transform(plane[0], plane[1], plane[2], plane[3], 0, 0);
  p.textAlign = 'center';
  p.textBaseline = 'middle';
  p.font = engraving();
  pocketCodes.forEach((code, i) => {
    p.save();
    p.rotate(startAngle + (i + 0.5) * step);
    p.translate(262, 0);
    p.rotate(Math.PI / 2);
    p.fillStyle = i === 0 ? '#3b1d04' : i % 2 ? '#3a0418e6' : '#efc16fe6';
    p.fillText(code, 0, 0);
    p.restore();
  });
  p.restore();
}

function pockets(p: Pen, motion: HeroMotion, light: number, flash: number) {
  const phase = motion.rotor.value;
  p.fillStyle = gradient(p, 713, 903, 979, 538, ['#060304', '#171515', '#0a0706', '#32231b']);
  p.fill(lip);
  p.save();
  p.clip(lip);
  p.fillStyle = gradient(p, 720, 530, 1080, 921, ['#ff0068', '#dd0053', '#fb0066', '#e60058']);
  // One pocket for each market the network covers, and the house pocket in brass.
  const step = turn / pocketCodes.length;
  const startAngle = phase + pocketOffset;
  const sector = (path: Path2D, i: number) => {
    const start = startAngle + i * step;
    const a = project(start, 352);
    const b = project(start + step, 352);
    path.moveTo(903, 717);
    path.lineTo(903 + a.x, 717 + a.y);
    path.lineTo(903 + b.x, 717 + b.y);
    path.closePath();
  };
  const sectors = new Path2D();
  for (let i = 1; i < pocketCodes.length; i += 2) sector(sectors, i);
  p.fill(sectors);
  stroke(p, sectors, '#ffc361b3', 1.3);
  const house = new Path2D();
  sector(house, 0);
  p.fillStyle = gradient(p, 740, 583, 1028, 844, ['#7d4a0d', '#d6a24a', '#5f3507', '#c99540']);
  p.fill(house);
  stroke(p, house, '#ffe6a3', 1.3);
  const glow = motion.glow.value;
  if (motion.marked >= 0 && glow > 0.01) {
    const picked = new Path2D();
    sector(picked, motion.marked);
    p.save();
    p.globalAlpha = glow;
    p.fillStyle = '#ffe6a6';
    p.fill(picked);
    stroke(p, picked, '#fffbea', 4);
    p.restore();
  }
  engrave(p, startAngle, step);
  if (flash > 0) {
    const landing = new Path2D();
    sector(landing, Math.floor((motion.ball.value - startAngle) / step));
    p.save();
    p.globalAlpha = flash;
    p.fillStyle = '#ffb439';
    p.fill(landing);
    stroke(p, landing, '#fff2bd', 4);
    p.restore();
  }
  // Reflections stay in world space as the enamel moves underneath them.
  const x = 817 + light * 175;
  p.fillStyle = gradient(p, x - 80, 800, x + 100, 640, ['#fff0db00', '#ffdfaf1c', '#fff0db00']);
  p.fill(lip);
  p.fillStyle = '#0d0908';
  p.fill(basin);
  p.save();
  p.clip(basin);
  const facet = turn / 24;
  for (let i = 0; i < 24; i++) {
    const a = project(phase + facet * i, 240);
    const b = project(phase + facet * (i + 1), 240);
    p.beginPath();
    p.moveTo(899, 710);
    p.lineTo(899 + a.x, 710 + a.y);
    p.lineTo(899 + b.x, 710 + b.y);
    p.fillStyle = i % 3 === 0 ? '#181615' : i % 2 === 0 ? '#141211' : '#0c0a09';
    p.fill();
  }
  p.fillStyle = gradient(p, x - 12, 760, x + 100, 570, [
    '#09070700',
    '#08050477',
    '#8666502b',
    '#06040488',
    '#000000ce',
  ]);
  p.fill(basin);
  stroke(p, basin, '#000000b0', 21);
  p.restore();
  const gold = gradient(p, 740, 583, 1028, 844, [
    '#f9a932',
    '#fff1b8',
    '#b85d11',
    '#ffedb7',
    '#f5a645',
    '#ffedbf',
  ]);
  stroke(p, basin, '#160802', 11);
  stroke(p, basin, gold, 6);
  stroke(p, basin, '#ffefd0b8', 1.5);
  p.restore();
  stroke(p, lip, '#260f02', 3);
  stroke(p, lip, gold, 1.45);
}

function spindle(p: Pen, image: HTMLImageElement, phase: number) {
  const arms = Array.from({ length: 4 }, (_, index) => {
    const angle = phase + 0.99 + (index * Math.PI) / 2;
    const { x, y } = project(angle, 140);
    return { x, y, depth: Math.sin(angle) };
  }).sort((a, b) => a.depth - b.depth);
  p.save();
  p.translate(897, 697);
  p.lineCap = 'round';
  for (const { x, y } of arms) {
    p.beginPath();
    p.moveTo(-11, 20);
    p.lineTo(x - 14, y + 21);
    p.lineWidth = 36;
    p.strokeStyle = '#00000088';
    p.stroke();
  }
  for (const { x, y, depth } of arms) {
    const size = 1 + 0.06 * depth;
    p.save();
    p.translate(x, y);
    p.scale(size, size);
    p.translate(-930, -794);
    inlay(p, image, weight);
    p.restore();
    p.save();
    p.rotate(Math.atan2(y, x));
    const end = Math.hypot(x, y) - 19 * size;
    const highlight = 0.44 + (0.19 * (y - x)) / Math.hypot(x, y);
    const metal = p.createLinearGradient(0, -16, 0, 16);
    metal.addColorStop(0, '#572208');
    metal.addColorStop(0.1, '#eca530');
    metal.addColorStop(highlight - 0.06, '#ffc56c');
    metal.addColorStop(highlight, '#fffbe9');
    metal.addColorStop(highlight + 0.07, '#fff8e3');
    metal.addColorStop(highlight + 0.11, '#f6a123');
    metal.addColorStop(0.79, '#210e00');
    metal.addColorStop(0.83, '#060200');
    metal.addColorStop(0.91, '#e69f26');
    metal.addColorStop(1, '#311505');
    p.fillStyle = metal;
    p.strokeStyle = ink;
    p.lineWidth = 3.5;
    p.beginPath();
    p.roundRect(0, -16, end, 32, 7);
    p.fill();
    p.stroke();
    p.fillStyle = '#291300';
    p.fillRect(end - 6, -15, 2.7, 30);
    p.restore();
  }
  p.restore();
  inlay(p, image, hub);
}

function streak(p: Pen, motion: HeroMotion) {
  const speed = motion.ball.velocity;
  const intensity = clamp((Math.abs(speed) - 14) / 18);
  if (!intensity) return;
  p.save();
  p.clip(lip);
  p.lineCap = 'round';
  const tail = new Path2D();
  for (let i = 0; i <= 16; i++) {
    const point = project(motion.ball.value - speed * 0.002 * i, 249, 12);
    tail.lineTo(903 + point.x, 717 + point.y);
  }
  p.globalAlpha = intensity;
  stroke(p, tail, '#ffad373d', 16);
  stroke(p, tail, '#ffe3a58c', 5);
  p.restore();
}

function marble(p: Pen, image: HTMLImageElement, ball: ReturnType<typeof pearl>, light: number) {
  const { x, y, scale, contactX, contactY } = ball;
  p.save();
  p.translate(contactX, contactY);
  p.rotate(0.671);
  p.scale(1, 0.54);
  const shadow = p.createRadialGradient(0, 0, 4, 0, 0, 54);
  shadow.addColorStop(0, '#070200fc');
  shadow.addColorStop(0.65, '#0802008c');
  shadow.addColorStop(1, '#00000000');
  p.fillStyle = shadow;
  p.fillRect(-55, -55, 110, 110);
  p.restore();
  p.save();
  p.translate(x, y);
  p.scale(scale, scale);
  p.translate(-1038, -824);
  inlay(p, image, bead);
  flare(p, 1032 + light * 5, 804, 0.33 * (1 - Math.abs(light)));
  p.restore();
}

export function paintWheel(p: Pen, image: HTMLImageElement, motion: HeroMotion) {
  const angle = motion.rotor.value;
  const light = motion.head.x.value;
  const ball = pearl(motion.ball.value, motion.rolling.value);
  const t = motion.glintProgress;
  const flash = t < 1 ? Math.sin(Math.PI * Math.sqrt(t)) : 0;
  pockets(p, motion, light, flash);
  streak(p, motion);
  if (ball.behind) marble(p, image, ball, light);
  spindle(p, image, angle);
  if (!ball.behind) marble(p, image, ball, light);
  const energy = clamp(Math.abs(motion.rotor.velocity) * 0.32);
  flare(p, 920, 656, energy * (0.5 + 0.3 * Math.sin(angle * 4)));
  const arc = project(angle - 1.74, 333);
  flare(p, 902 + arc.x, 710 + arc.y, energy * 0.94);
  if (flash > 0) {
    flare(p, ball.x - 9, ball.y - 17, 1.23 * flash);
    for (let i = 0; i < 5; i++) {
      const a = (i * turn) / 5 + 0.32;
      const r = 34 + (35 + (i % 2) * 25) * t;
      flare(
        p,
        ball.x + Math.cos(a) * r,
        ball.y + Math.sin(a) * r * 0.78,
        flash * (0.32 + i * 0.048),
      );
    }
  }
}
