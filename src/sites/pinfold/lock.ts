/** A padlock with six pins, worked out from its measurements. Lengths are in centimetres. */

export const PINS = 6;
export const DEPTHS = 7;
/** How much deeper each cut is than the one before. */
export const STEP = 0.05;
export const SPACING = 0.4;
/** Neighbouring cuts may differ by this many depths. Any more and the slope of one would eat into the other. */
export const LARGEST_JUMP = 5;

/**
 * The key lies along x. It goes in towards -x, and x = 0 is the face of the lock. y is up, and y = 0 is the
 * middle of the part that turns. Cuts are counted from the tip, so they read from left to right.
 */
export const HOLES = Array.from({ length: PINS }, (_, i) => -2.55 + i * SPACING);
/** The top of the part that turns. Whatever crosses this line stops it. */
export const GAP = 0.635;
const TOP = 0.32;
export const BOTTOM = -0.5;
export const TIP = -3.1;
/** Where a pin comes to rest when there is no key. */
export const REST = -0.08;
export const RADIUS = 0.145;
export const DRIVER = 0.5;
export const CEILING = 1.75;
const FLAT = 0.07;

export type Cuts = readonly number[];

const root = (depth: number) => TOP - depth * STEP;
/** Every coloured pin is as long as the cut that suits it is deep, so that both end at the gap. */
export const pinLength = (depth: number) => GAP - root(depth);

/** Height of the top edge of a key at a place along it. */
export function keyTop(cuts: Cuts, x: number): number {
  let y = Math.min(TOP, -0.25 + (x - TIP) * 1.3);
  for (let i = 0; i < PINS; i++) y = Math.min(y, root(cuts[i]!) + Math.max(0, Math.abs(x - HOLES[i]!) - FLAT));
  return y;
}

/** The point of a pin: a small flat with a cone round it. */
export const pointAt = (u: number) => Math.max(0, Math.abs(u) - 0.05) * 0.9;

/** How high a key that is still `out` centimetres short of home lifts the pin in one hole. */
export function lift(cuts: Cuts, hole: number, out: number): number {
  const x = HOLES[hole]! - out;
  let y = REST;
  for (let k = -12; k <= 12; k++) {
    const u = (k / 12) * RADIUS;
    if (x + u >= TIP) y = Math.max(y, keyTop(cuts, x + u) - pointAt(u));
  }
  return y;
}

/** How far the top of each coloured pin is above the gap, or below it if negative. */
export const errors = (lock: Cuts, key: Cuts, out = 0) =>
  lock.map((depth, i) => lift(key, i, out) + pinLength(depth) - GAP);

const NEAR = STEP / 4;
export const turns = (lock: Cuts, key: Cuts, out = 0) => errors(lock, key, out).every((e) => Math.abs(e) < NEAR);

// ---- The shackle

/** Two balls lock the shackle. The cam holds them in its notches until its hollows come round. */
export const BALL = 0.3;
export const CAM = 0.62;
export const LEG = { at: 1.45, r: 0.35 };
/** Distance of each ball from the middle, locked and open. */
export const HELD = CAM + BALL;
export const FREE = 0.78;
export const HOLLOW = 0.31;

/** The edge of the cam, seen from the end, at an angle from one of its two hollows. */
export function camEdge(angle: number): number {
  const a = Math.abs(((((angle + Math.PI / 2) % Math.PI) + Math.PI) % Math.PI) - Math.PI / 2);
  const inside = HOLLOW ** 2 - (FREE * Math.sin(a)) ** 2;
  return inside > 0 ? Math.min(CAM, FREE * Math.cos(a) - Math.sqrt(inside)) : CAM;
}

// ---- Keys

export const allowed = (cuts: Cuts) =>
  cuts.length === PINS &&
  cuts.every((d, i) => Number.isInteger(d) && d >= 0 && d < DEPTHS && (i === 0 || Math.abs(d - cuts[i - 1]!) <= LARGEST_JUMP));

