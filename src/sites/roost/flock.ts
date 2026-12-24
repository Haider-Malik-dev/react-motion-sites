/**
 * The birds. Each one steers by its seven nearest neighbours, which is how many real starlings keep track of
 * (Ballerini and others, 2008). Nobody leads; the shapes come out of that.
 */

import { clamp01, mix } from "../../shared/story";

export const NEIGHBOURS = 7;
/** Birds fly between these speeds, in metres a second. */
const SLOW = 7;
const FAST = 17;
const CRUISE = 11;
/** How far the falcon's scare reaches. */
export const SCARE = 15;
/** New neighbours are looked up for one bird in this many each step. The rest keep the ones they had. */
const SHIFTS = 6;
const CELL = 2.4;
const TABLE = 1 << 15;

export type Mode = "fly" | "word" | "roost";

export type Air = {
  /** Seconds since the start. */
  time: number;
  /** How far from side to side the flock may roam, from 0 to 1. Narrow screens need less. */
  roam: number;
  falcon: { x: number; y: number; z: number } | null;
};

/** The path the front of the flock takes. */
export const wander = (t: number): [x: number, y: number, z: number] => [
  25 * Math.sin(t * 0.24) + 10 * Math.sin(t * 0.53 + 1),
  23 + 6 * Math.sin(t * 0.37 + 0.6) + 3 * Math.sin(t * 0.83),
  8 * Math.sin(t * 0.31 + 2),
];

/** Birds further back head for where the front was a moment ago, so the flock draws out along its own path. */
const TRAIL = 5;
const PLACES = 32;

const slot = (x: number, y: number, z: number) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (TABLE - 1);

