/* The page thread. One SVG over the homepage holds a fuchsia cord that runs through the
   `[data-thread]` points in document order: it leaves the cover's eyelet, slips under each
   dark plate through a pair of brass eyelets and ends in the field notebook's binding.

   - A needle sews the cord in as the reader scrolls; under a plate the needle is hidden.
   - A point may arrive late: the tag a sent request hangs on brings a grommet of its own.
     The cord keeps to the way it already ran, is unpicked to the tag's level and sewn into
     the grommet; `vn:thread-tied` says the needle has arrived.
   - Each visible span is a damped string: a passing pointer plucks it.
   - Reduced motion draws the whole cord at once, with no needle and no physics. */

type Kind = 'origin' | 'pass' | 'dive' | 'rise' | 'end';
type Anchor = {
  x: number;
  y: number;
  kind: Kind;
  bow: number;
  lead: number;
  dir: [number, number] | null;
  /** The point brings its own grommet, so none is drawn for it here. */
  bare: boolean;
  /** For such a point: the clear room its holder leaves above it, margin included. */
  room: number;
  /** The cord leaving this point keeps to the strip between it and the next one. */
  hold: boolean;
};
type Run = {
  visible: boolean;
  start: number;
  length: number;
  n: number;
  bx: Float32Array;
  by: Float32Array;
  ox: Float32Array;
  oy: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  cum: Float32Array;
  paths: SVGPathElement[];
  box: [number, number, number, number];
  drawn: number;
  live: boolean;
  /** The run ends in a grommet that joined the page late. */
  late: boolean;
};

const NS = 'http://www.w3.org/2000/svg';
const STEP = 6;
const REACH = 70;
const SLACK = 48;

function node<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string | number>,
  parent: Element,
) {
  const element = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
}

function readAnchors(home: HTMLElement) {
  const frame = home.getBoundingClientRect();
  const anchors: Anchor[] = [];
  for (const element of home.querySelectorAll<HTMLElement>('[data-thread]')) {
    if (!element.getClientRects().length) continue;
    const style = getComputedStyle(element);
    if (style.visibility === 'hidden') continue;
    const box = element.getBoundingClientRect();
    const read = (name: string) => parseFloat(style.getPropertyValue(name));
    const dx = read('--thread-dx'),
      dy = read('--thread-dy');
    const bare = element.dataset.threadEyelet === 'none';
    const holder = bare ? element.parentElement : null;
    anchors.push({
      x: box.left + box.width / 2 - frame.left,
      y: box.top + box.height / 2 - frame.top,
      kind: element.dataset.thread as Kind,
      bow: read('--thread-bow') || 0,
      lead: read('--thread-lead') || 0.42,
      dir: Number.isFinite(dx) && Number.isFinite(dy) ? unit(dx, dy) : null,
      bare,
      hold: read('--thread-hold') > 0,
      room: holder
        ? box.top +
          box.height / 2 -
          holder.getBoundingClientRect().top +
          (parseFloat(getComputedStyle(holder).marginTop) || 0)
        : 0,
    });
  }
  return anchors;
}

function unit(x: number, y: number): [number, number] {
  const d = Math.hypot(x, y) || 1;
  return [x / d, y / d];
}

// Where the cord leaves or enters a point. Eyelets face the reader, so the cord crosses
// them going down the page; elsewhere it follows its neighbours.
function heading(list: Anchor[], i: number): [number, number] {
  const a = list[i];
  if (a.dir) return a.dir;
  if (a.kind === 'origin' || a.kind === 'rise' || a.kind === 'dive') return [0, 1];
  const before = list[Math.max(0, i - 1)],
    after = list[Math.min(list.length - 1, i + 1)];
  return unit(after.x - before.x, after.y - before.y);
}

