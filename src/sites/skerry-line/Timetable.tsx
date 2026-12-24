import { useEffect, useMemo, useState } from "react";
import { clock, duration, PORTS, type Port, sailings } from "./sailings";

const isPort = (value: string | null): value is Port => PORTS.includes(value as Port);

function initialTrip(): { from: Port; to: Port } {
  const query = new URLSearchParams(window.location.search);
  const from = query.get("from");
  const to = query.get("to");
  return isPort(from) && isPort(to) && from !== to ? { from, to } : { from: "Marren", to: "Tarrow" };
}

function useMinuteOfDay(): number {
  const read = () => new Date().getHours() * 60 + new Date().getMinutes();
  const [minute, setMinute] = useState(read);
  useEffect(() => {
    const timer = window.setInterval(() => setMinute(read()), 20_000);
    return () => window.clearInterval(timer);
  }, []);
  return minute;
}

export function Timetable() {
  const [{ from, to }, setTrip] = useState(initialTrip);
  const now = useMinuteOfDay();
  const times = useMemo(() => sailings(from, to), [from, to]);
  const next = times.find((s) => s.depart > now);

  function change(trip: { from: Port; to: Port }) {
    setTrip(trip);
    window.history.replaceState(null, "", `?${new URLSearchParams(trip)}${window.location.hash}`);
  }

  // Picking the port already used at the other end swaps the two, so the form is never invalid.
  const choose = (end: "from" | "to", port: Port) => {
    const other = end === "from" ? to : from;
    if (port === other) change({ from: to, to: from });
    else change(end === "from" ? { from: port, to } : { from, to: port });
  };

  return (
    <section className="timetable" id="times" aria-labelledby="times-title">
      <h2 id="times-title">Find your sailing</h2>
      <div className="trip">
        {(["from", "to"] as const).map((end) => (
          <label key={end}>
            <span>{end === "from" ? "From" : "To"}</span>
            <select
              name={end}
              value={end === "from" ? from : to}
              onChange={(event) => choose(end, event.target.value as Port)}
            >
              {PORTS.map((port) => (
                <option key={port}>{port}</option>
              ))}
            </select>
          </label>
        ))}
        <button type="button" onClick={() => change({ from: to, to: from })}>
          Swap direction
        </button>
      </div>

      <p className="next" aria-live="polite">
        {next
          ? `Next boat leaves ${from} at ${clock(next.depart)}, in ${duration(next.depart - now)}.`
          : `Today’s boats from ${from} have gone. The first one tomorrow is at ${clock(times[0]!.depart)}.`}
      </p>

      <table>
        <caption className="sr-only">
          Sailings from {from} to {to}, every day
        </caption>
        <thead>
          <tr>
            <th scope="col">Leaves {from}</th>
            <th scope="col">Arrives {to}</th>
            <th scope="col">Crossing</th>
          </tr>
        </thead>
        <tbody>
          {times.map((s) => (
            <tr key={s.depart} className={s === next ? "is-next" : undefined}>
              <td>{clock(s.depart)}</td>
              <td>{clock(s.arrive)}</td>
              <td>{duration(s.arrive - s.depart)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">The same times every day. Bikes and dogs travel on the open deck.</p>
    </section>
  );
}
