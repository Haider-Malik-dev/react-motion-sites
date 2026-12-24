import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { Jump, less, useFirstJump } from "../../shared/Jump";
import { useHeadline } from "../../shared/useHeadline";
import { FARTHEST, fromSearch, NEAREST, type Setting, toSearch } from "./exposure";
import { DOUBLE_GAUSS, OPEN, sharpest, SINGLE } from "./optics";
import { PhotoTool, StopPicker } from "./PhotoTool";
import { Prescription } from "./Prescription";
import { type Camera, type Place, Scene } from "./Scene";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ONE = sharpest(SINGLE, OPEN).blur;
const SIX = sharpest(DOUBLE_GAUSS, OPEN).blur;

function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="-12 -12 24 24" aria-hidden="true">
        <path d="M-7 -10Q3 0 -7 10H7Q-3 0 7 -10Z" fill="currentColor" />
      </svg>
      Pellam
    </span>
  );
}

/** The two spots side by side, at the same scale. */
function Spots({ show }: { show: "one" | "six" }) {
  const width = show === "one" ? ONE : SIX;
  return (
    <figure className="spot">
      <svg viewBox="-0.4 -0.4 0.8 0.8" aria-hidden="true">
        <circle className="ring" r={ONE / 2} />
        <circle className="light" r={width / 2} />
      </svg>
      <figcaption>
        <strong>{width.toFixed(2)} mm</strong>
        {show === "one" ? "The spot from one piece, much enlarged" : `The spot from six, ${Math.round(ONE / SIX)} times smaller, at the same scale`}
      </figcaption>
    </figure>
  );
}

const LIMITS = [
  {
    title: "The darkest rooms",
    text: "At f/2 it lets in half as much light as an f/1.4 lens. Lenses like that need more glass, and cost and weigh more.",
  },
  {
    title: "Even corners at f/2",
    text: "Light that comes in at an angle is partly cut off by the barrel, so the corners are darker and discs of light turn into lemon shapes there. By f/5.6 that has all but gone.",
  },
  {
    title: "Things far away",
    text: "The picture is always 40 degrees wide, because the lens does not zoom. A bird in a tree stays a small bird in a tree.",
  },
  {
    title: "Very small things",
    text: "It focuses down to 60 cm. At that distance the picture is about 40 cm across, so a flower fits well and an ant does not.",
  },
];

export function App() {
  const [setting, setSetting] = useState(() => fromSearch(window.location.search));
  const [running, setRunning] = useState(() => !less());
  const [blind, setBlind] = useState(false);
  const goBlind = useCallback(() => setBlind(true), []);
  const [place, setPlace] = useState<Place>({ mark: false, menu: false, button: false, idle: false });
  const [past, setPast] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera>(null);

  const change = useCallback((part: Partial<Setting>) => setSetting((now) => ({ ...now, ...part })), []);
  const focus = useCallback((m: number) => change({ focus: Math.min(FARTHEST, Math.max(NEAREST, Number(m.toPrecision(3)))) }), [change]);
  const save = useCallback(async () => {
    const blob = await camera.current?.save();
    if (!blob) return false;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "pellam-harbour.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return true;
  }, []);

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
      ScrollTrigger.create({
        trigger: "#numbers",
        start: "top 56px",
        endTrigger: "footer",
        end: "top 56px",
        onToggle: (self) => setPast(self.isActive),
      });
    },
    { scope: page },
  );

  return (
    <div ref={page}>
      <a className="skip" href="#start">
        Skip to content
      </a>
      <header className={past ? "top past" : "top"}>
        <Jump to="start" className={place.mark && !past ? "on-night" : undefined}>
          <Wordmark />
        </Jump>
        <nav aria-label="Main" className={place.menu && !past ? "on-night" : undefined}>
          <Jump to="glass">Inside the lens</Jump>
          <Jump to="numbers">The numbers</Jump>
          <Jump to="photo" className="button small">
            Take a picture
          </Jump>
        </nav>
      </header>

      <main>
        <div className="story">
          <Scene setting={setting} running={running} camera={camera} onPlace={setPlace} onFocus={focus} onBlind={goBlind} />
          <div className="track controls">
            <div>
              <button type="button" className={place.button ? "motion on-night" : "motion"} hidden={place.idle} onClick={() => setRunning((on) => !on)}>
                {running ? "Pause" : "Play"}
              </button>
            </div>
          </div>

          <section id="start">
            <div className="text">
              <h1 tabIndex={-1}>Six pieces of glass, one sharp point</h1>
              <p className="lead">
                The Pellam 50 is a lens for photographs taken in very little light. Open it up, follow the light through it,
                then take a picture of your own.
              </p>
              <p className="actions">
                <Jump to="photo" className="button">
                  Take a picture
                </Jump>
                <Jump to="glass" className="plain">
                  See inside
                </Jump>
              </p>
            </div>
          </section>

          <section id="glass">
            <div className="text">
              <h2 tabIndex={-1}>The glass sits in four groups</h2>
              <p>
                There are six pieces, and four of them are cemented together in pairs. Thin coatings keep light from bouncing
                around inside. Each coating reflects its own colour, which is why the pieces shine violet, amber and green.
              </p>
            </div>
          </section>

          <section id="one">
            <div className="text">
              <h2 tabIndex={-1}>One piece alone makes a smudge</h2>
              <p>
                All these rays come from the same far-off light. The ones near the edge bend too much and cross too soon, so
                a single point lands on the sensor as a blur.
              </p>
              <Spots show="one" />
            </div>
          </section>

          <section id="six">
            <div className="text">
              <h2 tabIndex={-1}>Six pieces correct one another</h2>
              <p>
                The full curves gather the light, and the hollow ones on either side of the iris undo their errors. The dots
                mark light that set out together. Glass slows it down, so the short way through the thick middle takes just
                as long as the long way round the edge.
              </p>
              <Spots show="six" />
            </div>
          </section>

          <section id="iris">
            <div className="text">
              <h2 tabIndex={-1}>Nine blades decide how much gets in</h2>
              <p>
                Each blade turns on its own pin, and all nine move together. Every step along the scale halves the opening’s
                area, so the shutter has to stay open twice as long.
              </p>
              <StopPicker name="iris-stop" value={setting.stop} onPick={(stop) => change({ stop })} />
            </div>
          </section>

          <section id="photo" className="tool">
            <div className="text">
              <h2 tabIndex={-1}>Take a picture</h2>
              <p>Click or tap a light in the picture to focus on it. Then try the aperture, and watch the lights behind it.</p>
              <PhotoTool setting={setting} onChange={change} onSave={save} blind={blind} />
            </div>
          </section>
        </div>

        <Prescription />

        <section id="limits" className="limits">
          <h2 tabIndex={-1}>What it is not good at</h2>
          <div className="reasons">
            {LIMITS.map(({ title, text }) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <Wordmark />
        <ConceptNote brand="Pellam" slug="pellam">
          The optics are real, and every ray is traced through the glass. The harbour is made up, and the lens is not for sale.
        </ConceptNote>
      </footer>
    </div>
  );
}
