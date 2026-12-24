/** A tower, the wind, and a ball on cables: two moving masses joined by a pendulum. Metres, tonnes and seconds. */

export const G = 9.81;
const TAU = Math.PI * 2;

export const TOWER = {
  height: 320,
  floors: 80,
  width: 36,
  /** The share of its mass that takes part in the sway, as felt at the top. */
  mass: 27_000,
  /** Steel, concrete and partitions rubbing together. A tall tower has very little of this. */
  damping: 0.01,
} as const;

/** A tall building sways about 46 / height times a second. A rule of thumb from measuring real ones. */
export const FREQUENCY = 46 / TOWER.height;
export const PERIOD = 1 / FREQUENCY;
const OMEGA = TAU * FREQUENCY;
const STIFFNESS = TOWER.mass * OMEGA * OMEGA;

export type Setting = {
  /** Mass of the ball. */
  tonnes: number;
  /** Length of its cables. */
  cable: number;
  /** Wind at the top of the tower, in metres a second. */
  wind: number;
};

export const LIMITS = {
  tonnes: { min: 50, max: 800, step: 10 },
  cable: { min: 8, max: 16, step: 0.1 },
  wind: { min: 10, max: 50, step: 1 },
} as const;

/** How long the cables must be for the ball to swing in time with the tower (Den Hartog, 1934). */
export function bestCable(tonnes: number): number {
  const omega = OMEGA / (1 + tonnes / TOWER.mass);
  return G / (omega * omega);
}

export const DEFAULTS: Setting = { tonnes: 400, cable: 12.4, wind: 35 };

/** Radius of a solid steel ball. */
export const ballRadius = (tonnes: number) => Math.cbrt((3 * tonnes) / (4 * Math.PI * 7.85));

/** The pistons are set for the mass of the ball, again after Den Hartog. */
export function pistons(tonnes: number): number {
  const mu = tonnes / TOWER.mass;
  return Math.sqrt((3 * mu) / (8 * (1 + mu) ** 3));
}

// ---- Wind

/** Eddies peel off alternate sides this often. 0.12 is the usual number for a square plan. */
export const eddies = (wind: number) => (0.12 * wind) / TOWER.width;
/** The wind at which the eddies keep time with the tower. */
export const WORST_WIND = (FREQUENCY * TOWER.width) / 0.12;

/** Sideways force on the tower, in kilonewtons felt at the top, and how it is spread over frequencies. */
function push(wind: number) {
  const pressure = 0.0006 * wind * wind;
  const area = TOWER.width * TOWER.height;
  // Rounded corners and a twist keep the eddies weak and out of step from floor to floor.
  const eddy = pressure * area * 0.0265;
  const gust = pressure * area * 0.0125;
  const centre = eddies(wind);
  const spread = 0.24;
  /** Power for each hertz. */
  return (f: number) =>
    ((eddy * eddy) / (Math.sqrt(Math.PI) * spread * centre)) * Math.exp(-(((1 - f / centre) / spread) ** 2)) +
    ((gust * gust) / 0.05) * (1 + 1.5 * (f / 0.05)) ** (-5 / 3);
}

/** How far the tower and the ball move for a steady push of 1 kN at one frequency. The ball is measured from the tower. */
export function response(f: number, tonnes: number, cable: number) {
  const w = TAU * f;
  const stiff = STIFFNESS - TOWER.mass * w * w;
  const rub = 2 * TOWER.damping * OMEGA * TOWER.mass * w;
  if (tonnes === 0) return { tower: 1 / Math.hypot(stiff, rub), ball: 0, lag: 0 };
  const own = Math.sqrt(G / cable);
  // Ball: y = x * w^2 / (own^2 - w^2 + 2i z own w)
  const re = own * own - w * w;
  const im = 2 * pistons(tonnes) * own * w;
  const size = re * re + im * im;
  const [yRe, yIm] = [(w * w * re) / size, (-w * w * im) / size];
  // Tower: (stiff + i rub) x - m w^2 (x + y) = F
  const towerRe = stiff - tonnes * w * w * (1 + yRe);
  const towerIm = rub - tonnes * w * w * yIm;
  const tower = 1 / Math.hypot(towerRe, towerIm);
  return { tower, ball: tower * Math.hypot(yRe, yIm), lag: -Math.atan2(yIm, yRe) };
}

