/** Nine blades, each turning on a pin. The opening is whatever all nine leave uncovered. Millimetres. */

export const BLADES = 9;
/** Inner radius of each blade's curve, which is also the opening when the blades are out of the way. */
export const INNER = 8.55;
export const OUTER = 17.4;
/** Distance of the pins from the middle. */
export const PIN = 13;

export const STOPS = [2, 2.8, 4, 5.6, 8, 11, 16] as const;
export type Stop = (typeof STOPS)[number];

const TAU = Math.PI * 2;

/** How far the middle of a blade's curve has moved when the blade has turned by `angle`. */
export const shiftFor = (angle: number) => 2 * PIN * Math.sin(angle / 2);

/** Distance from the middle to the edge of the opening, looking in one direction. */
export function edge(shift: number, direction: number): number {
  let nearest = Infinity;
  for (let i = 0; i < BLADES; i++) {
    const off = direction - (i / BLADES) * TAU;
    const along = shift * Math.cos(off);
    const across = shift * Math.sin(off);
    nearest = Math.min(nearest, along + Math.sqrt(INNER * INNER - across * across));
  }
  return nearest;
}

/** Radius of a round hole that would let the same light through. */
export function evenRadius(shift: number): number {
  const steps = 40;
  let sum = 0;
  for (let i = 0; i < steps; i++) sum += edge(shift, ((i + 0.5) / steps) * (TAU / BLADES)) ** 2;
  return Math.sqrt(sum / steps);
}

/** How far each blade turns to give an f-number. Every full stop halves the light. */
export function turnFor(stop: number): number {
  const wanted = (INNER * STOPS[0]) / stop;
  let low = 0;
  let high = 0.7;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (evenRadius(shiftFor(mid)) > wanted) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** The opening as an SVG path. */
export function openingPath(stop: number, scale = 1): string {
  const shift = shiftFor(turnFor(stop));
  const count = BLADES * 12;
  const points = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU;
    const r = edge(shift, a) * scale;
    return `${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`;
  });
  return `M${points.join("L")}Z`;
}
