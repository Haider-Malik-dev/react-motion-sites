/** Joint angles in, joint positions out. Zero degrees hangs straight down; positive swings to the right. */

export type Pose = {
  /** Height of the hips above the floor. */
  hips: number;
  lean: number;
  head: number;
  armL: number;
  foreL: number;
  armR: number;
  foreR: number;
  legL: number;
  shinL: number;
  legR: number;
  shinR: number;
  /** 0 is a tight string, 1 is a cut one. */
  slack: number;
};

export type Point = { x: number; y: number };

export const SIZE = { torso: 118, shoulder: 40, hip: 20, upper: 66, fore: 64, thigh: 74, shin: 74, neck: 54 };

export const STANDING: Pose = {
  hips: 150,
  lean: 0,
  head: 0,
  armL: -14,
  foreL: -8,
  armR: 14,
  foreR: 8,
  legL: -5,
  shinL: -2,
  legR: 5,
  shinR: 2,
  slack: 0,
};

const swing = (from: Point, degrees: number, length: number): Point => {
  const a = (degrees * Math.PI) / 180;
  return { x: from.x + Math.sin(a) * length, y: from.y + Math.cos(a) * length };
};

export type Joints = Record<
  | "hips"
  | "chest"
  | "head"
  | "shoulderL"
  | "shoulderR"
  | "elbowL"
  | "elbowR"
  | "handL"
  | "handR"
  | "hipL"
  | "hipR"
  | "kneeL"
  | "kneeR"
  | "footL"
  | "footR",
  Point
>;

/** The floor is y = 0 and up is negative. */
export function joints(pose: Pose): Joints {
  const hips = { x: 0, y: -pose.hips };
  const chest = swing(hips, 180 - pose.lean, SIZE.torso);
  const across = (from: Point, d: number) => swing(from, 90 - pose.lean, d);
  const shoulderL = across(chest, -SIZE.shoulder);
  const shoulderR = across(chest, SIZE.shoulder);
  const elbowL = swing(shoulderL, pose.armL, SIZE.upper);
  const elbowR = swing(shoulderR, pose.armR, SIZE.upper);
  const hipL = across(hips, -SIZE.hip);
  const hipR = across(hips, SIZE.hip);
  const kneeL = swing(hipL, pose.legL, SIZE.thigh);
  const kneeR = swing(hipR, pose.legR, SIZE.thigh);
  return {
    hips,
    chest,
    head: swing(chest, 180 - pose.lean - pose.head, SIZE.neck),
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    handL: swing(elbowL, pose.foreL, SIZE.fore),
    handR: swing(elbowR, pose.foreR, SIZE.fore),
    hipL,
    hipR,
    kneeL,
    kneeR,
    footL: swing(kneeL, pose.shinL, SIZE.shin),
    footR: swing(kneeR, pose.shinR, SIZE.shin),
  };
}
