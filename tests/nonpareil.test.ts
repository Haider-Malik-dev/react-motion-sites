import { describe, expect, it } from "vitest";
import { dice } from "../src/sites/namesake/flower";
import { area, circle, clip, type Comb, comb, drag, push, type Ring, split, tidy, trace } from "../src/sites/nonpareil/ink";
import { DARK, INKS, PATTERNS, rain, recipe, SETS } from "../src/sites/nonpareil/recipes";

const within = (a: number, b: number, share: number) => expect(Math.abs(a - b) / b).toBeLessThan(share);

describe("a drop of ink", () => {
  it("pushes the rest aside without squeezing it", () => {
    const ring = circle(200, 200, 60, 400);
    const before = area(ring);
    push(ring, 290, 220, 70 ** 2);
    within(area(ring), before, 0.003);
  });

  it("ends in the same place however slowly it is let out", () => {
    const once = circle(200, 200, 60);
    const slowly = circle(200, 200, 60);
    push(once, 150, 180, 900);
    for (let i = 0; i < 30; i++) push(slowly, 150, 180, 30);
    for (let i = 0; i < once.length; i++) expect(slowly[i]).toBeCloseTo(once[i]!, 1);
  });

  it("leaves a round space of exactly its own size", () => {
    // Ink that was right beside the spot ends up on the edge of the new drop.
    const ring = circle(100, 100, 0.5);
    push(ring, 100, 100, 50 ** 2);
    for (let i = 0; i < ring.length; i += 2) expect(Math.hypot(ring[i]! - 100, ring[i + 1]! - 100)).toBeCloseTo(50, 1);
  });
});

describe("a stylus and a comb", () => {
  const pulled = (teeth: number) => {
    const rake = { size: 16, teeth, gap: 26 };
    let ring: Ring = circle(300, 300, 110, 300);
    for (let i = 0; i < 90; i++) {
      const x = 120 + i * 4;
      ring = split(ring, x, 300, 200, 6);
      drag(ring, x, 300, 4, 0, 1, 0, rake);
      ring = tidy(ring);
    }
    return ring;
  };

  it.each([1, 9])("with %i teeth, moves ink without making or losing any", (teeth) => {
    const ring = pulled(teeth);
    within(area(ring), area(circle(300, 300, 110, 300)), 0.02);
    // And it really was dragged along: the edge was at 410.
    expect(Math.max(...ring.filter((_, i) => i % 2 === 0))).toBeGreaterThan(435);
  });

  it("leaves ink that is out of reach alone", () => {
    const ring = circle(1000, 1000, 30);
    expect(drag(ring, 100, 100, 4, 0, 1, 0, { size: 16, teeth: 9, gap: 26 })).toBe(false);
    expect(ring).toEqual(circle(1000, 1000, 30));
  });

  it.each<[string, Comb]>([
    ["wide", { way: "right", gap: 92, start: 0, pull: 250, fade: 22 }],
    ["fine", { way: "down", gap: 22, start: 0, pull: 50, fade: 6.6 }],
    ["waved", { way: "up", gap: 118, start: 59, pull: 85, fade: 24, wave: { size: 28, length: 177, shift: 0 } }],
  ])("keeps the area when a %s comb goes right through", (_, teeth) => {
    const drop = circle(300, 300, 90, 200);
    const after = comb(drop, teeth);
    within(area(after), area(drop), 0.02);
    const long = (ring: Ring) => {
      const along = ring.filter((_, i) => i % 2 === (teeth.way === "right" ? 0 : 1));
      return Math.max(...along) - Math.min(...along);
    };
    expect(long(after) - long(drop)).toBeGreaterThan(teeth.pull * 0.5);
  });
});

describe("outlines", () => {
  it("are found in a picture, holes and all", () => {
    const size = 120;
    const alpha = Array.from({ length: size * size }, (_, i) => {
      const r = Math.hypot((i % size) - 60, Math.floor(i / size) - 60);
      // A letter o with soft edges.
      return 255 * Math.min(1, Math.max(0, Math.min(45 - r, r - 20) + 0.5));
    });
    const rings = trace(alpha, size, size);
    expect(rings).toHaveLength(2);
    const [outer, inner] = rings.map(area).sort((a, b) => b - a);
    within(outer!, Math.PI * 45 ** 2, 0.01);
    within(inner!, Math.PI * 20 ** 2, 0.02);
  });

  it("are cut off at the edge of the paper", () => {
    const half = clip(circle(0, 50, 40, 400), 0, 0, 100, 100);
    within(area(half), (Math.PI * 40 ** 2) / 2, 0.005);
    expect(Math.min(...half.filter((_, i) => i % 2 === 0))).toBeGreaterThan(-1e-6);
    expect(clip(circle(-200, 50, 40), 0, 0, 100, 100)).toHaveLength(0);
  });
});

describe("the patterns", () => {
  it("only use inks that are on the bench", () => {
    const bench = new Set(INKS.map((ink) => ink.colour));
    for (const set of SETS) for (const colour of set) expect(bench).toContain(colour);
  });

  it.each([[390, 560], [1200, 900], [2300, 1300]])("cover a tray of %i by %i with ink", (width, height) => {
    for (const colours of [...SETS, DARK]) {
      const drops = rain(width, height, colours, dice(5));
      // More ink goes in than the tray has room for, so none of the water is left in the middle.
      expect(drops.reduce((sum, { r }) => sum + Math.PI * r * r, 0)).toBeGreaterThan(width * height * 1.2);
      for (const { x, y } of drops) {
        expect(x).toBeGreaterThan(-width * 0.06);
        expect(x).toBeLessThan(width * 1.06);
        expect(y).toBeGreaterThan(-height * 0.06);
        expect(y).toBeLessThan(height * 1.06);
      }
    }
  });

  it("each go one step further than the last", () => {
    const steps = PATTERNS.map((pattern) => recipe(pattern, 1200, 900, SETS[0]!, dice(1)).length);
    expect(steps).toEqual([1, 5, 6, 7]);
  });
});
