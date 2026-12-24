import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useEffect, useRef, useState } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { Jump, less, useFirstJump } from "../../shared/Jump";
import { useHeadline } from "../../shared/useHeadline";
import { FlatTower, type Way } from "./FlatTower";
import { type Place, Scene, type Trace, TRACE } from "./Scene";
import { ballRadius, DEFAULTS, fromSearch, heat, PERIOD, type Setting, TOWER, toSearch, WORST_WIND } from "./tower";
import { Tuner } from "./Tuner";
import { WindChart } from "./WindChart";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const WORST = Math.round(WORST_WIND);
const HEAT = Math.round(heat({ ...DEFAULTS, wind: WORST }));

function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="0 0 20 24" aria-hidden="true">
        <path d="M2 23V1H18V23" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <path d="M10 1V11" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="10" cy="14" r="4.600" fill="#e3a41c" />
      </svg>
      Swayne
    </span>
  );
}

const WAYS: { way: Way; title: string; text: string }[] = [
  {
    way: "ball",
    title: "Hang a ball",
    text: "Works on one rhythm, very well. It takes up five of the best floors, and visitors come to look at it.",
  },
  {
    way: "water",
    title: "Slosh some water",
    text: "A tank on the roof does the same job with waves. Fire crews can use the water, but it needs far more room than steel.",
  },
  {
    way: "shape",
    title: "Change the shape",
    text: "Round corners, a twist or a taper keep the eddies from lining up. It costs floor space, and only works if you decide early.",
  },
  {
    way: "stiff",
    title: "Make it stiffer",
    text: "Bigger columns and braces shorten the sway. They also take steel, money and window space on every floor.",
  },
];

const LIMITS = [
  {
    title: "Hold the building up",
    text: "The tower has to be strong enough without it. The ball is there for the people inside.",
  },
  {
    title: "Stop the sway",
    text: "It cuts the movement by about half. On a windy day a chandelier on the top floor will still swing.",
  },
  {
    title: "Fit another tower",
    text: "The cables suit one rhythm. If tenants or new floors change the weight of the building, somebody has to tune it again.",
  },
];

export function App() {
  const [setting, setSetting] = useState(() => fromSearch(window.location.search));
  const [running, setRunning] = useState(() => !less());
  const [place, setPlace] = useState<Place>({ mark: false, menu: false, button: false, idle: false });
  const [past, setPast] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const trace = useRef<Trace>({ tower: null, ball: null });

  const change = useCallback((part: Partial<Setting>) => setSetting((now) => ({ ...now, ...part })), []);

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
        trigger: "#winds",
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
        <Jump to="start" className={place.mark && !past ? "in-storm" : undefined}>
          <Wordmark />
        </Jump>
        <nav aria-label="Main" className={place.menu && !past ? "in-storm" : undefined}>
          <Jump to="inside">How it works</Jump>
          <Jump to="winds">In every wind</Jump>
          <Jump to="tune" className="button small">
            Tune the ball
          </Jump>
        </nav>
      </header>

      <main>
        <div className="story">
          <Scene setting={setting} running={running} trace={trace} onPlace={setPlace} />
          <div className="track controls">
            <div>
              <button type="button" className={place.button ? "motion in-storm" : "motion"} hidden={place.idle} onClick={() => setRunning((on) => !on)}>
                {running ? "Pause" : "Play"}
              </button>
            </div>
          </div>

          <section id="start">
            <div className="text">
              <h1 tabIndex={-1}>The ball that steadies a skyscraper</h1>
              <p className="lead">
                Swayne makes tuned mass dampers. Each one is hundreds of tonnes of steel on cables, hung near the top of a
                tower so that people inside hardly feel the wind.
              </p>
              <p className="actions">
                <Jump to="tune" className="button">
                  Tune the ball
                </Jump>
                <Jump to="wind" className="plain">
                  See what it does
                </Jump>
              </p>
            </div>
          </section>

          <section id="wind">
            <div className="text">
              <h2 tabIndex={-1}>Wind makes a tower sway sideways</h2>
              <p>
                Air curls off one side of the tower, then the other, and each eddy tugs the tower towards it. At {WORST} m/s
                the tugs keep time with this tower’s own sway, so every one adds to the last.
              </p>
              <p className="aside">Drawn for clarity: the sway is 20 times larger, the eddies are closer together, and time runs twice as fast.</p>
            </div>
          </section>

          <section id="inside">
            <div className="text">
              <h2 tabIndex={-1}>The ball hangs near the top</h2>
              <p>
                That is where the tower moves most. Five floors are left open for {DEFAULTS.tonnes} tonnes of round steel
                plates, stacked into a ball {(ballRadius(DEFAULTS.tonnes) * 2).toFixed(1)} m across. Eight cables carry it.
              </p>
            </div>
          </section>

          <section id="swing">
            <div className="text">
              <h2 tabIndex={-1}>It always swings a little late</h2>
              <p>
                The cables are {DEFAULTS.cable} m long, so the ball takes {Math.round(PERIOD)} seconds to swing there and
                back, the same as the tower. It runs a quarter of a swing behind, and from there it pulls against the tower
                all the way.
              </p>
              <figure className="trace">
                <svg viewBox={`0 0 ${TRACE.width} ${TRACE.height}`} aria-hidden="true">
                  <path className="middle" d={`M0 ${TRACE.height / 2}H${TRACE.width}`} />
                  <path className="tower" ref={(el) => void (trace.current.tower = el)} />
                  <path className="ball" ref={(el) => void (trace.current.ball = el)} />
                </svg>
                <figcaption>
                  <span className="tower">Tower</span>
                  <span className="ball">Ball</span>
                  <span>Each to its own scale. The ball moves about seven times as far.</span>
                </figcaption>
              </figure>
            </div>
          </section>

          <section id="pistons">
            <div className="text">
              <h2 tabIndex={-1}>Pistons turn the sway into heat</h2>
              <p>
                Eight pistons push oil through small holes as the ball moves. The oil warms up, and that energy is gone from
                the tower. In a {WORST} m/s wind they take out {HEAT} kW on average, about what six kettles use.
              </p>
            </div>
          </section>

          <section id="tune" className="tool">
            <div className="text">
              <h2 tabIndex={-1}>Tune the ball</h2>
              <Tuner setting={setting} onChange={change} />
              <p className="aside">An invented tower, {TOWER.height} m tall. The sway is drawn 40 times larger.</p>
            </div>
          </section>
        </div>

        <section id="winds" className="winds">
          <div className="intro">
            <h2 tabIndex={-1}>What the top floor feels in every wind</h2>
            <p>
              People feel the change of speed more than the distance, so engineers measure it in thousandths of gravity, or
              milli-g. Many use 15 as the limit for homes and 25 for offices.
            </p>
          </div>
          <WindChart />
          <p className="aside">
            Worked out by this page for its invented tower, with a {DEFAULTS.tonnes} t ball on {DEFAULTS.cable} m cables. The
            figures are the biggest movement in ten minutes of steady wind.
          </p>
        </section>

        <section id="ways" className="ways">
          <h2 tabIndex={-1}>Four ways to calm a tower</h2>
          <div className="row">
            {WAYS.map(({ way, title, text }) => (
              <div key={way}>
                <FlatTower way={way} />
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="limits" className="limits">
          <h2 tabIndex={-1}>What the ball cannot do</h2>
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
        <ConceptNote brand="Swayne" slug="swayne">
          The sums are real, but they are simplified. Nobody should build a tower from them.
        </ConceptNote>
      </footer>
    </div>
  );
}
