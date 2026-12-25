import { pocketCodes } from '../components/wheel-pockets.ts';
import { pickForPocket } from '../edition/wheel-pick.ts';
import { clamp, damp, ramp } from './math.ts';
import type { Lettering } from './reel.ts';
import type { Box, Cover, Shot, Stage } from './stage.ts';
import type { StripShot } from './strip.ts';
import { coverAt, dialAt, dive, marketsOnDial, passageAt, walkAt } from './timing.ts';

/* The film's projector. It is small and ships with the page: it decides whether the page may play,
   fetches the stage when the reader already has the text, and tells it where the sections stand.
   Without it, or with reduced motion, the page keeps its printed pictures and loses nothing. */

const tallWindow = '(max-width: 740px), (max-aspect-ratio: 1/1)';
/** Screen pixels to a CSS pixel. A phone's screen is small and dense, so it gets more of them. */
const denseAt = (width: number) => Math.min(devicePixelRatio || 1, width < 700 ? 2.5 : 2);
/* A phone laid on its side has no room for the pinned scenes. Its width tells it from an upright
   phone whose keyboard has taken half of the window. */
const lowWindow = '(max-height: 480px) and (min-width: 560px)';

function allowed() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const line = (navigator as { connection?: { saveData?: boolean } }).connection;
  return !line?.saveData && 'WebGL2RenderingContext' in window;
}

/** Runs the job when the page has nothing better to do. */
const whenIdle = (job: () => void) =>
  'requestIdleCallback' in window
    ? requestIdleCallback(job, { timeout: 1200 })
    : setTimeout(job, 200);

