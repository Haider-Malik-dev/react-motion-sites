/** What a photographer sets, and what follows from it. Distances to things are in metres. */

import { STOPS, type Stop } from "./iris";

export const FOCAL_MM = 50;
export const SENSOR = { width: 36, height: 24 };
/** A spot this wide on the sensor still looks like a point in an ordinary print, in millimetres. */
export const SHARP = 0.03;
export const NEAREST = 0.6;
export const FARTHEST = 600;

export type Setting = { stop: Stop; focus: number };
export const DEFAULTS: Setting = { stop: 2.8, focus: 1.2 };

/** How wide a point at `distance` lands on the sensor, in millimetres, with the lens focused at `focus`. */
export function blur(distance: number, focus: number, stop: number): number {
  const f = FOCAL_MM;
  return ((Math.abs(distance - focus) / distance) * f * f) / (stop * (focus * 1000 - f));
}

/** The nearest and farthest distances that still look sharp. */
export function sharpRange({ stop, focus }: { stop: number; focus: number }): [near: number, far: number] {
  const f = FOCAL_MM / 1000;
  const limit = (f * f) / (stop * (SHARP / 1000)) + f;
  const near = (focus * (limit - f)) / (limit + focus - 2 * f);
  const far = focus >= limit ? Infinity : (focus * (limit - f)) / (limit - focus);
  return [near, far];
}

/** Shutter times double at every stop, starting from a sixtieth of a second at f/2. */
export function shutter(stop: Stop): string {
  return ["1/60 s", "1/30 s", "1/15 s", "1/8 s", "1/4 s", "1/2 s", "1 s"][STOPS.indexOf(stop)]!;
}

export function metres(d: number): string {
  if (d === Infinity) return "the horizon";
  if (d < 10) return `${d.toFixed(d < 3 ? 2 : 1)} m`;
  return `${Math.round(d)} m`;
}

/** The focus slider moves in equal proportions, as the ring on a lens does. */
export const toSlider = (focus: number) => Math.log(focus / NEAREST) / Math.log(FARTHEST / NEAREST);
export const fromSlider = (t: number) => Number((NEAREST * (FARTHEST / NEAREST) ** t).toPrecision(3));

export function advice({ stop, focus }: Setting): string {
  const [near, far] = sharpRange({ stop, focus });
  if (far === Infinity) return `Everything from ${metres(near)} away looks sharp. Only lights closer than that still spread out.`;
  const depth = far - near;
  if (depth < 0.3) return `Only ${Math.round(depth * 100)} cm is sharp. Everything else turns into discs of light.`;
  return `A band ${metres(depth)} deep is sharp. Lights in front of it and behind it spread into discs.`;
}

export function fromSearch(search: string): Setting {
  const query = new URLSearchParams(search);
  const stop = Number(query.get("f"));
  const focus = Number(query.get("focus"));
  return {
    stop: STOPS.find((s) => s === stop) ?? DEFAULTS.stop,
    focus: query.has("focus") && focus >= NEAREST && focus <= FARTHEST ? focus : DEFAULTS.focus,
  };
}

export const toSearch = ({ stop, focus }: Setting) => `?f=${stop}&focus=${focus}`;
