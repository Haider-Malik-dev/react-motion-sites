/**
 * Floating ink as shapes. Every blob is an outline, and everything a marbler does moves the points of the
 * outlines without changing the area inside them, because ink on water cannot be squashed. The sums for the
 * drop and the comb follow Aubrey Jaffer's work on the mathematics of marbling.
 */

/** Points one after another: x, y, x, y. The last joins up with the first. */
export type Ring = Float32Array;
/** Most blobs have one ring. A letter such as "o" has a second one for its hole. */
export type Blob = { colour: string; rings: Ring[] };

/** The longest side a shape may have, in pixels, before it gets another point. */
const LONG = 7;
/** Sharp turns get more points, down to this length. */
const SHORT = 2.4;

export function circle(x: number, y: number, r: number, points = 40): Ring {
  const ring = new Float32Array(points * 2);
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    ring[i * 2] = x + Math.cos(a) * r;
    ring[i * 2 + 1] = y + Math.sin(a) * r;
  }
  return ring;
}

/** The area inside a ring. */
export function area(ring: Ring): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) sum += ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!;
  return Math.abs(sum) / 2;
}

/**
 * More ink arrives at one spot and pushes everything else outwards. `more` is the extra ink as radius squared.
 * Growing a drop in many small steps ends in exactly the same place as growing it in one.
 */
export function push(ring: Ring, x: number, y: number, more: number) {
  for (let i = 0; i < ring.length; i += 2) {
    const dx = ring[i]! - x;
    const dy = ring[i + 1]! - y;
    const d = dx * dx + dy * dy + 1e-6;
    const k = Math.sqrt(1 + more / d);
    ring[i] = x + dx * k;
    ring[i + 1] = y + dy * k;
  }
}

/** What is being dragged: one stylus, or a row of them set square to the way it faces. */
export type Rake = { size: number; teeth: number; gap: number };

/**
 * A stylus of width `size` moves by (mx, my) and drags the ink at (dx, dy) from it along. The ink pushed ahead
 * runs back round the sides, so nothing is squeezed. Keep each move under a third of `size`.
 */
function haul(dx: number, dy: number, mx: number, my: number, s: number, out: number[]) {
  const f = Math.exp(-(dx * dx + dy * dy) * s * 0.5);
  const turn = (mx * dy - my * dx) * s;
  out[0] = out[0]! + f * (mx - turn * dy);
  out[1] = out[1]! + f * (my + turn * dx);
}

const by = [0, 0];

/** Moves a rake whose middle is at (x, y) and which faces (fx, fy), a direction one long. */
export function drag(ring: Ring, x: number, y: number, mx: number, my: number, fx: number, fy: number, rake: Rake): boolean {
  const { size, teeth, gap } = rake;
  const s = 1 / (size * size);
  const half = ((teeth - 1) * gap) / 2;
  const far = size * 3.4;
  const reach = (half + far) ** 2;
  let touched = false;
  for (let i = 0; i < ring.length; i += 2) {
    const dx = ring[i]! - x;
    const dy = ring[i + 1]! - y;
    if (dx * dx + dy * dy > reach) continue;
    const ahead = dx * fx + dy * fy;
    if (ahead > far || ahead < -far) continue;
    by[0] = by[1] = 0;
    if (teeth === 1) haul(dx, dy, mx, my, s, by);
    else {
      // Only the teeth on either side of a point are near enough to matter.
      const k = Math.min(teeth - 2, Math.max(0, Math.floor((dy * fx - dx * fy + half) / gap)));
      for (const tooth of [k, k + 1]) {
        const aside = tooth * gap - half;
        haul(dx + fy * aside, dy - fx * aside, mx, my, s, by);
      }
    }
    ring[i] = ring[i]! + by[0]!;
    ring[i + 1] = ring[i + 1]! + by[1]!;
    touched = true;
  }
  return touched;
}

