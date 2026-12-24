import { describe, expect, it } from "vitest";
import { ROUND, velocity } from "../src/sites/swayne/flow";
import {
  advance, advice, ballRadius, bestCable, DEFAULTS, force, FREQUENCY, fromSearch, G, heat, LIMITS, PERIOD, pistons, pull,
  response, result, settled, still, storm, toSearch, TOWER, verdict, without, WORST_WIND,
} from "../src/sites/swayne/tower";

describe("the ball", () => {
  it("works best at the length that makes it swing with the tower", () => {
    expect(DEFAULTS.cable).toBeCloseTo(bestCable(DEFAULTS.tonnes), 1);
    const shakes = Array.from({ length: 81 }, (_, i) => 8 + i * 0.1).map((cable) => ({ cable, shake: result({ ...DEFAULTS, cable, wind: 43 }).shake }));
    const best = shakes.reduce((a, b) => (b.shake < a.shake ? b : a));
    expect(Math.abs(best.cable - bestCable(DEFAULTS.tonnes))).toBeLessThan(0.7);
    const swing = 2 * Math.PI * Math.sqrt(DEFAULTS.cable / G);
    expect(Math.abs(swing - PERIOD)).toBeLessThan(0.2);
  });

  it("cuts the sway by about half in a storm, and never makes the tuned tower worse", () => {
    for (let wind = LIMITS.wind.min; wind <= LIMITS.wind.max; wind += 5) {
      const setting = { ...DEFAULTS, wind };
      expect(result(setting).shake).toBeLessThan(without(setting).shake);
    }
    const gain = result({ ...DEFAULTS, wind: 43 }).shake / without({ ...DEFAULTS, wind: 43 }).shake;
    expect(gain).toBeGreaterThan(0.4);
    expect(gain).toBeLessThan(0.6);
  });

  it("swings a quarter of a beat behind the tower", () => {
    const own = Math.sqrt(G / DEFAULTS.cable) / (2 * Math.PI);
    expect(response(own, DEFAULTS.tonnes, DEFAULTS.cable).lag).toBeCloseTo(Math.PI / 2, 6);
  });

  it("takes energy out of the tower on every swing", () => {
    const s = still();
    for (let t = 0; t < 200; t += 0.05) advance(s, DEFAULTS, 0.05, 1);
    let work = 0;
    let against = 0;
    let all = 0;
    for (let t = 0; t < PERIOD * 4; t += 0.05) {
      advance(s, DEFAULTS, 0.05, 1);
      const p = pull(s, DEFAULTS) * s.vx;
      work += p;
      all++;
      if (p < 0) against++;
    }
    expect(work).toBeLessThan(0);
    expect(against / all).toBeGreaterThan(0.85);
  });

  it("turns as much energy into heat as the wind puts in", () => {
    // In a steady rhythm, what the pistons take out and what the tower's own friction takes out add up to the wind's work.
    const s = settled(DEFAULTS, 0, 1);
    const own = Math.sqrt(G / DEFAULTS.cable);
    let [work, pistonsTake, frictionTakes] = [0, 0, 0];
    for (let t = 0; t < PERIOD * 10; t += 0.02) {
      advance(s, DEFAULTS, 0.02, 1);
      work += force(s.time, DEFAULTS.wind, 1) * s.vx;
      pistonsTake += 2 * pistons(DEFAULTS.tonnes) * own * DEFAULTS.tonnes * s.vy ** 2;
      frictionTakes += 2 * TOWER.damping * 2 * Math.PI * FREQUENCY * TOWER.mass * s.vx ** 2;
    }
    expect((pistonsTake + frictionTakes) / work).toBeCloseTo(1, 1);
    expect(pistonsTake).toBeGreaterThan(frictionTakes * 2);
    expect(heat({ ...DEFAULTS, wind: 43 })).toBeGreaterThan(heat(DEFAULTS));
  });

  it("is the size a ball of solid steel would be", () => {
    expect(ballRadius(400)).toBeCloseTo(2.3, 1);
  });
});

describe("the storm", () => {
  it("is worst when the eddies keep time with the tower", () => {
    expect(WORST_WIND).toBeCloseTo(43, 0);
    const per = (wind: number) => without({ ...DEFAULTS, wind }).sway / wind ** 2;
    expect(per(43)).toBeGreaterThan(per(30));
    expect(per(43)).toBeGreaterThan(per(50));
  });

  // The page shows a simulation and prints figures. Both must describe the same storm.
  it.each([25, 35, 43])("moves the drawing as much as the figures say, at %i m/s", (wind) => {
    const setting = { ...DEFAULTS, wind };
    const s = still();
    const sum = { x: 0, y: 0, bare: 0 };
    let count = 0;
    for (let t = 0; t < 6000; t += 0.1) {
      advance(s, setting, 0.1);
      if (t < 600) continue;
      count++;
      sum.x += s.x ** 2;
      sum.y += s.y ** 2;
      sum.bare += s.bare ** 2;
    }
    const expected = storm(setting);
    const bare = storm({ ...setting, tonnes: 0 });
    expect(Math.sqrt(sum.x / count) / expected.tower).toBeCloseTo(1, 0.4);
    expect(Math.sqrt(sum.y / count) / expected.ball).toBeCloseTo(1, 0.4);
    expect(Math.sqrt(sum.bare / count) / bare.tower).toBeCloseTo(1, 0.4);
  });

  it("sends the wind round the tower and not through it", () => {
    const calm = { period: 1e9, speed: 5 };
    for (let a = 0; a < 6.28; a += 0.3) {
      const [x, z] = [Math.cos(a), Math.sin(a)];
      const [vx, vz] = velocity(x * ROUND, z * ROUND, 0.001, calm);
      expect(Math.abs(vx * x + vz * z)).toBeLessThan(0.12);
    }
    expect(velocity(0, 60, 0, calm)[1]).toBeCloseTo(-5, 1);
  });
});

describe("the tool", () => {
  it("judges the movement by the limits engineers use", () => {
    expect(verdict(3)).toBe("Calm enough for homes");
    expect(verdict(12)).toBe("At the limit for homes");
    expect(verdict(24)).toBe("At the limit for offices");
    expect(verdict(400)).toBe("Too much for offices");
  });

  it("explains cables of the wrong length", () => {
    expect(advice({ ...DEFAULTS, cable: 9 })).toMatch(/too short.*too fast/);
    expect(advice({ ...DEFAULTS, cable: 16 })).toMatch(/too long.*too slowly/);
    expect(FREQUENCY).toBeCloseTo(0.144, 3);
  });

  it("keeps settings in the address bar and ignores nonsense there", () => {
    const setting = { tonnes: 250, cable: 11.5, wind: 43 };
    expect(fromSearch(toSearch(setting))).toEqual(setting);
    expect(fromSearch("?tonnes=9e9&cable=x&wind=-1")).toEqual(DEFAULTS);
  });
});
