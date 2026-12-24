import { describe, expect, it } from "vitest";
import { contrast, toRgb } from "../src/sites/cone-nine/heat";
import { bunch, describe as words, flowerFor, fromHash, heartOf, leavesFor, LONGEST, MOST, outline, PALETTES, petalPoint, reachOf, spread, toHash } from "../src/sites/namesake/flower";

const NAMES = [
  "Idris", "Oscar", "Aiko", "Haider", "Maya", "Noor", "Tomás", "Zoë", "Li", "Amara", "Freya", "Kofi", "Yusuf", "Ines", "Hana", "Leo", "Priya",
  "Marta", "Otto", "Chidi", "Sana", "Björn", "Wren", "Ada", "محمد", "美咲", "Анна", "Ravi", "Elif", "Jo",
];

describe("a flower from a name", () => {
  it("is always the same for the same name", () => {
    for (const name of NAMES) expect(flowerFor(name)).toEqual(flowerFor(name));
  });

  it("does not mind capitals, stray spaces or how an accent was typed", () => {
    const petals = (name: string) => flowerFor(name).petals;
    expect(petals("  HAIDER ")).toEqual(petals("haider"));
    expect(petals("Mary  Ann")).toEqual(petals("mary ann"));
    expect(petals("Zoe\u0308")).toEqual(petals("Zoë"));
  });

  it("is different for different names", () => {
    const seen = new Set(NAMES.map((name) => JSON.stringify(flowerFor(name).petals)));
    expect(seen.size).toBe(NAMES.length);
  });

  it("uses every kind of petal and every set of colours somewhere", () => {
    const many = Array.from({ length: 600 }, (_, i) => flowerFor(`name ${i}`));
    expect(new Set(many.map((f) => f.shape)).size).toBe(7);
    expect(new Set(many.map((f) => f.palette.word)).size).toBe(PALETTES.length);
  });

  it("counts its petals correctly in the caption", () => {
    for (const name of NAMES) {
      const flower = flowerFor(name);
      expect(words(flower)).toBe(`${flower.petals.length} ${flower.shape} petals, ${flower.palette.word}`);
    }
  });

  it("opens outwards, and never draws a petal in the wrong place", () => {
    const spot = [0, 0, 0];
    for (const name of NAMES) {
      const flower = flowerFor(name);
      const wide = (open: number) => {
        let most = 0;
        for (const petal of flower.petals) {
          for (const v of [0, 0.25, 0.5, 0.75, 1]) {
            for (const u of [-1, 0, 1]) {
              petalPoint(flower, petal, u, v, open, spot);
              expect(spot.every(Number.isFinite)).toBe(true);
              most = Math.max(most, Math.hypot(spot[0]!, spot[2]!));
            }
          }
        }
        return most;
      };
      expect(wide(1)).toBeGreaterThan(wide(0) * 1.3);
      expect(reachOf(flower)).toBeLessThan(1.8);
    }
  });

  it("gives every petal a foot, a widest point and a tip", () => {
    for (const point of [-0.3, 0, 0.5, 1]) {
      expect(outline(0, 0.6, point)).toBeCloseTo(0.16);
      expect(outline(0.6, 0.6, point)).toBeCloseTo(1);
      expect(outline(1, 0.6, point)).toBeCloseTo(0);
    }
  });

  it("has a middle and two leaves", () => {
    for (const name of NAMES) {
      const flower = flowerFor(name);
      expect(heartOf(flower).length).toBeGreaterThan(5);
      expect(leavesFor(flower).petals).toHaveLength(2);
    }
  });
});

describe("the page", () => {
  it.each(PALETTES.map((p) => [p.word, p] as const))("can be read when the flower is %s", (_, { ink, page }) => {
    expect(contrast(toRgb(ink), toRgb(page))).toBeGreaterThanOrEqual(4.5);
  });
});

describe("a bunch", () => {
  it("never puts two flowers in the same place", () => {
    for (let count = 2; count <= MOST; count++) {
      const places = bunch(count).map(({ x, y, z }) => [x, y, z].map((n) => n * spread(count)));
      for (const [i, a] of places.entries()) {
        for (const b of places.slice(i + 1)) expect(Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!)).toBeGreaterThan(0.75);
      }
    }
  });
});

describe("a link to a bunch", () => {
  it("brings back the names it was made from", () => {
    const names = ["Zoë", "Mary Ann", "محمد", "O'Neil", "a,b", "50%"];
    expect(fromHash(`#${toHash(names)}`)).toEqual(names);
  });

  it("copes with a damaged one", () => {
    expect(fromHash("")).toEqual([]);
    expect(fromHash("#")).toEqual([]);
    expect(fromHash("#%E0%A4%A,Leo,,")).toEqual(["Leo"]);
    expect(fromHash(`#${"x".repeat(500)}`)[0]).toHaveLength(LONGEST);
    expect(fromHash(`#${Array.from({ length: 40 }, (_, i) => `n${i}`).join(",")}`)).toHaveLength(MOST);
  });
});