/** Adds points to long straight sides near a place about to be disturbed, or it would move their ends and not their middles. */
export function split(ring: Ring, x: number, y: number, reach: number, longest: number): Ring {
  const n = ring.length;
  room(n * 2 + 8);
  let out = 0;
  let any = false;
  for (let i = 0; i < n; i += 2) {
    const ax = ring[i]!;
    const ay = ring[i + 1]!;
    const j = i + 2 === n ? 0 : i + 2;
    const bx = ring[j]!;
    const by = ring[j + 1]!;
    room(out + 4);
    spare[out++] = ax;
    spare[out++] = ay;
    if (Math.abs(bx - ax) < longest && Math.abs(by - ay) < longest) continue;
    if (Math.min(ax, bx) > x + reach || Math.max(ax, bx) < x - reach || Math.min(ay, by) > y + reach || Math.max(ay, by) < y - reach) continue;
    const pieces = Math.ceil(Math.hypot(bx - ax, by - ay) / longest);
    room(out + pieces * 2);
    for (let k = 1; k < pieces; k++) {
      spare[out++] = ax + ((bx - ax) * k) / pieces;
      spare[out++] = ay + ((by - ay) * k) / pieces;
    }
    any = true;
  }
  return any ? spare.slice(0, out) : ring;
}

let spare = new Float32Array(1 << 16);
const room = (n: number) => {
  if (spare.length < n) {
    const bigger = new Float32Array(Math.max(n, spare.length * 2));
    bigger.set(spare);
    spare = bigger;
  }
};

/** Adds points where the outline has been stretched or bent, and takes away any that no longer matter. */
export function tidy(ring: Ring, coarse = 1): Ring {
  const n = ring.length / 2;
  if (n < 4) return ring;
  const long = LONG * coarse;
  const short = SHORT * coarse;
  room(n * 4 + 8);
  let out = 0;
  let px = ring[(n - 1) * 2]!;
  let py = ring[(n - 1) * 2 + 1]!;
  let skipped = false;
  for (let i = 0; i < n; i++) {
    const ax = ring[i * 2]!;
    const ay = ring[i * 2 + 1]!;
    const j = ((i + 1) % n) * 2;
    const bx = ring[j]!;
    const by = ring[j + 1]!;
    const ux = ax - px;
    const uy = ay - py;
    const vx = bx - ax;
    const vy = by - ay;
    const u = Math.sqrt(ux * ux + uy * uy) + 1e-9;
    const v = Math.sqrt(vx * vx + vy * vy) + 1e-9;
    const bend = 1 - (ux * vx + uy * vy) / (u * v);
    // A point on a nearly straight stretch, close to the one before it, can go. Never two in a row.
    if (!skipped && u + v < long * 0.8 && bend < 0.004 && n > 12) {
      skipped = true;
      px = ax;
      py = ay;
      continue;
    }
    skipped = false;
    spare[out++] = ax;
    spare[out++] = ay;
    if (v > long || (v > short && bend > 0.07)) {
      const k = ((i + 2) % n) * 2;
      // The new point sits on the curve through the four points around it, not on the straight line.
      const curved = v < long * 3 && bend < 0.5;
      const cx = curved ? (9 * (ax + bx) - px - ring[k]!) / 16 : (ax + bx) / 2;
      const cy = curved ? (9 * (ay + by) - py - ring[k + 1]!) / 16 : (ay + by) / 2;
      spare[out++] = cx;
      spare[out++] = cy;
    }
    px = ax;
    py = ay;
  }
  return spare.slice(0, out);
}

export type Comb = {
  /** Which way the comb is pulled. */
  way: "right" | "left" | "down" | "up";
  /** Pixels between its teeth, and where the first one is. */
  gap: number;
  start: number;
  /** How far each tooth carries the ink, and how quickly that fades to the side. */
  pull: number;
  fade: number;
  /** A comb can also be waved from side to side as it is pulled. */
  wave?: { size: number; length: number; shift: number };
};

