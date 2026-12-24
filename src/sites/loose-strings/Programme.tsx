import { useState } from "react";
import { Puppet } from "./Puppet";
import { DAYS, SHOWS } from "./shows";

function initialShow(): string {
  const wanted = new URLSearchParams(window.location.search).get("show");
  return SHOWS.some((s) => s.id === wanted) ? wanted! : "spoon";
}

export function Programme() {
  const [id, setId] = useState(initialShow);
  const show = SHOWS.find((s) => s.id === id)!;

  function choose(next: string) {
    setId(next);
    window.history.replaceState(null, "", `?show=${next}${window.location.hash}`);
  }

  return (
    <section className="programme" id="programme" aria-labelledby="programme-title">
      <div className="stage">
        <Puppet pose={show.pose} label={`A marionette acting out ${show.title}`} />
      </div>
      <div className="list">
        <h2 id="programme-title">Pick a show and the puppet will act it out.</h2>
        {DAYS.map((day) => (
          <fieldset key={day}>
            <legend>{day}</legend>
            {SHOWS.filter((s) => s.day === day).map((s) => (
              <label key={s.id} className="show">
                <input
                  type="radio"
                  name="show"
                  value={s.id}
                  checked={s.id === id}
                  onChange={() => choose(s.id)}
                />
                <span className="time">{s.time}</span>
                <span className="name">{s.title}</span>
              </label>
            ))}
          </fieldset>
        ))}
        <div className="about" aria-live="polite">
          <p>{show.text}</p>
          <p>
            {show.minutes} minutes. {show.age}.
          </p>
        </div>
      </div>
    </section>
  );
}
