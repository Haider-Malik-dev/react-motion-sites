/** Prices for an invented insurer. The rain odds are invented too: they only have to behave sensibly. */

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** The share of days in each month with any real rain. */
const RAINY_DAYS = [0.44, 0.39, 0.37, 0.34, 0.32, 0.31, 0.31, 0.34, 0.35, 0.42, 0.45, 0.45];

export const TRIGGERS = [
  { mm: 2, name: "Shower" },
  { mm: 5, name: "Wet spell" },
  { mm: 10, name: "Soaking" },
  { mm: 20, name: "Washout" },
] as const;

export const COST = { min: 500, max: 20_000, step: 250 };
export const SHARE = { min: 20, max: 100, step: 5 };

export type Plan = {
  /** What the day costs to put on, in pounds. */
  cost: number;
  /** How much of that to cover, as a percentage. */
  share: number;
  month: number;
  mm: number;
};

export const DEFAULT_PLAN: Plan = { cost: 6000, share: 60, month: 6, mm: 5 };

/** The chance that a day in `month` gets at least `mm` of rain. */
export function chance(month: number, mm: number): number {
  return RAINY_DAYS[month]! * Math.exp(-(mm - 1) / 6.5);
}

export const payout = (plan: Plan) => Math.round((plan.cost * plan.share) / 100);

/** What we expect to pay out, plus a third for running the place, and never less than £15. */
export const price = (plan: Plan) =>
  Math.max(15, Math.round(payout(plan) * chance(plan.month, plan.mm) * 1.33));

export function toQuery(plan: Plan): string {
  return new URLSearchParams(Object.entries(plan).map(([k, v]) => [k, String(v)])).toString();
}

const within = (value: string | null, min: number, max: number, fallback: number) => {
  const n = Number(value);
  return value !== null && value !== "" && Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : fallback;
};

/** Reads a plan from a link, and falls back field by field if someone has edited it. */
export function fromQuery(search: string): Plan {
  const q = new URLSearchParams(search);
  const mm = within(q.get("mm"), 0, 100, DEFAULT_PLAN.mm);
  return {
    cost: within(q.get("cost"), COST.min, COST.max, DEFAULT_PLAN.cost),
    share: within(q.get("share"), SHARE.min, SHARE.max, DEFAULT_PLAN.share),
    month: within(q.get("month"), 0, 11, DEFAULT_PLAN.month),
    mm: TRIGGERS.some((t) => t.mm === mm) ? mm : DEFAULT_PLAN.mm,
  };
}
