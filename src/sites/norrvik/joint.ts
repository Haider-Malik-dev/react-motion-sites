/** Sums for one joint: what it takes to hold a load straight out, and to lift it. */

import { RATIOS, type Ratio } from "./gear";

export type Joint = { kg: number; reach: number; rpm: number; ratio: Ratio };

export const LIMITS = {
  kg: { min: 1, max: 20, step: 0.5 },
  reach: { min: 0.6, max: 1.6, step: 0.05 },
  rpm: { min: 2, max: 40, step: 1 },
} as const;

export const DEFAULTS: Joint = { kg: 5, reach: 0.85, rpm: 20, ratio: 50 };

/** Assumptions, all shown on the page. */
export const GRAVITY = 9.81;
export const EFFICIENCY = 0.7;
export const MOTOR_LIMIT = 4000;

export type Sizing = {
  /** Newtons: the weight of the load. */
  weight: number;
  /** Newton metres at the joint with the arm straight out. */
  torque: number;
  motorRpm: number;
  /** Newton metres at the motor. */
  motorTorque: number;
  /** Watts while lifting at that point. */
  power: number;
};

export function size({ kg, reach, rpm, ratio }: Joint): Sizing {
  const weight = kg * GRAVITY;
  const torque = weight * reach;
  const motorTorque = torque / (ratio * EFFICIENCY);
  const motorRpm = rpm * ratio;
  return { weight, torque, motorRpm, motorTorque, power: (motorTorque * motorRpm * Math.PI) / 30 };
}

/** The highest ratio that keeps the motor within its limit. It needs the least torque from the motor. */
export function highestRatio(rpm: number): Ratio {
  return RATIOS.findLast((ratio) => rpm * ratio <= MOTOR_LIMIT) ?? RATIOS[0];
}

export function advice(joint: Joint): string {
  const { motorRpm } = size(joint);
  const best = highestRatio(joint.rpm);
  // Non-breaking spaces keep a number and its unit on one line.
  const limit = `${MOTOR_LIMIT.toLocaleString("en-GB")}\u00a0rpm`;
  if (motorRpm > MOTOR_LIMIT) {
    return `The motor would have to run faster than ${limit}. At this joint speed, ${best}:1 is the highest ratio that fits.`;
  }
  if (best === joint.ratio) {
    return `This is the highest ratio that keeps the motor within ${limit}, so the motor can be as small as possible.`;
  }
  return `You could go up to ${best}:1 and stay within ${limit}. The motor would need ${size({ ...joint, ratio: best }).motorTorque.toFixed(2)}\u00a0N·m.`;
}

const within = (value: number, { min, max, step }: { min: number; max: number; step: number }) =>
  value >= min && value <= max ? Number((min + Math.round((value - min) / step) * step).toFixed(2)) : null;

/** Reads a joint from the address, and falls back to the default for anything missing or damaged. */
export function fromSearch(search: string): Joint {
  const params = new URLSearchParams(search);
  const read = (key: "kg" | "reach" | "rpm") => {
    const text = params.get(key);
    return (text ? within(Number(text), LIMITS[key]) : null) ?? DEFAULTS[key];
  };
  const ratio = RATIOS.find((r) => String(r) === params.get("ratio")) ?? DEFAULTS.ratio;
  return { kg: read("kg"), reach: read("reach"), rpm: read("rpm"), ratio };
}

export const toSearch = ({ kg, reach, rpm, ratio }: Joint) => `?kg=${kg}&reach=${reach}&rpm=${rpm}&ratio=${ratio}`;

export function asText(joint: Joint): string {
  const s = size(joint);
  return [
    `Load: ${joint.kg} kg at ${joint.reach} m`,
    `Joint speed: ${joint.rpm} rpm`,
    `Ratio: ${joint.ratio}:1`,
    `Torque at the joint: ${s.torque.toFixed(1)} N·m`,
    `Motor speed: ${s.motorRpm} rpm`,
    `Motor torque: ${s.motorTorque.toFixed(2)} N·m`,
    `Motor power while lifting: ${s.power.toFixed(0)} W`,
    `Assumes ${EFFICIENCY * 100}% efficiency. Leaves out the weight of the arm itself.`,
  ].join("\n");
}
