/**
 * Light through glass, by Snell's law at every surface and with no approximations.
 * Millimetres throughout. Light travels along x, and the first surface sits at x = 0.
 */

export type Vec = [x: number, y: number, z: number];

export type Surface = {
  /** Radius of the curve. Positive bulges towards the light; 0 is flat. */
  radius: number;
  /** Distance to the next surface. */
  gap: number;
  /** How strongly the material after this surface bends light. Air is 1. */
  index: number;
  /** Half the clear diameter. */
  half: number;
  /** The iris sits here, in air. */
  iris?: true;
};

const s = (radius: number, gap: number, index: number, across: number): Surface => ({ radius, gap, index, half: across / 2 });

/** An f/2 double Gauss, after Albrecht Tronnier's US patent 2,673,491 of 1954, scaled to 50 mm. */
export const DOUBLE_GAUSS: Surface[] = [
  s(29.475, 3.76, 1.67, 25.2),
  s(84.83, 0.12, 1, 25.2),
  s(19.275, 4.025, 1.67, 23),
  s(40.77, 3.275, 1.699, 23),
  s(12.75, 5.705, 1, 18),
  { ...s(0, 4.5, 1, 17.1), iris: true },
  s(-14.495, 1.18, 1.603, 17),
  s(40.77, 6.065, 1.658, 20),
  s(-20.385, 0.19, 1, 20),
  s(437.065, 3.22, 1.717, 20),
  s(-39.73, 0, 1, 20),
];

/** The two surfaces of each piece of glass, front first. The second and third are cemented, as are the fourth and fifth. */
export const PIECES = [[0, 1], [2, 3], [3, 4], [6, 7], [7, 8], [9, 10]] as const;

/** Where each surface sits on the axis. */
export function places(surfaces: Surface[]): number[] {
  let x = 0;
  return surfaces.map((surface) => {
    const here = x;
    x += surface.gap;
    return here;
  });
}

/** How far a curve has moved along the axis at a height `r`. */
export const sag = (radius: number, r: number) => (radius === 0 ? 0 : radius - Math.sign(radius) * Math.sqrt(radius * radius - r * r));

const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (p: Vec, d: Vec, t: number): Vec => [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t];

export type Ray = {
  /** The start, then the point where it meets each surface. */
  points: Vec[];
  /** Direction after the last surface. */
  out: Vec;
  /** At each point, distance travelled times index. Equal values are reached at the same moment. */
  light: number[];
};

/** Follows one ray. Gives null if it misses the glass or the iris stops it. */
export function trace(surfaces: Surface[], start: Vec, direction: Vec, iris = Infinity): Ray | null {
  let p = start;
  let d = direction;
  let n = 1;
  let x = 0;
  let light = 0;
  const points: Vec[] = [start];
  const times = [0];
  for (const { radius, gap, index, half, iris: stop } of surfaces) {
    let t: number;
    let normal: Vec = [-1, 0, 0];
    if (radius === 0) t = (x - p[0]) / d[0];
    else {
      const from: Vec = [p[0] - x - radius, p[1], p[2]];
      const b = dot(from, d);
      const inside = b * b - dot(from, from) + radius * radius;
      if (inside < 0) return null;
      t = radius > 0 ? -b - Math.sqrt(inside) : -b + Math.sqrt(inside);
    }
    p = along(p, d, t);
    if (Math.hypot(p[1], p[2]) > (stop ? Math.min(half, iris) : half) * 1.001) return null;
    light += t * n;
    points.push(p);
    times.push(light);
    if (radius !== 0) normal = [(p[0] - x - radius) / radius, p[1] / radius, p[2] / radius];
    const ratio = n / index;
    const cos = -dot(normal, d);
    const rest = 1 - ratio * ratio * (1 - cos * cos);
    if (rest < 0) return null;
    d = along([d[0] * ratio, d[1] * ratio, d[2] * ratio], normal, ratio * cos - Math.sqrt(rest));
    n = index;
    x += gap;
  }
  return { points, out: d, light: times };
}

/** Carries a ray on to a flat plane at `x`. */
export function reach(ray: Ray, x: number): { point: Vec; light: number } {
  const last = ray.points.at(-1)!;
  const t = (x - last[0]) / ray.out[0];
  return { point: along(last, ray.out, t), light: ray.light.at(-1)! + t };
}

/** Focal length, from a ray that runs very close to the axis. */
export function focalLength(surfaces: Surface[]): number {
  const h = 0.001;
  return -h / trace(surfaces, [-10, h, 0], [1, 0, 0])!.out[1];
}

/** Twenty heights across the opening. */
const heights = (open: number) => Array.from({ length: 20 }, (_, i) => (open * (i + 1)) / 20);

/** How wide the light from one far-away point is when it lands on a plane at `x`. */
export function blurAt(surfaces: Surface[], open: number, x: number): number {
  let widest = 0;
  for (const h of heights(open)) {
    const ray = trace(surfaces, [-10, h, 0], [1, 0, 0]);
    if (ray) widest = Math.max(widest, Math.abs(reach(ray, x).point[1]));
  }
  return widest * 2;
}

/** The plane where that light lands in the smallest spot. */
export function sharpest(surfaces: Surface[], open: number): { x: number; blur: number } {
  const back = places(surfaces).at(-1)!;
  let best = { x: back, blur: Infinity };
  for (let x = back + 20; x < back + 70; x += 0.02) {
    const blur = blurAt(surfaces, open, x);
    if (blur < best.blur) best = { x, blur };
  }
  return best;
}

export const FOCAL = focalLength(DOUBLE_GAUSS);
/** Radius of the beam at f/2. */
export const OPEN = FOCAL / 4;

/** One piece of glass, curved the same on both sides, with the same focal length. */
export const SINGLE: Surface[] = (() => {
  const plain = (k: number): Surface[] => [s(51 * k, 8 * k, 1.517, 26), s(-51 * k, 0, 1, 26)];
  return plain(FOCAL / focalLength(plain(1)));
})();
