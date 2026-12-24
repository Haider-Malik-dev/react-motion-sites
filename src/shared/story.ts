/** Sums shared by the sites that tell a story in 3D: one shot per section, and scrolling moves between them. */

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export const smooth = (from: number, to: number, t: number) => {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
};

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Mixes in proportion rather than in a straight line, so zooming looks even. */
export const zoomed = (a: number, b: number, t: number) => a * (b / a) ** t;

/** Text fades out before the next text arrives, so two never overlap. */
export function textOpacity(at: number, section: number): number {
  return 1 - smooth(0.05, 0.24, Math.abs(at - section));
}

export type Span = { top: number; height: number };

/**
 * Turns the scroll position into `at`: 0 on the first section, 1 on the second, and so on. A section holds
 * still while it fills the window, and the move to the next one takes the height of one window.
 */
export function atFor(scroll: number, view: number, spans: Span[]): number {
  let at = 0;
  for (let i = 1; i < spans.length; i++) at += clamp01((scroll - (spans[i]!.top - view)) / view);
  return at;
}

/** Finds the two shots either side of `at`, and how far along the move between them is. */
export function between<T>(shots: readonly T[], at: number): { from: T; to: T; raw: number; t: number } {
  const i = Math.min(shots.length - 2, Math.max(0, Math.floor(at)));
  const raw = clamp01(at - i);
  return { from: shots[i]!, to: shots[i + 1]!, raw, t: smooth(0, 1, raw) };
}

/** The part of the canvas the subject should sit in, as fractions of its width and height. */
export type Frame = { x: number; y: number; w: number; h: number };

/** Beside the text on a wide screen, above it on a phone, and below the menu on both. */
export function frameFor(wide: boolean, height: number): Frame {
  const y = Math.min(0.3, Math.max(0.11, 66 / height));
  return wide ? { x: 0.43, y, w: 0.54, h: 0.93 - y } : { x: 0.05, y, w: 0.9, h: 0.96 - y };
}

export const WIDE = "(min-width: 900px), (min-aspect-ratio: 5/4)";
