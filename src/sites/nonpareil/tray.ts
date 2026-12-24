import { clamp01, smooth } from "../../shared/story";
import { createGlass, type Glass, type Margin } from "./glass";
import { type Blob as Ink, circle, clip, type Comb, comb, drag, push, type Rake, type Ring, split, tidy, trace } from "./ink";
import { BATH, type DropAt, type Step } from "./recipes";

/** Past this many points, new outlines are made a little coarser. */
const MANY = 60_000;
/** Seconds a drop takes to spread. */
const GROWS = 0.42;
/** Milliseconds a frame may spend moving outlines after the hand has lifted. */
const SPARE = 24;

export type Title = { text: string; face: string; colour: string };
export type Tool = "drop" | "stylus" | "comb";

export const RAKES: Record<"stylus" | "comb", Rake> = {
  stylus: { size: 20, teeth: 1, gap: 0 },
  comb: { size: 9, teeth: 9, gap: 27 },
};

type Falling = DropAt & { ink?: Ink; grown: number; age: number };
type Doing =
  | { kind: "rain"; drops: Falling[] }
  | { kind: "comb"; comb: Comb; seconds: number; age: number; from: number; to: number; soft: number }
  | { kind: "fade"; age: number }
  | { kind: "press"; x: number; y: number; colour: string; age: number; area: number };
type Move = { x: number; y: number; mx: number; my: number; fx: number; fy: number; rake: Rake };

const NONE: Margin = { x: 0, y: 0 };
const isAcross = (c: Comb) => c.way === "right" || c.way === "left";
const reachOf = (c: Comb) => c.pull + (c.wave ? c.wave.size * 2 : 0);

