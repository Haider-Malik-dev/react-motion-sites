import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { gear, ovalness, type Ratio, RATIOS } from "./gear";
import { fromSearch, type Joint, toSearch } from "./joint";
import { Mesh } from "./Mesh";
import { type Place, Scene } from "./Scene";
import { RatioPicker, Sizer } from "./Sizer";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const less = () => window.matchMedia(REDUCED_MOTION).matches;

/** Scrolls to a section and moves focus there, so the keyboard carries on from the same place. */
function goTo(id: string) {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView({ behavior: less() ? "auto" : "smooth" });
  section.querySelector<HTMLElement>("h1, h2")?.focus({ preventScroll: true });
}

function Jump({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const go = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    window.history.pushState(null, "", `${window.location.search}#${to}`);
    goTo(to);
  };
  return (
    <a href={`#${to}`} className={className} onClick={go}>
      {children}
    </a>
  );
}

function Wordmark() {
  return (
    <span className="wordmark" translate="no">
      <svg viewBox="-12 -12 24 24" aria-hidden="true">
        <circle r="10" fill="none" stroke="currentColor" strokeWidth="2.6" />
        <ellipse rx="7.4" ry="4.9" fill="currentColor" transform="rotate(-38)" />
      </svg>
      Norrvik
    </span>
  );
}

const LIMITS = [
  {
    title: "Hard knocks",
    text: "A sudden overload can make the teeth jump past each other and leave the cup off centre. If the arm is likely to hit things, fit a clutch or use a planetary gearbox.",
  },
  {
    title: "Running day and night",
    text: "The cup bends twice for every turn of the motor. At 2,000 rpm that is 240,000 times an hour, and in the end it is what wears the drive out.",
  },
  {
    title: "The stiffest possible joint",
    text: "Under load the cup twists a little before the output moves, like a spring. A cycloidal drive is heavier and gives less.",
  },
  {
    title: "Low ratios",
    text: "Below about 30:1 the cup would have to bend too far to last. A planetary gearbox does that job with less trouble.",
  },
];