function sampleSpan(list: Anchor[]) {
  const points: number[] = [list[0].x, list[0].y];
  for (let i = 0; i < list.length - 1; i++) {
    const p = list[i],
      q = list[i + 1];
    const distance = Math.hypot(q.x - p.x, q.y - p.y);
    const [ax, ay] = heading(list, i),
      [bx, by] = heading(list, i + 1);
    const [nx, ny] = unit(-(q.y - p.y), q.x - p.x);
    const reach = distance * p.lead,
      bow = q.bow;
    let c1x = p.x + ax * reach + nx * bow;
    if (p.hold) c1x = Math.min(Math.max(c1x, Math.min(p.x, q.x)), Math.max(p.x, q.x));
    const c1y = p.y + ay * reach + ny * bow;
    const c2x = q.x - bx * reach + nx * bow,
      c2y = q.y - by * reach + ny * bow;
    const rough =
      (Math.hypot(c1x - p.x, c1y - p.y) +
        Math.hypot(c2x - c1x, c2y - c1y) +
        Math.hypot(q.x - c2x, q.y - c2y) +
        distance) /
      2;
    const count = Math.max(2, Math.ceil(rough / STEP));
    for (let k = 1; k <= count; k++) {
      const t = k / count,
        u = 1 - t;
      points.push(
        u * u * u * p.x + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * q.x,
        u * u * u * p.y + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * q.y,
      );
    }
  }
  return points;
}

// A grommet that joins the page late leaves the cord on the way it already ran, clear of the
// text beside it. From the top of the room its holder keeps above it, the cord turns in.
function turnIn(span: Anchor[], anchors: Anchor[], index: number) {
  const grommet = span[span.length - 1];
  const usual = span.slice(0, -1);
  for (let i = index + 1; i < anchors.length; i++) {
    const next = anchors[i];
    if (next.kind === 'origin' || next.kind === 'rise') break;
    usual.push(next);
    if (next.kind !== 'pass') break;
  }
  const direct = () => sampleSpan(span);
  if (usual.length < 2 || usual[usual.length - 1].kind === 'pass' || grommet.room < 12)
    return direct();
  const way = sampleSpan(usual);
  const level = grommet.y - grommet.room;
  let k = 1;
  while (2 * k < way.length && way[2 * k + 1] < level) k++;
  if (way[1] >= level || 2 * k >= way.length) return direct();
  const x0 = way[2 * k - 2],
    y0 = way[2 * k - 1],
    x1 = way[2 * k],
    y1 = way[2 * k + 1];
  const px = x0 + ((x1 - x0) * (level - y0)) / (y1 - y0 || 1);
  const points = way.slice(0, 2 * k);
  points.push(px, level);
  const [ax, ay] = unit(x1 - x0, y1 - y0);
  const dx = grommet.x - px,
    distance = Math.hypot(dx, grommet.room);
  const [bx, by] = grommet.dir ?? (Math.abs(dx) < 24 ? [0, 1] : unit(Math.sign(dx) * 0.76, 0.64));
  const c1x = px + ax * grommet.room * 0.57,
    c1y = level + ay * grommet.room * 0.57;
  const c2x = grommet.x - bx * distance * 0.46,
    c2y = grommet.y - by * distance * 0.46;
  const count = Math.max(2, Math.ceil((distance * 1.1) / STEP));
  for (let i = 1; i <= count; i++) {
    const t = i / count,
      u = 1 - t;
    points.push(
      u * u * u * px + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * grommet.x,
      u * u * u * level + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * grommet.y,
    );
  }
  return points;
}

// The cord through a set of points: its visible spans, and the hidden ways between them.
function plot(anchors: Anchor[]) {
  const runs: Run[] = [];
  const eyelets: number[] = [];
  let length = 0,
    span: Anchor[] | null = null,
    exit: Anchor | null = null;
  for (let index = 0; index < anchors.length; index++) {
    const anchor = anchors[index];
    if (anchor.kind === 'origin' || anchor.kind === 'rise') {
      if (exit && anchor.kind === 'rise') {
        const hidden = makeRun([exit.x, exit.y, anchor.x, anchor.y], false, length);
        runs.push(hidden);
        length += hidden.length;
      }
      if (anchor.kind === 'rise' || !runs.length) span = [anchor];
      exit = null;
      if (anchor.kind !== 'origin') eyelets.push(anchor.x, anchor.y);
    } else if (span) {
      span.push(anchor);
      if (anchor.kind === 'dive' || anchor.kind === 'end') {
        const points = anchor.bare ? turnIn(span, anchors, index) : sampleSpan(span);
        const run = makeRun(points, true, length, anchor.bare);
        runs.push(run);
        length += run.length;
        span = null;
        if (anchor.kind !== 'dive') break;
        exit = anchor;
        if (!anchor.bare) eyelets.push(anchor.x, anchor.y);
      }
    } else if (anchor.kind === 'dive' && !anchor.bare) {
      // The cord went under the page before this eyelet; the brass stays where it is set.
      eyelets.push(anchor.x, anchor.y);
    }
  }
  return { runs, eyelets, total: length };
}