export function createFlock(count: number, random: () => number = Math.random) {
  const p = new Float32Array(count * 3);
  const v = new Float32Array(count * 3);
  /** 0 is calm and 1 is startled. It passes from bird to bird, which makes the dark bands that run through a flock. */
  const alarm = new Float32Array(count);
  const goal = new Float32Array(count * 3);
  /** When each bird sets off for its place, in seconds after it is told to. */
  const wait = new Float32Array(count);
  /** 1 once a bird is down in the reeds. */
  const asleep = new Float32Array(count);
  const near = new Int32Array(count * NEIGHBOURS).fill(-1);
  const quirk = new Float32Array(count);
  const trail = new Float32Array(PLACES * 3);
  let mode: Mode = "fly";
  let since = 0;
  let shift = 0;

  const [cx, cy, cz] = wander(0);
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(random());
    p[i * 3] = cx + Math.cos(a) * r * 17;
    p[i * 3 + 1] = cy + (random() - 0.5) * 9;
    p[i * 3 + 2] = cz + Math.sin(a) * r * 12;
    v[i * 3] = CRUISE * (0.8 + random() * 0.2);
    v[i * 3 + 1] = (random() - 0.5) * 2;
    v[i * 3 + 2] = (random() - 0.5) * 4;
    quirk[i] = random();
  }

  // Birds sorted by the box of air they are in, with their positions copied in that order. Reading them one
  // after another is several times faster than hopping about.
  const first = new Int32Array(TABLE + 1);
  const box = new Int32Array(count);
  const who = new Int32Array(count);
  const px = new Float32Array(count);
  const py = new Float32Array(count);
  const pz = new Float32Array(count);

  function sortIntoBoxes() {
    first.fill(0);
    for (let i = 0; i < count; i++) {
      const s = slot(Math.floor(p[i * 3]! / CELL), Math.floor(p[i * 3 + 1]! / CELL), Math.floor(p[i * 3 + 2]! / CELL));
      box[i] = s;
      first[s] = first[s]! + 1;
    }
    let sum = 0;
    for (let s = 0; s <= TABLE; s++) {
      sum += first[s]!;
      first[s] = sum;
    }
    for (let i = count - 1; i >= 0; i--) {
      const at = first[box[i]!]! - 1;
      first[box[i]!] = at;
      who[at] = i;
      px[at] = p[i * 3]!;
      py[at] = p[i * 3 + 1]!;
      pz[at] = p[i * 3 + 2]!;
    }
  }

  const best = new Float64Array(NEIGHBOURS);
  const visited = new Int32Array(27);

  /** Finds the seven nearest birds within reach of bird `i`. */
  function lookRound(i: number) {
    const x = p[i * 3]!;
    const y = p[i * 3 + 1]!;
    const z = p[i * 3 + 2]!;
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    const gz = Math.floor(z / CELL);
    const row = i * NEIGHBOURS;
    let found = 0;
    let boxes = 0;
    let limit = CELL * CELL;
    for (let a = 0; a < 27; a++) {
      const s = slot(gx + (a % 3) - 1, gy + (((a / 3) | 0) % 3) - 1, gz + ((a / 9) | 0) - 1);
      // Two boxes can share a slot. Look in it once.
      let again = false;
      for (let k = 0; k < boxes; k++) if (visited[k] === s) again = true;
      if (again) continue;
      visited[boxes++] = s;
      for (let at = first[s]!, end = first[s + 1]!; at < end; at++) {
        const dx = px[at]! - x;
        const dy = py[at]! - y;
        const dz = pz[at]! - z;
        const d = dx * dx + dy * dy + dz * dz;
        if (d >= limit) continue;
        const j = who[at]!;
        if (j === i) continue;
        let k = found < NEIGHBOURS ? found++ : NEIGHBOURS - 1;
        while (k > 0 && best[k - 1]! > d) {
          best[k] = best[k - 1]!;
          near[row + k] = near[row + k - 1]!;
          k--;
        }
        best[k] = d;
        near[row + k] = j;
        if (found === NEIGHBOURS) limit = best[NEIGHBOURS - 1]!;
      }
    }
    for (let k = found; k < NEIGHBOURS; k++) near[row + k] = -1;
  }

  function step(dt: number, { time, roam, falcon }: Air) {
    since += dt;
    if (mode !== "word") {
      sortIntoBoxes();
      shift = (shift + 1) % SHIFTS;
      for (let i = shift; i < count; i += SHIFTS) if (asleep[i] === 0) lookRound(i);
    }
    for (let k = 0; k < PLACES; k++) {
      const [wide, up, deep] = wander(time - (k / (PLACES - 1)) * TRAIL);
      trail[k * 3] = wide * roam;
      trail[k * 3 + 1] = up;
      trail[k * 3 + 2] = deep;
    }
    // Every few seconds something startles one bird, and the turn runs through the rest.
    if (mode === "fly" && random() < dt * 0.3) alarm[Math.floor(random() * count)] = 1;
    const calm = Math.exp(-dt * 1.7);

    for (let i = 0; i < count; i++) {
      const a = i * 3;
      const x = p[a]!;
      const y = p[a + 1]!;
      const z = p[a + 2]!;
      let vx = v[a]!;
      let vy = v[a + 1]!;
      let vz = v[a + 2]!;
      let ax = 0;
      let ay = 0;
      let az = 0;
      let top = FAST;
      let least = SLOW;
      const going = mode !== "fly" && since > wait[i]!;

      if (asleep[i]! > 0) {
        if (mode === "roost") {
          v[a] = v[a + 1] = v[a + 2] = 0;
          alarm[i] = 0;
          continue;
        }
        if (mode === "fly" && since < wait[i]!) continue;
        // Up out of the reeds, all at once.
        asleep[i] = 0;
        vy = 11 + quirk[i]! * 5;
        vx = (quirk[i]! - 0.5) * 9;
      }

      if (going) {
        const gx = goal[a]!;
        const gy = goal[a + 1]!;
        const gz = goal[a + 2]!;
        if (mode === "word") {
          // Hold a place in the letter, but keep circling it: a starling cannot hover.
          const turn = time * (3.4 + quirk[i]! * 2) + i;
          const tx = gx + Math.cos(turn) * 0.34 - x;
          const ty = gy + Math.sin(turn) * 0.3 - y;
          const tz = gz + Math.sin(turn * 0.7) * 0.5 - z;
          const pull = 13 * clamp01((since - wait[i]!) * 0.7);
          ax += tx * pull - vx * 6.4;
          ay += ty * pull - vy * 6.4;
          az += tz * pull - vz * 6.4;
          top = 46;
          least = 0;
        } else {
          const dx = gx - x;
          const dy = gy - y;
          const dz = gz - z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
          if (d < 0.9) {
            asleep[i] = 1;
            p[a] = gx;
            p[a + 1] = gy;
            p[a + 2] = gz;
            continue;
          }
          // Pour down towards the reeds, faster while there is far to go.
          const speed = mix(6, 21, clamp01(d / 24));
          const swirl = Math.min(1, d / 14) * 6;
          ax += ((dx / d) * speed - vx) * 2.6 - (dz / d) * swirl;
          ay += ((dy / d) * speed - vy) * 2.6;
          az += ((dz / d) * speed - vz) * 2.6 + (dx / d) * swirl;
          top = 22;
          least = 3;
        }
      } else {
        let n = 0;
        let sx = 0, sy = 0, sz = 0, wx = 0, wy = 0, wz = 0, scared = 0;
        for (let k = 0; k < NEIGHBOURS; k++) {
          const j = near[i * NEIGHBOURS + k]!;
          if (j < 0) break;
          const b = j * 3;
          const dx = p[b]! - x;
          const dy = p[b + 1]! - y;
          const dz = p[b + 2]! - z;
          const d = dx * dx + dy * dy + dz * dz + 0.02;
          sx += dx;
          sy += dy;
          sz += dz;
          wx += v[b]!;
          wy += v[b + 1]!;
          wz += v[b + 2]!;
          if (d < 1.7) {
            // Too close.
            const push = (5.2 * (1.7 - d)) / d;
            ax -= dx * push;
            ay -= dy * push;
            az -= dz * push;
          }
          if (alarm[j]! > scared) scared = alarm[j]!;
          n++;
        }
        if (n) {
          ax += (wx / n - vx) * 2.3 + (sx / n) * 1.25;
          ay += (wy / n - vy) * 2.3 + (sy / n) * 1.25;
          az += (wz / n - vz) * 2.3 + (sz / n) * 1.25;
          if (scared > alarm[i]! + 0.12) alarm[i] = scared * 0.965;
        }
        // Stay near the others: the further out a bird is, the harder it turns back.
        const q = quirk[i]!;
        const k = ((q * q * (PLACES - 1)) | 0) * 3;
        const dx = trail[k]! - x;
        const dy = trail[k + 1]! - y;
        const dz = trail[k + 2]! - z;
        const d = Math.sqrt(dx * dx + dy * dy * 3.6 + dz * dz * 1.5) + 1e-6;
        const loose = 5 + 4 * Math.sin(time * 0.6 + q * 5);
        const home = n < 3 ? 14 : 15 * clamp01((d - loose) / 24) + 1.4;
        ax += (dx / d) * home;
        ay += (dy / d) * home * 1.35;
        az += (dz / d) * home;
        // Slow swells in the air, so the flock keeps folding over itself.
        ax += 2.5 * Math.sin(z * 0.13 + time * 0.7 + y * 0.09);
        ay += 1.9 * Math.sin(x * 0.11 + time * 0.9);
        az += 2.5 * Math.sin(y * 0.17 - time * 0.6 + x * 0.05);
        if (y < 9) ay += (9 - y) * 2.6;
      }

      if (falcon && asleep[i] === 0) {
        const dx = x - falcon.x;
        const dy = y - falcon.y;
        // The falcon follows the pointer, which has no depth, so it counts for less front to back.
        const dz = (z - falcon.z) * 0.55;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
        if (d < SCARE) {
          const push = (mode === "word" ? 150 : 95) * (1 - d / SCARE) ** 2;
          ax += (dx / d) * push;
          ay += (dy / d) * push;
          az += (dz / d) * push;
          alarm[i] = Math.max(alarm[i]!, 1 - d / SCARE);
          top = Math.max(top, 24);
        }
      }

      vx += ax * dt;
      vy += ay * dt;
      vz += az * dt;
      const speed = Math.sqrt(vx * vx + vy * vy + vz * vz) + 1e-6;
      const kept = Math.min(top, Math.max(least, speed)) / speed;
      v[a] = vx *= kept;
      v[a + 1] = vy *= kept;
      v[a + 2] = vz *= kept;
      p[a] = x + vx * dt;
      p[a + 1] = Math.max(0.3, y + vy * dt);
      p[a + 2] = z + vz * dt;
      alarm[i] = alarm[i]! * calm;
    }
  }

  return {
    count,
    p,
    v,
    alarm,
    asleep,
    near,
    quirk,
    get mode() {
      return mode;
    },
    /** Seconds since the birds were last told something new. */
    get since() {
      return since;
    },
    step,
    lookRound: (i: number) => {
      sortIntoBoxes();
      lookRound(i);
    },
    /** Lets the birds do as they like. Any in the reeds get up over the next second or so. */
    fly() {
      if (mode === "fly") return;
      mode = "fly";
      since = 0;
      for (let i = 0; i < count; i++) wait[i] = quirk[i]! * 1.6;
    },
    /** Gives every bird a place: letters to form, or a reed to sleep on. */
    send(to: "word" | "roost", places: Float32Array, late: number) {
      mode = to;
      since = 0;
      goal.set(match(p, places));
      for (let i = 0; i < count; i++) wait[i] = quirk[i]! * late;
    },
    /** Puts every bird straight where it is going, for people who ask for less motion. */
    arrive() {
      for (let i = 0; i < count * 3; i++) {
        p[i] = goal[i]!;
        v[i] = i % 3 === 0 ? 2 : 0;
      }
      for (let i = 0; i < count; i++) asleep[i] = mode === "roost" ? 1 : 0;
    },
    isDown: () => asleep.reduce((sum, a) => sum + a, 0) / count,
  };
}

