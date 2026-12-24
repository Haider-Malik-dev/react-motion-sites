import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { type ReactNode, useMemo, useRef } from "react";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { contactPath, cupPath, gear, ovalPath, type Ratio, ringPath, wallInside } from "./gear";
import { MOTOR_LIMIT } from "./joint";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const TOP = Math.PI / 2;

type Props = { ratio: Ratio; chosen: boolean; children: ReactNode };

/** The teeth of one ratio, close up. They mesh as the card scrolls past. */
export function Mesh({ ratio, chosen, children }: Props) {
  const card = useRef<HTMLLIElement>(null);
  const cup = useRef<SVGPathElement>(null);
  const touching = useRef<SVGPathElement>(null);
  const g = useMemo(() => gear(ratio), [ratio]);
  const ring = useMemo(() => `M-1.4 -1.4H1.4V1.4H-1.4Z${ringPath(g)}`, [g]);
  const outline = (motor: number) => cupPath(g, motor) + ovalPath(g, wallInside(g) - 0.02, motor);

  useGSAP(
    () => {
      if (window.matchMedia(REDUCED_MOTION).matches) return;
      const state = { motor: TOP - 1 };
      gsap.to(state, {
        motor: TOP + 0.35,
        ease: "none",
        onUpdate: () => {
          cup.current?.setAttribute("d", outline(state.motor));
          touching.current?.setAttribute("d", contactPath(g, state.motor));
        },
        scrollTrigger: { trigger: card.current, start: "top bottom", end: "bottom top", scrub: 0.6 },
      });
    },
    { scope: card, dependencies: [g] },
  );

  return (
    <li ref={card} className={chosen ? "chosen" : undefined}>
      <svg viewBox="-0.3 -1.115 0.6 0.24" aria-hidden="true">
        <g transform="scale(1 -1)">
          <path className="ring" d={ring} fillRule="evenodd" />
          <path className="cup" ref={cup} d={outline(TOP)} fillRule="evenodd" />
          <path className="touching" ref={touching} d={contactPath(g, TOP)} />
        </g>
      </svg>
      <h3>{ratio}:1</h3>
      <p>
        {g.cupTeeth} teeth on the cup, {g.ringTeeth} on the ring. With a motor at {MOTOR_LIMIT.toLocaleString("en-GB")}{" "}
        rpm, the joint turns at {Math.round(MOTOR_LIMIT / ratio)} rpm.
      </p>
      {children}
    </li>
  );
}
