import { between, clamp01, mix, smooth, zoomed } from "../../shared/story";

/** The page is one shot per section. Scrolling opens the lock, puts the key in and turns it. */

export const SECTIONS = ["start", "inside", "locked", "key", "turn", "cut"] as const;
export type Section = (typeof SECTIONS)[number];

export type Shot = {
  target: [x: number, y: number, z: number];
  round: number;
  up: number;
  fit: [w: number, h: number];
  /** Which way up the lock is: 0 lies on its side with the pins upright, -90 hangs as usual. */
  roll: number;
  /** 1 takes the front half off. */
  open: number;
  /** How far the key is from home, in centimetres. */
  out: number;
  /** 1 is a quarter turn of the key. */
  turn: number;
  /** 1 is the shackle all the way up. */
  lift: number;
  /** 1 fades the lock out behind the text, for close-ups that run under it. */
  near: number;
  /** 1 keeps trying to force the lock without a key. */
  force: number;
};

const shut = { open: 0, turn: 0, lift: 0, force: 0, near: 0 };
const cut = { ...shut, open: 1, roll: 0, near: 1 };

export const SHOTS: Record<Section, Shot> = {
  start: { ...shut, target: [0.3, 0.75, 0], round: -26, up: 7, fit: [8, 13.4], roll: -78, out: 3.5 },
  inside: { ...cut, target: [-1.3, 0.62, 0], round: 7, up: 9, fit: [4.7, 3.6], out: 5.8 },
  locked: { ...cut, target: [-1.45, 0.66, 0], round: -9, up: 13, fit: [3.6, 2.3], out: 5.8, force: 1 },
  key: { ...cut, target: [-0.55, 0.45, 0], round: 9, up: 11, fit: [6.9, 4.2], out: 0 },
  turn: { ...cut, target: [0, 3.55, 0], round: -20, up: 9, fit: [6.4, 11.3], roll: -90, near: 0, out: 0, turn: 1, lift: 1 },
  cut: { ...cut, target: [-0.95, 0.2, 0], round: 4, up: 9, fit: [7.5, 5], out: 0 },
};
/** On a phone there is no text to the left of the lock, but the labels need room on the right. */
const NARROW: Record<Section, Shot> = {
  ...SHOTS,
  inside: { ...SHOTS.inside, target: [-0.5, 0.62, 0], fit: [5.5, 3.8] },
  locked: { ...SHOTS.locked, target: [-0.95, 0.66, 0], fit: [4.3, 2.7] },
  turn: { ...SHOTS.turn, target: [0, 3.2, 0], fit: [6.4, 12.4] },
};
const LISTS = [NARROW, SHOTS].map((shots) => SECTIONS.map((id) => shots[id]));

/** Where to look from, part of the way from one shot to another. */
export function viewBetween(from: Shot, to: Shot, t: number): Pick<Shot, "target" | "round" | "up" | "roll" | "near" | "fit"> {
  const blend = (key: "round" | "up" | "roll" | "near") => mix(from[key], to[key], t);
  return {
    target: [0, 1, 2].map((k) => mix(from.target[k]!, to.target[k]!, t)) as Shot["target"],
    round: blend("round"),
    up: blend("up"),
    roll: blend("roll"),
    near: blend("near"),
    fit: [0, 1].map((k) => zoomed(from.fit[k]!, to.fit[k]!, t)) as Shot["fit"],
  };
}

export function shotAt(at: number, wide = true): Shot {
  const { from, to, raw, t } = between(LISTS[wide ? 1 : 0]!, at);
  return {
    ...viewBetween(from, to, t),
    open: mix(from.open, to.open, smooth(0.3, 0.95, raw)),
    // The key moves evenly with the scroll, so every bump under the pins can be seen.
    out: mix(from.out, to.out, clamp01((raw - 0.06) / 0.86)),
    turn: mix(from.turn, to.turn, to.turn > from.turn ? smooth(0.2, 0.7, raw) : smooth(0.25, 0.6, raw)),
    lift: mix(from.lift, to.lift, to.lift > from.lift ? smooth(0.7, 0.92, raw) : smooth(0, 0.25, raw)),
    force: mix(from.force, to.force, to.force > from.force ? smooth(0.7, 1, raw) : smooth(0, 0.08, raw)),
  };
}
