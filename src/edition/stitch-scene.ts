import { laceGeometry, lacePull } from './lace';

const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const ease = (a: number, b: number, n: number) => {
  const t = clamp((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Pin the introduction scene and lace it as the reader scrolls through. Without this the
    section is a plain list beside a fully laced plate. */
export function mountStitchScene(section: HTMLElement) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const track = section.querySelector<HTMLElement>('.stitch-track');
  const visual = section.querySelector<HTMLElement>('.stitch-visual');
  const paths = [
    ...section.querySelectorAll<SVGPathElement>(
      '.stitch-lace-shade, .stitch-lace-cord, .stitch-lace-sheen',
    ),
  ];
  const eyelets = [...section.querySelectorAll<SVGGElement>('.stitch-eyelets')];
  const cards = [...section.querySelectorAll<HTMLElement>('.stitch-card')];
  const needle = section.querySelector<SVGGElement>('.stitch-needle');
  const seal = section.querySelector<SVGGElement>('.stitch-seal');
  const items = [...section.querySelectorAll<HTMLElement>('.stitch-steps > li')];
  const bars = [...section.querySelectorAll<HTMLElement>('.stitch-meter > i')];
  if (!track || !visual || paths.length !== 3 || eyelets.length !== 2 || !needle || !seal) return;

  const events = new AbortController();
  let frame = 0,
    last = 0,
    shown = 0,
    target = 0,
    active = -1;

  const progress = () => {
    const box = track!.getBoundingClientRect();
    const travel = box.height - innerHeight;
    return travel > 0 ? clamp(-box.top / travel) : 1;
  };

  function render(p: number) {
    // Four stitches over most of the travel; the seal lands at the end.
    const f = 4 * clamp((p - 0.03) / 0.82);
    const pull = ease(2.1, 2.9, f);
    const { points, ends } = laceGeometry(pull);
    const count = points.length / 2;
    const cum = new Float32Array(count);
    for (let k = 1; k < count; k++)
      cum[k] =
        cum[k - 1] +
        Math.hypot(points[2 * k] - points[2 * k - 2], points[2 * k + 1] - points[2 * k - 1]);
    const total = cum[count - 1];
    const stitch = Math.min(3, Math.floor(f));
    const from = stitch ? cum[ends[stitch - 1]] : 0;
    const drawn = f >= 4 ? total : from + (cum[ends[stitch]] - from) * (f - stitch);
    let d = 'M' + points[0] + ' ' + points[1];
    for (let k = 1; k < count; k++)
      d += 'L' + points[2 * k].toFixed(1) + ' ' + points[2 * k + 1].toFixed(1);
    for (const path of paths) {
      path.setAttribute('d', d);
      path.style.strokeDasharray = `${total + 4} ${total + 4}`;
      path.style.strokeDashoffset = String(total + 4 - drawn);
    }
    if (drawn > 0.5 && drawn < total - 0.5) {
      let k = 1;
      while (k < count - 1 && cum[k] < drawn) k++;
      const t = clamp((drawn - cum[k - 1]) / (cum[k] - cum[k - 1] || 1));
      const x0 = points[2 * k - 2],
        y0 = points[2 * k - 1];
      const x = x0 + (points[2 * k] - x0) * t,
        y = y0 + (points[2 * k + 1] - y0) * t;
      const angle = (Math.atan2(points[2 * k + 1] - y0, points[2 * k] - x0) * 180) / Math.PI;
      needle!.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) translate(-2.6 0)`,
      );
      needle!.removeAttribute('data-off');
    } else needle!.setAttribute('data-off', '');
    const shift = lacePull * pull;
    eyelets[0].setAttribute('transform', `translate(${shift.toFixed(2)} 0)`);
    eyelets[1].setAttribute('transform', `translate(${(-shift).toFixed(2)} 0)`);
    const scale = visual!.clientWidth / 520;
    cards[0]?.style.setProperty('transform', `translateX(${(shift * scale).toFixed(1)}px)`);
    cards[1]?.style.setProperty('transform', `translateX(${(-shift * scale).toFixed(1)}px)`);
    if (f > 3.86) seal!.setAttribute('data-on', '');
    else seal!.removeAttribute('data-on');
    const step = f >= 4 ? 3 : Math.min(3, Math.floor(f));
    if (step !== active) {
      active = step;
      items.forEach((item, i) => item.toggleAttribute('data-active', i === step));
      bars.forEach((bar, i) => bar.toggleAttribute('data-on', i <= step));
    }
  }

  function tick(now: number) {
    frame = 0;
    const seconds = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    shown += (target - shown) * (1 - Math.exp(-seconds * 9));
    if (Math.abs(target - shown) < 0.0004) shown = target;
    render(shown);
    if (shown !== target) frame = requestAnimationFrame(tick);
    else last = 0;
  }

  const update = () => {
    if (!section.hasAttribute('data-live')) return;
    const next = progress();
    if (next === target) return;
    target = next;
    const box = track!.getBoundingClientRect();
    if (box.bottom < -innerHeight || box.top > 2 * innerHeight) {
      // Far off screen: jump, so returning to the scene finds it where the scroll says.
      cancelAnimationFrame(frame);
      frame = last = 0;
      shown = target;
      render(shown);
    } else if (!frame) frame = requestAnimationFrame(tick);
  };

  function sync() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    active = -1;
    if (reduce.matches) {
      section.removeAttribute('data-live');
      items.forEach((item) => item.removeAttribute('data-active'));
      render(1);
      return;
    }
    section.setAttribute('data-live', '');
    shown = target = progress();
    render(shown);
  }

  window.addEventListener('scroll', update, { passive: true, signal: events.signal });
  window.addEventListener('resize', () => render(shown), { passive: true, signal: events.signal });
  reduce.addEventListener('change', sync, { signal: events.signal });
  sync();
  return () => {
    events.abort();
    cancelAnimationFrame(frame);
    section.removeAttribute('data-live');
  };
}
