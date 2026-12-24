import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { nextFirings } from "./firings";
import { Glazing } from "./Glazing";
import { bend, CONES, conePath, inkColour, kilnColour, melt, potColour, potScale, ROOM } from "./heat";
import { Pot } from "./Pot";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STAGES = [
  {
    celsius: 100,
    title: "The water leaves",
    text: "The last damp in the clay turns to steam. Hurry it and the pot bursts, so for the first two hours the burners stay on low.",
  },
  {
    celsius: 573,
    title: "The quartz jumps",
    text: "At this exact heat every grain of quartz in the clay swells at once. By now the change is permanent: this pot can never be mud again.",
  },
  {
    celsius: 1000,
    title: "Biscuit",
    text: "Everything that could burn has burned. Stop here and you have a pot that is hard but thirsty. It would drink its own tea.",
  },
  {
    celsius: 1200,
    title: "The glaze melts",
    text: "It went on as powder and now it moves like honey. If we judged it right, it stops a finger’s width above the foot.",
  },
  {
    celsius: 1280,
    title: "Cone nine bows",
    text: "Nobody trusts the thermometer alone. Three clay cones stand beside the pot, each made to slump at its own heat. When the middle one touches down, we turn off the gas.",
  },
];

const HEATS = [ROOM, ...STAGES.map((s) => s.celsius)];
const degrees = new Intl.NumberFormat("en-GB");
const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });

export function App() {
  const firing = useRef<HTMLElement>(null);
  const reading = useRef<HTMLSpanElement>(null);
  const pot = useRef<SVGGElement>(null);
  const clay = useRef<SVGPathElement>(null);
  const glaze = useRef<SVGPathElement>(null);
  const shine = useRef<SVGGElement>(null);
  const cones = useRef<SVGGElement>(null);

  useGSAP(
    () => {
      const kiln = { celsius: ROOM };

      function render() {
        const c = kiln.celsius;
        const root = firing.current;
        if (!root) return;
        root.style.setProperty("--wall", kilnColour(c));
        root.style.setProperty("--ink", inkColour(c));
        if (reading.current) reading.current.textContent = degrees.format(Math.round(c));
        pot.current?.setAttribute("transform", `scale(${potScale(c).toFixed(4)})`);
        clay.current?.setAttribute("fill", potColour(c));
        glaze.current?.setAttribute("fill-opacity", (0.55 - 0.25 * melt(c)).toFixed(3));
        shine.current?.setAttribute("opacity", melt(c).toFixed(3));
        cones.current?.querySelectorAll("path").forEach((path, i) => {
          path.setAttribute("d", conePath(bend(CONES[i]!, c)));
        });
      }

      gsap.matchMedia().add({ full: "(min-width: 1px)", reduced: REDUCED_MOTION }, (context) => {
        const range = { trigger: firing.current, start: "top top", end: "bottom bottom" };
        if (context.conditions?.reduced) {
          const step = (self: ScrollTrigger) => {
            kiln.celsius = HEATS[Math.round(self.progress * (HEATS.length - 1))]!;
            render();
          };
          ScrollTrigger.create({ ...range, onUpdate: step, onRefresh: step });
        } else {
          const heatUp = gsap.timeline({
            onUpdate: render,
            scrollTrigger: { ...range, scrub: 0.5, onRefresh: render },
          });
          HEATS.slice(1).forEach((celsius, i) => {
            heatUp.fromTo(
              kiln,
              { celsius: HEATS[i]! },
              { celsius, duration: 1, ease: "power1.inOut", immediateRender: false },
            );
          });
        }
        render();
      });
    },
    { scope: firing },
  );

  return (
    <>
      <a className="skip" href="#kiln-dates">
        Skip to the firing dates
      </a>
      <main>
        <article className="firing" ref={firing}>
          <div className="kiln" aria-hidden="true">
            <p className="reading">
              <span ref={reading}>20</span>
              <small>°C</small>
            </p>
            <svg className="chamber" viewBox="-240 -400 700 470">
              <path d="M-230 0H452V22H-230Z" className="batt" />
              <g ref={pot} style={{ transformOrigin: "0 0" }}>
                <Pot id="firing" clayRef={clay} glazeRef={glaze} shineRef={shine} className="in-kiln" />
              </g>
              <g ref={cones} transform="translate(192 0)">
                {CONES.map((cone, i) => (
                  <g key={cone.number} transform={`translate(${i * 84} 0)`}>
                    <path d={conePath(0)} className="cone" />
                    <text y="46">{cone.number}</text>
                  </g>
                ))}
              </g>
            </svg>
          </div>

          <header className="stage opening">
            <p className="brand" translate="no">
              Cone Nine
            </p>
            <h1>Fire a pot to 1,280 degrees.</h1>
            <p>
              We are a shared pottery studio with one gas kiln, lit once a month. Scroll to turn up the
              burners.
            </p>
          </header>
          {STAGES.map((stage) => (
            <section className="stage" key={stage.celsius}>
              <h2>{stage.title}</h2>
              <p>
                <span className="sr-only">{degrees.format(stage.celsius)} degrees Celsius. </span>
                {stage.text}
              </p>
            </section>
          ))}
        </article>

        <Glazing />

        <section className="dates" id="kiln-dates" aria-labelledby="dates-title">
          <h2 id="dates-title">Bring a pot to the next firing</h2>
          <ul>
            {nextFirings(new Date()).map(({ lit, due, open }) => (
              <li key={lit.toISOString()}>
                <h3>{day.format(lit)}</h3>
                <p>
                  On the shelf by {day.format(due)}. Yours to collect from {day.format(open)}.
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer>
        <ConceptNote brand="Cone Nine" slug="cone-nine" />
      </footer>
    </>
  );
}
