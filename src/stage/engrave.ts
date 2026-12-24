import { tau } from './math.ts';

/* The engraver's bench: plates drawn once on a 2D canvas and used by the shaders as masks. Red is
   the raised line that catches light, green is the cut that holds ink, blue is free. */
type Pen = CanvasRenderingContext2D;
export type Face = { family: string; weight: number };

export function sheet(width: number, height: number, ground = '#000') {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d')!;
  if (ground) {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, width, height);
  }
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  return { canvas, pen };
}

function trace(pen: Pen, steps: number, at: (t: number) => readonly [number, number]) {
  pen.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = at(i / steps);
    if (i) pen.lineTo(x, y);
    else pen.moveTo(x, y);
  }
  pen.stroke();
}

/** A band of guilloché that joins itself end to end: one endless coil of overlapping loops, the
    way a rose engine cuts it, with a finer coil running inside. */
function lattice(
  pen: Pen,
  [x, y, width, height]: readonly [number, number, number, number],
  { loops, line }: { loops: number; line: number },
) {
  const middle = y + height / 2;
  const coil = (count: number, reach: number, lean: number, weight: number) => {
    pen.lineWidth = weight;
    // The coil starts before the edge and ends after it, so its loops cross the seam.
    const over = Math.ceil(count / 6);
    trace(pen, (count + over * 2) * 26, (t) => {
      const turn = -over + t * (count + over * 2);
      const angle = turn * tau;
      const swell = 1 - 0.1 * (0.5 - 0.5 * Math.cos((turn / count) * tau * 8));
      return [
        x + (turn / count) * width + Math.cos(angle) * reach * lean,
        middle + Math.sin(angle) * reach * swell,
      ];
    });
  };
  coil(loops, height / 2 - line, 0.92, line);
  coil(Math.round(loops * 0.75), height * 0.3, 1.5, line * 0.72);
}

/** The rosette of an old share certificate, drawn as one family of closed loops. */
export function rosette(
  pen: Pen,
  [cx, cy]: readonly [number, number],
  outer: number,
  inner: number,
  { petals, strands, line }: { petals: number; strands: number; line: number },
) {
  pen.lineWidth = line;
  const middle = (outer + inner) / 2;
  const swing = (outer - inner) / 2;
  for (let i = 0; i < strands; i++) {
    const phase = (i / strands) * tau;
    trace(pen, 260, (t) => {
      const angle = t * tau;
      const r = middle + swing * Math.sin(angle * petals + phase);
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    });
  }
}

/** A quarter of the wheel's engraved band: lattice, and the medallion with the V in its middle. */
export function bandPlate(face: Face) {
  const width = 2048;
  const height = 256;
  const { canvas, pen } = sheet(width, height);
  pen.strokeStyle = '#f00';
  lattice(pen, [0, 12, width, height - 24], { loops: 44, line: 4.4 });
  // Hairlines that close the band on both sides.
  for (const y of [7, height - 7]) {
    pen.lineWidth = 6;
    trace(pen, 2, (t) => [t * width, y]);
  }
  const [cx, cy, r] = [width / 2, height / 2, height * 0.47];
  pen.fillStyle = '#000';
  pen.beginPath();
  pen.arc(cx, cy, r + 13, 0, tau);
  pen.fill();
  pen.fillStyle = '#b00';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, tau);
  pen.fill();
  pen.strokeStyle = '#0f0';
  pen.lineWidth = 7;
  pen.beginPath();
  pen.arc(cx, cy, r - 4, 0, tau);
  pen.stroke();
  // Rays, cut by a hand that lifted often.
  pen.lineWidth = 3;
  for (let i = 0; i < 88; i++) {
    const angle = (i / 88) * tau;
    const from = r * (0.45 + 0.28 * Math.abs(Math.sin(i * 12.9898)));
    const to = r * (0.8 + 0.12 * Math.abs(Math.sin(i * 78.233)));
    pen.beginPath();
    pen.moveTo(cx + Math.cos(angle) * from, cy + Math.sin(angle) * from);
    pen.lineTo(cx + Math.cos(angle) * to, cy + Math.sin(angle) * to);
    pen.stroke();
  }
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  pen.font = `${face.weight} ${r * 1.55}px ${face.family}`;
  pen.lineWidth = 13;
  pen.strokeStyle = '#f00';
  pen.strokeText('V', cx, cy + r * 0.52);
  pen.fillStyle = '#0f0';
  pen.fillText('V', cx, cy + r * 0.52);
  return canvas;
}

