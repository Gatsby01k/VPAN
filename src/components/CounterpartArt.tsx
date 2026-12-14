import { useEffect, useId, useRef } from 'react';
import { useLocale } from '../locale';
import { clamp, stepSpring } from './thread-physics';

const engravingAngles = Array.from({ length: 24 }, (_, index) => index * 7.5);

// Native details borrow the engraved brass and cord from the original plates.
export function CounterSeal({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="60" cy="60" r="55" stroke="currentColor" strokeWidth=".7" />
      <circle cx="60" cy="60" r="51" stroke="currentColor" strokeWidth="2" strokeDasharray=".6 3" />
      <g transform="translate(18 18) scale(.28)">
        <Engraving />
      </g>
      <circle
        cx="60"
        cy="60"
        r="27"
        fill="var(--counter-paper)"
        stroke="currentColor"
        strokeWidth=".7"
      />
      <path
        d="m44 44 16 34 16-34M40 44h15m10 0h15m-33 2 13 28 13-28"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M2 72c15 0 13 20 31 16 13-3 9-13 19-13"
        stroke="var(--counter-mark)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="53" cy="75" r="2.5" fill="var(--counter-paper)" stroke="var(--counter-mark)" />
    </svg>
  );
}

const stitchPaths = [
  'M7 18h7m8 0h7M18 7v7m0 8v7',
  'M6 18h8m8 0h8M14 15l4 4 9-10',
  'M6 18h7m10 0h7M13 18c0-10 10-10 10 0s-10 10-10 0Z',
  'M5 18h26M12 13l5 5-5 5m9-10 5 5-5 5',
];

export function StitchMark({ stage }: { stage: number }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" focusable="false">
      <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth=".65" />
      {stage === 0 && <circle cx="18" cy="18" r="4" stroke="currentColor" strokeWidth="1.1" />}
      <path
        d={stitchPaths[stage]}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Engraving({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 300 300" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth=".45">
        {engravingAngles.map((angle) => (
          <ellipse
            key={angle}
            cx="150"
            cy="150"
            rx="138"
            ry="87"
            transform={`rotate(${angle} 150 150)`}
          />
        ))}
        <circle cx="150" cy="150" r="142" />
        <circle cx="150" cy="150" r="148" strokeDasharray=".9 3.4" />
      </g>
    </svg>
  );
}

export function HeroImpression() {
  const { t } = useLocale();
  const hero = '/assets/editorial/hero';
  const print = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = print.current;
    const image = root?.querySelector('img');
    if (!root || !image || !window.IntersectionObserver || !window.ResizeObserver) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let dispose: (() => void) | undefined;
    let request = 0;
    const sync = async () => {
      const current = ++request;
      dispose?.();
      dispose = undefined;
      if (reduce.matches) return;
      try {
        const [scene] = await Promise.all([import('./hero-scene'), image.decode()]);
        if (current === request) dispose = scene.mountHero(root, image);
      } catch {
        // The original responsive plate remains usable if the enhancement fails.
      }
    };
    void sync();
    reduce.addEventListener('change', sync);
    return () => {
      request++;
      reduce.removeEventListener('change', sync);
      dispose?.();
    };
  }, []);
  return (
    <div ref={print} className="hero-impression" data-page-art="">
      <img
        src={`${hero}.webp`}
        srcSet={`${hero}-580.webp 580w, ${hero}-900.webp 900w, ${hero}.webp 1586w`}
        sizes="(max-width: 740px) 136vw, (max-width: 960px) 90vw, (max-width: 1920px) 78vw, 1380px"
        width="1586"
        height="992"
        alt=""
        fetchPriority="high"
      />
      <div className="hero-motion">
        <button
          type="button"
          className="hero-spin"
          aria-label={t('Spin the wheel', 'Раскрутить рулетку')}
        />
        <button
          type="button"
          className="hero-chip"
          aria-label={t(
            'Flip the chip and spin the wheel',
            'Подбросить фишку и раскрутить рулетку',
          )}
        />
      </div>
      <svg viewBox="0 0 1586 992" fill="none" focusable="false" aria-hidden="true">
        <circle className="hero-thread-eye" cx="1014" cy="154" r="2" />
        <path className="rim-glint" d="M632 506C709 367 1119 599 1183 822" pathLength="1" />
      </svg>
    </div>
  );
}