export type Flock = ReturnType<typeof createFlock>;

/**
 * Pairs birds with places so that few paths cross: both are cut into columns from left to right, and each
 * column is matched from bottom to top.
 */
export function match(birds: Float32Array, places: Float32Array): Float32Array {
  const count = birds.length / 3;
  const columns = Math.max(1, Math.round(Math.sqrt(count / 3)));
  const order = (from: Float32Array) => {
    const ids = Array.from({ length: count }, (_, i) => i).sort((a, b) => from[a * 3]! - from[b * 3]!);
    const size = Math.ceil(count / columns);
    const sorted: number[] = [];
    for (let c = 0; c < columns; c++) sorted.push(...ids.slice(c * size, (c + 1) * size).sort((a, b) => from[a * 3 + 1]! - from[b * 3 + 1]!));
    return sorted;
  };
  const who = order(birds);
  const where = order(places);
  const out = new Float32Array(places.length);
  who.forEach((bird, i) => out.set(places.subarray(where[i]! * 3, where[i]! * 3 + 3), bird * 3));
  return out;
}

/** Spreads `count` places evenly over the marked squares of a grid. Returns x and y from 0 to 1, y up. */
export function fill(mask: ArrayLike<number>, width: number, height: number, count: number, random: () => number = Math.random) {
  const marked: number[] = [];
  for (let i = 0; i < width * height; i++) if (mask[i]! > 0) marked.push(i);
  const out = new Float32Array(count * 2);
  if (!marked.length) return out;
  for (let i = 0; i < count; i++) {
    const at = marked[Math.floor(((i + random()) / count) * marked.length)]!;
    out[i * 2] = ((at % width) + random()) / width;
    out[i * 2 + 1] = 1 - (Math.floor(at / width) + random()) / height;
  }
  return out;
}
