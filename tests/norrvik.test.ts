import { describe, expect, it } from "vitest";
import { bendPoint, clearance, contactPath, cupAngle, cupTeeth, gear, ovalness, RATIOS, ringTeeth } from "../src/sites/norrvik/gear";
import { billet, COLUMN, CYCLE, ELBOW, FLOOR, links, moment, TOOL } from "../src/sites/norrvik/arm";
import { advice, DEFAULTS, fromSearch, highestRatio, LIMITS, MOTOR_LIMIT, size, toSearch } from "../src/sites/norrvik/joint";
import { atFor, textOpacity } from "../src/shared/story";
import { SECTIONS, shotAt, SHOTS } from "../src/sites/norrvik/story";

const TAU = Math.PI * 2;

describe("the gear", () => {
  it.each(RATIOS)("%i:1 turns the cup back once for that many turns of the motor", (ratio) => {
    const g = gear(ratio);
    expect(g.ringTeeth - g.cupTeeth).toBe(2);
    expect(g.cupTeeth / (g.ringTeeth - g.cupTeeth)).toBe(ratio);
    expect(cupAngle(g, ratio * TAU)).toBeCloseTo(-TAU, 10);
    expect(cupTeeth(g)).toHaveLength(g.cupTeeth * 4);
    expect(ringTeeth(g)).toHaveLength(g.ringTeeth * 4);
  });

  // The teeth on screen are the real thing, so they must mesh without cutting into each other.
  it.each(RATIOS)("%i:1 never drives a cup tooth into the ring, at any motor angle", (ratio) => {
    const g = gear(ratio);
    const outline = cupTeeth(g).map(([x, y]) => ({ r: Math.hypot(x, y), a: Math.atan2(y, x) }));
    let tightest = Infinity;
    for (let step = 0; step < 48; step++) {
      const motor = (step / 48) * TAU * 1.37;
      for (const p of outline) {
        const at = bendPoint(g, p.r, p.a, motor);
        tightest = Math.min(tightest, clearance(g, at.r, at.angle));
      }
    }
    expect(tightest).toBeGreaterThanOrEqual(0);
    expect(tightest).toBeLessThan(0.12); // Close enough to count as touching.
  });

  it("meshes at the two ends of the oval and clears the ring in between", () => {
    const g = gear(30);
    const tipAt = (angle: number) => bendPoint(g, g.cupRadius + 0.8 * g.module, angle, 0).r;
    const ringTip = g.ringRadius - 0.8 * g.module;
    expect(tipAt(0)).toBeGreaterThan(ringTip);
    expect(tipAt(Math.PI)).toBeGreaterThan(ringTip);
    expect(tipAt(Math.PI / 2)).toBeLessThan(ringTip);
    expect(tipAt(-Math.PI / 2)).toBeLessThan(ringTip);
  });
});

describe("what the page says about the gear", () => {
  it.each(RATIOS)("%i:1 has a plug that is only slightly oval, less so at higher ratios", (ratio) => {
    const percent = ovalness(gear(ratio)) * 100;
    expect(percent).toBeGreaterThan(1);
    expect(percent).toBeLessThan(10);
    if (ratio !== RATIOS[0]) expect(percent).toBeLessThan(ovalness(gear(RATIOS[0])) * 100);
  });

  it("colours the same teeth at both ends of the oval", () => {
    const g = gear(50);
    const touching = contactPath(g, 0).split("Z").filter(Boolean).map((d) => Number(d.slice(1).split(" ")[0]));
    const right = touching.filter((x) => x > 0).length;
    expect(right).toBeGreaterThan(4);
    expect(touching.length).toBe(right * 2);
    expect(touching.length).toBeLessThan(g.cupTeeth / 2);
  });
});

