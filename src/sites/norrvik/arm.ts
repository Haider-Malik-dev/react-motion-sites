/** Where the robot arm is at any moment. Lengths are in the same units as the gear. */

/** Gear units in a metre. This makes the drive in the shoulder about 16 cm across. */
export const METRE = 19;
export const FLOOR = -7.4;
/** From the last joint to the middle of the load. */
export const TOOL = 2.7;
/** Radius of the column the arm stands on, and of the elbow's housing. */
export const COLUMN = 1.72;
export const ELBOW = 1.42;
/** Seconds to carry the load there and back. */
export const CYCLE = 15;

const STEEL = 7850; // kg per cubic metre

export type Links = { upper: number; fore: number };

export function links(reach: number): Links {
  const rest = reach * METRE - TOOL;
  return { upper: rest * 0.53, fore: rest * 0.47 };
}

/** The load is a steel billet, as tall as it is wide. */
export const billet = (kg: number) => Math.cbrt((4 * kg) / (Math.PI * STEEL)) * METRE;

export type Pose = { yaw: number; shoulder: number; elbow: number; wrist: number };
export type Moment = Pose & {
  /** Middle of the load: distance from the base's axis, height, and yaw. */
  load: { x: number; y: number; yaw: number };
  held: boolean;
  /** 0 is closed on the load, 1 is open. */
  grip: number;
};

/** Joint angles that put the load at (x, y) with the tool pointing straight down, elbow up. */
export function reachFor({ upper, fore }: Links, x: number, y: number): Omit<Pose, "yaw"> {
  const wy = y + TOOL;
  const far = Math.min(Math.hypot(x, wy), (upper + fore) * 0.9999);
  const bend = Math.acos((far * far - upper * upper - fore * fore) / (2 * upper * fore));
  const shoulder = Math.atan2(wy, x) + Math.atan2(fore * Math.sin(bend), upper + fore * Math.cos(bend));
  return { shoulder, elbow: -bend, wrist: -Math.PI / 2 - (shoulder - bend) };
}

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** One trip: lower, grip, lift, swing across, lower, let go, rise. `t` runs from 0 to 1. */
function trip(t: number) {
  const part = (from: number, to: number) => ease(Math.min(1, Math.max(0, (t - from) / (to - from))));
  return {
    across: part(0.36, 0.68),
    height: 1 - part(0, 0.16) + part(0.24, 0.4) - part(0.62, 0.78) + part(0.86, 1),
    grip: 1 - part(0.16, 0.22) + part(0.79, 0.85),
    held: t > 0.22 && t < 0.79,
  };
}

const NEAR = { x: 0.6, yaw: 0.34 };
const FAR = { x: 0.72, yaw: -0.3 };

export function moment(seconds: number, reach: number, kg: number): Moment {
  const l = links(reach);
  const span = l.upper + l.fore;
  const phase = ((seconds / CYCLE) % 1) * 2;
  const back = phase >= 1;
  const step = trip(phase % 1);
  const u = back ? 1 - step.across : step.across;
  const low = FLOOR + billet(kg) / 2;
  const x = span * (NEAR.x + (FAR.x - NEAR.x) * u);
  const yaw = NEAR.yaw + (FAR.yaw - NEAR.yaw) * u;
  const y = low + step.height * Math.min(span * 0.42, 6.5);
  const before = phase % 1 <= 0.22;
  const rest = back === before ? FAR : NEAR;
  return {
    yaw,
    ...reachFor(l, x, y),
    load: step.held ? { x, y, yaw } : { x: span * rest.x, y: low, yaw: rest.yaw },
    held: step.held,
    grip: step.grip,
  };
}
