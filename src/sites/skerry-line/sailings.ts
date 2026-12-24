/** One boat goes out to Stennish and back twice a day, so every time follows from two departures. */

export const PORTS = ["Marren", "Ansey", "Hob", "Tarrow", "Stennish"] as const;
export type Port = (typeof PORTS)[number];

const CROSSING = [22, 31, 27, 38]; // minutes between neighbouring ports
const STOP = [0, 5, 5, 8, 50]; // minutes alongside; the last is the turnaround
const DEPARTURES = [7 * 60 + 10, 13 * 60 + 10];

export type Call = { port: Port; arrive: number; depart: number };
export type Sailing = { depart: number; arrive: number };

/** Every call on one round trip, in order, as minutes after midnight. */
export function roundTrip(start: number): Call[] {
  const last = PORTS.length - 1;
  const order = [...PORTS.keys(), ...[...PORTS.keys()].reverse().slice(1)];
  let clock = start;
  return order.map((port, i) => {
    if (i > 0) clock += CROSSING[Math.min(port, order[i - 1]!)]!;
    const arrive = clock;
    if (i > 0 && i < order.length - 1) clock += STOP[port]!;
    return { port: PORTS[port]!, arrive, depart: port === last ? arrive + STOP[last]! : clock };
  });
}

export const TRIPS = DEPARTURES.map(roundTrip);

/** The quickest crossing on each trip. Going back the way you came never means a detour. */
export function sailings(from: Port, to: Port): Sailing[] {
  if (from === to) return [];
  return TRIPS.flatMap((calls) => {
    const outward = PORTS.indexOf(from) < PORTS.indexOf(to);
    const turn = PORTS.length - 1;
    const half = outward ? calls.slice(0, turn + 1) : calls.slice(turn);
    const a = half.find((call) => call.port === from);
    const b = half.find((call) => call.port === to);
    return a && b ? [{ depart: a.depart, arrive: b.arrive }] : [];
  });
}

export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  return `${String(h).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
