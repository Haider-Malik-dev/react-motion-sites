/** The ferry's course on the chart, as one cubic curve per leg. */

export type Point = { x: number; y: number };
type Leg = [Point, Point, Point, Point];

const p = (x: number, y: number): Point => ({ x, y });

export const LEGS: Leg[] = [
  [p(352, 560), p(620, 660), p(900, 720), p(1230, 624)],
  [p(1230, 624), p(1470, 596), p(1742, 800), p(1746, 1056)],
  [p(1746, 1056), p(1750, 1300), p(1380, 1330), p(1434, 1534)],
  [p(1434, 1534), p(1520, 1720), p(2010, 1830), p(2030, 2100)],
];

export const ROUTE_PATH = LEGS.map(
  ([a, b, c, d], i) => `${i === 0 ? `M${a.x} ${a.y}` : ""}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`,
).join("");

function cubic([a, b, c, d]: Leg, t: number): Point {
  const u = 1 - t;
  const [w0, w1, w2, w3] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return {
    x: w0 * a.x + w1 * b.x + w2 * c.x + w3 * d.x,
    y: w0 * a.y + w1 * b.y + w2 * c.y + w3 * d.y,
  };
}

export type Position = Point & {
  /** Degrees, 0 pointing right. */
  heading: number;
  /** Share of the whole route already sailed, 0 to 1. */
  sailed: number;
};

const STEPS = 120;

/** Points at an even spacing along each leg, so the boat keeps a steady speed. */
const tables = LEGS.map((leg) => {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => cubic(leg, i / STEPS));
  const lengths = [0];
  for (let i = 1; i <= STEPS; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    lengths.push(lengths[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y));
  }
  return { points, lengths, total: lengths[STEPS]! };
});
const routeLength = tables.reduce((sum, t) => sum + t.total, 0);

/** Where the boat is after `legs` legs: 1.5 is halfway through the second one. */
export function positionAt(legs: number): Position {
  const clamped = Math.min(Math.max(legs, 0), LEGS.length);
  const index = Math.min(Math.floor(clamped), LEGS.length - 1);
  const table = tables[index]!;
  const target = (clamped - index) * table.total;

  let i = 1;
  while (i < STEPS && table.lengths[i]! < target) i++;
  const [a, b] = [table.points[i - 1]!, table.points[i]!];
  const [from, to] = [table.lengths[i - 1]!, table.lengths[i]!];
  const t = (target - from) / (to - from);

  const before = tables.slice(0, index).reduce((sum, leg) => sum + leg.total, 0);
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    heading: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
    sailed: (before + target) / routeLength,
  };
}
