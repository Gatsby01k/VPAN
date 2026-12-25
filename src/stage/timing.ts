import { between, clamp, easeInOut, mix, ramp } from './math.ts';

/* When things happen as the page moves. The projector moves the text by these numbers and the stage
   moves the picture by the same ones, so the two never disagree. */

/** The cover, which stood `rest` high until a long receipt made its paper longer at the foot; the
    reader was `from` into it then. The drawing keeps its place on the page, and as the reader goes on
    it waits in the window for the new foot, so the wheel leaves under the paper and not across the
    words on it. */
export function coverAt({ top, height }: { top: number; height: number }, rest = height, from = 0) {
  return {
    /** How far the drawing has stayed behind the page. */
    late: clamp(-top - from, 0, height - rest),
    /** How far the cover is gone: 1 when its foot leaves the window. */
    leaving: clamp(1 - (top + height) / rest),
  };
}

/** The dial: how far the reader has turned it, resting on every market for a while. */
export const marketsOnDial = 15;
export function dialAt(progress: number) {
  const value = clamp(progress) * (marketsOnDial - 1) * 1.0001;
  const whole = Math.min(marketsOnDial - 2, Math.floor(value));
  return whole + easeInOut(between(0.22, 0.78, value - whole));
}

/** The fall takes this many windows of scrolling; film.css keeps the same room for it. */
export const dive = 0.9;

/** The walk along the strip slows to a stand where the two hands meet: `rest` is that place as a
    share of the way. */
export function walkAt(progress: number, rest: number) {
  const slow = 0.11;
  const middle = rest * (1 - 2 * slow) + slow;
  const u = clamp(progress) - middle;
  return clamp((u - slow * Math.tanh(u / slow) + middle - slow) / (1 - 2 * slow));
}

/** The passage: the reader falls through the eye of the wheel, along the wound cord and out through
    an eyelet onto the paper. `progress` runs while the section is pinned. */
export function passageAt(progress: number, width: number, height: number) {
  const d = clamp(progress);
  const reach = Math.hypot(width, height) / 2;
  const focal = height * 0.9;
  // The eye opens until it is wider than the window.
  const open = ramp(0, 0.36, d);
  const eye = mix(Math.log(0.55 * height * 0.03), Math.log(reach * 1.25), open);
  // The light at the end grows as if we were walking towards it.
  const near = between(0.3, 0.86, d);
  const first = 9;
  const hole = d < 0.3 ? 0 : first * Math.exp(Math.log((reach * 1.12) / first) * near ** 1.35);
  return {
    /** The radius of the wheel's eye on the screen. */
    eye: Math.exp(eye),
    /** Nothing but the tunnel is left to see. */
    inside: open >= 1,
    /** The radius of the way out on the screen, and how far away it is. */
    hole,
    depth: focal / Math.max(first, hole),
    focal,
    /** The reader stands on the paper. */
    out: near >= 1,
  };
}
