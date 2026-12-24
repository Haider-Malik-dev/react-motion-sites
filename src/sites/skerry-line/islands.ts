/** Draws the chart: islands with their depth bands, and the soundings between them. */

import type { Point } from "./route";

export const CHART = { width: 2700, height: 2600 };

export type Island = Point & { r: number; seed: number; name?: string; label?: Point };

export const ISLANDS: Island[] = [
  { x: -362, y: 520, r: 760, seed: 11, name: "Marren", label: { x: 60, y: 322 } },
  { x: 1255, y: 425, r: 165, seed: 5, name: "Ansey", label: { x: 1255, y: 425 } },
  { x: 1905, y: 1040, r: 118, seed: 23, name: "Hob", label: { x: 1905, y: 1045 } },
  { x: 1235, y: 1740, r: 235, seed: 8, name: "Tarrow", label: { x: 1225, y: 1750 } },
  { x: 2160, y: 2160, r: 98, seed: 31, name: "Stennish", label: { x: 2165, y: 2168 } },
  { x: 800, y: 1120, r: 46, seed: 3 },
  { x: 905, y: 1190, r: 26, seed: 14 },
  { x: 2290, y: 520, r: 62, seed: 19 },
  { x: 2350, y: 1560, r: 34, seed: 27 },
  { x: 560, y: 2010, r: 70, seed: 41 },
];

export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An irregular closed outline. `grow` pushes it out and smooths it, like a depth contour. */
export function outline(island: Island, grow = 0): string {
  const next = random(island.seed);
  const waves = Array.from({ length: 7 }, (_, k) => ({
    size: (next() * 0.34) / (k + 1.6),
    phase: next() * Math.PI * 2,
  }));
  const smooth = 1 / (1 + (grow / island.r) * 1.4);
  const count = 84;
  const points = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const bumps = waves.reduce((sum, w, k) => sum + w.size * Math.cos((k + 2) * angle + w.phase), 0);
    const r = island.r * (1 + bumps * smooth) + grow;
    return `${(island.x + Math.cos(angle) * r).toFixed(1)} ${(island.y + Math.sin(angle) * r).toFixed(1)}`;
  });
  return `M${points.join("L")}Z`;
}

export type Sounding = Point & { depth: number };

/** Depths on a loose grid, shallower near land. */
export function soundings(): Sounding[] {
  const next = random(77);
  const found: Sounding[] = [];
  for (let gy = 60; gy < CHART.height; gy += 118) {
    for (let gx = 60; gx < CHART.width; gx += 132) {
      const x = gx + (next() - 0.5) * 80;
      const y = gy + (next() - 0.5) * 70;
      const offshore = Math.min(...ISLANDS.map((i) => Math.hypot(i.x - x, i.y - y) - i.r * 1.12));
      if (offshore < 48) continue;
      found.push({ x, y, depth: Math.round(4 + offshore / 9 + next() * 7) });
    }
  }
  return found;
}
