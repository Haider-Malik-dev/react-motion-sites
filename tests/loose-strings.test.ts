import { describe, expect, it } from "vitest";
import { joints, SIZE, STANDING } from "../src/sites/loose-strings/pose";
import { SHOWS } from "../src/sites/loose-strings/shows";
import { hang, isStill, reach, shove, STEP, step } from "../src/sites/loose-strings/strings";

const run = (h: ReturnType<typeof hang>, seconds: number) => {
  for (let i = 0; i < seconds / STEP; i++) step(h);
};

describe("a letter on a string", () => {
  it("hangs still if nobody touches it", () => {
    const h = hang(100, 0, 200);
    run(h, 2);
    expect(Math.abs(h.x - 100)).toBeLessThan(0.01);
    expect(Math.abs(h.y - 200)).toBeLessThan(2);
    expect(isStill(h)).toBe(true);
  });

  it("swings when shoved and settles again", () => {
    const h = hang(100, 0, 200);
    shove(h, 700, -400);
    run(h, 0.25);
    expect(h.x).toBeGreaterThan(130);
    expect(isStill(h)).toBe(false);
    run(h, 25);
    expect(isStill(h)).toBe(true);
  });

  it("falls from the top without flying off the string", () => {
    const h = hang(100, 0, 300);
    h.y = h.py = -150;
    let furthest = 0;
    for (let i = 0; i < 4 / STEP; i++) {
      step(h);
      if (h.y > 0) furthest = Math.max(furthest, reach(h));
    }
    expect(furthest).toBeLessThan(300 * 1.25);
  });

  it("stretches only so far in the hand", () => {
    const h = hang(100, 0, 200);
    h.held = { x: 900, y: 900 };
    run(h, 1);
    expect(reach(h)).toBeCloseTo(200 * 1.22, 1);
    h.held = null;
    run(h, 25);
    expect(isStill(h)).toBe(true);
  });
});

describe("the puppet", () => {
  const length = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

  it("keeps its limbs the same length in every pose", () => {
    for (const pose of [STANDING, ...SHOWS.map((s) => s.pose)]) {
      const j = joints(pose);
      expect(length(j.shoulderL, j.elbowL)).toBeCloseTo(SIZE.upper, 6);
      expect(length(j.elbowR, j.handR)).toBeCloseTo(SIZE.fore, 6);
      expect(length(j.hipL, j.kneeL)).toBeCloseTo(SIZE.thigh, 6);
      expect(length(j.kneeR, j.footR)).toBeCloseTo(SIZE.shin, 6);
    }
  });

  it("never puts a limb through the floor", () => {
    for (const { id, pose } of SHOWS) {
      for (const [name, at] of Object.entries(joints(pose))) {
        expect(at.y, `${id}: ${name}`).toBeLessThanOrEqual(6);
      }
    }
  });
});
