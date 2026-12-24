import { clamp } from './math.ts';

/* The can. Paint leaves it in a cone: a soft heart, a cloud of drops round it and a few that fly
   wide. Where the hand lingers the paint gathers and runs. */

type Drip = { x: number; y: number; left: number; speed: number; width: number; colour: string };
export type Can = {
  colour(value: string): void;
  wipe(): void;
  /** Something has been painted since the wall was last wiped. */
  readonly used: boolean;
  stop(): void;
};

const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * 0.42;

export function openCan(
  canvas: HTMLCanvasElement,
  first: string,
  onUse: (used: boolean) => void,
): Can {
  const paint = canvas.getContext('2d')!;
  const events = new AbortController();
  const { signal } = events;
  let ratio = 1;
  let ink = first;
  let used = false;
  let frame = 0;
  let before = 0;
  let hand: { x: number; y: number; px: number; py: number } | null = null;
  let drips: Drip[] = [];
  const wet = new Map<string, number>();
  const hearts = new Map<string, HTMLCanvasElement>();

  /** The soft middle of the cone, one for each colour. */
  function heart(colour: string) {
    let sprite = hearts.get(colour);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 96;
      const pen = sprite.getContext('2d')!;
      const fade = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
      fade.addColorStop(0, colour);
      fade.addColorStop(0.45, colour + '99');
      fade.addColorStop(1, colour + '00');
      pen.fillStyle = fade;
      pen.fillRect(0, 0, 96, 96);
      hearts.set(colour, sprite);
    }
    return sprite;
  }

  /** The wall keeps its paint when the window changes: the old sheet is laid over the new one. */
  function fit() {
    const { clientWidth: w, clientHeight: h } = canvas;
    ratio = Math.min(devicePixelRatio || 1, 2);
    const [width, height] = [Math.round(w * ratio), Math.round(h * ratio)];
    if (canvas.width === width && canvas.height === height) return;
    const old = used ? document.createElement('canvas') : null;
    if (old) {
      old.width = canvas.width;
      old.height = canvas.height;
      old.getContext('2d')!.drawImage(canvas, 0, 0);
    }
    canvas.width = width;
    canvas.height = height;
    if (old) paint.drawImage(old, 0, 0, width, height);
  }

  const reach = () => clamp(canvas.clientWidth * 0.019, 15, 30) * ratio;

  function puff(x: number, y: number) {
    const r = reach();
    paint.globalAlpha = 0.2;
    paint.drawImage(heart(ink), x - r * 0.95, y - r * 0.95, r * 1.9, r * 1.9);
    paint.fillStyle = ink;
    for (let i = 0; i < 26; i++) {
      const wide = Math.random() < 0.06;
      const far = bell() * r * (wide ? 3.1 : 1.45);
      const turn = Math.random() * Math.PI * 2;
      const drop = (wide ? 0.8 + Math.random() * 1.5 : 0.45 + Math.random() * 0.8) * ratio;
      paint.globalAlpha = 0.45 + Math.random() * 0.55;
      paint.beginPath();
      paint.arc(x + Math.cos(turn) * far, y + Math.sin(turn) * far, drop, 0, Math.PI * 2);
      paint.fill();
    }
    paint.globalAlpha = 1;
    const cell = `${Math.round(x / (13 * ratio))}:${Math.round(y / (13 * ratio))}`;
    const depth = (wet.get(cell) ?? 0) + 1;
    wet.set(cell, depth);
    if (depth > 13 && Math.random() < 0.16) {
      wet.set(cell, -14);
      drips.push({
        x: x + (Math.random() - 0.5) * r * 0.7,
        y: y + r * 0.3,
        left: (40 + Math.random() * 150) * ratio,
        speed: (60 + Math.random() * 70) * ratio,
        width: (2.2 + Math.random() * 2.6) * ratio,
        colour: ink,
      });
    }
  }

  function play(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - (before || now)) / 1000);
    before = now;
    if (hand) {
      const { x, y, px, py } = hand;
      const step = reach() * 0.34;
      const count = Math.max(1, Math.min(60, Math.ceil(Math.hypot(x - px, y - py) / step)));
      for (let i = 1; i <= count; i++)
        puff(px + ((x - px) * i) / count, py + ((y - py) * i) / count);
      hand.px = x;
      hand.py = y;
      if (!used) onUse((used = true));
    }
    paint.lineCap = 'round';
    drips = drips.filter((drip) => {
      const run = Math.min(drip.left, drip.speed * dt);
      paint.strokeStyle = drip.colour;
      paint.lineWidth = drip.width * (0.7 + 0.3 * Math.min(1, drip.left / (50 * ratio)));
      paint.beginPath();
      paint.moveTo(drip.x, drip.y);
      drip.x += (Math.random() - 0.5) * 0.35 * ratio;
      drip.y += run;
      paint.lineTo(drip.x, drip.y);
      paint.stroke();
      drip.left -= run;
      drip.speed *= Math.exp(-0.55 * dt);
      return drip.left > 0.4 && drip.speed > 5;
    });
    if (hand || drips.length) wake();
    else before = 0;
  }
  const wake = () => {
    frame ||= requestAnimationFrame(play);
  };
  const place = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    return [
      ((event.clientX - box.left) / box.width) * canvas.width,
      ((event.clientY - box.top) / box.height) * canvas.height,
    ] as const;
  };
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button) return;
      fit();
      const [x, y] = place(event);
      hand = { x, y, px: x, py: y };
      canvas.setPointerCapture(event.pointerId);
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (event) => {
      if (!hand) return;
      [hand.x, hand.y] = place(event);
    },
    { signal },
  );
  for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(end, () => (hand = null), { signal });
  addEventListener('resize', fit, { passive: true, signal });
  fit();
  return {
    colour(value) {
      ink = value;
    },
    wipe() {
      paint.clearRect(0, 0, canvas.width, canvas.height);
      wet.clear();
      drips = [];
      onUse((used = false));
    },
    get used() {
      return used;
    },
    stop() {
      events.abort();
      cancelAnimationFrame(frame);
    },
  };
}

