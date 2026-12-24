import type { Comb } from "./ink";

export type Ink = { name: string; colour: string };

export const INKS: Ink[] = [
  { name: "Vermilion", colour: "#d5331f" },
  { name: "Prussian blue", colour: "#17386b" },
  { name: "Ochre", colour: "#f0a92b" },
  { name: "Bottle green", colour: "#176050" },
  { name: "Rose", colour: "#ef8fa0" },
  { name: "Sky", colour: "#7fc0d6" },
  { name: "Lamp black", colour: "#1b171c" },
  { name: "Chalk", colour: "#fbf4e4" },
];

export const BATH = "#d9e0d2";

const ink = (...names: string[]) => names.map((name) => INKS.find((i) => i.name === name)!.colour);

/** Sets of inks that sit well together. A pattern picks a new one each time. */
export const SETS = [
  ink("Prussian blue", "Vermilion", "Ochre", "Chalk"),
  ink("Bottle green", "Rose", "Chalk", "Vermilion"),
  ink("Lamp black", "Sky", "Chalk", "Vermilion", "Ochre"),
  ink("Prussian blue", "Sky", "Rose", "Chalk", "Ochre"),
  ink("Bottle green", "Ochre", "Lamp black", "Chalk", "Sky"),
];

/** Under the title everything is dark, so that the letters stand out. */
export const DARK = ["#17386b", "#c22c1b", "#0f2140", "#176050", "#d9701f"];

export type DropAt = { x: number; y: number; r: number; colour: string; after: number };
export type Step = { drops: DropAt[] } | { comb: Comb; seconds: number };

export type Pattern = "Stones" | "Gel-git" | "Nonpareil" | "Bouquet";
export const PATTERNS: Pattern[] = ["Stones", "Gel-git", "Nonpareil", "Bouquet"];

/** Spreads drops over the tray so that they fill it evenly without lining up. */
export function rain(width: number, height: number, colours: string[], random: () => number, ground?: string): DropAt[] {
  const drops: DropAt[] = [];
  // One great drop first, if the whole tray should start in a single colour.
  if (ground) drops.push({ x: width / 2, y: height / 2, r: Math.hypot(width, height) * 0.62, colour: ground, after: 0 });
  const spots = 30;
  const each = Math.sqrt((width * height) / spots);
  const turn = random();
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < spots; i++) {
      // Steps of these two numbers visit every part of the tray before coming back to any.
      const n = i + round * 7 + turn * 50;
      drops.push({
        x: (((n * 0.7548776662) % 1) * 1.1 - 0.05) * width,
        y: (((n * 0.5698402910) % 1) * 1.1 - 0.05) * height,
        r: each * (0.36 + random() * 0.34) * [1.15, 0.9, 0.62][round]!,
        colour: colours[(i + round * 2 + (random() < 0.3 ? 1 : 0)) % colours.length]!,
        after: drops.length * 0.024,
      });
    }
  }
  return drops;
}

/** Everything done to the tray for one pattern, in order. Each builds on the one before, as it does by hand. */
export function recipe(pattern: Pattern, width: number, height: number, colours: string[], random: () => number, ground?: string): Step[] {
  const size = Math.min(1, Math.max(0.62, Math.sqrt(width * height) / 1000));
  const steps: Step[] = [{ drops: rain(width, height, colours, random, ground) }];
  if (pattern === "Stones") return steps;
  const gap = 92 * size;
  const rake = (way: Comb["way"], start: number): Step => ({ comb: { way, gap, start, pull: 250 * size, fade: gap * 0.24 }, seconds: 1 });
  steps.push(rake("right", 0), rake("left", gap / 2), rake("right", gap * 0.25), rake("left", gap * 0.75));
  if (pattern === "Gel-git") return steps;
  const fine = (pattern === "Bouquet" ? 19 : 22) * size;
  steps.push({ comb: { way: "down", gap: fine, start: 0, pull: fine * 2.3, fade: fine * 0.3 }, seconds: 1.7 });
  if (pattern === "Nonpareil") return steps;
  const wide = 118 * size;
  steps.push({
    comb: { way: "up", gap: wide, start: wide / 2, pull: wide * 0.72, fade: wide * 0.2, wave: { size: wide * 0.24, length: wide * 1.5, shift: 0 } },
    seconds: 1.9,
  });
  return steps;
}
