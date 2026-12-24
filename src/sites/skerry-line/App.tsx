import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";
import { ConceptNote } from "../../shared/ConceptNote";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { Chart } from "./Chart";
import { positionAt } from "./route";
import { Timetable } from "./Timetable";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const ISLES = [
  {
    name: "Ansey",
    time: "22 minutes from Marren",
    text: "The bakery opens when the first boat ties up, so the 07:10 is the one that smells of bread. Walk the shore path anticlockwise and the wind is behind you on the way home.",
  },
  {
    name: "Hob",
    time: "58 minutes from Marren",
    text: "Forty-one people and a great many seals. There is one café, in the old net loft, and it shuts when the soup runs out.",
  },
  {
    name: "Tarrow",
    time: "1 hour 30 from Marren",
    text: "The big one, with a school, two shops and the only petrol pump. Bring a bike: the ring road is nine miles and nearly flat.",
  },
  {
    name: "Stennish",
    time: "2 hours 16 from Marren",
    text: "A lighthouse, a landing and nowhere to stay. The boat waits fifty minutes and then it leaves, with or without you.",
  },
];

export function App() {
  const voyage = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const boat = useRef<SVGGElement>(null);
  const wake = useRef<SVGPathElement>(null);

  useGSAP(
    () => {
      const state = { legs: 0 };

      function render(wide: boolean) {
        const at = positionAt(state.legs);
        const scale = wide ? 1 : 0.62;
        const focus = wide
          ? { x: window.innerWidth * 0.66, y: window.innerHeight * 0.5 }
          : { x: window.innerWidth * 0.6, y: window.innerHeight * 0.27 };
        gsap.set(svg.current, { x: focus.x - at.x * scale, y: focus.y - at.y * scale, scale });
        boat.current?.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${at.heading})`);
        wake.current?.style.setProperty("stroke-dashoffset", String(1 - at.sailed));
      }

      gsap.matchMedia().add(
        { wide: "(min-width: 800px)", narrow: "(max-width: 799px)", reduced: REDUCED_MOTION },
        (context) => {
          const { wide = false, reduced = false } = context.conditions ?? {};
          const update = () => render(wide);
          const range = { trigger: voyage.current, start: "top top", end: "bottom bottom" };

          if (reduced) {
            // No sailing: the chart simply shows the port you are reading about.
            const step = (self: ScrollTrigger) => {
              state.legs = Math.round(self.progress * ISLES.length);
              update();
            };
            ScrollTrigger.create({ ...range, onUpdate: step, onRefresh: step });
          } else {
            const trip = gsap.timeline({
              onUpdate: update,
              scrollTrigger: { ...range, scrub: 0.6, onRefresh: update },
            });
            ISLES.forEach((_, i) => {
              trip.fromTo(
                state,
                { legs: i },
                { legs: i + 1, duration: 1, ease: "sine.inOut", immediateRender: false },
              );
            });
          }
          update();
        },
      );
    },
    { scope: voyage },
  );

  return (
    <>
      <a className="skip" href="#times">
        Skip to the timetable
      </a>
      <header className="bar">
        <span className="brand" translate="no">
          Skerry Line
        </span>
        <a href="#times">Sailing times</a>
      </header>

      <main>
        <article className="voyage" ref={voyage}>
          <div className="view">
            <Chart svgRef={svg} boatRef={boat} wakeRef={wake} />
          </div>
          <div className="panel hero">
            <h1>Four islands, one boat, twice a day.</h1>
            <p>
              The Skerry Line leaves Marren at 07:10 and 13:10 and calls at every island on the way out
              and on the way home. Scroll to come along.
            </p>
          </div>
          {ISLES.map((isle) => (
            <section className="panel" key={isle.name}>
              <div className="note">
                <h2>{isle.name}</h2>
                <p className="when">{isle.time}</p>
                <p>{isle.text}</p>
              </div>
            </section>
          ))}
        </article>
        <Timetable />
      </main>
      <footer>
        <ConceptNote brand="Skerry Line" slug="skerry-line" />
      </footer>
    </>
  );
}
