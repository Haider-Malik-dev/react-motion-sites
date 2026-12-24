import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { goTo, Jump, useFirstJump } from "../../shared/Jump";
import { useHeadline } from "../../shared/useHeadline";
import { Cutter } from "./Cutter";
import { KeyRing } from "./KeyRing";
import { BLANK, type Cuts, DEPTHS, fromSearch, KEYS, LARGEST_JUMP, newLock, pinLength, PINS, recut, type Setting, STEP, toSearch, turns } from "./lock";
import { Scene } from "./Scene";
import { COLOURS, pinPath } from "./shape";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const count = (n: number) => n.toLocaleString("en-GB");
const STEP_MM = `${STEP * 10}\u00a0mm`;

function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="0 0 22 28" aria-hidden="true">
        <path d="M5 13V8a6 6 0 0 1 12 0v5" fill="none" stroke="currentColor" strokeWidth="3" />
        <rect x="1" y="12" width="20" height="15.500" rx="2.500" fill="currentColor" />
        <path className="cutout" d="M11 16.500a2.300 2.300 0 0 0-1.200 4.200V24.500h2.400V20.700a2.300 2.300 0 0 0-1.200-4.200Z" />
      </svg>
      Pinfold
    </span>
  );
}

const LIMITS = [
  {
    title: "A borrowed key",
    text: "Anybody who has your key for a minute can have it copied. Some makers limit who can buy the blanks.",
  },
  {
    title: "Bolt cutters",
    text: "The pins only guard the keyhole. The shackle has to be hard and thick enough to look after itself.",
  },
  {
    title: "Practice",
    text: "People who learn how can open a plain pin lock without its key. Better locks add pins of odd shapes, or a second row.",
  },
  {
    title: "Years in a pocket",
    text: `Brass wears down. One depth is only ${STEP_MM} from the next, so an old key slowly turns into the wrong one.`,
  },
];

type Look = "" | "past" | "past dark" | "past same";