/** Where a point ends up once a comb has gone right across the tray. */
export function combed(comb: Comb, x: number, y: number, out: number[]) {
  const across = comb.way === "right" || comb.way === "left";
  const sign = comb.way === "right" || comb.way === "down" ? 1 : -1;
  let along = across ? x : y;
  let aside = across ? y : x;
  const { wave } = comb;
  const swing = (at: number) => (wave ? wave.size * Math.sin((at / wave.length) * Math.PI * 2 + wave.shift) : 0);
  aside -= swing(along);
  const t = (aside - comb.start) / comb.gap;
  const d = Math.abs(t - Math.round(t)) * comb.gap;
  along += sign * comb.pull * Math.exp(-d / comb.fade);
  aside += swing(along);
  out[0] = across ? along : aside;
  out[1] = across ? aside : along;
}

/** Pulls a comb right through a ring, adding points wherever it bends the outline. */
export function comb(ring: Ring, teeth: Comb, coarse = 1): Ring {
  const n = ring.length;
  const spot = [0, 0];
  const exact = 0.35 * coarse;
  let out = 0;
  const cut = (ax: number, ay: number, atx: number, aty: number, bx: number, by: number, btx: number, bty: number, deep: number) => {
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    combed(teeth, mx, my, spot);
    const tx = spot[0]!;
    const ty = spot[1]!;
    const wide = Math.hypot(btx - atx, bty - aty) + 1e-6;
    const off = Math.abs((btx - atx) * (ty - aty) - (bty - aty) * (tx - atx)) / wide;
    const slid = Math.hypot(tx - (atx + btx) / 2, ty - (aty + bty) / 2);
    if (deep > 7 || !(off > exact || slid > wide * 0.5 + 1.5)) return;
    cut(ax, ay, atx, aty, mx, my, tx, ty, deep + 1);
    room(out + 2);
    spare[out++] = tx;
    spare[out++] = ty;
    cut(mx, my, tx, ty, bx, by, btx, bty, deep + 1);
  };
  // The outline bends most sharply right under a tooth and halfway between two, so points go exactly there.
  const across = teeth.way === "right" || teeth.way === "left";
  const half = teeth.gap / 2;
  const side = (x: number, y: number) => {
    const { wave } = teeth;
    const along = across ? x : y;
    return (across ? y : x) - teeth.start - (wave ? wave.size * Math.sin((along / wave.length) * Math.PI * 2 + wave.shift) : 0);
  };
  for (let i = 0; i < n; i += 2) {
    const j = i + 2 === n ? 0 : i + 2;
    const ax = ring[i]!;
    const ay = ring[i + 1]!;
    const bx = ring[j]!;
    const by = ring[j + 1]!;
    const from = side(ax, ay) / half;
    const to = side(bx, by) / half;
    let lx = ax;
    let ly = ay;
    combed(teeth, lx, ly, spot);
    let ltx = spot[0]!;
    let lty = spot[1]!;
    const stops = to > from ? Math.ceil(to) - Math.floor(from) - 1 : Math.ceil(from) - Math.floor(to) - 1;
    for (let k = 0; k <= stops; k++) {
      room(out + 2);
      spare[out++] = ltx;
      spare[out++] = lty;
      const line = to > from ? Math.floor(from) + 1 + k : Math.ceil(from) - 1 - k;
      const t = k === stops ? 1 : (line - from) / (to - from);
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      combed(teeth, x, y, spot);
      const tx = spot[0]!;
      const ty = spot[1]!;
      cut(lx, ly, ltx, lty, x, y, tx, ty, 0);
      lx = x;
      ly = y;
      ltx = tx;
      lty = ty;
    }
  }
  return thin(spare.slice(0, out), exact * 0.6);
}

/** Takes away points that sit on the line between their neighbours. Never two in a row. */
export function thin(ring: Ring, slack: number): Ring {
  const n = ring.length;
  if (n < 24) return ring;
  let out = 0;
  let px = ring[n - 2]!;
  let py = ring[n - 1]!;
  let skipped = false;
  const kept = new Float32Array(n);
  for (let i = 0; i < n; i += 2) {
    const x = ring[i]!;
    const y = ring[i + 1]!;
    const j = i + 2 === n ? 0 : i + 2;
    const wx = ring[j]! - px;
    const wy = ring[j + 1]! - py;
    const wide = Math.sqrt(wx * wx + wy * wy);
    const off = Math.abs(wx * (y - py) - wy * (x - px));
    const between = (x - px) * wx + (y - py) * wy;
    if (!skipped && wide < 40 && off < slack * wide && between > 0 && between < wide * wide) {
      skipped = true;
      continue;
    }
    skipped = false;
    kept[out++] = px = x;
    kept[out++] = py = y;
  }
  return out < 6 ? ring : kept.slice(0, out);
}

