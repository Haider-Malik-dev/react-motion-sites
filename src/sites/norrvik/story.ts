/** The page is one shot per section. Scrolling moves the camera, and the drive, from one to the next. */

export const SECTIONS = ["start", "plug", "cup", "ring", "teeth", "arm", "size"] as const;
export type Section = (typeof SECTIONS)[number];

export type Shot = {
  /** The point the camera looks at. */
  target: [x: number, y: number, z: number];
  /** Camera direction in degrees: round from the front, and up from level. */
  round: number;
  up: number;
  /** Width and height that must fit in the space beside the text. */
  fit: [w: number, h: number];
  /** 1 is fully apart. */
  apart: number;
  /** Blue on the teeth that touch. */
  dye: number;
  /** 1 shows the drive through a round loupe. */
  loupe: number;
  /** Blue over the whole page. */
  flood: number;
  /** 1 once the drive sits in the arm's shoulder. */
  fitted: number;
  /** 1 holds the load straight out, 0 lets the arm work. */
  hold: number;
  /** Motor speed, in turns a second. */
  speed: number;
};

const closed = { apart: 0, dye: 0, loupe: 0, flood: 0, fitted: 0, hold: 0 };

export const SHOTS: Record<Section, Shot> = {
  start: { ...closed, target: [0, 0, -0.35], round: 34, up: 14, fit: [2.95, 2.95], speed: 0.3 },
  plug: { ...closed, target: [0, 0, 0.1], round: 48, up: 15, fit: [4.7, 3.4], apart: 1, speed: 0.25 },
  cup: { ...closed, target: [0, 0, -0.55], round: 74, up: 9, fit: [4.5, 3.3], apart: 1, speed: 0.25 },
  ring: { ...closed, target: [0, 0, -0.1], round: -42, up: 13, fit: [4.5, 3.4], apart: 1, speed: 0.25 },
  teeth: { ...closed, target: [0, 0.88, 0], round: 0, up: 0, fit: [0.8, 0.8], dye: 1, loupe: 1, speed: 0.12 },
  arm: { ...closed, target: [4.8, -0.3, -1.5], round: 24, up: 11, fit: [18, 17], dye: 1, flood: 1, fitted: 1, speed: 0.4 },
  size: { ...closed, target: [7.2, -1.5, -1], round: 9, up: 5, fit: [21.5, 14.5], dye: 1, flood: 1, fitted: 1, hold: 1, speed: 0 },
};

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (from: number, to: number, t: number) => {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** `at` is 0 on the first section, 1 on the second, and so on. */
export function shotAt(at: number): Shot {
  const last = SECTIONS.length - 1;
  const i = Math.min(last - 1, Math.max(0, Math.floor(at)));
  const from = SHOTS[SECTIONS[i]!];
  const to = SHOTS[SECTIONS[i + 1]!];
  const raw = clamp01(at - i);
  const t = smooth(0, 1, raw);
  // The blue spreads first, then the arm arrives on it.
  const flooding = to.flood > from.flood;
  return {
    target: [0, 1, 2].map((k) => mix(from.target[k]!, to.target[k]!, t)) as Shot["target"],
    round: mix(from.round, to.round, t),
    up: mix(from.up, to.up, t),
    // In proportion rather than in a straight line, so zooming out looks even.
    fit: [0, 1].map((k) => from.fit[k]! * (to.fit[k]! / from.fit[k]!) ** t) as Shot["fit"],
    apart: mix(from.apart, to.apart, t),
    dye: mix(from.dye, to.dye, smooth(0.4, 1, raw)),
    loupe: mix(from.loupe, to.loupe, to.loupe > from.loupe ? smooth(0.4, 1, raw) : smooth(0.12, 0.66, raw)),
    flood: mix(from.flood, to.flood, flooding ? smooth(0.06, 0.62, raw) : t),
    fitted: mix(from.fitted, to.fitted, flooding ? smooth(0.3, 0.95, raw) : t),
    hold: mix(from.hold, to.hold, t),
    speed: mix(from.speed, to.speed, t),
  };
}

/** Text fades out before the next text arrives, so two never overlap. */
export function textOpacity(at: number, section: number): number {
  return 1 - smooth(0.05, 0.24, Math.abs(at - section));
}

export type Span = { top: number; height: number };

/**
 * Turns the scroll position into `at`. A section holds still while it fills the window, and the move
 * to the next one takes the height of one window.
 */
export function atFor(scroll: number, view: number, spans: Span[]): number {
  let at = 0;
  for (let i = 1; i < spans.length; i++) {
    const arrives = spans[i]!.top;
    at += clamp01((scroll - (arrives - view)) / view);
  }
  return at;
}
