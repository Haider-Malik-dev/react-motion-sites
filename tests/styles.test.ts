import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sites = readdirSync("src/sites");

describe("stylesheets", () => {
  // The CSS minifier folds a percentage font-stretch into the font shorthand. That is not valid CSS,
  // so browsers drop the rule and the page loses its typeface, but only in the production build.
  it.each(sites)("%s never sets font and font-stretch in one rule", (site) => {
    const css = readFileSync(`src/sites/${site}/style.css`, "utf8");
    const rules = css.match(/\{[^{}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThan(10);
    expect(rules.filter((rule) => /\bfont:/.test(rule) && /font-stretch:/.test(rule))).toEqual([]);
  });
});