/** Cuts a ring off at the edges of a box. Whatever is outside is gone. */
export function clip(ring: Ring, left: number, top: number, right: number, bottom: number): Ring {
  let shape = ring;
  for (const [axis, edge, keep] of [[0, left, 1], [0, right, -1], [1, top, 1], [1, bottom, -1]] as const) {
    let outside = false;
    for (let i = axis; i < shape.length; i += 2) {
      if ((shape[i]! - edge) * keep < 0) {
        outside = true;
        break;
      }
    }
    if (!outside) continue;
    const n = shape.length;
    room(n * 2 + 8);
    let out = 0;
    for (let i = 0; i < n; i += 2) {
      const j = i + 2 === n ? 0 : i + 2;
      const a = (shape[i + axis]! - edge) * keep;
      const b = (shape[j + axis]! - edge) * keep;
      if (a >= 0) {
        spare[out++] = shape[i]!;
        spare[out++] = shape[i + 1]!;
      }
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        spare[out++] = shape[i]! + (shape[j]! - shape[i]!) * t;
        spare[out++] = shape[i + 1]! + (shape[j + 1]! - shape[i + 1]!) * t;
      }
    }
    shape = spare.slice(0, out);
    if (out < 6) return new Float32Array(0);
  }
  return shape;
}

/** Finds the outlines in a picture: `level` is where solid ends and empty begins. Rings run round every shape and hole. */
export function trace(alpha: ArrayLike<number>, width: number, height: number, level = 128): Ring[] {
  // Each crossing between neighbouring squares gets a number, and each square links the crossings on its sides.
  const links = new Map<number, number[]>();
  const spot = (id: number): [number, number] => {
    const at = id >> 1;
    const x = at % width;
    const y = Math.floor(at / width);
    const a = alpha[at]!;
    const b = id & 1 ? alpha[at + width]! : alpha[at + 1]!;
    const t = (level - a) / (b - a);
    return id & 1 ? [x, y + t] : [x + t, y];
  };
  const link = (a: number, b: number) => {
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const have = links.get(from);
      if (have) have.push(to);
      else links.set(from, [to]);
    }
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const at = y * width + x;
      const code =
        (alpha[at]! > level ? 1 : 0) | (alpha[at + 1]! > level ? 2 : 0) | (alpha[at + width + 1]! > level ? 4 : 0) | (alpha[at + width]! > level ? 8 : 0);
      if (code === 0 || code === 15) continue;
      const top = at << 1;
      const left = (at << 1) | 1;
      const right = ((at + 1) << 1) | 1;
      const bottom = (at + width) << 1;
      if (code === 5) {
        link(top, right);
        link(left, bottom);
      } else if (code === 10) {
        link(top, left);
        link(right, bottom);
      } else {
        const ends: number[] = [];
        if ((code & 1) !== ((code >> 1) & 1)) ends.push(top);
        if (((code >> 1) & 1) !== ((code >> 2) & 1)) ends.push(right);
        if (((code >> 2) & 1) !== ((code >> 3) & 1)) ends.push(bottom);
        if (((code >> 3) & 1) !== (code & 1)) ends.push(left);
        link(ends[0]!, ends[1]!);
      }
    }
  }
  const rings: Ring[] = [];
  const seen = new Set<number>();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const points: number[] = [];
    let at: number | undefined = start;
    while (at !== undefined) {
      seen.add(at);
      points.push(...spot(at));
      at = links.get(at)!.find((next) => !seen.has(next));
    }
    if (points.length >= 8) rings.push(Float32Array.from(points));
  }
  return rings;
}