const FROM = 0.004;
const TO = 0.5;
const STEPS = 1200;

/** Typical movement in a storm: the root mean square of the tower, the ball, the ball's speed and the tower's acceleration. */
export function storm({ tonnes, cable, wind }: Setting) {
  const force = push(wind);
  const step = (TO - FROM) / STEPS;
  let tower = 0;
  let ball = 0;
  let speed = 0;
  let shake = 0;
  for (let i = 0; i < STEPS; i++) {
    const f = FROM + (i + 0.5) * step;
    const r = response(f, tonnes, cable);
    const power = force(f) * step;
    tower += r.tower ** 2 * power;
    ball += r.ball ** 2 * power;
    speed += (r.ball * TAU * f) ** 2 * power;
    shake += (r.tower * (TAU * f) ** 2) ** 2 * power;
  }
  return { tower: Math.sqrt(tower), ball: Math.sqrt(ball), speed: Math.sqrt(speed), shake: Math.sqrt(shake) };
}

/** The biggest swing in ten minutes is about this many times the typical one. */
const PEAK = 3.2;

export type Result = {
  /** Biggest sway at the top, in centimetres each way. */
  sway: number;
  /** The most the top floor accelerates, in thousandths of gravity. */
  shake: number;
  /** The furthest the ball swings, in metres each way. */
  swing: number;
};

export function result(setting: Setting): Result {
  const { tower, ball, shake } = storm(setting);
  return { sway: tower * PEAK * 100, shake: ((shake * PEAK) / G) * 1000, swing: ball * PEAK };
}

/** The heat the pistons make in a storm, on average, in kilowatts. */
export function heat(setting: Setting): number {
  const own = Math.sqrt(G / setting.cable);
  return 2 * pistons(setting.tonnes) * own * setting.tonnes * storm(setting).speed ** 2;
}

export const without = (setting: Setting) => result({ ...setting, tonnes: 0 });

// ---- What people put up with

/** Limits in common use in North America, in thousandths of gravity: 10 to 15 for homes, 20 to 25 for offices. */
export const VERDICTS = [
  { from: 0, name: "Calm enough for homes" },
  { from: 10, name: "At the limit for homes" },
  { from: 15, name: "Too much for homes" },
  { from: 20, name: "At the limit for offices" },
  { from: 25, name: "Too much for offices" },
] as const;

export const verdict = (shake: number) => VERDICTS.findLast((v) => shake >= v.from)!.name;

export function advice(setting: Setting): string {
  const best = bestCable(setting.tonnes);
  const off = setting.cable - best;
  if (Math.abs(off) > 0.75) {
    const late = off > 0;
    return `These cables are ${Math.abs(off).toFixed(1)} m too ${late ? "long" : "short"}, so the ball swings too ${late ? "slowly" : "fast"} to keep time with the tower. Try ${best.toFixed(1)} m.`;
  }
  const { swing } = result(setting);
  if (swing > 2.5) return `The ball would swing ${swing.toFixed(1)} m each way and hit its buffers. A heavier ball swings less.`;
  if (Math.abs(setting.wind - WORST_WIND) < 3) {
    const less = 1 - result(setting).shake / without(setting).shake;
    return `Near ${Math.round(WORST_WIND)} m/s the eddies keep time with the tower. The ball takes away ${Math.round(less * 100)}% of the movement.`;
  }
  if (setting.wind < 20) return "In a breeze like this the tower hardly needs the ball.";
  return "The ball swings in time with the tower, and pulls against it.";
}