export function createTray(host: HTMLElement, still: boolean, onBusy: (busy: boolean) => void) {
  const fresh = () => {
    const canvas = document.createElement("canvas");
    canvas.ariaHidden = "true";
    return canvas;
  };
  let shown = fresh();
  let glass: Glass | null = null;
  try {
    glass = createGlass(shown);
  } catch {
    // Without it the tray still works, but only shows the end of each move. The canvas is spoilt, so take another.
    shown = fresh();
  }
  host.prepend(shown);
  const flat = glass ? fresh() : shown;
  // Filling long outlines is quicker without the graphics chip.
  const c = flat.getContext("2d", { alpha: false, willReadFrequently: true })!;
  let width = 1;
  let height = 1;
  let ratio = 1;
  let inks: Ink[] = [];
  let queue: (Step | { title: Title })[] = [];
  let doing: Doing | null = null;
  /** Moves of the hand already on the screen but not yet made to the outlines. A mark is a place undo can go back to. */
  let moves: (Move | "mark")[] = [];
  let down = false;
  let past: Ink[][] = [];
  let frame = 0;
  let last = 0;
  let busy = false;
  /** Whether the screen shows drags that the kept picture does not have yet, and for how long the hand has rested. */
  let behind = false;
  let rested = 0;

  const points = () => inks.reduce((sum, ink) => sum + ink.rings.reduce((n, ring) => n + ring.length / 2, 0), 0);
  const coarse = () => Math.min(2.5, Math.max(1, points() / MANY));
  const eachRing = (change: (ring: Ring) => Ring | void) => {
    for (const ink of inks) {
      for (let i = 0; i < ink.rings.length; i++) {
        const next = change(ink.rings[i]!);
        if (next) ink.rings[i] = next;
      }
    }
  };

  function fill(to: CanvasRenderingContext2D, scale: number, around: Margin) {
    to.setTransform(scale, 0, 0, scale, around.x * scale, around.y * scale);
    to.fillStyle = BATH;
    to.fillRect(-around.x, -around.y, width + around.x * 2, height + around.y * 2);
    for (const { colour, rings } of inks) {
      to.fillStyle = colour;
      to.beginPath();
      for (const ring of rings) {
        if (!ring.length) continue;
        to.moveTo(ring[0]!, ring[1]!);
        for (let i = 2; i < ring.length; i += 2) to.lineTo(ring[i]!, ring[i + 1]!);
        to.closePath();
      }
      to.fill("evenodd");
    }
  }

  function draw(around: Margin) {
    const w = Math.round((width + around.x * 2) * ratio);
    const h = Math.round((height + around.y * 2) * ratio);
    if (flat.width !== w || flat.height !== h) {
      flat.width = w;
      flat.height = h;
    }
    fill(c, ratio, around);
  }

  /** Draws the ink afresh and shows it. */
  function refresh(around = NONE) {
    draw(glass ? around : NONE);
    glass?.take(flat, around);
    glass?.show(null);
    behind = false;
  }

  /** Cuts off ink that is outside the tray by more than anything still to come could bring back. */
  function trim() {
    const left = queue.reduce((sum, step) => sum + ("comb" in step ? reachOf(step.comb) : 0), 0) + 40;
    for (const ink of inks) ink.rings = ink.rings.map((ring) => clip(ring, -left, -left, width + left, height + left)).filter((ring) => ring.length);
    inks = inks.filter((ink) => ink.rings.length);
  }

  function grow(x: number, y: number, more: number) {
    if (more > 0) eachRing((ring) => push(ring, x, y, more));
  }

  /** Puts a finished drop in the ink at once. */
  function put(x: number, y: number, colour: string, area: number) {
    // Growing in stages keeps the outlines near it smooth.
    const start = 2.25;
    inks.push({ colour, rings: [circle(x, y, 1.5)] });
    let grown = start;
    for (let i = 1; i <= 8; i++) {
      const next = start + (area - start) * (i / 8) ** 2;
      eachRing((ring) => split(ring, x, y, Math.sqrt(area) * 2 + 60, 9));
      grow(x, y, next - grown);
      eachRing((ring) => tidy(ring, coarse()));
      grown = next;
    }
  }

  /** Makes the hand's moves to the outlines, for at most `limit` milliseconds. */
  function catchUp(limit = Number.POSITIVE_INFINITY) {
    if (!moves.length) return;
    const until = performance.now() + limit;
    let done = 0;
    while (done < moves.length && performance.now() < until) {
      const move = moves[done]!;
      if (move === "mark") {
        remember();
        done++;
        continue;
      }
      const { x, y, mx, my, fx, fy, rake } = move;
      const reach = rake.size * 3.4 + ((rake.teeth - 1) * rake.gap) / 2;
      if (done % 4 === 0) eachRing((ring) => split(ring, x, y, reach + 12, rake.size * 0.45));
      eachRing((ring) => void drag(ring, x, y, mx, my, fx, fy, rake));
      done++;
      if (done % 8 === 0 || done === moves.length) eachRing((ring) => tidy(ring, coarse()));
    }
    moves = moves.slice(done);
  }

  function letters({ text, face, colour }: Title): Ink {
    const room = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const font = (size: number) => `600 ${size}px ${face}`;
    room.font = font(200);
    const measured = room.measureText(text);
    const size = Math.min(height * 0.62, (200 * width * 0.9) / measured.width);
    const w = Math.ceil((measured.width * size) / 200 + 40);
    const h = Math.ceil(size * 1.5);
    room.canvas.width = w;
    room.canvas.height = h;
    room.font = font(size);
    room.fillText(text, 20, size * 1.05);
    const pixels = room.getImageData(0, 0, w, h).data;
    const alpha = new Uint8Array(w * h);
    let [top, bottom] = [h, 0];
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = pixels[i * 4 + 3]!;
      if (alpha[i]! > 128) {
        top = Math.min(top, Math.floor(i / w));
        bottom = Math.max(bottom, Math.floor(i / w));
      }
    }
    const x = (width - w) / 2;
    const y = height / 2 - (top + bottom) / 2;
    const rings = trace(alpha, w, h).map((ring) => {
      for (let i = 0; i < ring.length; i += 2) {
        ring[i] = ring[i]! + x;
        ring[i + 1] = ring[i + 1]! + y;
      }
      return ring;
    });
    return { colour, rings };
  }

  /** Begins the next thing in the queue. */
  function begin(): Doing | null {
    const next = queue.shift();
    if (!next) return null;
    if ("drops" in next) return { kind: "rain", drops: next.drops.map((drop) => ({ ...drop, grown: 2.25, age: -drop.after })) };
    if ("title" in next) {
      refresh();
      inks.push(letters(next.title));
      draw(NONE);
      glass?.next(flat);
      return { kind: "fade", age: 0 };
    }
    const teeth = next.comb;
    const across = isAcross(teeth);
    const reach = Math.ceil(reachOf(teeth)) + 8;
    refresh(across ? { x: reach, y: 0 } : { x: teeth.wave ? reach : 0, y: reach });
    const rough = coarse();
    eachRing((ring) => comb(ring, teeth, rough));
    trim();
    const soft = teeth.pull * 1.7 + 40;
    const ahead = teeth.way === "right" || teeth.way === "down";
    const size = across ? width : height;
    return { kind: "comb", comb: teeth, seconds: next.seconds, age: 0, soft, from: ahead ? -reach : size + reach, to: ahead ? size + soft + reach : -soft - reach };
  }

  /** Moves everything on by `dt` seconds and shows it. Returns whether there is more to come. */
  function step(dt: number): boolean {
    if (!doing) {
      doing = begin();
      if (!doing) {
        // Keep every frame free for the hand while it is moving.
        if (!down) catchUp(SPARE);
        if (behind && !down && !moves.length) {
          rested += dt;
          // Once the hand has stopped for a moment, draw the ink properly again.
          if (rested > 0.3) refresh();
        }
        return !down && (moves.length > 0 || behind);
      }
    }
    if (doing.kind === "rain") {
      for (const drop of doing.drops) {
        drop.age += dt;
        if (drop.age < 0 || drop.grown >= drop.r * drop.r) continue;
        if (!drop.ink) inks.push((drop.ink = { colour: drop.colour, rings: [circle(drop.x, drop.y, 1.5)] }));
        const area = 2.25 + (drop.r * drop.r - 2.25) * (1 - (1 - clamp01(drop.age / GROWS)) ** 3);
        grow(drop.x, drop.y, area - drop.grown);
        drop.grown = area;
      }
      const rough = coarse();
      eachRing((ring) => tidy(ring, rough));
      if (doing.drops.every((drop) => drop.age >= GROWS)) {
        doing = null;
        trim();
      }
      if (!still) refresh();
    } else if (doing.kind === "comb") {
      doing.age += dt;
      const t = clamp01(doing.age / doing.seconds);
      if (t < 1) glass?.show({ comb: doing.comb, front: doing.from + (doing.to - doing.from) * t, soft: doing.soft });
      else {
        doing = null;
        if (!queue.length) refresh();
      }
    } else if (doing.kind === "fade") {
      doing.age += dt;
      if (doing.age < 0.7) glass?.show({ fade: smooth(0, 0.7, doing.age) });
      else {
        doing = null;
        refresh();
      }
    } else {
      doing.age += dt;
      doing.area = 300 + doing.age * 9000;
      glass?.show({ drop: doing });
    }
    return true;
  }

  function tick(now: number) {
    const more = step(Math.min(0.05, last ? (now - last) / 1000 : 0.016));
    last = now;
    frame = more ? requestAnimationFrame(tick) : 0;
    if (!more) last = 0;
    tell();
  }

  function tell() {
    const now = queue.length > 0 || (doing !== null && doing.kind !== "press");
    if (now !== busy) onBusy((busy = now));
  }

  function finish() {
    catchUp();
    const wasBusy = doing !== null || queue.length > 0;
    for (let guard = 0; guard < 4000 && (doing || queue.length); guard++) step(0.2);
    if (wasBusy) refresh();
    tell();
  }

  const wake = () => {
    if (still) finish();
    else if (!frame) frame = requestAnimationFrame(tick);
  };

  const drop = () => {
    queue = [];
    doing = null;
    moves = [];
    down = false;
  };

  const remember = () => {
    past.push(inks.map((ink) => ({ colour: ink.colour, rings: ink.rings.map((ring) => ring.slice()) })));
    if (past.length > 12) past.shift();
  };

  return {
    size(w: number, h: number) {
      if (w === width && h === height) return;
      // Keep the ink where it is in relation to the tray.
      if (width > 1) {
        finish();
        const [kx, ky] = [w / width, h / height];
        eachRing((ring) => {
          for (let i = 0; i < ring.length; i += 2) {
            ring[i] = ring[i]! * kx;
            ring[i + 1] = ring[i + 1]! * ky;
          }
        });
        past = [];
      }
      width = w;
      height = h;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      glass?.size(w, h, ratio);
      refresh();
    },
    /** Makes a pattern from an empty tray. */
    play(steps: Step[], title?: Title) {
      catchUp();
      drop();
      if (inks.length) remember();
      inks = [];
      queue = title ? [...steps, { title }] : [...steps];
      wake();
      tell();
    },
    clear() {
      catchUp();
      drop();
      if (inks.length) remember();
      inks = [];
      refresh();
      tell();
    },
    undo(): boolean {
      catchUp();
      const before = past.pop();
      if (!before) return false;
      drop();
      inks = before;
      refresh();
      tell();
      return true;
    },
    /** Starts a drop that grows until `end`. */
    press(x: number, y: number, colour: string) {
      finish();
      remember();
      if (still) {
        put(x, y, colour, 46 ** 2);
        refresh();
        return;
      }
      doing = { kind: "press", x, y, colour, age: 0, area: 300 };
      wake();
    },
    begin() {
      if (doing || queue.length) finish();
      moves.push("mark");
      down = true;
    },
    /** The hand has lifted. */
    end() {
      down = false;
      if (doing?.kind === "press") {
        const { x, y, colour, area } = doing;
        doing = null;
        put(x, y, colour, area);
        refresh();
      } else if (moves.length || behind) wake();
    },
    /** Draws the stylus or the comb from one place to another. (fx, fy) is the way it faces. */
    stroke(tool: "stylus" | "comb", fromX: number, fromY: number, toX: number, toY: number, faceX: number, faceY: number) {
      const rake = RAKES[tool];
      const long = Math.hypot(toX - fromX, toY - fromY);
      if (long < 0.01) return;
      const count = Math.ceil(long / (rake.size * 0.3));
      const mx = (toX - fromX) / count;
      const my = (toY - fromY) / count;
      const face = Math.hypot(faceX, faceY) || 1;
      const [fx, fy] = [faceX / face, faceY / face];
      for (let i = 0; i < count; i++) moves.push({ x: fromX + mx * (i + 0.5), y: fromY + my * (i + 0.5), mx, my, fx, fy, rake });
      if (!glass || still) {
        catchUp();
        refresh();
        return;
      }
      glass.drag(fromX, fromY, mx, my, count, fx, fy, rake);
      glass.show(null);
      behind = true;
      rested = 0;
    },
    /** The tray as a picture, `scale` times the size it has on the screen. */
    picture(scale: number): HTMLCanvasElement {
      finish();
      const sheet = document.createElement("canvas");
      sheet.width = Math.round(width * scale);
      sheet.height = Math.round(height * scale);
      fill(sheet.getContext("2d", { alpha: false, willReadFrequently: true })!, scale, NONE);
      return sheet;
    },
    get empty() {
      return inks.length === 0 && queue.length === 0;
    },
    destroy() {
      cancelAnimationFrame(frame);
      glass?.destroy();
      shown.remove();
    },
  };
}

export type Tray = ReturnType<typeof createTray>;
