import { between, mix, smooth, zoomed } from "../../shared/story";

/** The page is one shot per section. Lengths in the scene are in tens of metres, and the tower stands on y = 0. */

export const SECTIONS = ["start", "wind", "inside", "swing", "pistons", "tune"] as const;
export type Section = (typeof SECTIONS)[number];

export type Shot = {
  target: [x: number, y: number, z: number];
  round: number;
  up: number;
  fit: [w: number, h: number];
  /** 1 once the storm has arrived. */
  storm: number;
  /** 1 shows the wind. */
  air: number;
  /** 1 takes the front off the top floors. */
  open: number;
  /** 1 moves the tower as if it had no ball. */
  bare: number;
  /** 1 shows the same tower without a ball next to it. */
  ghost: number;
  /** 1 pushes in a steady rhythm, 0 like a real storm. */
  steady: number;
  /** How many times larger than life the sway is drawn. */
  gain: number;
  /** How far the camera goes along with the tower. */
  ride: number;
};

const base = { storm: 1, air: 0, open: 0, bare: 0, ghost: 0, steady: 1, ride: 0 };
const hall = { ...base, open: 1, gain: 8, ride: 0.55 };

export const SHOTS: Record<Section, Shot> = {
  start: { ...base, target: [0, 15.6, 0], round: 38, up: 17, fit: [15, 36], storm: 0, gain: 12 },
  wind: { ...base, target: [0, 23.2, -2.4], round: 30, up: 46, fit: [16, 14], air: 1, bare: 1, gain: 20 },
  inside: { ...hall, target: [0, 29.75, 0], round: 24, up: 13, fit: [4.6, 4.6] },
  swing: { ...hall, target: [0, 29.34, 0], round: 14, up: 6, fit: [2.5, 2.2] },
  pistons: { ...hall, target: [0, 28.92, 0], round: 34, up: 20, fit: [1.9, 1.5] },
  tune: { ...base, target: [0, 17.5, 0], round: 10, up: 12, fit: [13, 39], ghost: 1, steady: 0, gain: 40 },
};
const LIST = SECTIONS.map((id) => SHOTS[id]);

export function shotAt(at: number): Shot {
  const { from, to, raw, t } = between(LIST, at);
  const late = smooth(0.45, 1, raw);
  const early = smooth(0, 0.55, raw);
  /** What leaves goes early and what comes arrives late. */
  const swap = (key: "air" | "ghost") => mix(from[key], to[key], to[key] > from[key] ? late : early);
  const blend = (key: "round" | "up" | "bare" | "ride") => mix(from[key], to[key], t);
  return {
    target: [0, 1, 2].map((k) => mix(from.target[k]!, to.target[k]!, t)) as Shot["target"],
    round: blend("round"),
    up: blend("up"),
    fit: [0, 1].map((k) => zoomed(from.fit[k]!, to.fit[k]!, t)) as Shot["fit"],
    storm: mix(from.storm, to.storm, smooth(0.05, 0.85, raw)),
    air: swap("air"),
    open: mix(from.open, to.open, to.open > from.open ? smooth(0.3, 0.85, raw) : smooth(0.1, 0.5, raw)),
    bare: blend("bare"),
    ghost: swap("ghost"),
    steady: raw < 0.5 ? from.steady : to.steady,
    gain: zoomed(from.gain, to.gain, t),
    ride: blend("ride"),
  };
}
