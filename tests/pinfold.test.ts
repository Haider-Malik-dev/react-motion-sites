import { describe, expect, it } from "vitest";
import {
  advice, allowed, BALL, BLANK, CAM, camEdge, CEILING, type Cuts, DEPTHS, DRIVER, errors, FIRST_LOCK, FREE, fromSearch, GAP, HELD,
  HOLES, keyIndex, keyNumber, KEYS, keyTop, LARGEST_JUMP, LEG, lift, newLock, pinLength, PINS, RADIUS, recut, REST, STEP, toSearch, turns,
} from "../src/sites/pinfold/lock";

const some = Array.from({ length: 300 }, (_, i) => keyNumber(Math.floor((i / 300) * KEYS)));

describe("the pins", () => {
  it("all end at the gap for the right key, for any key that can be cut", () => {
    for (const cuts of some) {
      expect(turns(cuts, cuts)).toBe(true);
      errors(cuts, cuts).forEach((e) => expect(Math.abs(e)).toBeLessThan(1e-9));
    }
  });

  it("stop the lock for every other key", () => {
    for (let place = 0; place < PINS; place++) {
      for (let depth = 0; depth < DEPTHS; depth++) {
        const key = [...FIRST_LOCK];
        if (depth === key[place]) continue;
        key[place] = depth;
        if (allowed(key)) expect(turns(FIRST_LOCK, key)).toBe(false);
      }
    }
    expect(turns(FIRST_LOCK, [...FIRST_LOCK].reverse())).toBe(false);
  });

  it("have steel across the gap when there is no key", () => {
    for (let depth = 0; depth < DEPTHS; depth++) {
      const top = REST + pinLength(depth);
      expect(top).toBeLessThan(GAP - STEP);
      expect(top + DRIVER).toBeGreaterThan(GAP + STEP);
    }
  });

  it("leave room for the spring, even with the wrong key", () => {
    const highest = keyTop(BLANK, HOLES[2]!) + pinLength(DEPTHS - 1) + DRIVER;
    expect(CEILING - highest).toBeGreaterThan(0.25);
  });

  it("never sink into the key on its way in", () => {
    for (let out = 0; out < 4; out += 0.013) {
      for (let i = 0; i < PINS; i++) {
        const y = lift(FIRST_LOCK, i, out);
        const x = HOLES[i]! - out;
        if (x > -3.1) expect(y).toBeGreaterThanOrEqual(keyTop(FIRST_LOCK, x) - 1e-9);
        expect(y).toBeLessThan(0.33);
      }
    }
    expect(lift(FIRST_LOCK, 5, 3.9)).toBe(REST);
  });

  it("only line up once the key is home", () => {
    for (let out = 0.06; out < 3.5; out += 0.02) expect(turns(FIRST_LOCK, FIRST_LOCK, out)).toBe(false);
  });
});

describe("the shackle", () => {
  it("is held by the balls until the cam's hollows come round", () => {
    const inner = LEG.at - LEG.r;
    expect(HELD + BALL).toBeGreaterThan(inner + 0.1);
    expect(FREE + BALL).toBeLessThan(inner);
    expect(camEdge(Math.PI / 2)).toBeCloseTo(CAM);
    expect(camEdge(0)).toBeLessThanOrEqual(FREE - BALL);
    expect(camEdge(Math.PI)).toBeCloseTo(camEdge(0));
  });
});

describe("the keys", () => {
  it("are counted correctly", () => {
    // Slow, but it cannot be wrong: try every combination.
    let count = 0;
    const cuts = [0, 0, 0, 0, 0, 0];
    for (let n = 0; n < DEPTHS ** PINS; n++) {
      for (let i = 0, rest = n; i < PINS; i++, rest = Math.floor(rest / DEPTHS)) cuts[i] = rest % DEPTHS;
      if (allowed(cuts)) count++;
    }
    expect(KEYS).toBe(count);
  });

  it("have a number each", () => {
    expect(new Set(some.map((cuts) => cuts.join(""))).size).toBe(some.length);
    some.forEach((cuts, i) => expect(keyIndex(cuts)).toBe(Math.floor((i / 300) * KEYS)));
    expect(keyNumber(0)).toEqual(BLANK);
    expect(keyNumber(KEYS - 1)).toEqual([6, 6, 6, 6, 6, 6]);
  });

  it("have room for a flat under every pin", () => {
    // This is what the limit on neighbouring cuts is for.
    const flat = (cuts: Cuts) => cuts.every((_, i) => Math.abs(keyTop(cuts, HOLES[i]! + 0.05) - keyTop(cuts, HOLES[i]! - 0.05)) < 1e-9 && lift(cuts, i, 0) - keyTop(cuts, HOLES[i]!) < 1e-9);
    expect(some.every(flat)).toBe(true);
    expect(RADIUS).toBeLessThan(0.2);
  });

  it("move their neighbours along when a step would be too big", () => {
    for (let place = 0; place < PINS; place++) {
      for (const depth of [0, 6]) {
        const key = recut([0, 6, 3, 3, 1, 5].map((d, i, all) => (i && Math.abs(d - all[i - 1]!) > LARGEST_JUMP ? 5 : d)), place, depth);
        expect(allowed(key)).toBe(true);
        expect(key[place]).toBe(depth);
      }
    }
  });
});

describe("the tool", () => {
  it("says which pins are in the way", () => {
    expect(advice({ lock: FIRST_LOCK, key: FIRST_LOCK })).toMatch(/Try the key/);
    expect(advice({ lock: FIRST_LOCK, key: BLANK })).toBe("Pins 1, 2, 3, 5 and 6 stick out above the gap. Cut deeper there.");
    expect(advice({ lock: FIRST_LOCK, key: [2, 5, 3, 1, 4, 1] })).toBe("Pin 4 is below the gap. Cut less there.");
  });

  it("makes new locks that can have a key", () => {
    let seed = 1;
    const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) expect(allowed(newLock(roll))).toBe(true);
  });

  it("keeps the lock and the key in the address bar and ignores nonsense there", () => {
    const setting = { lock: [1, 2, 3, 4, 5, 6], key: [0, 1, 1, 2, 3, 5] };
    expect(fromSearch(toSearch(setting))).toEqual(setting);
    expect(fromSearch("?lock=06&key=0606060")).toEqual({ lock: FIRST_LOCK, key: BLANK });
    expect(fromSearch("?lock=060606&key=99999a")).toEqual({ lock: FIRST_LOCK, key: BLANK });
  });
});