export function App() {
  const [joint, setJoint] = useState(() => fromSearch(window.location.search));
  const [running, setRunning] = useState(() => !less());
  const [place, setPlace] = useState<Place>({ mark: false, menu: false, button: false, idle: false });
  const [past, setPast] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const motorTurns = useRef<HTMLSpanElement>(null);
  const cupTurns = useRef<HTMLSpanElement>(null);

  const g = gear(joint.ratio);
  const change = useCallback((part: Partial<Joint>) => setJoint((now) => ({ ...now, ...part })), []);
  const pick = useCallback((ratio: Ratio) => change({ ratio }), [change]);
  const showTurns = useCallback((motor: number, cup: number) => {
    if (motorTurns.current) motorTurns.current.textContent = motor.toFixed(1);
    if (cupTurns.current) cupTurns.current.textContent = Math.abs(cup).toFixed(2);
  }, []);

  // The browser looks for #size before React has drawn it, so follow the link again from here.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) {
      touched.current = true;
      return;
    }
    const timer = setTimeout(() => window.history.replaceState(null, "", toSearch(joint) + window.location.hash), 250);
    return () => clearTimeout(timer);
  }, [joint]);

  // Below the story the menu gets a plain background, until the footer.
  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: "#range",
        start: "top 56px",
        endTrigger: "footer",
        end: "top 56px",
        onToggle: (self) => setPast(self.isActive),
      });
    },
    { scope: page },
  );

  // The headline rises line by line while the drive comes together.
  useGSAP(
    () => {
      if (less()) return;
      let gone = false;
      const title = page.current!.querySelector("h1")!;
      const rest = page.current!.querySelectorAll("#start .text > :not(h1)");
      gsap.set([title, rest], { autoAlpha: 0 });
      void document.fonts.ready.then(() => {
        if (gone) return;
        SplitText.create(title, {
          type: "lines",
          mask: "lines",
          linesClass: "line",
          autoSplit: true,
          onSplit: (split) => {
            gsap.set(title, { autoAlpha: 1 });
            return gsap.from(split.lines, { yPercent: 110, duration: 1.25, stagger: 0.12, ease: "power4.out", delay: 0.15 });
          },
        });
        gsap.to(rest, { autoAlpha: 1, duration: 0.9, delay: 0.95, stagger: 0.12, ease: "power1.out" });
      });
      return () => {
        gone = true;
      };
    },
    { scope: page },
  );

  return (
    <div ref={page}>
      <a className="skip" href="#start">
        Skip to content
      </a>
      <header className={past ? "top past" : "top"}>
        <Jump to="start" className={place.mark && !past ? "on-dye" : undefined}>
          <Wordmark />
        </Jump>
        <nav aria-label="Main" className={place.menu && !past ? "on-dye" : undefined}>
          <Jump to="plug">How it works</Jump>
          <Jump to="range">Ratios</Jump>
          <Jump to="limits">Limits</Jump>
          <Jump to="size" className="button small">
            Size a joint
          </Jump>
        </nav>
      </header>

      <main>
        <div className="story">
          <Scene joint={joint} running={running} onTurn={showTurns} onPlace={setPlace} />
          <div className="track controls">
            <div>
              <button
                type="button"
                className={place.button ? "motor on-dye" : "motor"}
                hidden={place.idle}
                onClick={() => setRunning((on) => !on)}
              >
                {running ? "Stop the motor" : "Start the motor"}
              </button>
            </div>
          </div>

          <section id="start">
            <div className="text">
              <h1 tabIndex={-1}>The gear that works by bending</h1>
              <p className="lead">
                Norrvik makes strain wave drives for robot joints. A thin steel cup flexes inside a rigid ring, and that
                one movement can slow a motor down by {RATIOS.at(-1)} to 1.
              </p>
              <p className="actions">
                <Jump to="size" className="button">
                  Size a joint
                </Jump>
                <Jump to="plug" className="plain">
                  See how it works
                </Jump>
              </p>
            </div>
          </section>

          <section id="plug">
            <div className="text">
              <h2 tabIndex={-1}>An oval plug turns inside</h2>
              <p>
                The motor drives this part. It is only {(ovalness(g) * 100).toFixed(0)}% longer than it is wide. The ball
                bearing around it is thin enough to take the same shape.
              </p>
            </div>
          </section>

          <section id="cup">
            <div className="text">
              <h2 tabIndex={-1}>A steel cup follows its shape</h2>
              <p>
                The wall of the cup bends with the plug on every turn. It has {g.cupTeeth} teeth around the outside of
                its rim, and its base bolts to the part that has to move.
              </p>
            </div>
          </section>

          <section id="ring">
            <div className="text">
              <h2 tabIndex={-1}>A rigid ring stays put</h2>
              <p>
                The ring is fixed to the frame and does not bend. It has {g.ringTeeth} teeth on the inside, two more than
                the cup.
              </p>
            </div>
          </section>

          <section id="teeth">
            <div className="text">
              <h2 tabIndex={-1}>Each turn, the cup falls two teeth behind</h2>
              <p>
                The cup reaches the ring only at the two ends of the oval, shown here in engineer’s blue. Because it is
                two teeth short, {joint.ratio} turns of the motor take it round once, in the other direction.
              </p>
              <RatioPicker name="teeth-ratio" value={joint.ratio} onPick={pick} />
              <dl className="turns" aria-hidden="true">
                <div>
                  <dt>Motor</dt>
                  <dd>
                    <span ref={motorTurns}>0.0</span> turns
                  </dd>
                </div>
                <div>
                  <dt>Cup, the other way</dt>
                  <dd>
                    <span ref={cupTurns}>0.00</span> turns
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section id="arm">
            <div className="text">
              <h2 tabIndex={-1}>Small enough to sit inside the joint</h2>
              <p>
                A six-axis arm needs a slow, strong turn at every joint, and there is little room to make one. Here the
                shoulder cover is off, so you can see the drive at work.
              </p>
            </div>
          </section>

          <section id="size">
            <div className="text">
              <h2 tabIndex={-1}>Size a joint</h2>
              <Sizer joint={joint} onChange={change} />
            </div>
          </section>
        </div>

        <section id="range" className="range">
          <h2 tabIndex={-1}>Six ratios, one size of ring</h2>
          <p className="lead">
            A higher ratio means more teeth, smaller teeth and a cup that bends less. These drawings show the same corner
            of each ring at the same scale.
          </p>
          <ul>
            {RATIOS.map((ratio) => (
              <Mesh key={ratio} ratio={ratio} chosen={ratio === joint.ratio}>
                <button
                  type="button"
                  className="plain"
                  onClick={() => {
                    pick(ratio);
                    goTo("size");
                  }}
                >
                  Size a joint with {ratio}:1
                </button>
              </Mesh>
            ))}
          </ul>
        </section>

        <section id="limits" className="limits">
          <h2 tabIndex={-1}>When to choose something else</h2>
          <p className="lead">
            A strain wave drive is light and compact, and it has almost no play. There are still jobs it is wrong for.
          </p>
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
        <ConceptNote brand="Norrvik" slug="norrvik">
          The mechanism and the sums are real. The drives are not for sale.
        </ConceptNote>
      </footer>
    </div>
  );
}
