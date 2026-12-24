import { describe, expect, it } from "vitest";
import { dice } from "../src/sites/namesake/flower";
import { createFlock, fill, match, NEIGHBOURS, wander } from "../src/sites/roost/flock";
import { chatter, clock, css, EARLIEST, LATEST, skyAt } from "../src/sites/roost/sky";
import { perches, plantReeds, toAir, toScreen, viewOf } from "../src/sites/roost/view";
import { lines } from "../src/sites/roost/words";

const STEP = 1 / 30;

function flown(count: number, seconds: number, falcon: { x: number; y: number; z: number } | null = null) {
  const flock = createFlock(count, dice(7));
  for (let t = 0; t < seconds; t += STEP) flock.step(STEP, { time: t, roam: 1, falcon });
  return flock;
}

const distance = (p: Float32Array, i: number, j: number) => Math.hypot(p[i * 3]! - p[j * 3]!, p[i * 3 + 1]! - p[j * 3 + 1]!, p[i * 3 + 2]! - p[j * 3 + 2]!);

describe("the flock", () => {
  it("finds the seven nearest birds to each bird", () => {
    const { p, near, lookRound } = flown(1500, 2);
    for (let i = 0; i < 1500; i += 13) {
      lookRound(i);
      const found = [...near.slice(i * NEIGHBOURS, (i + 1) * NEIGHBOURS)].filter((j) => j >= 0);
      const true7 = Array.from({ length: 1500 }, (_, j) => j)
        .filter((j) => j !== i)
        .sort((a, b) => distance(p, i, a) - distance(p, i, b))
        .slice(0, NEIGHBOURS)
        // It only looks as far as the next box of air.
        .filter((j) => distance(p, i, j) < 2.4);
      expect(found).toEqual(true7);
    }
  });

  it("stays together, in the air and at the speed of a bird", () => {
    const { p, v } = flown(1500, 20);
    const [x, y, z] = wander(20);
    let far = 0;
    for (let i = 0; i < 1500; i++) {
      expect(p[i * 3 + 1]).toBeGreaterThan(0.29);
      const speed = Math.hypot(v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!);
      expect(speed).toBeGreaterThan(6.9);
      expect(speed).toBeLessThan(24.1);
      if (Math.hypot(p[i * 3]! - x, p[i * 3 + 1]! - y, p[i * 3 + 2]! - z) > 60) far++;
    }
    expect(far).toBe(0);
  });

  it("keeps clear of the falcon", () => {
    const at = { x: 0, y: 22, z: 0 };
    const close = ({ p, count }: ReturnType<typeof flown>) => {
      let n = 0;
      for (let i = 0; i < count; i++) if (Math.hypot(p[i * 3]! - at.x, p[i * 3 + 1]! - at.y, p[i * 3 + 2]!) < 5) n++;
      return n;
    };
    const near = [3, 5, 7, 9].map((s) => [close(flown(1000, s)), close(flown(1000, s, at))] as const);
    expect(near.reduce((sum, [calm]) => sum + calm, 0)).toBeGreaterThan(20);
    for (const [, scared] of near) expect(scared).toBeLessThan(5);
  });

  it("writes a word, goes to bed and gets up again", () => {
    const flock = flown(800, 1);
    const places = new Float32Array(2400);
    for (let i = 0; i < 800; i++) places.set([(i % 40) - 20, 15 + Math.floor(i / 40) * 0.5, 0], i * 3);
    let time = 1;
    const fly = (seconds: number) => {
      for (const end = time + seconds; time < end; time += STEP) flock.step(STEP, { time, roam: 1, falcon: null });
    };
    flock.send("word", places, 1);
    fly(8);
    const goals = new Set<number>();
    let settled = 0;
    for (let i = 0; i < 800; i++) {
      let best = 0;
      let least = Infinity;
      for (let k = 0; k < 800; k++) {
        const d = Math.hypot(flock.p[i * 3]! - places[k * 3]!, flock.p[i * 3 + 1]! - places[k * 3 + 1]!, flock.p[i * 3 + 2]!);
        if (d < least) [least, best] = [d, k];
      }
      if (least < 0.8) settled++;
      goals.add(best);
    }
    expect(settled).toBeGreaterThan(780);
    expect(goals.size).toBeGreaterThan(500);

    const reeds = new Float32Array(2400);
    for (let i = 0; i < 800; i++) reeds.set([(i % 50) - 25, 1.5, 5], i * 3);
    flock.send("roost", reeds, 2);
    fly(25);
    expect(flock.isDown()).toBe(1);
    flock.fly();
    fly(4);
    expect(flock.isDown()).toBe(0);
  });

  it("goes straight there when less motion is asked for", () => {
    const flock = flown(300, 1);
    const places = Float32Array.from({ length: 900 }, (_, i) => i / 10);
    flock.send("roost", places, 2);
    flock.arrive();
    expect(flock.isDown()).toBe(1);
    expect([...flock.p].sort((a, b) => a - b)).toEqual([...places].sort((a, b) => a - b));
  });
});

