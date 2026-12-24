import { describe, expect, it } from "vitest";
import { CHART, ISLANDS, outline, soundings } from "../src/sites/skerry-line/islands";
import { LEGS, positionAt } from "../src/sites/skerry-line/route";
import { clock, duration, PORTS, sailings, TRIPS } from "../src/sites/skerry-line/sailings";

describe("the course", () => {
  it("reaches each port exactly at the end of its leg", () => {
    LEGS.forEach((leg, i) => {
      const at = positionAt(i + 1);
      expect(at.x).toBeCloseTo(leg[3].x, 6);
      expect(at.y).toBeCloseTo(leg[3].y, 6);
    });
  });

  it("starts at the quay, ends at the last port and stays inside the route", () => {
    expect(positionAt(0).sailed).toBe(0);
    expect(positionAt(LEGS.length).sailed).toBeCloseTo(1, 10);
    expect(positionAt(-1)).toEqual(positionAt(0));
    expect(positionAt(99)).toEqual(positionAt(LEGS.length));
  });

  it("keeps a steady speed within a leg", () => {
    const steps = Array.from({ length: 51 }, (_, i) => positionAt(i / 50));
    const lengths = steps.slice(1).map((p, i) => Math.hypot(p.x - steps[i]!.x, p.y - steps[i]!.y));
    expect(Math.max(...lengths) / Math.min(...lengths)).toBeLessThan(1.05);
  });

  it("keeps a boat’s width clear of every coast", () => {
    for (const island of ISLANDS) {
      const coast = outline(island).slice(1, -1).split("L").map((pair) => pair.split(" ").map(Number));
      for (let i = 0; i <= 400; i++) {
        const at = positionAt((i / 400) * LEGS.length);
        const gap = Math.min(...coast.map(([x, y]) => Math.hypot(at.x - x!, at.y - y!)));
        expect(gap, `${island.name ?? "rock"} after ${i / 100} legs`).toBeGreaterThan(26);
      }
    }
  });

  it("prints soundings only in the water and on the chart", () => {
    for (const { x, y } of soundings()) {
      expect(x).toBeLessThan(CHART.width + 60);
      for (const i of ISLANDS) expect(Math.hypot(i.x - x, i.y - y)).toBeGreaterThan(i.r);
    }
  });
});

describe("the timetable", () => {
  it("runs a boat between every pair of ports, both ways, on both trips", () => {
    for (const from of PORTS) {
      for (const to of PORTS) {
        const found = sailings(from, to);
        expect(found).toHaveLength(from === to ? 0 : 2);
        for (const s of found) expect(s.arrive).toBeGreaterThan(s.depart);
      }
    }
  });

  it("matches the times quoted in the text", () => {
    const [first] = sailings("Marren", "Ansey");
    expect(clock(first!.depart)).toBe("07:10");
    const minutes = (to: (typeof PORTS)[number]) => {
      const [s] = sailings("Marren", to);
      return s!.arrive - s!.depart;
    };
    expect(PORTS.slice(1).map(minutes)).toEqual([22, 58, 90, 136]);
  });

  it("has the boat home before it leaves again", () => {
    const [morning, afternoon] = TRIPS;
    expect(morning!.at(-1)!.port).toBe("Marren");
    expect(morning!.at(-1)!.arrive).toBeLessThan(afternoon![0]!.depart);
  });

  it("formats times and durations", () => {
    expect(clock(5)).toBe("00:05");
    expect(duration(38)).toBe("38 min");
    expect(duration(120)).toBe("2 h");
    expect(duration(136)).toBe("2 h 16 min");
  });
});
