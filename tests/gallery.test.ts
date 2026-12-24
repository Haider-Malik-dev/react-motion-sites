import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast, toRgb } from "../src/sites/cone-nine/heat";
import { bookFrom, SITES } from "../src/sites/gallery/sites";

describe("the gallery", () => {
  it("has a book for every site, and a site for every book", () => {
    const built = readdirSync("src/sites").filter((name) => name !== "gallery");
    expect(SITES.map((site) => site.slug).sort()).toEqual(built.sort());
    for (const { slug } of SITES) expect(existsSync(`${slug}/index.html`)).toBe(true);
  });

  it.each(SITES.map((site) => [site.name, site] as const))("%s has a recording, a still and words that can be read", (_, { slug, back, ink }) => {
    expect(contrast(toRgb(back), toRgb(ink))).toBeGreaterThanOrEqual(4.5);
    expect(statSync(`public/clips/${slug}.mp4`).size).toBeLessThan(3_000_000);
    expect(statSync(`public/clips/${slug}.webp`).size).toBeLessThan(200_000);
  });

  it("says how many there are, correctly", () => {
    const words = ["Eight", "Nine", "Ten", "Eleven", "Twelve"];
    const count = words[SITES.length - 8]!;
    expect(readFileSync("src/sites/gallery/App.tsx", "utf8")).toContain(`${count} websites`);
    expect(readFileSync("index.html", "utf8").match(new RegExp(`${count} website`, "g"))).toHaveLength(2);
    expect(readFileSync("README.md", "utf8")).toContain(`${count} websites`);
    expect(readFileSync("src/sites/gallery/style.css", "utf8")).toContain(`${SITES.length} * var(--spine)`);
  });

  it("opens the book a link asks for", () => {
    expect(bookFrom("#roost")).toBe(SITES.findIndex((site) => site.slug === "roost"));
    expect(bookFrom("")).toBe(0);
    expect(bookFrom("#nothing")).toBe(0);
  });
});
