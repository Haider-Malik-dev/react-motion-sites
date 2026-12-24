/** The colours of the sky from an hour before sunset until dark, and what the clock would say. */

import { clamp01, mix, smooth } from "../../shared/story";

/** Minutes from sunset that the slider covers. */
export const EARLIEST = -60;
export const LATEST = 60;
/** When starlings stop flying and go down into the reeds. */
export const BEDTIME = 24;

/** The sun drops about one degree every six and a half minutes at this latitude. */
export const height = (minutes: number) => -minutes / 6.5;

type Colour = readonly [r: number, g: number, b: number];

const hex = (value: string): Colour => {
  const n = Number.parseInt(value.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export type Sky = {
  /** From straight up down to the horizon. */
  high: Colour;
  upper: Colour;
  middle: Colour;
  low: Colour;
  edge: Colour;
  cloud: Colour;
  sun: Colour;
  /** Far hills, birds and the bank in front. */
  hills: Colour;
  bird: Colour;
  bank: Colour;
  stars: number;
};

const at = (minutes: number, colours: string[], stars: number): [number, Sky] => {
  const [high, upper, middle, low, edge, cloud, sun, hills, bird, bank] = colours.map(hex) as unknown as Colour[];
  return [minutes, { high: high!, upper: upper!, middle: middle!, low: low!, edge: edge!, cloud: cloud!, sun: sun!, hills: hills!, bird: bird!, bank: bank!, stars }];
};

const TIMES: [number, Sky][] = [
  at(-60, ["#1f5f95", "#4a8dba", "#93bfd0", "#dfe0c4", "#f7dfa4", "#fff3d8", "#fffbe6", "#6d8a94", "#1b2a3a", "#1a2a24"], 0),
  at(-22, ["#1e4d86", "#5480ab", "#b9b3ac", "#f0bd80", "#fbb655", "#ffd9a2", "#fff0b5", "#6c6f7f", "#1d2234", "#1c241f"], 0),
  at(-3, ["#1e3b74", "#5a6499", "#c0869a", "#f58a62", "#ff8a34", "#ff9c74", "#ffd873", "#5b4a68", "#1b1a30", "#19191f"], 0),
  at(12, ["#162a5c", "#3f4583", "#8f5b8c", "#e0697a", "#fd8a52", "#e2607a", "#ff9a55", "#40335a", "#151329", "#131320"], 0.12),
  at(28, ["#0f1c42", "#243166", "#4f4278", "#94537a", "#d17261", "#6d4274", "#e07a55", "#251f41", "#0d0c1f", "#0d0d19"], 0.5),
  at(60, ["#070e24", "#0d1838", "#16234a", "#22305a", "#364069", "#141d3e", "#364069", "#0b1128", "#05070f", "#07080f"], 1),
];

const blend = (a: Colour, b: Colour, t: number): Colour => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

export function skyAt(minutes: number): Sky {
  let i = 0;
  while (i < TIMES.length - 2 && minutes > TIMES[i + 1]![0]) i++;
  const [from, a] = TIMES[i]!;
  const [to, b] = TIMES[i + 1]!;
  const t = clamp01((minutes - from) / (to - from));
  const mixed = Object.fromEntries(
    (Object.keys(a) as (keyof Sky)[]).map((key) => [key, key === "stars" ? mix(a.stars, b.stars, t) : blend(a[key] as Colour, b[key] as Colour, t)]),
  );
  return mixed as unknown as Sky;
}

export const css = ([r, g, b]: Colour) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;

export function clock(minutes: number): string {
  const m = Math.round(minutes);
  if (m === 0) return "Sunset";
  const size = Math.abs(m);
  return `${size} ${size === 1 ? "minute" : "minutes"} ${m < 0 ? "before" : "after"} sunset`;
}

/** How loud the flock is: a hush while it flies, a din as it settles, then quiet. */
export function chatter(settling: number, asleep: number): number {
  return mix(0.16, 1, settling) * (1 - smooth(0.72, 1, asleep) * 0.96);
}
