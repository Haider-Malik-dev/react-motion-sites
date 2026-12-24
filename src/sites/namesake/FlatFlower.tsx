import { useId, useMemo } from "react";
import { type Flower, heartOf, petalPoint } from "./flower";

const STEPS = 11;

/** The same flower seen from straight above, drawn flat. `open` runs from 0 (shut) to 1. */
export function FlatFlower({ flower, open = 1 }: { flower: Flower; open?: number }) {
  const id = useId();
  const petals = useMemo(() => {
    const spot = [0, 0, 0];
    const at = (petal: (typeof flower.petals)[number], u: number, v: number) => {
      petalPoint(flower, petal, u, v, open, spot);
      return `${spot[0]!.toFixed(3)} ${spot[2]!.toFixed(3)}`;
    };
    return flower.petals.map((petal) => {
      const edge: string[] = [];
      for (let i = 0; i <= STEPS; i++) edge.push(at(petal, -1, i / STEPS));
      for (let i = 1; i < STEPS; i++) edge.push(at(petal, (i / STEPS) * 2 - 1, 1));
      for (let i = STEPS; i >= 0; i--) edge.push(at(petal, 1, i / STEPS));
      return `M${edge.join("L")}Z`;
    });
  }, [flower, open]);
  const seeds = useMemo(() => heartOf(flower), [flower]);
  const { palette, mark } = flower;
  return (
    <g strokeLinejoin="round">
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1.1">
        <stop offset="0" stopColor={mark ? palette.mark : palette.base} />
        <stop offset={mark ? mark * 0.8 : 0.1} stopColor={mark ? palette.mark : palette.base} />
        <stop offset={mark ? mark : 0.12} stopColor={palette.base} />
        <stop offset="0.85" stopColor={palette.tip} />
      </radialGradient>
      {petals.map((d, i) => (
        <path key={i} d={d} fill={`url(#${CSS.escape(id)})`} stroke={palette.base} strokeWidth="0.009" />
      ))}
      <g opacity={Math.min(1, Math.max(0, open * 2 - 0.7))}>
        {seeds.map((seed, i) => (
          <circle key={i} cx={seed.x} cy={seed.z} r={seed.size} fill={seed.pollen ? palette.pollen : palette.heart} />
        ))}
      </g>
    </g>
  );
}
