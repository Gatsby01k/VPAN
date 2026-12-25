import type { Drawing } from '../stage/picture';
import { plate, type HeroMotion } from './hero-motion';

type Pen = CanvasRenderingContext2D;
const head = new Path2D(
  'M346 121 Q347 66 397 49 Q416 8 491 7 C542 3 575 28 580 82 ' +
    'C598 90 599 126 576 134 L571 149 C570 168 545 203 528 211 ' +
    'Q490 226 463 210 C452 217 429 211 420 194 Q350 187 346 121Z',
);
const neck = new Path2D('M488 214 L560 152 L568 169 Q555 207 537 220Z');
const hand = new Path2D(
  'M376 271 Q377 246 399 246 Q422 244 434 248 L481 274 Q487 277 490 288 ' +
    'L502 310 Q504 335 496 347 Q485 350 486 333 L482 333 L471 337 ' +
    'L438 337 Q435 337 434 329 L432 309 Q418 299 414 281 L402 281 L389 271Z',
);
const cordShadow = new Path2D('M494 316 C542 347 555 400 680 437');

function pullThread(p: Pen, image: Drawing, motion: HeroMotion) {
  const pull = motion.hand.value;
  if (pull < 0.002) return;
  // Pivot about the cuff. The strand follows the gripped end while its
  // opposite end stays pinned to the spool, even on a fast scroll reversal.
  const angle = -0.115 * pull;
  const gripX = 383 + 111 * Math.cos(angle) - 47 * Math.sin(angle);
  const gripY = 269 + 111 * Math.sin(angle) + 47 * Math.cos(angle);
  const cord = new Path2D();
  cord.moveTo(gripX, gripY);
  const sag = 14 * pull + motion.hand.velocity * 0.65;
  cord.bezierCurveTo(542 + pull * 14, 347 - sag, 555 + pull * 18, 400 - sag, 680, 437);
  p.save();
  p.fillStyle = '#080609';
  p.fill(hand);
  p.strokeStyle = '#0a0809';
  p.lineWidth = 17;
  p.stroke(cordShadow);
  p.fillStyle = '#f9edda';
  p.fill(new Path2D('M512 351 L545 341 L552 348 L514 352Z'));
  p.lineCap = 'round';
  p.strokeStyle = '#590526';
  p.lineWidth = 14;
  p.stroke(cord);
  p.strokeStyle = '#e50058';
  p.lineWidth = 12;
  p.stroke(cord);
  p.strokeStyle = '#ff237d';
  p.lineWidth = 6.5;
  p.stroke(cord);
  p.setLineDash([2, 10]);
  p.lineDashOffset = -motion.rotor.value * 24;
  p.strokeStyle = '#ffacd4';
  p.lineWidth = 2;
  p.stroke(cord);
  p.translate(383, 269);
  p.rotate(angle);
  p.translate(-383, -269);
  p.setLineDash([]);
  p.strokeStyle = '#080608';
  p.lineWidth = 4;
  p.stroke(hand);
  p.clip(hand);
  p.drawImage(image, 0, 0, plate.width, plate.height);
  p.restore();
}
const left = {
  socket: new Path2D('M438 166 Q443 154 461 155 C477 156 488 184 471 186 Q454 188 442 177Z'),
  x: 462,
  y: 171,
  radius: 10.1,
  corners: [448, 180, 478.5, 174],
  upper: [436, 149, 474, 152],
  lower: [457, 187, 481, 188],
  lashes: [0.075, 0.16, 0.24],
};
const right = {
  socket: new Path2D(
    'M496 134 Q495 120 509 115 L514 108 L519 111 L526 108 L535 115 Q543 139 526 147 Q501 153 496 134Z',
  ),
  x: 517,
  y: 132,
  radius: 11.6,
  corners: [501, 140, 533, 126],
  upper: [494, 118, 522, 104],
  lower: [510, 155, 541, 149],
  lashes: [0.61, 0.75, 0.86],
};

function eye(p: Pen, spec: typeof left, look: Look, closed: number) {
  const [x0, y0, x3, y3] = spec.corners;
  const [a, b, c, d] = spec.lower;
  const mix = (index: number, end: number) => spec.upper[index] * (1 - closed) + end * closed;
  const x1 = mix(0, a),
    y1 = mix(1, b - 5),
    x2 = mix(2, c),
    y2 = mix(3, d - 5);
  // Upper and lower lids meet on the same curve, occluding the iris.
  const lid = new Path2D();
  lid.moveTo(x0, y0);
  lid.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  const opening = new Path2D(lid);
  opening.bezierCurveTo(c, d - 5 * closed, a, b - 5 * closed, x0, y0);

  p.fillStyle = '#ffbf7c';
  p.fill(spec.socket);
  if (closed < 0.995) {
    p.save();
    p.clip(opening);
    p.fillStyle = '#fffefa';
    p.fill(opening);
    const x = spec.x + look.eyeX * 7;
    const y = spec.y + look.eyeY * 5;
    const iris = p.createRadialGradient(x - 4, y - 5, 2, x, y, 15);
    iris.addColorStop(0, '#211a16');
    iris.addColorStop(0.57, '#060508');
    iris.addColorStop(1, '#100c0a');
    p.beginPath();
    p.ellipse(x, y, spec.radius, spec.radius * 1.33, -0.65, 0, Math.PI * 2);
    p.fillStyle = iris;
    p.fill();
    p.fillStyle = '#fff';
    p.beginPath();
    p.arc(x - 4.3, y - 4, spec.radius * 0.3, 0, Math.PI * 2);
    p.fill();
    p.restore();
  }
  p.strokeStyle = '#100908';
  p.lineWidth = 3.6;
  p.stroke(lid);
  // Lash roots travel with the lid instead of scaling the whole eye.
  for (const t of spec.lashes) {
    const r = 1 - t;
    const x = r ** 3 * x0 + 3 * r * r * t * x1 + 3 * r * t * t * x2 + t ** 3 * x3;
    const y = r ** 3 * y0 + 3 * r * r * t * y1 + 3 * r * t * t * y2 + t ** 3 * y3;
    p.beginPath();
    p.moveTo(x, y);
    p.lineTo(x + (t - 0.5) * 13, y - 4 + closed * 7);
    p.lineWidth = 1.45;
    p.stroke();
  }
}

/** Where the boy looks: head and eye offsets run from -1 to 1, lids from open (0) to shut (1). */
export type Look = {
  headX: number;
  headY: number;
  eyeX: number;
  eyeY: number;
  closed: number;
  wink: number;
};

export function paintFace(p: Pen, image: Drawing, look: Look) {
  const { headX: x, headY: y, closed } = look;
  // Shadow on the printed fabric and the neck beneath the moving jaw.
  p.fillStyle = '#0b0609';
  p.fill(head);
  p.fillStyle = '#080508';
  p.fill(neck);
  p.save();
  p.translate(534 + x * 2, 204 + y * 4 + closed * 1.7);
  p.rotate(x * 0.099 + y * 0.046);
  p.translate(-534, -204);
  p.clip(head);
  p.drawImage(image, 0, 0, plate.width, plate.height);
  p.lineCap = 'round';
  eye(p, left, look, closed);
  eye(p, right, look, Math.max(closed, look.wink));
  p.restore();
}

export function paintPortrait(p: Pen, image: Drawing, motion: HeroMotion, closed: number) {
  paintFace(p, image, {
    headX: motion.head.x.value,
    headY: motion.head.y.value,
    eyeX: motion.eyes.x.value,
    eyeY: motion.eyes.y.value,
    closed,
    wink: motion.wink,
  });
  pullThread(p, image, motion);
}
