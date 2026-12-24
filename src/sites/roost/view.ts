/** Where things in the air land on the screen. The viewer stands on the bank and looks straight ahead. */

import { mix } from "../../shared/story";

/** Metres from the viewer to the middle of the flock, and the height of the viewer's eyes. */
export const AWAY = 64;
export const EYE = 2.2;

export type View = {
  width: number;
  height: number;
  /** Pixels at the bottom taken by the bank, and pixels from the bottom to the horizon. */
  bank: number;
  horizon: number;
  /** Pixels to a metre where the flock flies. */
  scale: number;
  /** Metres of sky the screen shows there. */
  wide: number;
  tall: number;
  roam: number;
};

export function viewOf(width: number, height: number, bank: number): View {
  const horizon = bank + Math.max(36, (height - bank) * 0.15);
  const sky = height - horizon;
  const scale = Math.max(5, Math.min(sky / 45, width / 54));
  const wide = width / scale;
  return { width, height, bank, horizon, scale, wide, tall: sky / scale + EYE, roam: mix(0.12, 1, Math.min(1, Math.max(0, (wide - 54) / 56))) };
}

export function toScreen(view: View, x: number, y: number, z: number): [x: number, y: number, scale: number] {
  const s = (view.scale * AWAY) / (AWAY - z);
  return [view.width / 2 + x * s, view.height - view.horizon - (y - EYE) * s, s];
}

export const toAir = (view: View, x: number, y: number) => ({
  x: (x - view.width / 2) / view.scale,
  y: (view.height - view.horizon - y) / view.scale + EYE,
  z: 0,
});

export type Reed = { x: number; z: number; tall: number; lean: number; seed: number };

/** Reeds stand in beds, thick at both sides with open water between them. */
export function plantReeds(view: View, count: number, random: () => number): Reed[] {
  const reeds: Reed[] = [];
  while (reeds.length < count) {
    const z = 2 + random() ** 0.8 * 38;
    const half = ((view.wide / 2) * (AWAY - z)) / AWAY + 1.5;
    const side = random() < 0.5 ? -1 : 1;
    // Most stand near the sides; the beds reach further in the further away they are.
    const inward = random() ** 1.5 * mix(1.05, 0.62, z / 40);
    const x = side * half * (1 - inward);
    reeds.push({ x, z, tall: (1.9 + random() * 1.7) * mix(1, 0.72, inward), lean: (random() - 0.35) * 0.5, seed: random() });
  }
  return reeds.sort((a, b) => a.z - b.z);
}

/** A perch for every bird: somewhere on the upper half of a reed. */
export function perches(reeds: Reed[], count: number, random: () => number): Float32Array {
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const reed = reeds[Math.floor(random() * reeds.length)]!;
    const up = 0.42 + random() * 0.56;
    out[i * 3] = reed.x + reed.lean * up * up * reed.tall * 0.5 + (random() - 0.5) * 0.16;
    out[i * 3 + 1] = reed.tall * up;
    out[i * 3 + 2] = reed.z + 0.05;
  }
  return out;
}

/** What each way of drawing the scene is told on every frame. */
export type Frame = {
  time: number;
  /** Seconds since the birds were last moved, so that drawing can run ahead of the sums. */
  lag: number;
  minutes: number;
  falcon: { x: number; y: number; z: number; vx: number; vy: number; seen: number } | null;
  /** How weighed down the reeds are, from 0 to 1. */
  load: number;
};

export type Painter = {
  size(view: View, reeds: Reed[]): void;
  draw(frame: Frame): void;
  /** Called when the birds have moved. */
  moved(): void;
  destroy(): void;
};
