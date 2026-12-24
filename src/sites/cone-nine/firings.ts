/** The kiln is lit on the first Saturday of every month. Pots are due the Thursday before. */

export type Firing = { lit: Date; due: Date; open: Date };

function firstSaturday(year: number, month: number): Date {
  const first = new Date(year, month, 1);
  return new Date(year, month, 1 + ((6 - first.getDay() + 7) % 7));
}

const plusDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** The next `count` firings you can still bring a pot to. */
export function nextFirings(today: Date, count = 3): Firing[] {
  const start = plusDays(today, 0);
  const firings: Firing[] = [];
  for (let m = 0; firings.length < count; m++) {
    const lit = firstSaturday(today.getFullYear(), today.getMonth() + m);
    const due = plusDays(lit, -2);
    if (due >= start) firings.push({ lit, due, open: plusDays(lit, 2) });
  }
  return firings;
}