// How much of the cord two ways have in common, measured from their start.
function shared(a: Run | undefined, b: Run | undefined) {
  if (!a || !b) return 0;
  const n = Math.min(a.n, b.n);
  let k = 0;
  while (k < n && Math.abs(a.bx[k] - b.bx[k]) < 0.5 && Math.abs(a.by[k] - b.by[k]) < 0.5) k++;
  return k ? a.cum[k - 1] : 0;
}

function makeRun(points: number[], visible: boolean, start: number, late = false): Run {
  const n = points.length / 2;
  const bx = new Float32Array(n),
    by = new Float32Array(n),
    cum = new Float32Array(n);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let k = 0; k < n; k++) {
    bx[k] = points[2 * k];
    by[k] = points[2 * k + 1];
    if (k) cum[k] = cum[k - 1] + Math.hypot(bx[k] - bx[k - 1], by[k] - by[k - 1]);
    minX = Math.min(minX, bx[k]);
    maxX = Math.max(maxX, bx[k]);
    minY = Math.min(minY, by[k]);
    maxY = Math.max(maxY, by[k]);
  }
  return {
    visible,
    start,
    length: cum[n - 1],
    n,
    bx,
    by,
    ox: new Float32Array(n),
    oy: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    cum,
    paths: [],
    box: [minX - REACH, minY - REACH, maxX + REACH, maxY + REACH],
    drawn: -1,
    live: false,
    late,
  };
}

function trace(run: Run) {
  let d = 'M' + (run.bx[0] + run.ox[0]).toFixed(1) + ' ' + (run.by[0] + run.oy[0]).toFixed(1);
  for (let k = 1; k < run.n; k++)
    d += 'L' + (run.bx[k] + run.ox[k]).toFixed(1) + ' ' + (run.by[k] + run.oy[k]).toFixed(1);
  return d;
}

function pointAt(run: Run, length: number) {
  const { cum, n } = run;
  let lo = 0,
    hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= length) lo = mid;
    else hi = mid;
  }
  const span = cum[hi] - cum[lo] || 1,
    t = Math.min(1, Math.max(0, (length - cum[lo]) / span));
  const x0 = run.bx[lo] + run.ox[lo],
    y0 = run.by[lo] + run.oy[lo];
  const x1 = run.bx[hi] + run.ox[hi],
    y1 = run.by[hi] + run.oy[hi];
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, angle: Math.atan2(y1 - y0, x1 - x0) };
}

function eyelet(parent: Element, x: number, y: number) {
  const group = node('g', { class: 'pt-eyelet', transform: `translate(${x} ${y})` }, parent);
  node('circle', { r: 8.5, class: 'pt-eyelet-ring' }, group);
  node('circle', { r: 4.2, class: 'pt-eyelet-hole' }, group);
  node('path', { d: 'M-6.3-3.1A7 7 0 0 1 3.4-6.3', class: 'pt-eyelet-glint' }, group);
}