const boxOf = (element: Element | null): Box | null => {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

/** Where the pinned frame of a section stands: it comes with the page, stops, and leaves with it. */
const frameTop = (box: Box, height: number) =>
  box.top > 0 ? box.top : Math.min(0, box.top + box.height - height);

/** Plays the film on this page until the returned function is called; a low window keeps the page
 *  printed, and turning the phone upright starts it again. */
export function startFilm(host: HTMLElement) {
  if (!allowed()) return () => {};
  const low = matchMedia(lowWindow);
  let stop: (() => void) | undefined;
  const turn = () => {
    stop?.();
    stop = low.matches ? undefined : runFilm(host);
  };
  turn();
  low.addEventListener('change', turn);
  return () => {
    low.removeEventListener('change', turn);
    stop?.();
  };
}

function runFilm(host: HTMLElement) {
  const root = document.documentElement;
  const events = new AbortController();
  const { signal } = events;
  const canvas = document.createElement('canvas');
  canvas.className = 'film-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const act = (name: string) => host.querySelector<HTMLElement>(`[data-act="${name}"]`);
  const cover = act('cover');
  const dial = act('dial');
  const passage = act('passage');
  const dialFrame = dial?.querySelector<HTMLElement>('.dial-frame') ?? null;
  const track = passage?.querySelector<HTMLElement>('[data-track]') ?? null;
  const markets = dial ? [...dial.querySelectorAll<HTMLElement>('[data-market]')] : [];
  const stops = dial ? [...dial.querySelectorAll<HTMLElement>('[data-stop]')] : [];
  // From here on the pinned sections stand; until the stage is ready they show printed words.
  host.dataset.film = 'set';

  let stage: Stage | null = null;
  let frame = 0;
  let last = 0;
  let began = 0;
  let hand: [number, number] | null = null;
  let pull = 0;
  let spinning = false;
  let shown = false;
  let turned = -1;
  let asked = false;
  let plan: Plan | null = null;
  let named: Plan | null = null;
  /** Where the reader was when a long receipt was unrolled on the cover. */
  let unrolled: number | null = null;
  let printing: ReturnType<typeof setTimeout> | undefined;

  const wake = () => {
    if (!frame && !document.hidden) frame = requestAnimationFrame(play);
  };

  /* What the page's own layout says about the pinned frames, measured from each frame's corner. It
     is read once for a window size, so scrolling never asks the page to lay itself out again. */
  type Plan = {
    key: string;
    names?: { middle: number; letters: Lettering };
    strip?: { length: number; head: Box; meeting: Box; pictures: StripShot['pictures'] };
  };
  function measure(width: number, height: number): Plan {
    const pixel = Math.min(2, devicePixelRatio || 1);
    const key = `${width}x${height}x${pixel}`;
    if (plan?.key === key) return plan;
    plan = { key };
    if (dial && markets.length) {
      const words = markets.map((market) => market.querySelector('h3')!);
      const style = getComputedStyle(words[0]);
      const box = words[0].getBoundingClientRect();
      const sizes = words.map((word) => parseFloat(getComputedStyle(word).fontSize));
      plan.names = {
        middle: box.top + box.height / 2 - dialFrame!.getBoundingClientRect().top,
        letters: {
          words: words.map((word, i) => ({ text: word.textContent ?? '', size: sizes[i] })),
          x: box.left,
          y: 0,
          size: Math.max(...sizes),
          pixel,
          font: {
            family: style.fontFamily,
            weight: style.fontWeight,
            style: style.fontStyle,
            spacing: (parseFloat(style.letterSpacing) || 0) / parseFloat(style.fontSize),
          },
        },
      };
    }
    if (track) {
      const from = track.getBoundingClientRect();
      const place = (element: Element): Box => {
        const { left, top, width: w, height: h } = element.getBoundingClientRect();
        return { left: left - from.left, top: top - from.top, width: w, height: h };
      };
      const steps = [...track.querySelectorAll('li')];
      const picture = (n: number) => place(steps[n - 1].querySelector('img')!);
      plan.strip = {
        length: track.scrollWidth,
        head: place(track.querySelector('h2')!),
        meeting: place(steps[3]),
        pictures: { 1: picture(1), 2: picture(2), 3: picture(3), 5: picture(5) },
      };
    }
    return plan;
  }

  /** Shows the figure of the market at the top of the wheel. */
  function turnTo(index: number) {
    if (index === turned) return;
    markets.forEach((market, i) => {
      market.dataset.on = i === index ? 'yes' : i < index ? 'past' : 'next';
    });
    stops.forEach((stop, i) => stop.toggleAttribute('aria-current', i === index));
    turned = index;
  }

  /* A mouse wheel turns a page in steps. What the reader moves through in a pinned act (the dial,
     the fall, the walk) runs a moment behind the page and rounds the steps off; the page itself,
     and all that travels with it, is never held back. */
  const reached: Partial<Record<'dial' | 'fall' | 'walk', number>> = {};
  function follow(act: keyof typeof reached, goal: number, dt: number) {
    const from = reached[act] ?? goal;
    const next = Math.abs(goal - from) < 2e-5 ? goal : damp(from, goal, 15, dt);
    reached[act] = next;
    return next;
  }

  /** The cover, and what a long receipt on it changes (edition/cover-hold.ts): the drawing stays
      behind the page for a while, and the sticker on the wheel stays with it. */
  function placeCover(box: Box, tall: boolean): Cover {
    const { style } = cover!;
    const rest = parseFloat(style.getPropertyValue('--cover-rest')) || undefined;
    unrolled = rest ? (unrolled ?? -box.top) : null;
    const late = unrolled === null || tall ? 0 : coverAt(box, rest, unrolled).late;
    if (late) style.setProperty('--cover-late', late + 'px');
    else style.removeProperty('--cover-late');
    return { ...box, rest, late };
  }

  function play(now: number) {
    frame = 0;
    const gap = last ? now - last : 16;
    const dt = Math.min(0.05, gap / 1000);
    last = now;
    began ||= now;
    const width = root.clientWidth;
    const height = canvas.clientHeight || innerHeight;
    const near = (box: Box | null) =>
      box && box.top + box.height > 0 && box.top < height * 1.1 ? box : null;
    const [coverBox, dialBox, passageBox] = [boxOf(cover), boxOf(dial), boxOf(passage)];
    const [onCover, onDial, onPassage] = [near(coverBox), near(dialBox), near(passageBox)];
    const { names, strip } = measure(width, height);

    let turnedTo = 0;
    if (onDial) {
      const share = clamp(-onDial.top / Math.max(1, onDial.height - height));
      turnedTo = dialAt(follow('dial', share, dt));
      const nearest = Math.round(turnedTo);
      turnTo(nearest);
      // The figure is read while the wheel rests; between two markets it steps back.
      const { style } = dial!;
      style.setProperty('--rest', (1 - ramp(0.04, 0.24, Math.abs(turnedTo - nearest))).toFixed(3));
      style.setProperty('--set', ramp(height * 0.2, height * 0.02, onDial.top).toFixed(3));
    } else delete reached.dial;
    let way: Shot['passage'] = null;
    let walk: StripShot | null = null;
    if (onPassage && track && strip) {
      const fall = dive * height;
      const gone = -onPassage.top;
      way = { top: onPassage.top, progress: follow('fall', clamp(gone / fall), dt) };
      const { hole, out } = passageAt(way.progress, width, height);
      passage!.style.setProperty('--hole', out ? '150%' : `${hole.toFixed(1)}px`);
      const share = clamp((gone - fall) / Math.max(1, onPassage.height - height - fall));
      const walked = follow('walk', share, dt);
      const length = Math.max(1, strip.length - width);
      const { meeting } = strip;
      const pan = length * walkAt(walked, (meeting.left + (meeting.width - width) / 2) / length);
      track.style.transform = `translate3d(${(-pan).toFixed(2)}px, 0, 0)`;
      const top = frameTop(onPassage, height);
      const shift = (box: Box): Box => ({ ...box, left: box.left - pan, top: box.top + top });
      if (hole > 0 && stage?.prepared)
        walk = {
          top,
          head: shift(strip.head),
          meeting: shift(strip.meeting),
          pictures: {
            1: shift(strip.pictures[1]),
            2: shift(strip.pictures[2]),
            3: shift(strip.pictures[3]),
            5: shift(strip.pictures[5]),
          },
        };
    } else {
      delete reached.fall;
      delete reached.walk;
    }
    // While the cloth is under the header, the header's words are cream.
    const dark = (onDial && onDial.top < 60) || (onPassage && onPassage.top > 60);
    root.toggleAttribute('data-cloth', !!dark);
    if (!stage) return;

    const tall = matchMedia(tallWindow).matches;
    const dense = denseAt(width);
    // The strip's drawings are fetched when the reader is on the way to the wheel.
    if (!asked && strip && (onPassage || (onDial && onDial.top < height / 2))) {
      asked = true;
      const phone = tall && width < 700;
      const portraits = phone || strip.pictures[1].width * dense <= 640;
      // The printed drawings are the same files; this way both take the same copy, fetched once.
      for (const image of track!.querySelectorAll<HTMLImageElement>('img[srcset*="/film/"]'))
        image.sizes = portraits ? '1px' : '100vw';
      // The hands are drawn on the stage only, so their printed picture is not fetched at all.
      passage!.dataset.strip = 'asked';
      void stage.prepare({ arms: phone, portraits }).then(ready);
    }
    // Where the page moves under the picture, the canvas travels with the page, so the cloth never
    // parts from the words printed on it; the pinned acts hold it still in the window.
    const travels = onCover || (walk && walk.top < 0);
    canvas.dataset.pinned = travels ? 'no' : 'yes';
    canvas.style.transform = travels
      ? `translate3d(0, ${-host.getBoundingClientRect().top}px, 0)`
      : '';
    tune(gap);
    stage.resize(width, height, (dense * pace.sharp) / 6);
    const seen = !!(onCover || onDial || onPassage);
    const moving = stage.draw({
      width,
      height,
      tall,
      time: (now - began) / 1000,
      dt,
      hand,
      // The cloth hangs from the cover, so its place is told for as long as the cloth is seen.
      cover: seen && coverBox ? placeCover(coverBox, tall) : null,
      field: onCover ? boxOf(cover!.querySelector('.vn-reply')) : null,
      pull,
      dial:
        onDial && names
          ? {
              top: frameTop(onDial, height),
              at: turnedTo,
              letters: { ...names.letters, y: names.middle + frameTop(onDial, height) },
            }
          : null,
      passage: way,
      strip: walk,
    });
    if (spinning && !stage.roulette.spinning) {
      spinning = false;
      const pick = pickForPocket(pocketCodes[stage.roulette.pocket]);
      window.dispatchEvent(new CustomEvent('vn:wheel-landed', { detail: pick }));
    }
    if (!shown) {
      shown = true;
      host.dataset.film = 'on';
    }
    if (named !== plan) {
      named = plan;
      clearTimeout(printing);
      printing = setTimeout(printNames, 300);
    }
    if (moving || seen) wake();
    else last = 0;
  }

  /** The names of the markets are printed before the reader gets to the dial, one in every idle
      moment: a name printed in the frame that shows it would hold that frame up. */
  function printNames() {
    const letters = plan?.names?.letters;
    if (signal.aborted || !stage || !letters) return;
    if (stage.printName(letters)) whenIdle(printNames);
  }

  /** The stage has the strip's drawings: the printed ones step back. Without them they stay. */
  function ready() {
    if (stage?.prepared) passage!.dataset.strip = 'drawn';
    else delete passage?.dataset.strip;
    wake();
  }

  /* A slow graphics card gets fewer pixels, not fewer frames: half of them at once, and then the
     sharpness comes back a step at a time for as long as the frames keep up. The browser's own beat
     is no reason to give any up: a phone that saves its battery draws thirty frames a second at any
     sharpness. Where half the pixels change nothing, the picture is whole again for good. */
  const pace = { limit: 22, sharp: 6, best: 6, mean: 16, whole: 0, rest: 90, sure: false };
  function tune(gap: number) {
    if (gap > 120) return;
    pace.mean += (gap - pace.mean) * 0.08;
    if (pace.sure || --pace.rest > 0) return;
    pace.rest = 40;
    if (pace.mean < pace.limit) {
      if (pace.sharp < pace.best) pace.sharp++;
    } else if (pace.sharp === pace.best) {
      // The second time round the last step is one too many.
      if (pace.whole) pace.best--;
      pace.whole = pace.mean;
      pace.sharp = 3;
    } else {
      if (pace.sharp > 3) pace.sharp--;
      else if (pace.mean > pace.whole * 0.85) pace.sharp = 6;
      pace.sure = true;
    }
  }

  /** The browser's own beat: the shortest of a few frames in which nothing is drawn yet. */
  const ownBeat = () =>
    new Promise<number>((resolve) => {
      let [before, least, left] = [0, 100, 12];
      const step = (now: number) => {
        if (before) least = Math.min(least, now - before);
        before = now;
        if (--left && !signal.aborted) requestAnimationFrame(step);
        else resolve(least);
      };
      requestAnimationFrame(step);
    });

  const start = async () => {
    // The first name in the list is the face of the page's language; the rest stand behind it.
    const [family] = getComputedStyle(host.querySelector('h1') ?? host).fontFamily.split(',');
    const face = { family, weight: 600 };
    const russian = root.lang === 'ru';
    try {
      await document.fonts.load(`600 40px ${face.family}`);
      const { createStage } = await import('./stage.ts');
      if (signal.aborted) return;
      const beat = ownBeat();
      stage = await createStage(canvas, {
        face,
        motto: russian
          ? 'VLADDOS NETWORK · ДВЕ СТОРОНЫ · ОДНА НИТЬ · '
          : 'VLADDOS NETWORK · TWO SIDES · ONE THREAD · ',
        window: {
          width: root.clientWidth,
          height: innerHeight,
          tall: matchMedia(tallWindow).matches,
          ratio: denseAt(root.clientWidth),
        },
      });
      pace.limit = Math.max(22, (await beat) * 1.3);
      if (signal.aborted || !stage) return;
      host.prepend(canvas);
      plan = null;
      wake();
      if (import.meta.env.DEV) Object.assign(window, { film: { stage, wake, host } });
    } catch (error) {
      // The printed page stays; a missing picture must never take the text with it.
      if (import.meta.env.DEV) console.error(error);
      stage = null;
      canvas.remove();
    }
  };

  // A code on the dial's rim turns the page to that market's stop.
  dial?.addEventListener(
    'click',
    (event) => {
      const stop = (event.target as Element).closest<HTMLElement>('[data-stop]');
      if (!stop) return;
      event.preventDefault();
      const { top, height } = dial.getBoundingClientRect();
      const way = height - dialFrame!.offsetHeight;
      const progress = Number(stop.dataset.stop) / (marketsOnDial - 1);
      scrollTo({ top: scrollY + top + way * progress, behavior: 'smooth' });
    },
    { signal },
  );
  const quiet = { passive: true, signal } as const;
  addEventListener('scroll', wake, quiet);
  addEventListener('resize', wake, quiet);
  document.addEventListener('visibilitychange', wake, quiet);
  addEventListener(
    'pointermove',
    (event) => {
      hand = [event.clientX, event.clientY];
      wake();
    },
    quiet,
  );
  root.addEventListener('pointerleave', () => (hand = null), quiet);
  addEventListener('pointerup', (event) => event.pointerType !== 'mouse' && (hand = null), quiet);
  host.addEventListener(
    'focusin',
    (event) => (pull = (event.target as Element).matches('[name="contact"]') ? 1 : 0),
    quiet,
  );
  host.addEventListener('focusout', () => (pull = 0), quiet);
  addEventListener('vn:message-sent', () => stage?.sent(), quiet);
  /** The pearl runs to any pocket but the one it lies in. */
  function launch(way: 1 | -1 = 1) {
    if (!stage || spinning) return;
    spinning = true;
    const { pocket } = stage.roulette;
    const { length } = pocketCodes;
    const next = (pocket + 1 + Math.floor(Math.random() * (length - 1))) % length;
    stage.roulette.spin(next, way, Math.random() - 0.3);
    window.dispatchEvent(new CustomEvent('vn:wheel-launch'));
    wake();
  }
  addEventListener(
    'vn:wheel-spin',
    (event) => {
      if (!stage) return;
      (event as CustomEvent<{ handled: boolean }>).detail.handled = true;
      launch();
    },
    { signal },
  );
  // The wheel itself turns under the hand; the button beside it does the same for everyone else.
  const rim = host.querySelector<HTMLElement>('.cover-wheel');
  let held = false;
  rim?.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button || !stage?.grip.take(event.clientX, event.clientY, event.timeStamp)) return;
      held = true;
      rim.dataset.held = '';
      rim.setPointerCapture(event.pointerId);
    },
    { signal },
  );
  rim?.addEventListener(
    'pointermove',
    (event) => held && stage?.grip.turn(event.clientX, event.clientY, event.timeStamp),
    quiet,
  );
  for (const end of ['pointerup', 'pointercancel'] as const)
    rim?.addEventListener(
      end,
      (event) => {
        if (!held) return;
        held = false;
        delete rim.dataset.held;
        const way = stage?.grip.drop(event.timeStamp);
        // A finger that turned out to scroll the page has thrown nothing.
        if (way && end === 'pointerup') launch(way);
      },
      { signal },
    );
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      // The printed words and pictures come back until the next visit.
      host.dataset.film = 'set';
      delete passage?.dataset.strip;
      stage = null;
      canvas.remove();
    },
    { signal },
  );

  void document.fonts.ready.then(() => {
    plan = null;
    wake();
  });
  // The words go first: the stage is fetched when the page has loaded and rests.
  const idle = () => whenIdle(() => void start());
  if (document.readyState === 'complete') idle();
  else addEventListener('load', idle, { once: true, signal });

  return () => {
    events.abort();
    cancelAnimationFrame(frame);
    stage = null;
    canvas.remove();
    delete host.dataset.film;
    root.removeAttribute('data-cloth');
    delete passage?.dataset.strip;
    track?.style.removeProperty('transform');
  };
}
