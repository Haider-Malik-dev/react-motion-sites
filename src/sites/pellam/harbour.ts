/**
 * A harbour at night, made only of points of light, each at its real distance. Metres: x to the right,
 * y up from the camera, z away from it. Because every light has a distance, the lens can blur each one exactly.
 */

export type Light = {
  x: number;
  y: number;
  z: number;
  colour: string;
  /** Brightness. */
  power: number;
  /** Turns with the big wheel. */
  wheel?: true;
  /** A reflection in the water: dimmer, stretched and restless. */
  water?: true;
};

/** The water lies this far below the camera. */
export const WATER = -3;
/** The horizon sits a little below the middle of the picture, in millimetres on the sensor. */
export const HORIZON = -3.2;
export const WHEEL = { x: 21, y: 15.5, z: 110, radius: 14 };

/** Things worth focusing on. */
export const TARGETS = [
  { name: "Lantern", focus: 1.2 },
  { name: "Boat", focus: 22 },
  { name: "Big wheel", focus: 110 },
] as const;

/** The same harbour every time. */
function dice(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type P = [x: number, y: number];

/** Evenly spaced points along a line through `corners`. */
function along(corners: P[], step: number): P[] {
  const out: P[] = [];
  for (let i = 1; i < corners.length; i++) {
    const [ax, ay] = corners[i - 1]!;
    const [bx, by] = corners[i]!;
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < count; k++) out.push([ax + ((bx - ax) * k) / count, ay + ((by - ay) * k) / count]);
  }
  out.push(corners.at(-1)!);
  return out;
}

const curve = (a: P, bend: P, b: P, steps = 10): P[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * bend[0] + t * t * b[0], u * u * a[1] + 2 * u * t * bend[1] + t * t * b[1]];
  });

/** Height of the hills behind the town, in metres, at an angle seen as millimetres on the sensor. */
export const hill = (mm: number) => 44 + 30 * Math.sin(mm * 0.11 + 0.9) + 13 * Math.sin(mm * 0.31 + 2) + 5 * Math.sin(mm * 0.83);

const FAR = 640;

