import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef } from "react";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { type Joints, joints, type Pose, SIZE, STANDING } from "./pose";

gsap.registerPlugin(useGSAP);

const BAR = -500;
/** Which joint each string is tied to, and where it leaves the wooden bar. */
const TIED: [keyof Joints, number][] = [
  ["head", 0],
  ["handL", -120],
  ["handR", 120],
  ["kneeL", -62],
  ["kneeR", 62],
];

const LIMBS: [string, keyof Joints, keyof Joints, number][] = [
  ["leg", "hipL", "kneeL", 26],
  ["leg", "hipR", "kneeR", 26],
  ["leg", "kneeL", "footL", 21],
  ["leg", "kneeR", "footR", 21],
  ["arm", "shoulderL", "elbowL", 21],
  ["arm", "shoulderR", "elbowR", 21],
  ["arm", "elbowL", "handL", 17],
  ["arm", "elbowR", "handR", 17],
];

/** A marionette that moves to whatever pose it is given. */
export function Puppet({ pose, label }: { pose: Pose; label: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const now = useRef<Pose>({ ...STANDING });

  useGSAP(
    () => {
      const root = svg.current;
      if (!root) return;
      const limbs = root.querySelectorAll<SVGLineElement>(".limb");
      const strings = root.querySelectorAll<SVGPathElement>(".wire");
      const torso = root.querySelector(".torso")!;
      const head = root.querySelector(".head")!;
      const feet = root.querySelectorAll(".foot");

      function draw() {
        const p = now.current;
        const j = joints(p);
        LIMBS.forEach(([, from, to], i) => {
          limbs[i]!.setAttribute("x1", j[from].x.toFixed(1));
          limbs[i]!.setAttribute("y1", j[from].y.toFixed(1));
          limbs[i]!.setAttribute("x2", j[to].x.toFixed(1));
          limbs[i]!.setAttribute("y2", j[to].y.toFixed(1));
        });
        torso.setAttribute("transform", `translate(${j.hips.x} ${j.hips.y}) rotate(${p.lean})`);
        head.setAttribute("transform", `translate(${j.head.x} ${j.head.y}) rotate(${p.lean + p.head})`);
        [j.footL, j.footR].forEach((foot, i) => {
          const shin = i === 0 ? p.shinL : p.shinR;
          feet[i]!.setAttribute("transform", `translate(${foot.x} ${foot.y}) rotate(${-shin})`);
        });
        TIED.forEach(([joint, x], i) => {
          const end = j[joint];
          const top = joint === "head" ? -46 : 0;
          const tip = { x: end.x + Math.sin(((p.lean + p.head) * Math.PI) / 180) * -top, y: end.y + top };
          const sag = p.slack * 120;
          const mid = { x: (x + tip.x) / 2 + sag * (i % 2 === 0 ? 0.8 : -0.8), y: (BAR + tip.y) / 2 + sag };
          strings[i]!.setAttribute("d", `M${x} ${BAR}Q${mid.x} ${mid.y} ${tip.x} ${tip.y}`);
        });
      }

      draw();
      if (window.matchMedia(REDUCED_MOTION).matches) {
        Object.assign(now.current, pose);
        draw();
        return;
      }
      const falling = pose.slack === 1;
      gsap.to(now.current, {
        ...pose,
        duration: falling ? 0.95 : 1.5,
        ease: falling ? "bounce.out" : "elastic.out(1, 0.45)",
        overwrite: true,
        onUpdate: draw,
      });
    },
    { dependencies: [pose], scope: svg },
  );

  return (
    <svg ref={svg} className="puppet" viewBox="-260 -540 520 580" role="img" aria-label={label}>
      <ellipse cy="8" rx="150" ry="14" className="floor" />
      {TIED.map(([joint]) => (
        <path key={joint} className="wire" />
      ))}
      <path d={`M-140 ${BAR}H140M0 ${BAR - 26}V${BAR + 26}`} className="bar" />
      {LIMBS.slice(0, 4).map(([kind, from, , width]) => (
        <line key={from} className={`limb ${kind}`} strokeWidth={width} />
      ))}
      <path className="foot" d="M-9 -10H8C22 -8 30 0 30 10H-11Z" />
      <path className="foot" d="M-9 -10H8C22 -8 30 0 30 10H-11Z" />
      <g className="torso">
        <path d={`M-28 8L-44 ${-SIZE.torso + 4}Q0 ${-SIZE.torso - 20} 44 ${-SIZE.torso + 4}L28 8Q0 18 -28 8Z`} />
        <circle cy="-88" r="6" />
        <circle cy="-60" r="6" />
        <circle cy="-32" r="6" />
      </g>
      {LIMBS.slice(4).map(([kind, from, , width]) => (
        <line key={from} className={`limb ${kind}`} strokeWidth={width} />
      ))}
      <g className="head">
        <path className="face" d="M-36 -10C-36 -40 36 -40 36 -10C36 22 22 42 0 42C-22 42 -36 22 -36 -10Z" />
        <path className="hat" d="M-42 -20C-30 -34 30 -34 42 -20L12 -62L-6 -48Z" />
        <circle className="eye" cx="-13" cy="0" r="4.5" />
        <circle className="eye" cx="15" cy="0" r="4.5" />
        <path className="nose" d="M2 4L20 14L2 17Z" />
        <path className="jaw" d="M-13 24H15M-13 24V38M15 24V37" />
      </g>
    </svg>
  );
}
