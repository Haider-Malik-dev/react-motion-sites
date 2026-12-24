import { describe, expect, it } from "vitest";
import { advice, blur, DEFAULTS, FARTHEST, fromSearch, fromSlider, NEAREST, SHARP, sharpRange, shutter, toSearch, toSlider } from "../src/sites/pellam/exposure";
import { harbour, TARGETS, WATER } from "../src/sites/pellam/harbour";
import { BLADES, edge, evenRadius, INNER, OUTER, shiftFor, STOPS, turnFor } from "../src/sites/pellam/iris";
import { DOUBLE_GAUSS, FOCAL, focalLength, OPEN, PIECES, places, reach, sag, sharpest, SINGLE, trace } from "../src/sites/pellam/optics";

describe("the glass", () => {
  it("is a 50 mm f/2 lens, and the single piece it is compared with has the same focal length", () => {
    expect(FOCAL).toBeCloseTo(50, -0.5);
    expect(focalLength(SINGLE)).toBeCloseTo(FOCAL, 4);
  });

  it("brings light to a spot over ten times smaller than one piece can", () => {
    const six = sharpest(DOUBLE_GAUSS, OPEN).blur;
    const one = sharpest(SINGLE, OPEN).blur;
    expect(six).toBeLessThan(0.06);
    expect(one).toBeGreaterThan(0.6);
    expect(one / six).toBeGreaterThan(10);
  });

  // The moving dots on the page show this: every way through the lens takes the same time.
  it("makes all the light arrive together, which one piece does not", () => {
    const late = (surfaces: typeof SINGLE) => {
      const { x } = sharpest(surfaces, OPEN);
      const times = Array.from({ length: 12 }, (_, i) => reach(trace(surfaces, [-20, (OPEN * i) / 12, 0], [1, 0, 0])!, x).light);
      return Math.max(...times) - Math.min(...times);
    };
    expect(late(DOUBLE_GAUSS)).toBeLessThan(0.01);
    expect(late(SINGLE)).toBeGreaterThan(late(DOUBLE_GAUSS) * 10);
  });

  it("bends light by Snell's law, whichever way round the axis it comes in", () => {
    const up = trace(DOUBLE_GAUSS, [-5, 8, 0], [1, 0, 0])!;
    const side = trace(DOUBLE_GAUSS, [-5, 0, 8], [1, 0, 0])!;
    up.points.forEach((p, i) => expect(side.points[i]![2]).toBeCloseTo(p[1], 9));
    expect(Math.hypot(...up.out)).toBeCloseTo(1, 9);
    const first = DOUBLE_GAUSS[0]!;
    const inward = Math.asin(8 / first.radius);
    const [, a, b] = up.points;
    const after = inward + Math.atan2(b![1] - a![1], b![0] - a![0]);
    expect(Math.sin(after) * first.index).toBeCloseTo(Math.sin(inward), 9);
  });

  it("cuts off light at the corners when wide open, and hardly any by f/5.6", () => {
    const lean = Math.atan(21.6 / FOCAL);
    const beam = [Math.cos(lean), Math.sin(lean), 0] as [number, number, number];
    const free = DOUBLE_GAUSS.slice(0, 6).map((s) => ({ ...s, half: 14 }));
    const share = (stop: number) => {
      const iris = (DOUBLE_GAUSS[5]!.half * 2) / stop;
      let through = 0;
      let all = 0;
      for (let y = -1; y <= 1; y += 0.1) {
        for (let z = -1; z <= 1; z += 0.1) {
          if (Math.hypot(y, z) > 1) continue;
          all++;
          // Find the ray that crosses the iris at this spot, then see whether the glass lets it get there and out.
          let from = [y * iris - 6, z * iris] as [number, number];
          for (let k = 0; k < 60; k++) {
            const at = trace(free, [-3, ...from], beam)?.points[6];
            from = at ? [from[0] - (at[1] - y * iris) * 0.6, from[1] - (at[2] - z * iris) * 0.6] : [from[0] * 0.9, from[1] * 0.9];
          }
          if (trace(DOUBLE_GAUSS, [-3, ...from], beam)) through++;
        }
      }
      return through / all;
    };
    expect(share(2)).toBeLessThan(0.5);
    expect(share(5.6)).toBeGreaterThan(0.94);
  });

  it("has pieces thick enough to make at the edge, and none that touch", () => {
    const x = places(DOUBLE_GAUSS);
    const at = (i: number, r: number) => x[i]! + sag(DOUBLE_GAUSS[i]!.radius, Math.min(r, DOUBLE_GAUSS[i]!.half));
    for (const [front, back] of PIECES) {
      const r = Math.max(DOUBLE_GAUSS[front]!.half, DOUBLE_GAUSS[back]!.half);
      expect(at(back, r) - at(front, r)).toBeGreaterThan(1);
    }
    for (const [a, b] of [[1, 2], [4, 6], [8, 9]] as const) {
      for (let r = 0; r <= Math.min(DOUBLE_GAUSS[a]!.half, DOUBLE_GAUSS[b]!.half); r += 0.5) expect(at(b, r)).toBeGreaterThan(at(a, r));
    }
  });
});