function needleShape(parent: Element) {
  const group = node('g', { class: 'pt-needle', 'data-off': '' }, parent);
  const body =
    'M-5 0C-5-2.2-3-2.3 0-2.1L31-1.3C40-1 46-.35 50 0 46 .35 40 1 31 1.3L0 2.1C-3 2.3-5 2.2-5 0Z';
  node('path', { d: body, class: 'pt-needle-shadow', transform: 'translate(2.4 3.4)' }, group);
  node('path', { d: body, class: 'pt-needle-body' }, group);
  node('ellipse', { cx: 2.6, cy: 0, rx: 3.6, ry: 0.75, class: 'pt-needle-eye' }, group);
  node('path', { d: 'M7-1.1L36-.55', class: 'pt-needle-glint' }, group);
  return group;
}

export function mountPageThread(home: HTMLElement, layer: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const svg = node('svg', { class: 'page-thread-svg', focusable: 'false' }, layer);
  const defs = node('defs', {}, svg);
  const brass = node('linearGradient', { id: 'pt-brass', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  node('stop', { offset: 0, 'stop-color': '#f8dca0' }, brass);
  node('stop', { offset: 0.45, 'stop-color': '#c48c43' }, brass);
  node('stop', { offset: 1, 'stop-color': '#6b4118' }, brass);
  const steel = node('linearGradient', { id: 'pt-steel', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  node('stop', { offset: 0, 'stop-color': '#fbf6ec' }, steel);
  node('stop', { offset: 0.55, 'stop-color': '#bdb3a2' }, steel);
  node('stop', { offset: 1, 'stop-color': '#6c6255' }, steel);
  const below = node('g', {}, svg),
    shade = node('g', { class: 'pt-shade' }, svg),
    cord = node('g', { class: 'pt-cord' }, svg),
    sheen = node('g', { class: 'pt-sheen' }, svg),
    above = node('g', {}, svg);
  const needle = needleShape(svg);

  let runs: Run[] = [];
  let ys = new Float32Array(0),
    ls = new Float32Array(0);
  let total = 0,
    floor = 0,
    top = 0,
    left = 0;
  let tip = 0,
    target = 0,
    shown = false,
    laidOut = false,
    hasty = false;
  // While a new way is being made: the length the cord is unpicked to before it is laid.
  let turning: number | null = null;
  // A late grommet the needle has not reached yet: where it is on the cord, and its hole.
  let lateAt = 0,
    lateHole: SVGCircleElement | null = null,
    awaited = false;
  let frame = 0,
    last = 0,
    lastScroll = scrollY;
  let pointer: { x: number; y: number; t: number } | null = null;
  const still = () => reduce.matches;

  function layout(anchors = readAnchors(home)) {
    const frameBox = home.getBoundingClientRect();
    top = frameBox.top + scrollY;
    left = frameBox.left + scrollX;
    const width = Math.round(frameBox.width),
      height = Math.round(frameBox.height);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const group of [below, shade, cord, sheen, above]) group.replaceChildren();
    const plan = plot(anchors);
    runs = plan.runs;
    total = plan.total;
    for (let i = 0; i < plan.eyelets.length; i += 2)
      eyelet(below, plan.eyelets[i], plan.eyelets[i + 1]);
    floor = runs.find((run) => run.visible)?.length ?? 0;
    // Scroll depth to cord length, monotonic in depth.
    const count = runs.reduce((sum, run) => sum + run.n, 0);
    ys = new Float32Array(count);
    ls = new Float32Array(count);
    let i = 0,
      deepest = -Infinity;
    for (const run of runs) {
      for (let k = 0; k < run.n; k++, i++) {
        deepest = Math.max(deepest, run.by[k]);
        ys[i] = deepest;
        ls[i] = run.start + run.cum[k];
      }
    }
    lateHole = null;
    for (const run of runs) {
      if (!run.visible) continue;
      const d = trace(run);
      run.paths = [shade, cord, sheen].map((group) => node('path', { d }, group));
      const dash = run.length + SLACK;
      for (const path of run.paths) path.style.strokeDasharray = `${dash} ${dash}`;
      for (let k = 0; k < run.n; k += Math.max(1, run.n - 1)) {
        if (k === run.n - 1 && runs.indexOf(run) === runs.length - 1) break;
        const hole = node('circle', { cx: run.bx[k], cy: run.by[k], r: 4.4 }, above);
        hole.setAttribute('class', 'pt-hole');
        if (k && run.late) {
          lateHole = hole;
          lateAt = run.start + run.length;
        }
      }
    }
    target = aim();
    if (still()) tip = total;
    else if (!laidOut) tip = 0;
    else tip = Math.min(tip, total);
    if (turning !== null) {
      // The new way is laid from where the old one was unpicked to.
      tip = Math.min(tip, turning);
      turning = null;
      hasty = true;
    }
    // The grommet's hole and its tag wait for the needle.
    awaited = !!lateHole && tip < lateAt - 8;
    if (lateHole && awaited) lateHole.style.opacity = '0';
    laidOut = true;
    for (const run of runs) run.drawn = -1;
    paint();
    wake();
  }

  // The cord is sewn to a little below the middle of the screen. The cover's span is
  // always complete: the needle sews it once when the page opens.
  function aim() {
    if (still()) return total;
    const depth = scrollY + innerHeight * 0.66 - top;
    let lo = 0,
      hi = ys.length - 1;
    if (hi < 0 || depth <= ys[0]) return floor;
    if (depth >= ys[hi]) return total;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ys[mid] <= depth) lo = mid;
      else hi = mid;
    }
    const t = (depth - ys[lo]) / (ys[hi] - ys[lo] || 1);
    return Math.max(floor, ls[lo] + (ls[hi] - ls[lo]) * t);
  }

  function paint() {
    let at: { x: number; y: number; angle: number } | null = null;
    for (const run of runs) {
      const sewn = tip - run.start;
      if (!run.visible) continue;
      const drawn = sewn >= run.length - 0.5 ? run.length + SLACK : Math.max(0, sewn);
      if (sewn > 0.5 && sewn < run.length - 0.5) at = pointAt(run, sewn);
      if (Math.abs(drawn - run.drawn) < 0.05) continue;
      run.drawn = drawn;
      const offset = String(run.length + SLACK - drawn);
      for (const path of run.paths) path.style.strokeDashoffset = offset;
    }
    if (at && !still() && turning === null) {
      needle.setAttribute(
        'transform',
        `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${((at.angle * 180) / Math.PI).toFixed(1)}) translate(-2.6 0)`,
      );
      if (!shown) needle.removeAttribute('data-off');
      shown = true;
    } else if (shown) {
      needle.setAttribute('data-off', '');
      shown = false;
    }
  }

  function settle(run: Run, seconds: number) {
    const { n, ox, oy, vx, vy } = run;
    let energy = 0;
    const h = 1 / 120;
    for (let elapsed = 0; elapsed < seconds; elapsed += h) {
      for (let k = 1; k < n - 1; k++) {
        vx[k] += (-48 * ox[k] + 1500 * (ox[k - 1] + ox[k + 1] - 2 * ox[k]) - 6.5 * vx[k]) * h;
        vy[k] += (-48 * oy[k] + 1500 * (oy[k - 1] + oy[k + 1] - 2 * oy[k]) - 6.5 * vy[k]) * h;
      }
      for (let k = 1; k < n - 1; k++) {
        ox[k] = Math.max(-42, Math.min(42, ox[k] + vx[k] * h));
        oy[k] = Math.max(-42, Math.min(42, oy[k] + vy[k] * h));
      }
    }
    for (let k = 1; k < n - 1; k++)
      energy = Math.max(energy, Math.abs(ox[k]) + Math.abs(oy[k]) + Math.abs(vx[k]) * 0.05);
    if (energy < 0.04) {
      ox.fill(0);
      oy.fill(0);
      vx.fill(0);
      vy.fill(0);
      run.live = false;
    }
    const d = trace(run);
    for (const path of run.paths) path.setAttribute('d', d);
  }

  function tick(now: number) {
    frame = 0;
    const seconds = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    let busy = false;
    if (Math.abs(target - tip) > (turning === null ? 0.4 : 3)) {
      // Ease towards the scroll position; the opening stitch is slower and lands softly.
      const rate = turning !== null ? 10 : tip >= floor ? 6.5 : hasty ? 5.6 : 2.4;
      tip += (target - tip) * (1 - Math.exp(-seconds * rate));
      if (tip >= floor - 1) hasty = false;
      busy = true;
    } else if (turning !== null) {
      // Unpicked to where the ways part: lay the new one and sew on.
      layout();
      busy = true;
    } else tip = target;
    if (awaited && tip >= lateAt - 8) {
      awaited = false;
      if (lateHole) lateHole.style.opacity = '';
      window.dispatchEvent(new Event('vn:thread-tied'));
    }
    for (const run of runs) {
      if (!run.live) continue;
      settle(run, seconds);
      busy = true;
    }
    paint();
    if (busy) wake();
    else last = 0;
  }

  function wake() {
    if (!frame && !still()) frame = requestAnimationFrame(tick);
  }

  function pluck(x: number, y: number, dx: number, dy: number) {
    const speed = Math.hypot(dx, dy);
    if (speed < 0.5) return;
    const limit = 26 / Math.max(26, speed);
    for (const run of runs) {
      if (!run.visible || run.start >= tip) continue;
      const [x0, y0, x1, y1] = run.box;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      let touched = false;
      for (let k = 1; k < run.n - 1; k++) {
        const distance = Math.hypot(run.bx[k] + run.ox[k] - x, run.by[k] + run.oy[k] - y);
        if (distance > REACH) continue;
        const f = (1 - distance / REACH) ** 2 * 9;
        run.vx[k] += dx * limit * f;
        run.vy[k] += dy * limit * f;
        touched = true;
      }
      if (touched) run.live = true;
    }
    wake();
  }

  const events = new AbortController();
  const passive = { passive: true, signal: events.signal };
  let pending = 0;
  const relayout = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => layout());
  };
  const resize = new ResizeObserver(relayout);
  resize.observe(home);
  home.setAttribute('data-page-thread', '');
  // A point joined or left the page (thread-tag.ts sends this). The cord keeps what its old
  // and new ways have in common; the rest is unpicked, and the needle sews the new way.
  window.addEventListener(
    'vn:thread-points',
    () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        const anchors = readAnchors(home);
        const first = () => runs.find((run) => run.visible);
        if (still() || !laidOut) return layout(anchors);
        turning = null;
        if (anchors.some((anchor) => anchor.bare) && !first()?.late) {
          // A newcomer. With the page as it now stands the cord is laid the way it ran,
          // then drawn back to where the new way leaves it.
          layout(anchors.filter((anchor) => !anchor.bare));
          turning = Math.min(
            tip,
            shared(
              first(),
              plot(anchors).runs.find((run) => run.visible),
            ),
          );
          target = turning;
        } else {
          const before = first();
          layout(anchors);
          tip = Math.min(tip, shared(before, first()));
          hasty = true;
        }
        paint();
        wake();
      });
    },
    { signal: events.signal },
  );
  window.addEventListener(
    'scroll',
    () => {
      if (turning === null) target = aim();
      // The visible spans sway a little with the page.
      const delta = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!still() && Math.abs(delta) > 2) {
        const view = scrollY - top;
        for (const run of runs) {
          if (!run.visible || run.box[3] < view || run.box[1] > view + innerHeight) continue;
          for (let k = 1; k < run.n - 1; k++)
            run.vx[k] +=
              Math.sin((Math.PI * k) / (run.n - 1)) * Math.max(-30, Math.min(30, delta)) * 0.9;
          run.live = true;
        }
      }
      wake();
    },
    passive,
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!fine.matches || still() || event.pointerType === 'touch') return;
      const x = event.clientX + scrollX - left,
        y = event.clientY + scrollY - top;
      if (pointer && event.timeStamp - pointer.t < 80) pluck(x, y, x - pointer.x, y - pointer.y);
      pointer = { x, y, t: event.timeStamp };
    },
    passive,
  );
  reduce.addEventListener('change', relayout, { signal: events.signal });
  layout();
  return () => {
    events.abort();
    resize.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(pending);
    home.removeAttribute('data-page-thread');
    svg.remove();
  };
}