// Keep the native eyelet and both ticket perforations in one coordinate system.
// The path can then move between tickets without measuring the DOM on each frame.
function measureCord(svg: SVGSVGElement, eyelet: Element, tickets: NodeListOf<HTMLElement>) {
  const frame = svg.getBoundingClientRect();
  const eye = eyelet.getBoundingClientRect();
  const first = tickets[0].getBoundingClientRect();
  const second = tickets[1].getBoundingClientRect();
  const x = eye.left + eye.width / 2 - frame.left;
  const y = eye.top + eye.height / 2 - frame.top;
  const left = first.left - frame.left;
  const mid = first.top + first.height / 2 - frame.top;
  const notch = second.left - frame.left;
  const scaleX = (left - x) / 160;
  const scaleY = (mid - y) / 358;
  const point = (u: number, v: number) => [x + u * scaleX, y + v * scaleY].join(' ');

  return (tension: number) => {
    // Tighten the bow as the cord reaches over the first ticket, then drop
    // its end through the gap. A negative pull selects the nearer notch.
    const pull = Math.max(tension, 0);
    const tighten = Math.abs(tension);
    const lift = Math.min(1, pull * 3);
    const end = left + (notch - left) * clamp((pull - 0.16) / 0.5);
    const top = mid - (first.height / 2 + 13) * lift;

    const drop = Math.max(0, (pull - 0.68) / 0.32);
    const bend = Math.min(18, (mid - top) * drop);
    const gap = end - 5 * pull;
    const tip = top + (mid - top) * drop;
    return [
      ['M', x, y],
      ['C', point(82, -6), point(115 - 12 * tension, 69), point(69, 121 - 14 * tension)],
      [
        'C',
        point(9 + 42 * tighten, 192 - 55 * tighten),
        point(31 + 18 * tighten, 64),
        point(98 - 14 * tighten, 119 - 8 * tension),
      ],
      ['C', point(163 - 16 * tighten, 175), left - 118 * scaleX, top, left, top],
      ['Q', (left + end) / 2, top + 10 * pull, end - bend, top],
      ['Q', gap, top, gap, top + bend],
      ['Q', gap, tip, end, tip],
    ]
      .map((command) => command.join(' '))
      .join(' ');
  };
}

export function CoverTicketThreads() {
  const overlay = useRef<SVGSVGElement>(null);
  const cord = useId();
  useEffect(() => {
    const svg = overlay.current;
    const spread = svg?.parentElement;
    const eyelet = spread?.querySelector('.hero-thread-eye');
    const tickets = spread?.querySelectorAll<HTMLElement>('.thread-ticket');
    const path = svg?.querySelector('path');
    if (!svg || !spread || !eyelet || !path || tickets?.length !== 2 || !window.ResizeObserver)
      return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const spring = { value: 0, velocity: 0 };
    let geometry = measureCord(svg, eyelet, tickets);
    let target = 0;
    let frame = 0;
    let last = 0;
    const animate = (now: number) => {
      frame = 0;
      stepSpring(spring, target, Math.max(0, now - last) / 1000, 14);
      last = now;
      if (
        reduce.matches ||
        (Math.abs(spring.value - target) < 0.001 && Math.abs(spring.velocity) < 0.01)
      ) {
        spring.value = target;
        spring.velocity = 0;
      } else frame = requestAnimationFrame(animate);
      path.setAttribute('d', geometry(spring.value));
    };
    const update = () => {
      const next = tickets[1].matches(':hover, :focus-visible')
        ? 1
        : tickets[0].matches(':hover, :focus-visible')
          ? -1
          : 0;
      if (target === next) return;
      target = next;
      if (!frame) {
        last = performance.now();
        animate(last);
      }
    };
    const observer = new ResizeObserver(() => {
      if (!svg.clientWidth) return;
      geometry = measureCord(svg, eyelet, tickets);
      path.setAttribute('d', geometry(spring.value));
    });
    observer.observe(spread);
    spread
      .querySelectorAll('.cover-print, .world-cover-title, .world-cover-invitation, .thread-ticket')
      .forEach((element) => observer.observe(element));
    const listeners = new AbortController();
    tickets.forEach((ticket) => {
      for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur'])
        ticket.addEventListener(event, update, { signal: listeners.signal });
    });
    path.setAttribute('d', geometry(0));
    update();
    return () => {
      observer.disconnect();
      listeners.abort();
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <svg ref={overlay} className="cover-ticket-threads" aria-hidden="true" focusable="false">
      <defs>
        <path id={cord} />
      </defs>
      <g className="silk-strand">
        <use href={'#' + cord} className="cord-ink" />
        <use href={'#' + cord} className="cord-color" />
        <use href={'#' + cord} className="cord-sheen" />
      </g>
    </svg>
  );
}
