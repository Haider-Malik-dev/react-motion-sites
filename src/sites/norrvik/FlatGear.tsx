import { useMemo } from "react";
import { contactPath, cupPath, gear, ovalPath, plugRadius, ringPath, wallInside } from "./gear";

const circle = (r: number) => `M${r} 0A${r} ${r} 0 1 0 ${-r} 0A${r} ${r} 0 1 0 ${r} 0Z`;
const BOLTS = Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 12) * Math.PI * 2);

type Props = { ratio: number; motor: number };

/** The drive from the front, as flat SVG. It is 3 units across, with its centre at 0. */
export function FlatGear({ ratio, motor }: Props) {
  const g = useMemo(() => gear(ratio), [ratio]);
  const ring = useMemo(() => circle(1.5) + ringPath(g), [g]);
  const plug = plugRadius(g);
  return (
    <g transform="scale(1 -1)">
      <path d={ring} fill="#a3afb6" fillRule="evenodd" />
      <path d={circle(1.2) + circle(1.185)} fill="#7f8d96" fillRule="evenodd" />
      {BOLTS.map((a) => (
        <circle key={a} cx={1.345 * Math.cos(a)} cy={1.345 * Math.sin(a)} r="0.062" fill="#10171d" />
      ))}
      <path d={cupPath(g, motor) + ovalPath(g, wallInside(g), motor)} fill="#f4f6f7" fillRule="evenodd" />
      <path d={contactPath(g, motor)} fill="#1b3fb8" />
      <path d={ovalPath(g, plug + 0.105, motor) + ovalPath(g, plug + 0.055, motor)} fill="#c9973f" fillRule="evenodd" />
      <path d={ovalPath(g, plug, motor)} fill="#22303b" />
      <path d={circle(0.3) + circle(0.17)} fill="#3a4a56" fillRule="evenodd" />
      {[1, 3, 5, 7].map((eighth) => {
        const a = motor + (eighth * Math.PI) / 4;
        return <circle key={eighth} cx={0.47 * Math.cos(a)} cy={0.47 * Math.sin(a)} r="0.115" fill="#a3afb6" />;
      })}
      {[0, Math.PI].map((side) => (
        <circle
          key={side}
          cx={(plug - 0.1) * Math.cos(motor + side)}
          cy={(plug - 0.1) * Math.sin(motor + side)}
          r="0.036"
          fill="#4f74e8"
        />
      ))}
    </g>
  );
}