describe("the sizing sums", () => {
  it("follows the page's own example", () => {
    const s = size({ kg: 5, reach: 0.85, rpm: 20, ratio: 50 });
    expect(s.torque).toBeCloseTo(5 * 9.81 * 0.85, 10);
    expect(s.motorRpm).toBe(1000);
    expect(s.motorTorque).toBeCloseTo(s.torque / 35, 10);
  });

  it("loses exactly the assumed 30% between motor and load", () => {
    const joint = { kg: 12, reach: 1.2, rpm: 9, ratio: 100 } as const;
    const s = size(joint);
    const useful = (s.torque * joint.rpm * Math.PI) / 30;
    expect(useful / s.power).toBeCloseTo(0.7, 10);
  });

  it("never recommends a ratio that breaks the motor limit it quotes", () => {
    for (let rpm = LIMITS.rpm.min; rpm <= LIMITS.rpm.max; rpm++) {
      expect(rpm * highestRatio(rpm)).toBeLessThanOrEqual(MOTOR_LIMIT);
      for (const ratio of RATIOS) expect(advice({ ...DEFAULTS, rpm, ratio })).toContain("rpm");
    }
  });

  it("survives a link and falls back when the link is damaged", () => {
    const joint = { kg: 7.5, reach: 1.15, rpm: 12, ratio: 80 } as const;
    expect(fromSearch(toSearch(joint))).toEqual(joint);
    expect(fromSearch("?kg=9999&reach=abc&rpm=&ratio=31")).toEqual(DEFAULTS);
    expect(fromSearch("?kg=NaN&reach=-1&rpm=1e9")).toEqual(DEFAULTS);
  });
});

describe("the arm", () => {
  const reaches = [LIMITS.reach.min, 0.85, LIMITS.reach.max];
  const loads = [LIMITS.kg.min, 5, LIMITS.kg.max];
  const cases = reaches.flatMap((reach) => loads.map((kg) => ({ reach, kg })));

  it.each(cases)("carries $kg kg at $reach m without touching the floor or jumping", ({ reach, kg }) => {
    const l = links(reach);
    const steps = 1500;
    let before = moment(0, reach, kg);
    for (let i = 1; i <= steps; i++) {
      const now = moment((i / steps) * CYCLE, reach, kg);
      const elbow = l.upper * Math.sin(now.shoulder);
      const tipX = l.upper * Math.cos(now.shoulder) + l.fore * Math.cos(now.shoulder + now.elbow);
      const tipY = elbow + l.fore * Math.sin(now.shoulder + now.elbow) - TOOL;
      expect(tipY - billet(kg) / 2).toBeGreaterThan(FLOOR - 1e-6);
      expect(elbow - ELBOW).toBeGreaterThan(FLOOR);
      expect(now.load.x - billet(kg) / 2).toBeGreaterThan(COLUMN);
      if (now.held) {
        expect(now.load.x).toBeCloseTo(tipX, 5);
        expect(now.load.y).toBeCloseTo(tipY, 5);
      }
      for (const key of ["yaw", "shoulder", "elbow", "wrist"] as const) {
        expect(Math.abs(now[key] - before[key])).toBeLessThan(0.05);
      }
      expect(Math.hypot(now.load.x - before.load.x, now.load.y - before.load.y)).toBeLessThan(0.3);
      before = now;
    }
  });
});

describe("the story", () => {
  it("lands exactly on every section's shot", () => {
    SECTIONS.forEach((name, i) => {
      const shot = shotAt(i);
      expect(shot.target).toEqual(SHOTS[name].target);
      expect(shot.fit[0]).toBeCloseTo(SHOTS[name].fit[0], 10);
      expect(shot.flood).toBe(SHOTS[name].flood);
      expect(shot.fitted).toBe(SHOTS[name].fitted);
    });
  });

  it("never shows two sections' text at once", () => {
    for (let at = 0; at <= SECTIONS.length - 1; at += 0.01) {
      const showing = SECTIONS.filter((_, i) => textOpacity(at, i) > 0);
      expect(showing.length).toBeLessThanOrEqual(1);
    }
  });

  it("covers the page in blue before the arm is in place", () => {
    for (let at = 4; at <= 5; at += 0.01) {
      const shot = shotAt(at);
      expect(shot.flood).toBeGreaterThanOrEqual(shot.fitted);
    }
  });

  it("holds each section still while it fills the window", () => {
    const view = 800;
    const spans = SECTIONS.map((_, i) => ({ top: i * 1200, height: 1200 }));
    spans.forEach(({ top }, i) => {
      expect(atFor(top, view, spans)).toBe(i);
      expect(atFor(top + 400, view, spans)).toBe(i);
    });
    expect(atFor(800, view, spans)).toBeCloseTo(0.5, 10);
  });
});
