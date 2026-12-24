/** What a kiln looks like at a given temperature, in degrees Celsius. */

type Rgb = [number, number, number];
type Stop = [celsius: number, colour: string];

export const ROOM = 20;
export const TOP = 1280;

/** The kiln: daylight through the open door, dark once it shuts, then its own light. */
const KILN: Stop[] = [
  [20, "#c9cec4"],
  [100, "#7d7f78"],
  [300, "#2c2523"],
  [573, "#4a130d"],
  [800, "#97200c"],
  [1000, "#d94f10"],
  [1200, "#fb9f2c"],
  [1280, "#ffe19a"],
];

/** The pot: wet clay, dry clay, biscuit, and then the same light as everything around it. */
const POT: Stop[] = [
  [20, "#8b8378"],
  [100, "#aaa193"],
  [300, "#8d7667"],
  [573, "#8a3622"],
  [800, "#c5401b"],
  [1000, "#f07f2f"],
  [1200, "#ffc15c"],
  [1280, "#fff2c9"],
];

export function toRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function at(stops: Stop[], celsius: number): Rgb {
  const first = stops[0]!;
  const last = stops[stops.length - 1]!;
  if (celsius <= first[0]) return toRgb(first[1]);
  if (celsius >= last[0]) return toRgb(last[1]);
  const i = stops.findIndex(([c]) => c > celsius);
  const [c0, from] = stops[i - 1]!;
  const [c1, to] = stops[i]!;
  const t = (celsius - c0) / (c1 - c0);
  const [a, b] = [toRgb(from), toRgb(to)];
  return a.map((v, k) => Math.round(v + (b[k]! - v) * t)) as Rgb;
}

const css = (c: Rgb) => `rgb(${c.join(" ")})`;

export function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

export const kilnRgb = (celsius: number) => at(KILN, celsius);
export const kilnColour = (celsius: number) => css(kilnRgb(celsius));
export const potColour = (celsius: number) => css(at(POT, celsius));

/** Black or white, whichever reads better on the kiln at this heat. */
export function inkRgb(celsius: number): Rgb {
  const wall = kilnRgb(celsius);
  return contrast(BLACK, wall) >= contrast(WHITE, wall) ? BLACK : WHITE;
}
export const inkColour = (celsius: number) => css(inkRgb(celsius));

const ramp = (from: number, to: number, value: number) =>
  Math.min(Math.max((value - from) / (to - from), 0), 1);

/** Stoneware loses roughly a tenth of its size, nearly all of it late in the firing. */
export const potScale = (celsius: number) => 1 - 0.1 * ramp(900, TOP, celsius) - 0.02 * ramp(ROOM, 150, celsius);

/** 0 is powder sitting on the pot, 1 is running glass. */
export const melt = (celsius: number) => ramp(1080, TOP, celsius);

/** The heat at which each cone starts to lean, and the heat at which its tip touches down. */
export const CONES = [
  { number: 8, leans: 1222, down: 1263 },
  { number: 9, leans: 1240, down: 1280 },
  { number: 10, leans: 1262, down: 1305 },
];

export const bend = (cone: (typeof CONES)[number], celsius: number) => ramp(cone.leans, cone.down, celsius);

/** A thin clay pyramid that slumps to its right as `amount` goes from 0 to 1. */
export function conePath(amount: number, height = 96, width = 20): string {
  const angle = amount * 1.7;
  const reach = height * (1 - amount * 0.28);
  const tip = { x: Math.sin(angle) * reach + 5 * (1 - amount), y: -Math.cos(angle) * reach };
  const shoulder = -height * (0.62 - amount * 0.02);
  const n = (v: number) => v.toFixed(1);
  return [
    `M${n(-width / 2)} 0`,
    `Q${n(-width / 4 + amount * 6)} ${n(shoulder - 14 * amount)} ${n(tip.x)} ${n(tip.y)}`,
    `Q${n(width / 4 + amount * 8)} ${n(shoulder + 18 * amount)} ${n(width / 2)} 0Z`,
  ].join("");
}