export function harbour(): Light[] {
  const roll = dice(11);
  const pick = <T,>(from: readonly T[]) => from[Math.floor(roll() * from.length)]!;
  const lights: Light[] = [];
  const add = (x: number, y: number, z: number, colour: string, power: number, more?: Partial<Light>) =>
    lights.push({ x, y, z, colour, power, ...more });

  // The town climbs the hill, thinning out towards the top.
  for (let i = 0; i < 950; i++) {
    const mm = -46 + roll() * 92;
    const height = hill(mm) * 0.86 * roll() ** 1.7;
    const z = FAR * (0.72 + 0.4 * (height / 80));
    add((mm * z) / 50, height, z, pick(["#ffce85", "#ffe0ae", "#ffb765", "#fff1d8", "#ffb765", "#9fd8ff"]), 0.35 + roll() * 0.6);
  }
  // Lamps along the far quay.
  for (let mm = -46; mm <= 46; mm += 1.9) add((mm * 400) / 50, 5, 400, "#ffa648", 1.6);
  for (const mm of [-26.5, 17.2]) add((mm * 390) / 50, 9, 390, mm < 0 ? "#ff4a3d" : "#4dffa8", 2.4);

  // The big wheel.
  const { x, y, z, radius } = WHEEL;
  const spin = (r: number, a: number, colour: string, power: number) =>
    add(x + r * Math.cos(a), y + r * Math.sin(a), z, colour, power, { wheel: true });
  for (let i = 0; i < 96; i++) spin(radius, (i / 96) * Math.PI * 2, i % 2 ? "#ff5f8f" : "#ffd9a0", 0.95);
  for (let i = 0; i < 60; i++) spin(radius * 0.72, (i / 60) * Math.PI * 2, "#7fd0ff", 0.6);
  for (let i = 0; i < 16; i++) {
    for (let r = 1; r < 10; r++) spin((radius * r) / 10, (i / 16) * Math.PI * 2, r > 7 ? "#ff5f8f" : "#c69bff", 0.62);
    spin(radius * 1.07, ((i + 0.5) / 16) * Math.PI * 2, "#fff3d6", 1.9);
  }
  for (const [px, py] of along([[x - 7, WATER + 4], [x, y], [x + 7, WATER + 4]], 1.1)) add(px, py, z, "#ffd9a0", 0.55);

  // A boat with lights strung along its rigging and hull.
  const bz = 22;
  const mast = -4.6;
  const boat = (points: P[], colour: string, power: number) => points.forEach(([bx, by]) => add(bx, by, bz, colour, power));
  const deck = curve([-9.4, -1.55], [-4, -2.5], [1.9, -1.2], 12);
  boat(along(deck, 0.24), "#ffd08a", 1);
  boat(along(curve([-8.9, -2.55], [-4, -3.05], [0.3, -2.6], 8), 0.4), "#ff8f4d", 0.7);
  boat(along([[mast, -2], [mast, 5.6]], 0.26), "#fff0cf", 1);
  boat(along(curve([mast - 0.25, 5.2], [-6.4, 1.2], [-9, -0.6], 10), 0.3), "#8fd6ff", 0.9);
  boat(along([[mast - 0.25, -0.75], [-9, -0.6]], 0.3), "#8fd6ff", 0.9);
  boat(along(curve([mast + 0.3, 4.8], [-2.6, 1.6], [1.6, -0.9], 10), 0.3), "#ff86a8", 0.9);
  boat(along([[mast + 0.35, -0.7], [1.6, -0.9]], 0.32), "#ff86a8", 0.9);
  boat([[mast, 6]], "#ffffff", 2.4);

  // Bulbs on a wire, from just overhead to the end of the quay.
  const wire = (from: [number, number, number], to: [number, number, number], count: number, dip: number) => {
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const at = (k: 0 | 1 | 2) => from[k] + (to[k] - from[k]) * t;
      add(at(0), at(1) - dip * 4 * t * (1 - t), at(2), i % 5 === 3 ? "#ff9b54" : "#ffdb9a", 1.5);
    }
  };
  wire([-0.62, 0.42, 1.25], [3.4, 2.7, 9], 26, 0.28);
  wire([0.78, 0.36, 1.5], [-3.6, 3.3, 11.5], 26, 0.35);

  // Wire lanterns on the wall beside the camera.
  for (const [lx, ly, lz, size] of [[0.21, -0.2, 1.2, 1], [0.44, -0.28, 1.75, 1], [0.86, -0.36, 2.6, 1]] as const) {
    const wireframe: P[][] = [
      [[-0.032, 0], [0.032, 0], [0.043, 0.085], [-0.043, 0.085], [-0.032, 0]],
      curve([-0.043, 0.085], [0, 0.142], [0.043, 0.085]),
      curve([-0.018, 0.112], [0, 0.185], [0.018, 0.112]),
      [[0, 0], [0, 0.03]],
    ];
    for (const line of wireframe) for (const [px, py] of along(line, 0.0019 * lz)) add(lx + px * size, ly + py * size, lz, "#ffb861", 0.5);
    for (let i = 0; i < 7; i++) add(lx + (roll() - 0.5) * 0.006, ly + 0.03 + i * 0.0045, lz, i < 4 ? "#ffd98c" : "#fff4d8", 1.5);
  }

  // Everything over the water shows in it.
  for (const light of [...lights]) {
    if (light.z < 20 || (light.z > 420 && roll() < 0.62)) continue;
    const down = 2 * WATER - light.y;
    const parts = light.z < 200 ? 2 : 1;
    for (let i = 0; i < parts; i++) {
      add(light.x, down - (down - WATER) * roll() * 0.3 * (i % 2 ? 1 : -0.4), light.z, light.colour, (light.power * 0.34) / parts, { water: true, wheel: light.wheel });
    }
  }
  return lights;
}
