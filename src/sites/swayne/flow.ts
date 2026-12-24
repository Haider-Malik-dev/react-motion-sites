/** Air moving round the tower, seen from above. The wind blows towards -z. Units are the scene's: 10 metres. */

const TAU = Math.PI * 2;
export const ROUND = 1.95;
/** Eddies shed from one side, then the other, in this many seconds of the moving picture. */
export type Eddies = { period: number; speed: number };

export type Velocity = [x: number, z: number];

/**
 * Smooth flow round a pillar, plus the trail of eddies behind it. Each eddy starts at the side of the pillar,
 * grows, and is carried away.
 */
export function velocity(x: number, z: number, time: number, { period, speed }: Eddies): Velocity {
  const r2 = Math.max(x * x + z * z, ROUND * ROUND * 0.72);
  const k = (speed * ROUND * ROUND) / (r2 * r2);
  let vx = k * 2 * x * z;
  let vz = -speed + k * (z * z - x * x);
  const half = period / 2;
  const last = Math.floor(time / half);
  for (let i = last; i > last - 9; i--) {
    const age = time - i * half;
    const side = i % 2 === 0 ? 1 : -1;
    const grown = Math.min(1, age / half) * Math.exp(-age / (period * 3.2));
    const ex = side * (1.25 + 0.1 * age);
    const ez = -ROUND * 0.9 - speed * 0.78 * Math.max(0, age - half * 0.35);
    const dx = x - ex;
    const dz = z - ez;
    const d2 = dx * dx + dz * dz;
    const turn = (side * grown * speed * 7.2 * (1 - Math.exp(-d2 / 1.5))) / (TAU * Math.max(d2, 0.02));
    vx += turn * dz;
    vz -= turn * dx;
  }
  return [vx, vz];
}
