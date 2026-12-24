/** A weight on a string. The string pulls when it is tight and does nothing when it is slack. */

export type Hung = {
  /** Where the string is tied. */
  ax: number;
  ay: number;
  length: number;
  x: number;
  y: number;
  /** Where the weight was one step ago, which is all the velocity it needs. */
  px: number;
  py: number;
  angle: number;
  spin: number;
  held: { x: number; y: number } | null;
};

export const STEP = 1 / 120;
const GRAVITY = 2400;
const AIR = 0.9955;
/** How far a hand can stretch the string past its length. */
const GIVE = 1.22;

export function hang(ax: number, ay: number, length: number): Hung {
  return { ax, ay, length, x: ax, y: ay + length, px: ax, py: ay + length, angle: 0, spin: 0, held: null };
}

export const reach = (h: Hung) => Math.hypot(h.x - h.ax, h.y - h.ay);

/** Advance one fixed step. */
export function step(h: Hung): void {
  const vx = (h.x - h.px) * AIR;
  const vy = (h.y - h.py) * AIR;
  h.px = h.x;
  h.py = h.y;

  if (h.held) {
    const dx = h.held.x - h.ax;
    const dy = h.held.y - h.ay;
    const k = Math.min(1, (h.length * GIVE) / (Math.hypot(dx, dy) || 1));
    h.x += (h.ax + dx * k - h.x) * 0.35;
    h.y += (h.ay + dy * k - h.y) * 0.35;
  } else {
    h.x += vx;
    h.y += vy + GRAVITY * STEP * STEP;
    const d = reach(h);
    if (d > h.length) {
      const pull = ((d - h.length) / d) * 0.3;
      h.x -= (h.x - h.ax) * pull;
      h.y -= (h.y - h.ay) * pull;
    }
  }

  // A tight string turns the letter to face it. A slack one lets it hang as it likes.
  const tight = reach(h) > h.length * 0.97;
  const target = tight ? (-Math.atan2(h.x - h.ax, Math.max(h.y - h.ay, 1)) * 180) / Math.PI : 0;
  h.spin += (target - h.angle) * (tight ? 0.02 : 0.004);
  h.spin *= 0.965;
  h.angle += h.spin;
}

/** Give it a shove, in pixels per second. */
export function shove(h: Hung, vx: number, vy: number): void {
  h.px -= vx * STEP;
  h.py -= vy * STEP;
}

export function isStill(h: Hung): boolean {
  return (
    !h.held &&
    Math.hypot(h.x - h.px, h.y - h.py) < 0.012 &&
    Math.abs(h.x - h.ax) < 0.6 &&
    Math.abs(h.angle) < 0.15 &&
    Math.abs(h.spin) < 0.01
  );
}

/**
 * The string as a curve that sags by however much slack there is. It is tied `up` above the middle of
 * the letter and `along` to the side, because an L has nothing to tie a knot to in the middle.
 */
export function stringPath(h: Hung, up: number, along = 0): string {
  const turn = (h.angle * Math.PI) / 180;
  const x = h.x + Math.sin(turn) * up + Math.cos(turn) * along;
  const y = h.y - Math.cos(turn) * up + Math.sin(turn) * along;
  const top = h.ax + along;
  const slack = Math.max(0, h.length - reach(h));
  const midX = (top + x) / 2 + slack * 0.55;
  const midY = (h.ay + y) / 2 + slack * 0.5;
  return `M${top.toFixed(1)} ${h.ay.toFixed(1)}Q${midX.toFixed(1)} ${midY.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
}
