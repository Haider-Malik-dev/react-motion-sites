/** Small versions of the sites, drawn from the same code the sites use. `t` runs from 0 to 1. */

import type { ComponentType } from "react";
import { bend, CONES, conePath, inkColour, kilnColour, melt, potColour, potScale } from "../cone-nine/heat";
import { GLAZE, PROFILE } from "../cone-nine/Pot";
import { canopy, crowd, isDry, panels } from "../dry-bunting/umbrella";
import { FlatGear } from "../norrvik/FlatGear";
import { ISLANDS, outline } from "../skerry-line/islands";
import { positionAt, ROUTE_PATH } from "../skerry-line/route";

type Vignette = ComponentType<{ t: number }>;

export const Gear: Vignette = ({ t }) => (
  <svg viewBox="-2.4 -1.62 4.8 1.5" preserveAspectRatio="xMidYMid slice">
    <FlatGear ratio={50} motor={Math.PI * (0.95 - t * 0.9)} />
  </svg>
);

const COAST = ISLANDS.map((i) => ({ id: i.seed, shallow: outline(i, i.r * 0.2 + 34), land: outline(i) }));

export const Ferry: Vignette = ({ t }) => {
  const at = positionAt(t * 4);
  return (
    <svg viewBox="0 180 2500 2180" preserveAspectRatio="xMidYMid slice">
      {COAST.map((i) => (
        <path key={i.id} d={i.shallow} fill="#a5d2e6" />
      ))}
      {COAST.map((i) => (
        <path key={i.id} d={i.land} fill="#f1d98f" stroke="#17303b" strokeWidth="5" />
      ))}
      <path d={ROUTE_PATH} fill="none" stroke="#b0246f" strokeWidth="9" strokeDasharray="34 26" />
      <path
        d={ROUTE_PATH}
        fill="none"
        stroke="#b0246f"
        strokeWidth="20"
        pathLength={1}
        strokeDasharray="1"
        strokeDashoffset={1 - at.sailed}
      />
      <path
        d="M34 0C22 13 4 15 -28 13L-32 0L-28 -13C4 -15 22 -13 34 0Z"
        transform={`translate(${at.x} ${at.y}) rotate(${at.heading}) scale(2.7)`}
        fill="#fff"
        stroke="#17303b"
        strokeWidth="3"
      />
    </svg>
  );
};

export const kilnAt = (t: number) => 20 + t * 1260;

export const Kiln: Vignette = ({ t }) => {
  const c = kilnAt(t);
  return (
    <svg viewBox="-300 -400 700 460" preserveAspectRatio="xMidYMax slice">
      <path d="M-900 0H1100V70H-900Z" fill={inkColour(c)} fillOpacity="0.55" />
      <g transform={`scale(${potScale(c)})`}>
        <path d={PROFILE} fill={potColour(c)} />
        <path d={GLAZE} fill="#f3ece0" fillOpacity={0.55 - 0.25 * melt(c)} />
        <ellipse cy="-332" rx="46" ry="9" fillOpacity="0.55" />
      </g>
      {CONES.map((cone, i) => (
        <path
          key={cone.number}
          d={conePath(bend(cone, c))}
          transform={`translate(${200 + i * 66} 0)`}
          fill={inkColour(c)}
          fillOpacity="0.82"
        />
      ))}
    </svg>
  );
};

const WORD = [..."LOOSE"];

export const Letters: Vignette = ({ t }) => (
  <svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMin slice">
    {WORD.map((letter, i) => {
      const x = 160 + i * 160;
      const tie = letter === "L" ? -36 : 0;
      const drop = 250 + ((i * 37) % 5) * 22;
      const swing = Math.sin(t * Math.PI * 3 + i * 0.7) * 17 * (1 - t * 0.6);
      return (
        <g key={x} transform={`rotate(${swing} ${x} -120)`}>
          <path d={`M${x + tie} -120V${drop - 40}`} stroke="#fff" strokeWidth="3" />
          <text x={x} y={drop + 72} textAnchor="middle" className="hung">
            {letter}
          </text>
        </g>
      );
    })}
  </svg>
);

const FIELD = { width: 900, height: 480 };
const PEOPLE = crowd(FIELD);

export const Umbrella: Vignette = ({ t }) => {
  const c = canopy(FIELD, 0.15 + t * 0.85);
  return (
    <svg viewBox="0 0 900 500" preserveAspectRatio="xMidYMax slice">
      <path d="M-600 478H1500V700H-600Z" fill="#2c7a4f" />
      <path d={`M${c.cx} 480V${c.rim - c.rise - 16}`} stroke="#1c2b4a" strokeWidth="7" strokeLinecap="round" />
      {PEOPLE.map((p, i) => (
        <g key={i} transform={`translate(${p.x} 480)`}>
          <path
            d={`M-10 0V${-p.height * 0.5}Q-10 ${-p.height * 0.7} 0 ${-p.height * 0.7}Q10 ${-p.height * 0.7} 10 ${-p.height * 0.5}V0Z`}
            fill={isDry(c, p.x) ? p.colour : "#6f8797"}
          />
          <circle cy={-p.height * 0.86} r="8.5" fill="#f0c39b" />
        </g>
      ))}
      {panels(c).map((d, i) => (
        <path key={i} d={d} fill={i % 2 === 0 ? "#ffce1f" : "#fff"} stroke="#1c2b4a" strokeWidth="2.5" />
      ))}
    </svg>
  );
};

export { inkColour, kilnColour };
