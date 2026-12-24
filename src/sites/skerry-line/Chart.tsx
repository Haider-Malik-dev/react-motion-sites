import { memo, type Ref } from "react";
import { CHART, ISLANDS, outline, soundings } from "./islands";
import { ROUTE_PATH } from "./route";

const DEPTHS = soundings();
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

type Props = {
  svgRef: Ref<SVGSVGElement>;
  boatRef: Ref<SVGGElement>;
  wakeRef: Ref<SVGPathElement>;
};

/** Static apart from the boat, the wake and the pan, which the page moves through refs. */
export const Chart = memo(function Chart({ svgRef, boatRef, wakeRef }: Props) {
  return (
    <svg
      ref={svgRef}
      className="chart"
      width={CHART.width}
      height={CHART.height}
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      aria-hidden="true"
    >
      {ISLANDS.map((i) => (
        <path key={i.seed} d={outline(i, i.r * 0.5 + 70)} className="sea-20" />
      ))}
      {ISLANDS.map((i) => (
        <path key={i.seed} d={outline(i, i.r * 0.2 + 34)} className="sea-5" />
      ))}
      {ISLANDS.map((i) => (
        <path key={i.seed} d={outline(i, 11)} className="drying" />
      ))}
      {ISLANDS.map((i) => (
        <path key={i.seed} d={outline(i)} className="land" />
      ))}

      <g className="soundings">
        {DEPTHS.map((d) => (
          <text key={`${d.x}-${d.y}`} x={d.x} y={d.y}>
            {d.depth}
          </text>
        ))}
      </g>

      <g className="rose" transform="translate(640 1520)">
        <circle r="190" />
        <circle r="132" />
        {TICKS.map((deg) => (
          <line key={deg} y1="-190" y2={deg % 30 === 0 ? -160 : -176} transform={`rotate(${deg})`} />
        ))}
        {TICKS.filter((deg) => deg % 30 === 0).map((deg) => (
          <text key={deg} y="-140" transform={`rotate(${deg})`}>
            {deg}
          </text>
        ))}
        <path d="M0 -122L13 0L0 122L-13 0Z" />
      </g>

      <path d={ROUTE_PATH} className="course" />
      <path ref={wakeRef} d={ROUTE_PATH} className="wake" pathLength={1} />

      <g className="light" transform="translate(2196 2112)">
        <path d="M0 0C26 -44 66 -58 88 -46C82 -20 46 2 0 0Z" />
        <circle r="8" />
      </g>

      <g className="names">
        {ISLANDS.filter((i) => i.name && i.label).map((i) => (
          <text key={i.name} x={i.label!.x} y={i.label!.y}>
            {i.name}
          </text>
        ))}
      </g>

      <g ref={boatRef} className="boat">
        <path d="M34 0C22 13 4 15 -28 13L-32 0L-28 -13C4 -15 22 -13 34 0Z" className="hull" />
        <rect x="-19" y="-8" width="25" height="16" rx="2" className="cabin" />
        <rect x="-10" y="-3.5" width="7" height="7" className="funnel" />
      </g>
    </svg>
  );
});
