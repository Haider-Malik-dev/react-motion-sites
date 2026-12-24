import { useId } from "react";
import "./flat.css";

export type Way = "ball" | "shape" | "stiff" | "water";

const FLOORS = Array.from({ length: 27 }, (_, i) => i);

/** `swing` moves the ball to one side. */
export function TowerShape({ way = "ball", swing = 0 }: { way?: Way; swing?: number }) {
  const id = useId();
  const half = (y: number) => (way === "shape" ? 15 - 5 * (y / 160) + 2.6 * Math.sin(y / 17) : 15);
  const right = FLOORS.map((i) => [half(i * 6), 172 - i * 6] as const);
  const outline = `M${right.map(([x, y]) => `${50 + x} ${y}`).join("L")}L${[...right].reverse().map(([x, y]) => `${50 - x} ${y}`).join("L")}Z`;
  return (
    <g className="flat-tower">
      <clipPath id={id}>
        <path d={outline} />
      </clipPath>
      <path className="walls" d={outline} />
      <g clipPath={`url(#${id})`}>
        {FLOORS.map((i) => (
          <path key={i} className="floor" d={`M20 ${172 - i * 6}H80`} />
        ))}
        {way === "stiff" &&
          [0, 1, 2, 3].map((i) => <path key={i} className="brace" d={`M35 ${172 - i * 39}L65 ${133 - i * 39}M65 ${172 - i * 39}L35 ${133 - i * 39}`} />)}
        {way === "ball" && <path className="room" d="M37 28H63V58H37Z" />}
        {way === "water" && <path className="room" d="M37 22H63V40H37Z" />}
      </g>
      {way === "ball" && (
        <>
          <path className="cable" d={`M46 28L${46 + swing} 44M54 28L${54 + swing} 44`} />
          <circle className="ball" cx={50 + swing} cy="46" r="7" />
        </>
      )}
      {way === "water" && <path className="ball" d="M37 33Q43.500 27 50 31T63 29V40H37Z" />}
      <path className="ground" d="M4 173H96" />
    </g>
  );
}

/** A tower drawn flat: one way of calming it at a time. */
export function FlatTower({ way }: { way?: Way }) {
  return (
    <svg className="flat-tower" viewBox="0 0 100 180" aria-hidden="true">
      <TowerShape way={way} />
    </svg>
  );
}