describe("places in the sky", () => {
  it("gives every bird a place of its own", () => {
    const random = dice(3);
    const birds = Float32Array.from({ length: 3000 }, () => random() * 50);
    const places = Float32Array.from({ length: 3000 }, () => random() * 50);
    const given = match(birds, places);
    const key = (p: Float32Array) => Array.from({ length: 1000 }, (_, i) => p.slice(i * 3, i * 3 + 3).join()).sort();
    expect(key(given)).toEqual(key(places));
  });

  it("puts places only inside the letters", () => {
    // A ring, like the letter o.
    const mask = Array.from({ length: 1600 }, (_, i) => {
      const r = Math.hypot((i % 40) - 20, Math.floor(i / 40) - 20);
      return r > 9 && r < 17 ? 1 : 0;
    });
    const spots = fill(mask, 40, 40, 5000, dice(1));
    for (let i = 0; i < 5000; i++) expect(mask[Math.min(39, Math.floor((1 - spots[i * 2 + 1]!) * 40)) * 40 + Math.min(39, Math.floor(spots[i * 2]! * 40))]).toBe(1);
    expect([...fill([0, 0], 2, 1, 3)]).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it("cuts a message into at most three lines and loses nothing", () => {
    expect(lines("hello you", false)).toEqual(["hello you"]);
    expect(lines("hello you", true)).toEqual(["hello", "you"]);
    expect(lines("   ", false)).toEqual([]);
    for (const message of ["one two three four five", "a b c d e f g h i j k l", "extraordinary murmurations"]) {
      for (const narrow of [true, false]) {
        expect(lines(message, narrow).length).toBeLessThanOrEqual(3);
        expect(lines(message, narrow).join(" ")).toBe(message);
      }
    }
  });
});

describe("the evening", () => {
  it("gets darker from an hour before sunset to an hour after", () => {
    const light = (m: number) => skyAt(m).low.reduce((sum, c) => sum + c, 0);
    for (let m = EARLIEST; m < LATEST; m += 5) {
      expect(light(m + 5)).toBeLessThan(light(m));
      expect(css(skyAt(m).high)).toMatch(/^rgb\(\d+ \d+ \d+\)$/);
    }
    expect(skyAt(EARLIEST).stars).toBe(0);
    expect(skyAt(LATEST).stars).toBe(1);
  });

  it("tells the time in words", () => {
    expect(clock(-16)).toBe("16 minutes before sunset");
    expect(clock(1.2)).toBe("1 minute after sunset");
    expect(clock(-0.3)).toBe("Sunset");
  });

  it("is loudest as the birds settle and quiet once they are down", () => {
    expect(chatter(1, 0.4)).toBeGreaterThan(chatter(0, 0));
    expect(chatter(1, 1)).toBeLessThan(0.05);
  });
});

describe("the view", () => {
  it.each([[390, 844], [768, 1024], [1440, 900], [2560, 1300]])("puts the pointer where it looks at %i by %i", (width, height) => {
    const view = viewOf(width, height, 80);
    const { x, y, z } = toAir(view, width * 0.3, height * 0.4);
    const [sx, sy] = toScreen(view, x, y, z);
    expect(sx).toBeCloseTo(width * 0.3);
    expect(sy).toBeCloseTo(height * 0.4);
    expect(toScreen(view, 0, 23, 0)[1]).toBeGreaterThan(0);
  });

  it("has a reed for every sleeping bird", () => {
    const reeds = plantReeds(viewOf(1440, 900, 80), 500, dice(2));
    const spots = perches(reeds, 4000, dice(4));
    for (let i = 0; i < 4000; i++) {
      expect(spots[i * 3 + 1]).toBeGreaterThan(0.3);
      expect(spots[i * 3 + 1]).toBeLessThan(3.7);
    }
  });
});
