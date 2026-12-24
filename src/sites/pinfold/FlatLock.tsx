import { useMemo } from "react";
import { CEILING, type Cuts, DRIVER, GAP, HOLES, lift, pinLength, RADIUS } from "./lock";
import { COLOURS, keyPath, pinPath } from "./shape";
import "./flat.css";

/** A key with a coloured pin standing in every cut. */
export function FlatKey({ cuts, pins = true }: { cuts: Cuts; pins?: boolean }) {
  return (
    <svg className="flat-key" viewBox="-3.15 -1.2 6.15 2.45" aria-hidden="true">
      <path className="key" fillRule="evenodd" d={keyPath(cuts)} />
      {pins && HOLES.map((x, i) => <path key={x} fill={COLOURS[cuts[i]!]!.paint} d={pinPath(cuts[i]!, x, lift(cuts, i, 0))} />)}
    </svg>
  );
}

type Props = {
  lock: Cuts;
  cuts: Cuts;
  /** How far the shackle is out, from 0 to 1. */
  open: number;
  /** How far the key is short of home, in centimetres. */
  out?: number;
};

/** The lock cut in half, for browsers that cannot draw it in 3D. */
export function FlatLock({ lock, cuts, open, out = 0 }: Props) {
  const blade = useMemo(() => keyPath(cuts), [cuts]);
  const r = RADIUS + 0.01;
  return (
    <svg className="flat-lock" viewBox="-4.6 -2.3 7.7 4.6">
      <g transform={`translate(${open * -0.7} 0)`}>
        <path className="shackle" d="M-3.6 -1.45H-4.6M-3.6 1.45H-4.6" />
      </g>
      <rect className="body" x="-4.5" y="-2.15" width="4.5" height="4.3" rx="0.3" />
      <rect className="plug" x="-3.2" y={-GAP} width="3.2" height={GAP * 2} />
      {HOLES.map((x, i) => {
        const y = lift(cuts, i, out);
        const top = y + pinLength(lock[i]!);
        const spring = Array.from({ length: 9 }, (_, k) => {
          const up = top + DRIVER + ((CEILING - top - DRIVER) * k) / 8;
          return `${x + (k % 2 ? 0.1 : -0.1)} ${-up}`;
        });
        return (
          <g key={x}>
            <rect className="hole" x={x - r} y={-CEILING} width={r * 2} height={CEILING - y} />
            <path className="spring" d={`M${spring.join("L")}`} />
            <rect className="driver" x={x - RADIUS} y={-top - DRIVER} width={RADIUS * 2} height={DRIVER} />
            <path fill={COLOURS[lock[i]!]!.paint} d={pinPath(lock[i]!, x, y)} />
          </g>
        );
      })}
      <path className="key" fillRule="evenodd" d={blade} transform={`translate(${out} 0)`} />
    </svg>
  );
}
