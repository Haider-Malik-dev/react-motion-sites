/** Turns a name into a flower: how many petals, what shape, which colours, and where every petal is as it opens. */

import { clamp01, mix, smooth } from "../../shared/story";

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
/** The angle between one petal and the next in a spiral flower. It never lines two petals up. */
export const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Capitals, accents typed in two ways and stray spaces do not change the flower. */
export const tidy = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/** A whole number from a name (FNV-1a, then stirred so that similar names land far apart). */
export function seedOf(name: string): number {
  let h = 0x811c9dc5;
  for (const letter of tidy(name)) {
    h ^= letter.codePointAt(0)!;
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Repeatable random numbers from 0 to 1. */
export function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Palette = {
  word: string;
  tip: string;
  base: string;
  /** The mark at the foot of each petal. */
  mark: string;
  heart: string;
  pollen: string;
  page: string;
  ink: string;
};

export const PALETTES: readonly Palette[] = [
  { word: "poppy red", tip: "#f23a1d", base: "#b60d1c", mark: "#1c0812", heart: "#2a1420", pollen: "#f3c94e", page: "#a9d8d6", ink: "#3a0a12" },
  { word: "violet", tip: "#7446dc", base: "#3a1994", mark: "#ffd23e", heart: "#ffb300", pollen: "#fff0a8", page: "#ffce2e", ink: "#2a1160" },
  { word: "white", tip: "#fffdf4", base: "#dcebbd", mark: "#a9cf6a", heart: "#f4b41a", pollen: "#ffdf6b", page: "#0f6b47", ink: "#ffffff" },
  { word: "coral", tip: "#ff7d5a", base: "#df355c", mark: "#7d1243", heart: "#ffcf5c", pollen: "#fff1b8", page: "#cdb8f2", ink: "#4a0f35" },
  { word: "cornflower blue", tip: "#5ea9f6", base: "#1c50c0", mark: "#0c2268", heart: "#12235c", pollen: "#ffe27a", page: "#ff8f45", ink: "#0c2050" },
  { word: "magenta", tip: "#ea1f86", base: "#8c0a5c", mark: "#3d0430", heart: "#ffd34d", pollen: "#fff3bf", page: "#b5e8c8", ink: "#56063a" },
  { word: "yellow", tip: "#ffd626", base: "#f08c00", mark: "#b23a06", heart: "#6b2408", pollen: "#ffb02e", page: "#2347c5", ink: "#ffffff" },
  { word: "pale pink", tip: "#ffd9e0", base: "#f07fa2", mark: "#c22a5e", heart: "#ffd166", pollen: "#fff4cc", page: "#a01030", ink: "#ffffff" },
  { word: "burgundy", tip: "#9c143c", base: "#4c0620", mark: "#210210", heart: "#f2b33d", pollen: "#ffe08a", page: "#ffb3c4", ink: "#45061e" },
  { word: "apricot", tip: "#ffc592", base: "#f2745a", mark: "#a82a3c", heart: "#7a1c36", pollen: "#ffd977", page: "#0b5a63", ink: "#ffffff" },
  { word: "orange", tip: "#ff8f24", base: "#d4430a", mark: "#6b1405", heart: "#3a1208", pollen: "#ffcf3f", page: "#9fd0f7", ink: "#4a1a05" },
  { word: "lilac", tip: "#cdbbff", base: "#7a5be0", mark: "#ffe14d", heart: "#ffc61a", pollen: "#fff3a6", page: "#d4e157", ink: "#2b1a66" },
  { word: "pink and white", tip: "#ff4f86", base: "#fff2ea", mark: "#ffd84a", heart: "#ffc933", pollen: "#fff2b3", page: "#17255a", ink: "#ffffff" },
  { word: "dark plum", tip: "#5a1450", base: "#240724", mark: "#0f0210", heart: "#ffbe3b", pollen: "#ffe6a0", page: "#ffa05f", ink: "#2c0726" },
];

type Range = readonly [number, number];

type Habit = {
  shape: string;
  /** Petals in each ring, or a total for a spiral. */
  count: readonly number[];
  rings?: Range;
  spiral?: boolean;
  /** Widest point as a share of the length, from the foot (0) to the tip (1). */
  belly: Range;
  width: Range;
  /** 0 is round, 1 comes to a point, and below 0 has a notch. */
  point: Range;
  /** Degrees from upright, for the outside petals and the inside ones, once open. */
  outer: Range;
  inner: Range;
  /** Extra bend from foot to tip, in degrees. */
  curl: Range;
  cup: Range;
  ruffle: Range;
  waves: Range;
  /** Length of the innermost petals compared with the outer ones. */
  shrink: Range;
  heart: "disc" | "stamens" | "tuft" | "long";
  /** Radius of the middle. */
  eye: Range;
  mark: Range;
  veins: Range;
};

const HABITS: readonly Habit[] = [
  {
    shape: "spoon-shaped", count: [55, 68, 89, 102], spiral: true, belly: [0.58, 0.7], width: [0.2, 0.27], point: [0.25, 0.7], outer: [88, 104],
    inner: [6, 14], curl: [-34, -8], cup: [1.0, 1.7], ruffle: [0, 0.02], waves: [2, 3], shrink: [0.24, 0.34], heart: "tuft", eye: [0.05, 0.07], mark: [0, 0], veins: [0.1, 0.35],
  },
  {
    shape: "crumpled", count: [4, 5, 6], rings: [2, 2], belly: [0.7, 0.8], width: [0.86, 1.06], point: [-0.12, 0.02], outer: [58, 74],
    inner: [44, 56], curl: [-6, 26], cup: [0.6, 1.0], ruffle: [0.07, 0.12], waves: [5, 9], shrink: [0.86, 0.94], heart: "stamens", eye: [0.17, 0.22], mark: [0.22, 0.34], veins: [0.4, 0.8],
  },
  {
    shape: "narrow", count: [13, 21, 34], rings: [1, 3], belly: [0.5, 0.68], width: [0.13, 0.2], point: [0.0, 0.6], outer: [78, 96],
    inner: [62, 78], curl: [-4, 26], cup: [0.4, 0.9], ruffle: [0, 0.02], waves: [2, 3], shrink: [0.7, 0.88], heart: "disc", eye: [0.26, 0.36], mark: [0, 0.3], veins: [0.3, 0.6],
  },
  {
    shape: "ruffled", count: [34, 42, 55], spiral: true, belly: [0.72, 0.82], width: [0.5, 0.64], point: [-0.1, 0.05], outer: [80, 98],
    inner: [4, 10], curl: [-52, -26], cup: [1.1, 1.5], ruffle: [0.05, 0.09], waves: [4, 7], shrink: [0.36, 0.48], heart: "tuft", eye: [0.06, 0.09], mark: [0, 0], veins: [0.1, 0.3],
  },
  {
    shape: "pointed", count: [3], rings: [2, 2], belly: [0.42, 0.52], width: [0.38, 0.5], point: [0.85, 1.05], outer: [44, 56],
    inner: [40, 50], curl: [58, 96], cup: [0.5, 0.9], ruffle: [0.02, 0.05], waves: [3, 5], shrink: [0.96, 1.04], heart: "long", eye: [0.06, 0.08], mark: [0.3, 0.55], veins: [0.5, 0.9],
  },
  {
    shape: "notched", count: [5, 8], rings: [1, 2], belly: [0.72, 0.84], width: [0.52, 0.7], point: [-0.34, -0.18], outer: [72, 86],
    inner: [58, 68], curl: [4, 22], cup: [0.35, 0.7], ruffle: [0.015, 0.045], waves: [3, 5], shrink: [0.74, 0.88], heart: "stamens", eye: [0.13, 0.17], mark: [0.14, 0.34], veins: [0.5, 1.0],
  },
  {
    shape: "long", count: [21, 34], rings: [2, 3], belly: [0.4, 0.55], width: [0.18, 0.26], point: [0.8, 1.1], outer: [82, 96],
    inner: [28, 42], curl: [-46, -14], cup: [0.9, 1.4], ruffle: [0, 0.015], waves: [2, 3], shrink: [0.6, 0.72], heart: "stamens", eye: [0.12, 0.16], mark: [0, 0.2], veins: [0.2, 0.5],
  },
];

export type Petal = {
  /** Direction round the flower. */
  round: number;
  /** 0 for the outermost petal, 1 for the innermost. */
  depth: number;
  length: number;
  width: number;
  /** Degrees from upright once open. */
  lean: number;
  curl: number;
  phase: number;
};

export type Flower = {
  name: string;
  seed: number;
  shape: string;
  palette: Palette;
  petals: Petal[];
  belly: number;
  point: number;
  cup: number;
  ruffle: number;
  waves: number;
  heart: Habit["heart"];
  eye: number;
  mark: number;
  veins: number;
};

export function flowerFor(name: string): Flower {
  const seed = seedOf(name);
  const roll = dice(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)]!;
  const within = ([a, b]: Range) => mix(a, b, roll());

  const habit = pick(HABITS);
  const palette = pick(PALETTES);
  const count = pick(habit.count);
  const rings = habit.rings ? Math.round(within(habit.rings)) : 1;
  const total = habit.spiral ? count : count * rings;
  const width = within(habit.width);
  const outer = within(habit.outer);
  const inner = within(habit.inner);
  const shrink = within(habit.shrink);
  const curl = within(habit.curl);

  const petals = Array.from({ length: total }, (_, i): Petal => {
    const ring = habit.spiral ? 0 : Math.floor(i / count);
    const depth = habit.spiral ? i / (total - 1) : rings === 1 ? 0 : ring / (rings - 1);
    const round = habit.spiral ? i * GOLDEN : ((i % count) + ring * 0.5) * (TAU / count);
    const wobble = habit.spiral ? 0.05 : 0.035;
    // In a spiral flower the outer half opens wide and the middle stays shut for longer.
    const ease = habit.spiral ? depth ** 1.25 : depth;
    return {
      round: round + (roll() - 0.5) * wobble,
      depth,
      length: mix(1, shrink, ease) * (1 + (roll() - 0.5) * 0.07),
      width: width * mix(1, habit.spiral ? 0.8 : 1, ease),
      lean: mix(outer, inner, ease) + (roll() - 0.5) * 5,
      curl: curl * mix(1, habit.spiral ? 0.7 : 1, depth) + (roll() - 0.5) * 6,
      phase: roll() * TAU,
    };
  });

  return {
    name,
    seed,
    shape: habit.shape,
    palette,
    petals,
    belly: within(habit.belly),
    point: within(habit.point),
    cup: within(habit.cup),
    ruffle: within(habit.ruffle),
    waves: Math.round(within(habit.waves)),
    heart: habit.heart,
    eye: within(habit.eye),
    mark: within(habit.mark),
    veins: within(habit.veins),
  };
}

export const describe = ({ petals, shape, palette }: Flower) => `${petals.length} ${shape} petals, ${palette.word}`;

/** How far each petal has opened when the whole flower is at `open`. The outside goes first. */
export const openness = (depth: number, open: number) => smooth(0, 1, clamp01(open * 1.55 - depth * 0.55));

/** Half the width of a petal at `v` along it, as a share of its widest point. */
export function outline(v: number, belly: number, point: number): number {
  const rising = Math.sin((Math.PI / 2) * clamp01(v / belly)) ** 0.85;
  const fall = clamp01((v - belly) / (1 - belly));
  const round = Math.sqrt(Math.max(0, 1 - fall ** 2.4));
  const sharp = (1 - fall) ** 1.15 * (1 + 0.55 * fall);
  const narrow = mix(round, sharp, clamp01(point));
  return v < belly ? mix(0.16, 1, rising) : narrow;
}

/** Everything about one row across a petal that does not change along the row. */
const row = { lean: 0, bend: 0, length: 0, s: 0, notch: 0, half: 0, wrap: 1, foot: 0, sink: 0, c: 1, n: 0, v: 0, wavy: 0 };

/** Gets ready for `placeOnRow`: `v` runs along the petal from foot to tip, and `open` from shut (0) to open (1). */
export function startRow(f: Flower, p: Petal, v: number, open: number) {
  const o = openness(p.depth, open);
  // Shut, every petal stands up and wraps inwards. Its foot also moves out as the middle swells.
  row.lean = mix(-3 + 9 * (1 - p.depth), p.lean, o) * RAD;
  row.bend = mix(-14, p.curl, o) * RAD;
  row.length = p.length * mix(0.62, 1, o);
  // A notch pulls the middle of the tip back.
  row.notch = f.point < 0 ? -f.point * smooth(0.55, 1, v) : 0;
  row.half = p.width * outline(v, f.belly, f.point) * mix(0.62, 1, o);
  row.wrap = mix(1.5, f.cup * mix(1, 0.62, v), o);
  row.foot = f.eye * mix(0.92, 0.35, p.depth) * mix(0.55, 1, o);
  row.sink = -0.12 * (1 - p.depth);
  row.c = Math.cos(p.round);
  row.n = Math.sin(p.round);
  row.v = v;
  row.wavy = f.ruffle * o;
}

/** Where a spot on the row is. `u` runs across the petal from -1 to 1. */
export function placeOnRow(f: Flower, p: Petal, u: number, out: Float32Array | number[], at = 0) {
  const { lean, bend, half, wrap, v } = row;
  const s = v * (1 - row.notch * (1 - Math.min(1, Math.abs(u) * 1.25) ** 1.5));
  // The petal bends into an arc: distance out and up after `s` of its length.
  const angle = lean + bend * s;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const flat = Math.abs(bend) < 1e-3;
  const r = flat ? Math.sin(lean) * s : (Math.cos(lean) - cos) / bend;
  const y = flat ? Math.cos(lean) * s : (sin - Math.sin(lean)) / bend;
  const across = (Math.sin(u * wrap) / wrap) * half;
  const wave = row.wavy && row.wavy * (u * u * v * v * Math.sin(v * f.waves * 2.6 + p.phase + u * 2.2) + 0.35 * v ** 3 * Math.sin(u * f.waves + p.phase));
  // One edge of each petal tucks under its neighbour.
  const lift = ((1 - Math.cos(u * wrap)) / wrap) * half + wave + u * half * 0.09;
  const reach = row.foot + r * row.length - cos * lift;
  out[at] = reach * row.c - across * row.n;
  out[at + 1] = row.sink + y * row.length + sin * lift;
  out[at + 2] = reach * row.n + across * row.c;
}

/** Where one spot on a petal is. The flower faces up the y axis and its longest petal is about 1 long. */
export function petalPoint(f: Flower, p: Petal, u: number, v: number, open: number, out: Float32Array | number[], at = 0) {
  startRow(f, p, v, open);
  placeOnRow(f, p, u, out, at);
}

/** Two leaves for the stem, made the same way as petals. */
export function leavesFor(f: Flower): Flower {
  const roll = dice(f.seed ^ 0x2c1b3c6d);
  const start = roll() * TAU;
  const petals = [0, 1].map((i): Petal => ({
    round: start + i * (Math.PI + (roll() - 0.5) * 0.9),
    depth: 0,
    length: 1.15 + roll() * 0.35,
    width: 0.2 + roll() * 0.09,
    lean: 34 + roll() * 16,
    curl: 48 + roll() * 26,
    phase: roll() * TAU,
  }));
  const green = { ...f.palette, tip: "#5fb045", base: "#2c7a35", mark: "#2c7a35" };
  return { ...f, petals, palette: green, belly: 0.42, point: 0.95, cup: 0.9, ruffle: 0.03, waves: 3, eye: 0.03, mark: 0, veins: 0.7 };
}

/** The furthest any petal reaches from the middle once the flower is open. */
export function reachOf(f: Flower): number {
  const spot = [0, 0, 0];
  let most = 0;
  for (const petal of f.petals) {
    for (const v of [0.6, 0.8, 0.9, 1]) {
      for (const u of [-1, 0, 1]) {
        petalPoint(f, petal, u, v, 1, spot);
        most = Math.max(most, Math.hypot(spot[0]!, spot[1]! * 0.8, spot[2]!));
      }
    }
  }
  return most;
}

export type Seedhead = { x: number; y: number; z: number; size: number; stalk: number; pollen: boolean };

/** The middle: a dome of tiny florets, or stamens with pollen on their ends. */
export function heartOf(f: Flower): Seedhead[] {
  const roll = dice(f.seed ^ 0x5bd1e995);
  const dome = (count: number, r: number, rise: number, size: number, pollen: (t: number) => boolean) =>
    Array.from({ length: count }, (_, i): Seedhead => {
      const t = Math.sqrt((i + 0.5) / count);
      const a = i * GOLDEN;
      return { x: Math.cos(a) * r * t, y: rise * (1 - t * t), z: Math.sin(a) * r * t, size: size * mix(0.75, 1.1, t), stalk: 0, pollen: pollen(t) };
    });
  if (f.heart === "disc") return dome(230, f.eye * 1.04, f.eye * 0.42, f.eye * 0.078, (t) => t > 0.72);
  if (f.heart === "tuft") return dome(40, f.eye, f.eye * 0.9, f.eye * 0.2, () => true);
  if (f.heart === "long") {
    return Array.from({ length: 7 }, (_, i): Seedhead => {
      const a = (i / 6) * TAU;
      return i === 6
        ? { x: 0, y: 0.78, z: 0, size: 0.03, stalk: 0.78, pollen: false }
        : { x: Math.cos(a) * 0.2, y: 0.6 + roll() * 0.05, z: Math.sin(a) * 0.2, size: 0.036, stalk: 0.62, pollen: true };
    });
  }
  const threads = Array.from({ length: 84 }, (): Seedhead => {
    const a = roll() * TAU;
    const r = f.eye * mix(0.75, 1.7, roll());
    return { x: Math.cos(a) * r, y: 0.13 + roll() * 0.12, z: Math.sin(a) * r, size: 0.0165, stalk: 0.2, pollen: true };
  });
  return [...dome(64, f.eye * 0.95, f.eye * 0.62, f.eye * 0.17, () => false), ...threads];
}

/** Room for every name in one bunch. */
export const MOST = 12;

/** Where each flower in a bunch sits: spread evenly over a dome, the first in the middle. */
export function bunch(count: number): { x: number; y: number; z: number }[] {
  if (count === 1) return [{ x: 0, y: 1, z: 0 }];
  const wide = Math.min(1.16, 0.5 + count * 0.07);
  return Array.from({ length: count }, (_, i) => {
    const tilt = wide * Math.sqrt((i + 0.35) / count);
    const a = i * GOLDEN + 0.6;
    return { x: Math.sin(tilt) * Math.cos(a), y: Math.cos(tilt), z: Math.sin(tilt) * Math.sin(a) };
  });
}

/** Distance from the middle of the bunch to each flower, so that neighbours just touch. */
export const spread = (count: number) => (count === 1 ? 0 : 0.82 * Math.sqrt(count) + 0.5);

const LONGEST = 24;

/** The names live after the # in the address, which browsers never send to a server. */
export const toHash = (names: readonly string[]) => names.map((name) => encodeURIComponent(name.trim())).join(",");

export function fromHash(hash: string): string[] {
  const names = hash.replace(/^#/, "").split(",").map((part) => {
    try {
      return decodeURIComponent(part).replace(/[\p{C}]/gu, "").trim().slice(0, LONGEST);
    } catch {
      return "";
    }
  });
  return names.filter(Boolean).slice(0, MOST);
}

export { LONGEST };
