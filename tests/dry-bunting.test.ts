import { describe, expect, it } from "vitest";
import {
  chance,
  COST,
  DEFAULT_PLAN,
  fromQuery,
  MONTHS,
  payout,
  price,
  SHARE,
  toQuery,
  TRIGGERS,
} from "../src/sites/dry-bunting/quote";
import { canopy, crowd, isDry, panels, roofAt } from "../src/sites/dry-bunting/umbrella";

describe("the price", () => {
  it("costs less to insure against rarer rain", () => {
    for (let month = 0; month < MONTHS.length; month++) {
      const prices = TRIGGERS.map(({ mm }) => price({ ...DEFAULT_PLAN, month, mm }));
      expect([...prices].sort((a, b) => b - a)).toEqual(prices);
      expect(chance(month, 2)).toBeLessThan(1);
    }
  });

  it("is always less than the payout", () => {
    for (let cost = COST.min; cost <= COST.max; cost += COST.step) {
      for (let share = SHARE.min; share <= SHARE.max; share += SHARE.step) {
        for (const { mm } of TRIGGERS) {
          const plan = { cost, share, month: 11, mm };
          expect(price(plan)).toBeLessThan(payout(plan));
        }
      }
    }
  });
});

describe("a shared link", () => {
  it("brings back the same plan", () => {
    const plan = { cost: 12_500, share: 85, month: 0, mm: 20 };
    expect(fromQuery(`?${toQuery(plan)}`)).toEqual(plan);
  });

  it("ignores values that make no sense", () => {
    expect(fromQuery("?cost=-5&share=900&month=13&mm=7")).toEqual(DEFAULT_PLAN);
    expect(fromQuery("?cost=lots&month=&mm=10")).toEqual({ ...DEFAULT_PLAN, mm: 10 });
    expect(fromQuery("")).toEqual(DEFAULT_PLAN);
  });
});

describe("the umbrella", () => {
  const scenes = [
    { width: 1280, height: 460 },
    { width: 375, height: 340 },
  ];

  it("keeps everyone dry at 100% and about half at 50%", () => {
    for (const scene of scenes) {
      const people = crowd(scene);
      const dry = (share: number) => people.filter((p) => isDry(canopy(scene, share), p.x)).length / people.length;
      expect(dry(1)).toBe(1);
      expect(dry(0.5)).toBeGreaterThan(0.4);
      expect(dry(0.5)).toBeLessThan(0.65);
    }
  });

  it("gives the rain a roof that matches the drawing", () => {
    const c = canopy(scenes[0]!, 0.7);
    expect(roofAt(c, c.cx)).toBeCloseTo(c.rim - c.rise, 6);
    expect(roofAt(c, c.cx + c.half * 0.999)!).toBeGreaterThan(c.rim - c.rise * 0.1);
    expect(roofAt(c, c.cx + c.half + 1)).toBeNull();
    expect(panels(c)).toHaveLength(8);
    expect(panels(c).join("")).not.toContain("NaN");
  });
});
