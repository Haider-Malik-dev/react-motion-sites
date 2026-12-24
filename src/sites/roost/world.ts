import { clamp01, mix, smooth } from "../../shared/story";
import { createFlat } from "./flat";
import { createFlock, type Mode, SCARE, wander } from "./flock";
import { createGL } from "./gl";
import { BEDTIME, chatter, LATEST } from "./sky";
import { createSound, type Sound } from "./sound";
import { type Frame, type Painter, perches, plantReeds, type Reed, toAir, type View, viewOf } from "./view";
import { placesFor } from "./words";

export const BIRDS = 10_000;
/** How long the birds hold a word, in seconds. */
const HOLD = 11;
const REEDS = 760;

type Options = {
  canvas: HTMLCanvasElement;
  still: boolean;
  minutes: number;
  onMinutes: (minutes: number) => void;
  onMode: (mode: Mode) => void;
};

export function createWorld({ canvas, still, minutes: start, onMinutes, onMode }: Options) {
  const flock = createFlock(BIRDS);
  // Fly for a moment out of sight, so that the first picture is already a flock.
  let time = 6;
  for (let i = 0; i < 24; i++) flock.step(1 / 15, { time: time - (24 - i) / 15, roam: 1, falcon: null });
  let painter: Painter;
  try {
    painter = createGL(canvas, flock);
  } catch {
    painter = createFlat(canvas, flock);
  }
  let view: View = viewOf(1, 1, 0);
  let reeds: Reed[] = [];
  let sound: Sound | undefined;
  let minutes = start;
  /** Where the sun is being moved to, if a button asked for it. */
  let towards: number | null = null;
  let lag = 0;
  let pace = 1 / 30;
  let cost = 0;
  let paused = false;
  let running = 0;
  let last = 0;
  let told = start;
  let falcon: Frame["falcon"] = null;
  let target: { x: number; y: number } | null = null;
  let idle = 0;
  /** Seconds left of a pass that a button asked for. */
  let pass = 0;
  let load = 0;

  const tell = () => onMode(flock.mode);

  function toBed() {
    if (flock.mode === "roost") return;
    flock.send("roost", perches(reeds, BIRDS, Math.random), 7);
    if (still) flock.arrive();
    tell();
  }

  function moveSun(to: number) {
    const before = minutes;
    minutes = to;
    if (before < BEDTIME && to >= BEDTIME) toBed();
    else if (before >= BEDTIME && to < BEDTIME && flock.mode === "roost") wakeUp();
    if (Math.abs(minutes - told) >= 0.5 || minutes === towards) onMinutes((told = minutes));
  }

  function wakeUp() {
    flock.fly();
    if (still) settle();
    tell();
  }

  /** For people who ask for less motion: works out a flock in the air and shows it standing still. */
  function settle() {
    const fresh = createFlock(BIRDS);
    for (let i = 0; i < 40; i++) fresh.step(1 / 24, { time: 5 + i / 24, roam: view.roam, falcon: null });
    flock.p.set(fresh.p);
    flock.v.set(fresh.v);
    flock.asleep.fill(0);
    flock.alarm.fill(0);
  }

  function moveFalcon(dt: number) {
    idle += dt;
    if (pass > 0) {
      pass -= dt;
      const t = 1 - pass / 2.8;
      const my = wander(time)[1];
      const x = mix(-0.75, 0.75, t) * view.wide;
      target = { x, y: mix(view.tall * 0.95, my - 2, smooth(0, 0.55, t)) + smooth(0.55, 1, t) * 16 };
      idle = 0;
      if (pass <= 0) target = null;
    }
    const wanted = target && idle < 2.6 ? 1 : 0;
    if (!falcon) {
      if (!wanted || !target) return;
      falcon = { ...target, z: 0, vx: 0, vy: 0, seen: 0 };
    }
    if (target) {
      const k = pass > 0 ? 60 : 34;
      falcon.vx += ((target.x - falcon.x) * k - falcon.vx * 9) * dt;
      falcon.vy += ((target.y - falcon.y) * k - falcon.vy * 9) * dt;
      const speed = Math.hypot(falcon.vx, falcon.vy);
      if (speed > 75) {
        falcon.vx *= 75 / speed;
        falcon.vy *= 75 / speed;
      }
    }
    falcon.x += falcon.vx * dt;
    falcon.y = Math.max(1, falcon.y + falcon.vy * dt);
    falcon.seen = clamp01(falcon.seen + (wanted ? dt * 5 : -dt * 2.5));
    if (falcon.seen === 0) falcon = null;
  }

  function listen() {
    if (!sound) return;
    let startled = 0;
    let x = 0;
    for (let i = 0; i < BIRDS; i += 20) {
      startled += flock.alarm[i]!;
      x += flock.p[i * 3]!;
    }
    const share = BIRDS / 20;
    const down = flock.isDown();
    const flying = 1 - down;
    sound.hear(
      clamp01(0.1 + (startled / share) * 1.7 + (flock.mode === "word" ? 0.1 : 0)) * flying * (paused ? 0 : 1),
      chatter(flock.mode === "roost" ? smooth(0, 0.4, down) * 0.8 + 0.2 : 0, down) * (paused ? 0 : 1),
      x / share / (view.wide / 2),
    );
  }

  function step(dt: number) {
    time += dt;
    const near = falcon && falcon.seen > 0.3 && !still ? { x: falcon.x, y: falcon.y, z: falcon.z } : null;
    const before = performance.now();
    flock.step(dt, { time, roam: view.roam, falcon: near });
    painter.moved();
    cost += (performance.now() - before - cost) * 0.05;
    // Too slow for thirty steps a second: take longer ones.
    if (cost > 13) pace = 1 / 20;
    if (flock.mode === "word" && flock.since > HOLD) {
      flock.fly();
      tell();
    }
    load += ((flock.mode === "roost" ? flock.isDown() : 0) - load) * dt;
    listen();
  }

  function sinkSun(dt: number) {
    if (towards !== null) {
      const left = towards - minutes;
      const go = Math.sign(left) * Math.min(Math.abs(left), dt * (3 + Math.abs(left) * 0.9));
      moveSun(Math.abs(left) < 0.05 ? towards : minutes + go);
      if (minutes === towards) towards = null;
    } else if (minutes < LATEST) moveSun(minutes + dt * 0.1);
  }

  const paint = () => painter.draw({ time: time + lag, lag, minutes, falcon, load });

  function tick(now: number) {
    running = requestAnimationFrame(tick);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    sinkSun(dt);
    moveFalcon(dt);
    lag += dt;
    for (let i = 0; lag >= pace && i < 2; i++) {
      step(pace);
      lag -= pace;
    }
    if (lag > pace) lag = 0;
    paint();
  }

  const go = () => {
    if (!running && !paused && !still && !document.hidden) {
      last = 0;
      running = requestAnimationFrame(tick);
    }
  };
  const stop = () => {
    cancelAnimationFrame(running);
    running = 0;
  };
  const onHide = () => {
    if (document.hidden) stop();
    else go();
    sound?.on(!document.hidden && wantSound);
  };
  document.addEventListener("visibilitychange", onHide);
  let wantSound = false;

  /** Draws once more when nothing is running. */
  const once = () => {
    if (running) return;
    painter.moved();
    paint();
  };

  return {
    size(width: number, height: number, bank: number) {
      const first = view.width === 1;
      view = viewOf(width, height, bank);
      reeds = plantReeds(view, REEDS, Math.random);
      painter.size(view, reeds);
      if (first && still) settle();
      if (flock.mode === "roost") {
        flock.send("roost", perches(reeds, BIRDS, Math.random), 1);
        if (still) flock.arrive();
      }
      if (minutes >= BEDTIME) toBed();
      once();
      go();
    },
    setSun(to: number) {
      towards = null;
      told = to;
      moveSun(to);
      once();
    },
    write(message: string): boolean {
      const places = placesFor(message, view, BIRDS);
      if (!places) return false;
      flock.send("word", places, 0.9);
      if (still) flock.arrive();
      tell();
      once();
      return true;
    },
    /** Sends the birds to bed as the sun goes down, or gets them up again. */
    roost() {
      if (still) this.setSun(BEDTIME + 6);
      else {
        towards = BEDTIME + 8;
        if (minutes >= BEDTIME) toBed();
      }
      if (still) onMinutes(minutes);
    },
    wake() {
      if (still) {
        this.setSun(-6);
        onMinutes(minutes);
      } else {
        towards = -6;
        if (flock.mode !== "fly") wakeUp();
      }
      once();
    },
    chase(x: number, y: number) {
      if (still || pass > 0) return;
      const spot = toAir(view, x, y);
      target = { x: spot.x, y: Math.max(2, spot.y) };
      idle = 0;
    },
    leave() {
      if (pass <= 0) idle = 99;
    },
    strike() {
      pass = 2.8;
      target = { x: -0.75 * view.wide, y: view.tall };
      falcon = null;
    },
    pause(want: boolean) {
      paused = want;
      if (want) stop();
      else go();
      listen();
    },
    sound(want: boolean) {
      wantSound = want;
      if (want) sound ??= createSound();
      sound?.on(want);
      listen();
    },
    /** For the tests and the frame rate check. */
    get cost() {
      return cost;
    },
    reach: SCARE,
    destroy() {
      stop();
      document.removeEventListener("visibilitychange", onHide);
      sound?.destroy();
      painter.destroy();
    },
  };
}

export type World = ReturnType<typeof createWorld>;
