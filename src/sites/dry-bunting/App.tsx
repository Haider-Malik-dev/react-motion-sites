import { type ReactNode, useEffect, useRef, useState } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { COST, fromQuery, MONTHS, payout, type Plan, price, SHARE, toQuery, TRIGGERS } from "./quote";
import { Weather } from "./Weather";

const pounds = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

function Field({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>
        {label} <output>{value}</output>
      </span>
      {children}
    </label>
  );
}

export function App() {
  const [plan, setPlan] = useState<Plan>(() => fromQuery(window.location.search));
  const [raining, setRaining] = useState(true);
  const headline = useRef<HTMLElement>(null);
  const set = (change: Partial<Plan>) => setPlan((current) => ({ ...current, ...change }));

  // A slider can fire dozens of changes a second, and browsers limit how often the address may change.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", `?${toQuery(plan)}${window.location.hash}`);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [plan]);

  return (
    <>
      <a className="skip" href="#quote">
        Skip to the quote
      </a>
      <main>
        <div className="opening">
          <header ref={headline}>
            <p className="brand" translate="no">
              Dry Bunting
            </p>
            <h1>If it rains, we pay.</h1>
            <p>
              Weather cover for fêtes, weddings and sports days. Make the umbrella as wide as you need it.
            </p>
            <button type="button" className="stop" onClick={() => setRaining(!raining)}>
              {raining ? "Stop the rain" : "Start the rain"}
            </button>
          </header>

          <Weather
            share={plan.share}
            mm={plan.mm}
            raining={raining}
            headline={headline}
            label={`A crowd in the rain under an umbrella that covers ${plan.share}% of them`}
          />

          <section className="quote" id="quote" aria-label="Get a price">
            <div className="fields">
              <Field label="It costs" value={pounds.format(plan.cost)}>
                <input
                  type="range"
                  name="cost"
                  {...COST}
                  value={plan.cost}
                  onChange={(e) => set({ cost: Number(e.target.value) })}
                />
              </Field>
              <Field label="Cover" value={`${plan.share}% of it`}>
                <input
                  type="range"
                  name="share"
                  {...SHARE}
                  value={plan.share}
                  onChange={(e) => set({ share: Number(e.target.value) })}
                />
              </Field>
              <label className="field">
                <span>Month</span>
                <select name="month" value={plan.month} onChange={(e) => set({ month: Number(e.target.value) })}>
                  {MONTHS.map((month, i) => (
                    <option key={month} value={i}>
                      {month}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Pay me after</span>
                <select name="mm" value={plan.mm} onChange={(e) => set({ mm: Number(e.target.value) })}>
                  {TRIGGERS.map(({ mm, name }) => (
                    <option key={mm} value={mm}>
                      {mm} mm, {name.toLowerCase()}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="price" aria-live="polite">
              <strong>{pounds.format(price(plan))}</strong>
              <span>
                We pay you {pounds.format(payout(plan))} if {plan.mm} mm or more falls on the day.
              </span>
            </p>
          </section>
        </div>

        <section className="depths" aria-labelledby="depths-title">
          <h2 id="depths-title">Ten millimetres is more than it sounds.</h2>
          <p>
            Rain is measured by how deep it would lie if none of it drained away. Here are the four depths
            we pay out on, at about their real size.
          </p>
          <ul>
            {TRIGGERS.map(({ mm, name }) => (
              <li key={mm}>
                <span className="water" style={{ height: `${mm}mm` }} />
                <h3>{name}</h3>
                <p>{mm} mm</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="claim" aria-labelledby="claim-title">
          <h2 id="claim-title">There is no claim form.</h2>
          <ol>
            <li>
              <h3>We put a gauge in your field</h3>
              <p>It arrives in the post the week before. Stick it in the ground, away from the marquee.</p>
            </li>
            <li>
              <h3>It counts until the last guest leaves</h3>
              <p>You can watch the number climb on your phone, if that helps.</p>
            </li>
            <li>
              <h3>Past your line, we send the money</h3>
              <p>No photographs of puddles and nobody to ring. Keep the gauge: it is good for tomatoes.</p>
            </li>
          </ol>
        </section>
      </main>
      <footer>
        <ConceptNote brand="Dry Bunting" slug="dry-bunting">
          It sells no insurance, and the prices come from invented rain figures.
        </ConceptNote>
      </footer>
    </>
  );
}
