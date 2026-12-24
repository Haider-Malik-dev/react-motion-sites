import { ConceptNote } from "../../shared/ConceptNote";
import { HangingTitle } from "./HangingTitle";
import { Programme } from "./Programme";

export function App() {
  return (
    <>
      <a className="skip" href="#programme">
        Skip to the programme
      </a>
      <main>
        <header className="top">
          <HangingTitle />
          <div className="intro">
            <p>
              A puppet festival in a walled garden, 9 to 11 July 2027. Six shows, one of them mostly
              about a fish.
            </p>
            <a className="button" href="#programme">
              See what’s on
            </a>
          </div>
        </header>
        <Programme />
        <section className="gate" aria-labelledby="gate-title">
          <h2 id="gate-title">There are no tickets.</h2>
          <p>
            Come in, sit on the grass, and put what you like in the bucket on the way out. The bucket is
            also a puppet. It says thank you.
          </p>
        </section>
      </main>
      <footer>
        <ConceptNote brand="Loose Strings" slug="loose-strings" />
      </footer>
    </>
  );
}
