import { describe, expect, it } from "vitest";
import { nextFirings } from "../src/sites/cone-nine/firings";
import { bend, CONES, contrast, inkRgb, kilnRgb, potScale, TOP } from "../src/sites/cone-nine/heat";

describe("the kiln", () => {
  it("keeps the words readable at every temperature", () => {
    for (let c = 20; c <= TOP; c++) {
      expect(contrast(inkRgb(c), kilnRgb(c)), `${c} °C`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("bows the cones in order, and touches down with cone nine at the top", () => {
    const [eight, nine, ten] = CONES.map((cone) => bend(cone, TOP));
    expect(eight).toBe(1);
    expect(nine).toBe(1);
    expect(ten).toBeGreaterThan(0);
    expect(ten).toBeLessThan(0.6);
    expect(CONES.every((cone) => bend(cone, 1200) === 0)).toBe(true);
  });

  it("shrinks the pot and never lets it grow back", () => {
    let last = potScale(20);
    for (let c = 20; c <= TOP; c += 10) {
      expect(potScale(c)).toBeLessThanOrEqual(last);
      last = potScale(c);
    }
    expect(last).toBeCloseTo(0.88, 5);
  });
});

describe("firing dates", () => {
  const plain = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

  it("lists first Saturdays, with pots due two days before", () => {
    const [first, second] = nextFirings(new Date(2027, 0, 10, 15), 2);
    expect(plain(first!.lit)).toEqual([2027, 2, 6]);
    expect(plain(first!.due)).toEqual([2027, 2, 4]);
    expect(plain(second!.lit)).toEqual([2027, 3, 6]);
  });

  it("keeps a firing on the list through the due day and drops it the day after", () => {
    expect(plain(nextFirings(new Date(2027, 1, 4, 23, 30), 1)[0]!.lit)).toEqual([2027, 2, 6]);
    expect(plain(nextFirings(new Date(2027, 1, 5, 0, 5), 1)[0]!.lit)).toEqual([2027, 3, 6]);
  });

  it("crosses into the new year", () => {
    const lit = nextFirings(new Date(2026, 11, 24), 3).map((f) => plain(f.lit));
    expect(lit).toEqual([
      [2027, 1, 2],
      [2027, 2, 6],
      [2027, 3, 6],
    ]);
  });
});
