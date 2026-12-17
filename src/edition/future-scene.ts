import { clamp, stepSpring, type Spring } from '../components/thread-physics';
import {
  eras,
  frames,
  hands,
  pathOf,
  pointAt,
  presenceOf,
  weave,
  type Frame,
} from './future-route';

/* Animates the money route: hands that an era no longer needs shrink away, the thread draws
   tight, and a coin runs from the player to the operator, waiting at every hand it meets. */
export function mountFutureScene(root: HTMLElement, initialEra: number) {
  const svg = root.querySelector<SVGSVGElement>('.future-route');
  const stage = root.querySelector<HTMLElement>('.future-stage');
  const coin = svg?.querySelector<SVGGElement>('.fr-coin');
  if (!svg || !stage || !coin) return;
  const cords = [...svg.querySelectorAll<SVGPathElement>('[data-cord]')];
  const backs = [...svg.querySelectorAll<SVGGElement>('[data-back]')];
  const fronts = [...svg.querySelectorAll<SVGGElement>('[data-front]')];
  const halos = [...svg.querySelectorAll<SVGCircleElement>('[data-halo]')];
  const ends = [...svg.querySelectorAll<SVGGElement>('[data-end]')];
  const labels = [...stage.querySelectorAll<HTMLElement>('[data-hand]')];
  const endLabels = [...stage.querySelectorAll<HTMLElement>('[data-end-label]')];
  if (backs.length !== hands.length || labels.length !== hands.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 640px)');
  let frame: Frame = frames.wide;
  let era = initialEra;
  const presence: Spring[] = presenceOf(era).map((value) => ({ value, velocity: 0 }));
  const slack: Spring = { value: eras[era].slack, velocity: 0 };
  const glow = hands.map(() => 0);
  let arrival = 0;
  let route = weave(
    presence.map((p) => p.value),
    slack.value,
    frame,
  );
  let travelled = 0;
  let wait = 0.5;
  let raf = 0;
  let last = 0;
  let visible = false;

  const at = (u: number) => (frame.tall ? { x: frame.line, y: u } : { x: u, y: frame.line });
  const place = (element: HTMLElement, u: number) => {
    const { x, y } = at(u);
    element.style.left = (x / frame.width) * 100 + '%';
    element.style.top = (y / frame.height) * 100 + '%';
  };
  const transform = (u: number, scale: number) => {
    const { x, y } = at(u);
    return `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})`;
  };
  const layout = () => {
    frame = narrow.matches ? frames.tall : frames.wide;
    svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
    root.toggleAttribute('data-tall', frame.tall);
    endLabels.forEach((label, i) => place(label, i ? frame.end : frame.start));
  };

  const draw = () => {
    route = weave(
      presence.map((p) => clamp(p.value)),
      slack.value,
      frame,
    );
    const d = pathOf(route.points);
    for (const cord of cords) cord.setAttribute('d', d);
    hands.forEach((_, i) => {
      const p = clamp(presence[i].value);
      const shape = transform(route.along[i], p * (1 + 0.22 * glow[i]));
      backs[i].setAttribute('transform', shape);
      // The front half of each eyelet covers the thread where it goes through.
      fronts[i].setAttribute('transform', shape + (frame.tall ? ' rotate(90)' : ''));
      halos[i].style.opacity = (0.55 * glow[i]).toFixed(3);
      // A name fades out well before its eyelet closes, so names never crowd mid-change.
      labels[i].style.opacity = (clamp((p - 0.4) / 0.6) ** 2).toFixed(3);
      place(labels[i], route.along[i]);
    });
    for (const end of ends) {
      const operator = end.dataset.at === 'operator';
      const shape = transform(
        operator ? frame.end : frame.start,
        operator ? 1 + 0.25 * arrival : 1,
      );
      end.setAttribute(
        'transform',
        shape + (frame.tall && end.dataset.end === 'front' ? ' rotate(90)' : ''),
      );
    }
    const { x, y } = pointAt(route, travelled);
    coin.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    // The coin appears as it leaves the player and fades into the operator's eyelet.
    coin.style.opacity = clamp(Math.min(travelled, route.length - travelled) / 26).toFixed(3);
  };

  // The coin is faster on a tighter thread and waits less at each hand.
  const travel = (dt: number) => {
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && travelled >= route.length) travelled = 0;
      return;
    }
    const speed = (frame.tall ? 0.55 : 1) * (520 + 900 * (1 - slack.value));
    const from = travelled;
    travelled += speed * dt;
    for (let i = 0; i < hands.length; i++) {
      const mark = route.marks[i];
      if (presence[i].value > 0.6 && from < mark && travelled >= mark) {
        travelled = mark;
        wait = 0.62 * (0.12 + 0.88 * slack.value);
        glow[i] = 1;
        return;
      }
    }
    if (travelled >= route.length) {
      travelled = route.length;
      wait = 0.7;
      arrival = 1;
    }
  };

  const tick = (now: number) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const still = reduced.matches;
    const targets = presenceOf(era);
    presence.forEach((spring, i) => {
      if (still) {
        spring.value = targets[i];
        spring.velocity = 0;
      } else stepSpring(spring, targets[i], dt, 8);
    });
    if (still) slack.value = eras[era].slack;
    else stepSpring(slack, eras[era].slack, dt, 6);
    if (!still) travel(dt);
    for (let i = 0; i < glow.length; i++) glow[i] = Math.max(0, glow[i] - dt * 1.7);
    arrival = Math.max(0, arrival - dt * 1.4);
    draw();
    if (visible && !still) raf = requestAnimationFrame(tick);
    else last = 0;
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const live = () => {
    root.toggleAttribute('data-live', !reduced.matches);
    wake();
  };
  const relayout = () => {
    layout();
    wake();
  };
  const watch = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    },
    { rootMargin: '120px 0px' },
  );
  watch.observe(stage);
  reduced.addEventListener('change', live);
  narrow.addEventListener('change', relayout);
  layout();
  live();

  return {
    set(next: number) {
      if (next === era) return;
      era = next;
      travelled = 0;
      wait = 0.45;
      wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      watch.disconnect();
      reduced.removeEventListener('change', live);
      narrow.removeEventListener('change', relayout);
      root.removeAttribute('data-live');
      root.removeAttribute('data-tall');
    },
  };
}
