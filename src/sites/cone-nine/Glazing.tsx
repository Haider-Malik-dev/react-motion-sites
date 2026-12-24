import { type CSSProperties, useState } from "react";
import { GLAZES } from "./glazes";
import { Pot } from "./Pot";

function initialGlaze(): string {
  const wanted = new URLSearchParams(window.location.search).get("glaze");
  return GLAZES.some((g) => g.id === wanted) ? wanted! : GLAZES[0]!.id;
}

export function Glazing() {
  const [id, setId] = useState(initialGlaze);
  const glaze = GLAZES.find((g) => g.id === id)!;

  function choose(next: string) {
    setId(next);
    window.history.replaceState(null, "", `?glaze=${next}${window.location.hash}`);
  }

  return (
    <section className="glazing" aria-labelledby="glazing-title">
      <div className="shelf">
        <svg
          viewBox="-210 -372 420 400"
          style={{ "--body": glaze.body, "--rim": glaze.rim, "--pool": glaze.pool } as CSSProperties}
          role="img"
          aria-label={`The finished pot in ${glaze.name} glaze`}
        >
          <ellipse cy="4" rx="96" ry="12" className="shadow" />
          <Pot id="finished" className="finished" />
        </svg>
      </div>
      <div className="choices">
        <h2 id="glazing-title">Two days later we open the door.</h2>
        <p>The same pot, four ways. Everyone in the studio mixes from these buckets.</p>
        <fieldset>
          <legend className="sr-only">Glaze</legend>
          {GLAZES.map((g) => (
            <label key={g.id} className="swatch">
              <input
                type="radio"
                name="glaze"
                value={g.id}
                checked={g.id === id}
                onChange={() => choose(g.id)}
              />
              <span className="dip" style={{ background: g.body, borderTopColor: g.rim }} />
              {g.name}
            </label>
          ))}
        </fieldset>
        <p className="glaze-note" aria-live="polite">
          {glaze.note}
        </p>
      </div>
    </section>
  );
}