/** ways[n][d]: how many ways to go on for n more cuts after a cut of depth d. */
const WAYS: number[][] = [Array<number>(DEPTHS).fill(1)];
for (let n = 1; n < PINS; n++) {
  WAYS.push(
    Array.from({ length: DEPTHS }, (_, d) =>
      WAYS[n - 1]!.reduce((sum, ways, e) => sum + (Math.abs(d - e) <= LARGEST_JUMP ? ways : 0), 0),
    ),
  );
}
/** How many different keys can be cut. */
export const KEYS = WAYS[PINS - 1]!.reduce((a, b) => a + b, 0);

/** Key number `index`, if they were all hung in order. */
export function keyNumber(index: number): number[] {
  const cuts: number[] = [];
  let left = index;
  for (let i = 0; i < PINS; i++) {
    for (let d = 0; d < DEPTHS; d++) {
      if (i && Math.abs(d - cuts[i - 1]!) > LARGEST_JUMP) continue;
      const ways = WAYS[PINS - 1 - i]![d]!;
      if (left < ways) {
        cuts.push(d);
        break;
      }
      left -= ways;
    }
  }
  return cuts;
}

/** Where a key hangs in that order. The first one is 0. */
export function keyIndex(cuts: Cuts): number {
  let index = 0;
  for (let i = 0; i < PINS; i++) {
    for (let d = 0; d < cuts[i]!; d++) {
      if (!i || Math.abs(d - cuts[i - 1]!) <= LARGEST_JUMP) index += WAYS[PINS - 1 - i]![d]!;
    }
  }
  return index;
}

/** A lock worth opening: its pins have at least four different lengths. */
export function newLock(roll: () => number): number[] {
  for (;;) {
    const cuts = keyNumber(Math.floor(roll() * KEYS));
    if (new Set(cuts).size >= 4) return cuts;
  }
}

/** The lock in the story, and its key. */
export const FIRST_LOCK: Cuts = [2, 5, 3, 0, 4, 1];
export const BLANK: Cuts = [0, 0, 0, 0, 0, 0];

export type Setting = { lock: Cuts; key: Cuts };

const list = (places: number[]) =>
  places.length === 1 ? `Pin ${places[0]}` : `Pins ${places.slice(0, -1).join(", ")} and ${places.at(-1)}`;

/** How many pins end at the gap. */
export const ready = ({ lock, key }: Setting) => errors(lock, key).filter((e) => Math.abs(e) < NEAR).length;

/** What is in the way, and what to do about it. */
export function advice({ lock, key }: Setting): string {
  const wrong = errors(lock, key).map((e, i) => ({ e, n: i + 1 })).filter(({ e }) => Math.abs(e) >= NEAR);
  if (!wrong.length) return "Every coloured pin ends at the gap. Try the key.";
  const high = wrong.filter(({ e }) => e > 0).map(({ n }) => n);
  const low = wrong.filter(({ e }) => e < 0).map(({ n }) => n);
  const parts: string[] = [];
  if (high.length) parts.push(`${list(high)} ${high.length === 1 ? "sticks" : "stick"} out above the gap. Cut deeper there.`);
  if (low.length) parts.push(`${list(low)} ${low.length === 1 ? "is" : "are"} below ${high.length ? "it" : "the gap"}. Cut less there.`);
  return parts.join(" ");
}

/** Sets one cut, and moves its neighbours along if the step between them would be too big. */
export function recut(key: Cuts, place: number, depth: number): number[] {
  const next = [...key];
  next[place] = Math.min(DEPTHS - 1, Math.max(0, Math.round(depth)));
  for (let i = place + 1; i < PINS; i++) next[i] = Math.min(next[i - 1]! + LARGEST_JUMP, Math.max(next[i - 1]! - LARGEST_JUMP, next[i]!));
  for (let i = place - 1; i >= 0; i--) next[i] = Math.min(next[i + 1]! + LARGEST_JUMP, Math.max(next[i + 1]! - LARGEST_JUMP, next[i]!));
  return next;
}

export function fromSearch(search: string): Setting {
  const query = new URLSearchParams(search);
  const read = (name: string, other: Cuts) => {
    const cuts = [...(query.get(name) ?? "")].map(Number);
    return allowed(cuts) ? cuts : other;
  };
  return { lock: read("lock", FIRST_LOCK), key: read("key", BLANK) };
}

export const toSearch = ({ lock, key }: Setting) => `?lock=${lock.join("")}&key=${key.join("")}`;