/** The motto on the flat ring inside the band; the plate goes round twice. */
export function mottoPlate(face: Face, motto: string) {
  const width = 4096;
  const height = 128;
  const { canvas, pen } = sheet(width, height);
  pen.fillStyle = '#0f0';
  pen.textBaseline = 'middle';
  pen.textAlign = 'center';
  pen.font = `${face.weight} 78px ${face.family}`;
  const letters = [...motto];
  const step = width / letters.length;
  letters.forEach((letter, i) => pen.fillText(letter, (i + 0.5) * step, height / 2 + 5));
  pen.strokeStyle = '#0f0';
  pen.lineWidth = 3;
  for (const y of [9, height - 9]) trace(pen, 2, (t) => [t * width, y]);
  return canvas;
}

export type Pocket = { code: string; colour: 'gold' | 'pink' | 'black' };
/** The rotor from above. Red is gold line and lettering, green is pink enamel, blue is a gold
    pocket; bare black is black enamel. The first pocket stands at the top. */
export function rotorPlate(
  face: Face,
  pockets: readonly Pocket[],
  [outer, inner, basin]: readonly [number, number, number],
  size = 2048,
) {
  const { canvas, pen } = sheet(size, size);
  const centre = size / 2;
  const unit = centre / outer;
  const step = tau / pockets.length;
  const at = (radius: number, angle: number) =>
    [centre + Math.sin(angle) * radius * unit, centre - Math.cos(angle) * radius * unit] as const;
  const sector = (from: number, to: number, r0: number, r1: number) => {
    pen.beginPath();
    pen.arc(centre, centre, r1 * unit, from - Math.PI / 2, to - Math.PI / 2);
    pen.arc(centre, centre, r0 * unit, to - Math.PI / 2, from - Math.PI / 2, true);
    pen.closePath();
  };
  pockets.forEach(({ colour }, i) => {
    sector((i - 0.5) * step, (i + 0.5) * step, inner, outer);
    pen.fillStyle = colour === 'pink' ? '#0f0' : colour === 'gold' ? '#00f' : '#000';
    pen.fill();
  });
  // Facets of the black basin: long triangles that catch the lamp one after another.
  for (let i = 0; i < 24; i++) {
    sector((i / 24) * tau, ((i + 1) / 24) * tau, 0.02, basin);
    pen.fillStyle = `rgb(0,0,${i % 2 ? 0 : 26 + ((i * 37) % 30)})`;
    pen.fill();
  }
  pen.globalCompositeOperation = 'lighter';
  pen.strokeStyle = '#f00';
  pen.lineWidth = size / 460;
  pockets.forEach((_, i) => {
    pen.beginPath();
    pen.moveTo(...at(inner, (i + 0.5) * step));
    pen.lineTo(...at(outer, (i + 0.5) * step));
    pen.stroke();
  });
  pen.lineWidth = size / 1300;
  for (let i = 0; i < 24; i++) {
    pen.beginPath();
    pen.moveTo(...at(0.12, (i / 24) * tau));
    pen.lineTo(...at(basin * (0.72 + 0.26 * Math.abs(Math.sin(i * 7.13))), (i / 24) * tau));
    pen.stroke();
  }
  pen.fillStyle = '#f00';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pockets.forEach(({ code, colour }, i) => {
    pen.save();
    pen.translate(centre, centre);
    pen.rotate(i * step);
    pen.translate(0, -(inner + (outer - inner) * 0.56) * unit);
    pen.font = `${face.weight} ${size * (code.length > 1 ? 0.05 : 0.074)}px ${face.family}`;
    pen.fillStyle = colour === 'gold' ? '#0f0' : '#f00';
    pen.fillText(code, 0, 0);
    pen.restore();
  });
  return canvas;
}