describe("the iris", () => {
  it("halves the light at every full stop", () => {
    const area = STOPS.map((stop) => evenRadius(shiftFor(turnFor(stop))) ** 2);
    STOPS.forEach((stop, i) => expect(area[i]! / area[0]!).toBeCloseTo((2 / stop) ** 2, 4));
  });

  it("is round when open, and nine-sided once the blades move in", () => {
    const spread = (stop: number) => {
      const shift = shiftFor(turnFor(stop));
      const edges = Array.from({ length: 90 }, (_, i) => edge(shift, (i / 90) * Math.PI * 2));
      return Math.max(...edges) / Math.min(...edges);
    };
    expect(BLADES).toBe(9);
    expect(spread(2)).toBeCloseTo(1, 3);
    expect(spread(5.6)).toBeGreaterThan(1.02);
  });

  it("covers the gap round the hole even when almost closed", () => {
    expect(OUTER - shiftFor(turnFor(16))).toBeGreaterThan(INNER + 0.6);
  });
});

describe("the photograph", () => {
  it("puts the edges of the sharp band exactly where the blur reaches its limit", () => {
    for (const stop of STOPS) {
      const [near, far] = sharpRange({ stop, focus: 4 });
      expect(blur(near, 4, stop)).toBeCloseTo(SHARP, 6);
      if (far !== Infinity) expect(blur(far, 4, stop)).toBeCloseTo(SHARP, 6);
      expect(blur(4, 4, stop)).toBe(0);
    }
  });

  it("gets a deeper sharp band and a longer shutter time as the iris closes", () => {
    const depths = STOPS.map((stop) => sharpRange({ stop, focus: 2 })).map(([near, far]) => far - near);
    expect([...depths].sort((a, b) => a - b)).toEqual(depths);
    expect(shutter(2)).toBe("1/60 s");
    expect(shutter(16)).toBe("1 s");
  });

  it("keeps settings in the address bar and ignores nonsense there", () => {
    const setting = { stop: 5.6, focus: 22 } as const;
    expect(fromSearch(toSearch(setting))).toEqual(setting);
    expect(fromSearch("?f=3&focus=-4")).toEqual(DEFAULTS);
    expect(fromSearch("")).toEqual(DEFAULTS);
  });

  it("covers the whole focus range with the slider", () => {
    expect(fromSlider(0)).toBe(NEAREST);
    expect(fromSlider(1)).toBe(FARTHEST);
    for (const { focus } of TARGETS) expect(fromSlider(toSlider(focus))).toBeCloseTo(focus, 1);
  });

  it("says what is sharp", () => {
    expect(advice({ stop: 2, focus: 1.2 })).toMatch(/^Only \d+ cm/);
    expect(advice({ stop: 16, focus: 22 })).toMatch(/^Everything from/);
  });

  it("draws the same harbour every time, with something at each distance you can pick", () => {
    const lights = harbour();
    expect(lights).toEqual(harbour());
    expect(lights.length).toBeLessThan(4200);
    for (const { focus } of TARGETS) expect(lights.some((l) => !l.water && l.z === focus)).toBe(true);
    for (const l of lights) if (l.water) expect(l.y).toBeLessThan(WATER);
  });
});