export function asText(setting: Setting): string {
  const now = result(setting);
  const bare = without(setting);
  return [
    `${setting.tonnes} t ball on ${setting.cable.toFixed(1)} m cables, wind ${setting.wind} m/s`,
    `Sway at the top: ${now.sway.toFixed(0)} cm each way (${bare.sway.toFixed(0)} cm without the ball)`,
    `Acceleration: ${now.shake.toFixed(0)} milli-g (${bare.shake.toFixed(0)} without)`,
    `Ball swings ${now.swing.toFixed(1)} m each way`,
  ].join("\n");
}

export function fromSearch(search: string): Setting {
  const query = new URLSearchParams(search);
  const read = (key: keyof Setting) => {
    const { min, max } = LIMITS[key];
    const value = Number(query.get(key));
    return query.has(key) && value >= min && value <= max ? value : DEFAULTS[key];
  };
  return { tonnes: read("tonnes"), cable: read("cable"), wind: read("wind") };
}

export const toSearch = ({ tonnes, cable, wind }: Setting) => `?tonnes=${tonnes}&cable=${cable}&wind=${wind}`;

// ---- Moving picture

/** The storm as a sum of waves, the same every time. They crowd round the tower's own rhythm, where they matter most. */
const WAVES = Array.from({ length: 64 }, (_, i) => {
  const at = (k: number) => {
    const u = k / 32 - 1;
    return FREQUENCY * Math.exp(1.6 * u * Math.abs(u));
  };
  return { f: at(i + 0.5), width: at(i + 1) - at(i), phase: ((i * 0.754877) % 1) * TAU };
});

export type State = {
  time: number;
  /** Tower, ball measured from the tower, and the same tower without a ball: place and speed. */
  x: number;
  vx: number;
  y: number;
  vy: number;
  bare: number;
  vBare: number;
};

export const still = (): State => ({ time: 0, x: 0, vx: 0, y: 0, vy: 0, bare: 0, vBare: 0 });

/** The push at one moment. `steady` 1 is a pure rhythm at the tower's own pace, 0 is the real storm. */
export function force(time: number, wind: number, steady: number): number {
  const power = push(wind);
  let gusts = 0;
  if (steady < 1) for (const { f, width, phase } of WAVES) gusts += Math.sqrt(2 * power(f) * width) * Math.sin(TAU * f * time + phase);
  return gusts * (1 - steady) + steady * 470 * Math.sin(OMEGA * time);
}

/** The state of things at `time`, after the wind has blown for long enough to forget how it started. */
export function settled(setting: Setting, time: number, steady = 0): State {
  const s = { ...still(), time: time - 420 };
  advance(s, setting, 420, steady);
  return s;
}

/** Moves everything on by `seconds`. */
export function advance(s: State, setting: Setting, seconds: number, steady = 0) {
  const steps = Math.max(1, Math.ceil(seconds / 0.04));
  const dt = seconds / steps;
  const { tonnes, cable, wind } = setting;
  const own = Math.sqrt(G / cable);
  const spring = tonnes * own * own;
  const rub = 2 * pistons(tonnes) * own * tonnes;
  const drag = 2 * TOWER.damping * OMEGA * TOWER.mass;
  for (let i = 0; i < steps; i++) {
    const push = force(s.time, wind, steady);
    const pull = spring * s.y + rub * s.vy;
    const ax = (push + pull - STIFFNESS * s.x - drag * s.vx) / TOWER.mass;
    const ay = -pull / tonnes - ax;
    s.vx += ax * dt;
    s.vy += ay * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vBare += ((push - STIFFNESS * s.bare - drag * s.vBare) / TOWER.mass) * dt;
    s.bare += s.vBare * dt;
    s.time += dt;
  }
}

/** The force of the ball on the tower, in kilonewtons. */
export function pull(s: State, { tonnes, cable }: Setting): number {
  const own = Math.sqrt(G / cable);
  return tonnes * own * own * s.y + 2 * pistons(tonnes) * own * tonnes * s.vy;
}
