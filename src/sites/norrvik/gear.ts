/**
 * The geometry of a strain wave gear, in units of the ring's pitch radius.
 *
 * The cup has two teeth fewer than the ring. An oval plug pushes its rim outwards at two opposite
 * points, so it meshes only there. Each turn of the plug leaves the cup two teeth behind.
 */

export const RATIOS = [30, 50, 80, 100, 120, 160] as const;
export type Ratio = (typeof RATIOS)[number];

export type Gear = {
  ratio: number;
  cupTeeth: number;
  ringTeeth: number;
  /** Tooth size: pitch diameter divided by the number of teeth. */
  module: number;
  cupRadius: number;
  ringRadius: number;
  /** How far the plug pushes the rim out, and pulls it in a quarter turn away. */
  bend: number;
};

export function gear(ratio: number): Gear {
  const cupTeeth = ratio * 2;
  const ringTeeth = cupTeeth + 2;
  const module = 2 / ringTeeth;
  return { ratio, cupTeeth, ringTeeth, module, cupRadius: cupTeeth / ringTeeth, ringRadius: 1, bend: module };
}

/** Angle of the cup for a given angle of the motor. It turns slowly, and backwards. */
export const cupAngle = (g: Gear, motor: number) => -motor / g.ratio;

// Tooth proportions. Heights are in modules, half widths in fractions of the tooth pitch.
const TIP = 0.8;
const ROOT = 0.95;
const HALF_AT_TIP = 0.13;
const HALF_AT_PITCH = 0.2325;
const HALF_AT_ROOT = HALF_AT_PITCH + ((HALF_AT_PITCH - HALF_AT_TIP) * ROOT) / TIP;

/** Half the width of a tooth at a height above its pitch line, in fractions of the pitch. */
export function halfWidth(height: number): number {
  return HALF_AT_PITCH - ((HALF_AT_PITCH - HALF_AT_TIP) * height) / TIP;
}

export type Point = [x: number, y: number];

const polar = (r: number, a: number): Point => [r * Math.cos(a), r * Math.sin(a)];

/** Teeth pointing outwards for the cup (`out` = 1) or inwards for the ring (`out` = -1). */
function teeth(count: number, radius: number, module: number, out: 1 | -1, phase: number): Point[] {
  const step = (Math.PI * 2) / count;
  const tip = radius + out * TIP * module;
  const root = radius - out * ROOT * module;
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i + phase) * step;
    points.push(
      polar(root, a - HALF_AT_ROOT * step),
      polar(tip, a - HALF_AT_TIP * step),
      polar(tip, a + HALF_AT_TIP * step),
      polar(root, a + HALF_AT_ROOT * step),
    );
  }
  return points;
}

/** The cup's outline while it is still round. */
export const cupTeeth = (g: Gear) => teeth(g.cupTeeth, g.cupRadius, g.module, 1, 0);

/** The ring's inner outline. Offset by half a tooth, so a cup tooth meets a gap at angle 0. */
export const ringTeeth = (g: Gear) => teeth(g.ringTeeth, g.ringRadius, g.module, -1, 0.5);

export const cupRoot = (g: Gear) => g.cupRadius - ROOT * g.module;
export const cupTip = (g: Gear) => g.cupRadius + TIP * g.module;
export const ringTip = (g: Gear) => g.ringRadius - TIP * g.module;
export const ringRoot = (g: Gear) => g.ringRadius + ROOT * g.module;

/**
 * Where a point of the round cup ends up once the plug has bent it. The rim keeps its length, so a
 * point also slides a little along it. The 3D cup does the same sum on the graphics card.
 */
export function bendPoint(g: Gear, r: number, angle: number, motor: number, amount = 1): { r: number; angle: number } {
  const turned = angle + cupAngle(g, motor);
  const from = 2 * (turned - motor);
  return {
    r: r + amount * g.bend * Math.cos(from),
    angle: turned - (amount * g.bend * Math.sin(from)) / (2 * g.cupRadius),
  };
}

/** Space left between a point of the cup and the ring's teeth, in modules. Negative means a clash. */
export function clearance(g: Gear, r: number, angle: number): number {
  const height = (g.ringRadius - r) / g.module; // Above the ring's pitch line, towards the centre.
  if (height >= TIP) return height - TIP;
  const inPitches = (angle * g.ringTeeth) / (Math.PI * 2) - 0.5;
  const fromTooth = Math.abs(inPitches - Math.round(inPitches));
  return (fromTooth - halfWidth(height)) * Math.PI;
}

/** The parts inside the cup, from its thin wall inwards. */
export const wallInside = (g: Gear) => cupRoot(g) - 0.026;
export const ballCircle = (g: Gear) => wallInside(g) - 0.104;
export const plugRadius = (g: Gear) => ballCircle(g) - 0.066;

/** How much longer the plug is than it is wide, as a fraction. */
export const ovalness = (g: Gear) => (plugRadius(g) + g.bend) / (plugRadius(g) - g.bend) - 1;

const close = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)}`).join("L")}Z`;

/** How near a tooth has to be to an end of the oval to count, as the cosine of twice the angle. */
const CONTACT = 0.82;

/** The bent cup, the ring and the plug as SVG paths, for flat drawings. */
export const cupPath = (g: Gear, motor: number) =>
  close(
    cupTeeth(g).map(([x, y]) => {
      const at = bendPoint(g, Math.hypot(x, y), Math.atan2(y, x), motor);
      return polar(at.r, at.angle);
    }),
  );
/** Only the cup teeth that are touching the ring. */
export function contactPath(g: Gear, motor: number): string {
  const outline = cupTeeth(g).map(([x, y]) => bendPoint(g, Math.hypot(x, y), Math.atan2(y, x), motor));
  let path = "";
  for (let i = 0; i < outline.length; i += 4) {
    const tooth = outline.slice(i, i + 4);
    const middle = (tooth[1]!.angle + tooth[2]!.angle) / 2;
    if (Math.cos(2 * (middle - motor)) > CONTACT) path += close(tooth.map((p) => polar(p.r, p.angle)));
  }
  return path;
}
export const ringPath = (g: Gear) => close(ringTeeth(g));
export const ovalPath = (g: Gear, radius: number, motor: number) =>
  close(
    Array.from({ length: 120 }, (_, i) => {
      const a = (i / 120) * Math.PI * 2;
      return polar(radius + g.bend * Math.cos(2 * (a - motor)), a);
    }),
  );