/** Prints the wall as one picture: its cloth, the pictures on it and the reader's paint. */
export async function printWall(wall: HTMLElement, paint: HTMLCanvasElement): Promise<Blob | null> {
  const box = wall.getBoundingClientRect();
  const k = Math.min(3, Math.max(2, 1600 / box.width));
  const sheet = document.createElement('canvas');
  sheet.width = Math.round(box.width * k);
  sheet.height = Math.round(box.height * k);
  const pen = sheet.getContext('2d')!;
  pen.fillStyle = '#0b090a';
  pen.fillRect(0, 0, sheet.width, sheet.height);
  const picture = async (src: string) => {
    const image = new Image();
    image.src = src;
    await image.decode().catch(() => {});
    return image;
  };
  const hang = (image: HTMLImageElement, at: Element) => {
    if (!image.complete || !image.naturalWidth) return;
    const place = at.getBoundingClientRect();
    pen.drawImage(
      image,
      (place.left - box.left) * k,
      (place.top - box.top) * k,
      place.width * k,
      place.height * k,
    );
  };
  const weave = await picture('/assets/film/weave.webp');
  if (weave.naturalWidth) {
    pen.save();
    pen.scale(k, k);
    pen.fillStyle = pen.createPattern(weave, 'repeat')!;
    pen.fillRect(0, 0, box.width, box.height);
    pen.restore();
  }
  // The stroke behind the tag belongs to the stylesheet, which knows its file.
  for (const brush of wall.querySelectorAll('.brush')) {
    const { backgroundImage, opacity } = getComputedStyle(brush);
    const file = /url\("?(.+?)"?\)/.exec(backgroundImage)?.[1];
    if (!file) continue;
    pen.globalAlpha = Number(opacity);
    hang(await picture(file), brush);
    pen.globalAlpha = 1;
  }
  for (const image of wall.querySelectorAll('img')) hang(image, image);
  pen.drawImage(paint, 0, 0, sheet.width, sheet.height);
  pen.fillStyle = '#f8efe1';
  pen.font = `600 ${Math.round(15 * k)}px ${getComputedStyle(wall).fontFamily}`;
  pen.textAlign = 'right';
  pen.fillText(location.host, sheet.width - 24 * k, sheet.height - 22 * k);
  return new Promise((done) => sheet.toBlob(done, 'image/png'));
}