export function App() {
  const [setting, setSetting] = useState<Setting>(() => fromSearch(window.location.search));
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [tries, setTries] = useState(0);
  const [past, setPast] = useState<Look>("");
  const page = useRef<HTMLDivElement>(null);

  const change = useCallback((next: (now: Setting) => Setting) => {
    setSetting(next);
    setOpen(false);
    setStuck(false);
  }, []);
  const cut = useCallback((place: number, depth: number) => change((now) => ({ ...now, key: recut(now.key, place, depth) })), [change]);
  const deeper = useCallback(
    (place: number) => change((now) => ({ ...now, key: recut(now.key, place, (now.key[place]! + 1) % DEPTHS) })),
    [change],
  );
  const attempt = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const fits = turns(setting.lock, setting.key);
    setOpen(fits);
    setStuck(!fits);
    setTries((n) => n + 1);
  };
  const use = (cuts: Cuts) => {
    change(() => ({ lock: cuts, key: BLANK }));
    goTo("cut");
  };

  useFirstJump();
  useHeadline(page);

  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) {
      touched.current = true;
      return;
    }
    const timer = setTimeout(() => window.history.replaceState(null, "", toSearch(setting) + window.location.hash), 250);
    return () => clearTimeout(timer);
  }, [setting]);

  // Below the story the menu gets a plain background, until the footer.
  useGSAP(
    () => {
      const bar = (id: string, look: Look) =>
        ScrollTrigger.create({
          trigger: id,
          start: "top 56px",
          end: "bottom 56px",
          onToggle: (self) => setPast((now) => (self.isActive ? look : now === look ? "" : now)),
        });
      bar("#keys", "past dark");
      bar("#pins", "past");
      bar("#limits", "past same");
    },
    { scope: page },
  );

  return (
    <div ref={page}>
      <a className="skip" href="#start">
        Skip to content
      </a>
      <header className={`top ${past}`}>
        <Jump to="start">
          <Wordmark />
        </Jump>
        <nav aria-label="Main">
          <Jump to="inside">How it works</Jump>
          <Jump to="keys">Every key</Jump>
          <Jump to="cut" className="button small">
            Cut a key
          </Jump>
        </nav>
      </header>

      <main>
        <div className="story">
          <Scene setting={setting} open={open} tries={tries} onCut={deeper} />

          <section id="start">
            <div className="text">
              <h1 tabIndex={-1}>It opens when six pins line up</h1>
              <p className="lead">
                Pinfold makes brass padlocks. Scroll to take the front off one, slide the key in and see what it moves.
              </p>
              <p className="actions">
                <Jump to="cut" className="button">
                  Cut a key
                </Jump>
                <Jump to="inside" className="plain">
                  Take the front off
                </Jump>
              </p>
            </div>
          </section>

          <section id="inside">
            <div className="text">
              <h2 tabIndex={-1}>Every pin comes in two parts</h2>
              <p>
                Six holes run down into the lock. Each one has a coloured pin at the bottom, a steel pin on top of it, and a
                spring that pushes them both down. The coloured pins all have different lengths.
              </p>
            </div>
          </section>

          <section id="locked">
            <div className="text">
              <h2 tabIndex={-1}>With no key, steel blocks the gap</h2>
              <p>
                The yellow part has to turn inside the red part. Without a key, the steel pins sit across the gap between the
                two. It moves a hair and stops.
              </p>
            </div>
          </section>

          <section id="key">
            <div className="text">
              <h2 tabIndex={-1}>The key lifts each pin just enough</h2>
              <p>
                A long pin gets a deep cut and a short pin gets a shallow one. When the key is all the way in, every coloured
                pin ends at the gap, and every steel pin starts there.
              </p>
            </div>
          </section>

          <section id="turn">
            <div className="text">
              <h2 tabIndex={-1}>Now nothing is in the way</h2>
              <p>
                The key turns the yellow part, and a cam at the far end turns with it. Two steel balls roll out of the notches
                in the shackle. A spring pushes it open.
              </p>
            </div>
          </section>

          <section id="cut" className="tool">
            <div className="text">
              <h2 tabIndex={-1}>Cut the key for this lock</h2>
              <p>
                Drag a slider down to cut deeper. Its colour is the colour of pin that the cut suits. You can also click or tap
                the key.
              </p>
              <Cutter
                setting={setting}
                open={open}
                stuck={stuck}
                onCut={cut}
                onTry={attempt}
                onNew={() => change(() => ({ lock: newLock(Math.random), key: BLANK }))}
              />
            </div>
          </section>
        </div>

        <section id="keys" className="keys">
          <div className="intro">
            <h2 tabIndex={-1}>There are {count(KEYS)} different keys</h2>
            <p>
              Seven depths in six places would make {count(DEPTHS ** PINS)}. But two cuts side by side can only differ by{" "}
              {LARGEST_JUMP} depths, or the slope of one would eat into the other. This page counted the rest.
            </p>
          </div>
          <KeyRing onUse={use} />
        </section>

        <section id="pins" className="pins">
          <div className="intro">
            <h2 tabIndex={-1}>Seven pins make every lock</h2>
            <p>
              Each is {STEP_MM} longer than the one before. Locksmiths buy them by the box, often in colours, so
              nobody has to measure.
            </p>
          </div>
          <ol className="box">
            {COLOURS.map(({ name, paint }, depth) => (
              <li key={name}>
                <svg viewBox="-0.2 -0.64 0.4 0.66" aria-hidden="true">
                  <path d={pinPath(depth, 0, 0)} fill={paint} />
                </svg>
                <strong>{(pinLength(depth) * 10).toFixed(2)}&nbsp;mm</strong>
                <span>
                  {name[0]!.toUpperCase() + name.slice(1)}, depth&nbsp;{depth}
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section id="limits" className="limits">
          <h2 tabIndex={-1}>What six pins cannot stop</h2>
          <dl>
            {LIMITS.map(({ title, text }) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer>
        <Wordmark />
        <ConceptNote brand="Pinfold" slug="pinfold">
          The lock is invented too, but its parts are drawn to one set of measurements and they do fit.
        </ConceptNote>
      </footer>
    </div>
  );
}
