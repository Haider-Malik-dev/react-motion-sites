import { between, mix, smooth, zoomed } from "../../shared/story";

/** The page is one shot per section. Scrolling moves the camera, and the lens, from one to the next. */

export const SECTIONS = ["start", "glass", "one", "six", "iris", "photo"] as const;
export type Section = (typeof SECTIONS)[number];

export type Shot = {
  target: [x: number, y: number, z: number];
  round: number;
  up: number;
  fit: [w: number, h: number];
  /** 1 lifts the two halves of the barrel off, 2 takes them away. */
  open: number;
  /** 1 spreads the six pieces of glass along the axis. */
  spread: number;
  /** How solid the six pieces, and the single one, look. */
  six: number;
  one: number;
  /** Rays of light. */
  rays: number;
  /** 1 once the page has gone dark. */
  night: number;
  /** 1 shows the blades. */
  blades: number;
  /** 1 fills the picture with the photograph. */
  photo: number;
};

const shut = { open: 0, spread: 0, six: 1, one: 0, rays: 0, night: 0, blades: 0, photo: 0 };

export const SHOTS: Record<Section, Shot> = {
  start: { ...shut, target: [0, 0, -0.8], round: 40, up: 17, fit: [7.3, 7.2] },
  glass: { ...shut, target: [0, 0, 0.1], round: 57, up: 21, fit: [9.6, 11.6], open: 1, spread: 1 },
  one: { ...shut, target: [0, 0, -1.5], round: 82, up: 9, fit: [10.4, 5], open: 2, six: 0, one: 1, rays: 1, night: 1 },
  six: { ...shut, target: [0, 0, -1.5], round: 76, up: 13, fit: [10.4, 5], open: 2, rays: 1, night: 1 },
  iris: { ...shut, target: [0, 0, 0], round: 0, up: 0, fit: [2.95, 2.95], open: 2, six: 0, night: 1, blades: 1 },
  photo: { ...shut, target: [0, 0, 0], round: 0, up: 0, fit: [0.42, 0.42], open: 2, six: 0, night: 1, blades: 1, photo: 1 },
};
const LIST = SECTIONS.map((id) => SHOTS[id]);

export function shotAt(at: number): Shot {
  const { from, to, raw, t } = between(LIST, at);
  const early = smooth(0, 0.5, raw);
  const late = smooth(0.5, 1, raw);
  /** What leaves goes early and what comes arrives late, so the two are never mixed. */
  const swap = (key: "six" | "one" | "rays") => mix(from[key], to[key], to[key] > from[key] ? late : early);
  return {
    target: [0, 1, 2].map((k) => mix(from.target[k]!, to.target[k]!, t)) as Shot["target"],
    round: mix(from.round, to.round, t),
    up: mix(from.up, to.up, t),
    fit: [0, 1].map((k) => zoomed(from.fit[k]!, to.fit[k]!, t)) as Shot["fit"],
    open: mix(from.open, to.open, t),
    spread: mix(from.spread, to.spread, t),
    six: swap("six"),
    one: swap("one"),
    rays: swap("rays"),
    night: mix(from.night, to.night, smooth(0.08, 0.72, raw)),
    blades: mix(from.blades, to.blades, smooth(0.35, 0.8, raw)),
    photo: mix(from.photo, to.photo, t),
  };
}
