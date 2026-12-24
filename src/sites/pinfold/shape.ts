/** Outlines shared by the 3D scene and the flat drawings. */

import { BOTTOM, type Cuts, keyTop, pinLength, pointAt, RADIUS, TIP } from "./lock";

export type Point = [x: number, y: number];

/** One colour for every length of pin, as in a locksmith's box of spares. */
export const COLOURS = [
  { name: "white", paint: "#fff6ea" },
  { name: "green", paint: "#17a38f" },
  { name: "blue", paint: "#2467cf" },
  { name: "purple", paint: "#8244bd" },
  { name: "pink", paint: "#e2418a" },
  { name: "orange", paint: "#ea5426" },
  { name: "black", paint: "#2c2430" },
] as const;

/** The outline of the key: blade, shoulder and a bow with a hole in it. */
export function keyOutline(cuts: Cuts): { edge: Point[]; bow: { x: number; y: number; r: number } } {
  const edge: Point[] = [];
  const add = (x: number, y: number) => {
    const [a, b] = [edge.at(-2), edge.at(-1)];
    // Leave out points on a straight line.
    if (a && b && Math.abs((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) < 1e-7) edge.pop();
    edge.push([x, y]);
  };
  for (let x = TIP; x < 0.001; x += 0.01) add(x, keyTop(cuts, x));
  add(0.05, 0.32);
  add(0.05, 0.62);
  add(0.42, 0.62);
  const [cx, cy, w, h, r] = [1.75, -0.08, 1.2, 1.12, 0.82];
  const corner = (x: number, y: number, from: number) => {
    for (let k = 0; k <= 14; k++) {
      const a = from - (k / 14) * (Math.PI / 2);
      edge.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
  };
  corner(cx - w + r, cy + h - r, Math.PI);
  corner(cx + w - r, cy + h - r, Math.PI / 2);
  corner(cx + w - r, cy - h + r, 0);
  corner(cx - w + r, cy - h + r, -Math.PI / 2);
  edge.push([0.42, -0.78], [0.05, -0.78], [0.05, BOTTOM], [TIP + 0.22, BOTTOM]);
  return { edge, bow: { x: 2.35, y: cy, r: 0.3 } };
}

const drawn = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`).join("L")}Z`;

/** The key as an SVG path. Fill it with the even-odd rule, for the hole. */
export function keyPath(cuts: Cuts): string {
  const { edge, bow } = keyOutline(cuts);
  const { x, y, r } = bow;
  return `${drawn(edge)}M${x - r} ${-y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}

/** A coloured pin with its point at x, y, as an SVG path. */
export function pinPath(depth: number, x: number, y: number): string {
  const long = pinLength(depth);
  const high = pointAt(RADIUS);
  return drawn([
    [x - 0.05, y], [x + 0.05, y], [x + RADIUS, y + high], [x + RADIUS, y + long], [x - RADIUS, y + long], [x - RADIUS, y + high],
  ]);
}
