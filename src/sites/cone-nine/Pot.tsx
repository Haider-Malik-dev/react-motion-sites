import type { Ref } from "react";

/** One profile for both pots, so the one you fire is the one you glaze. Foot at y = 0. */
export const PROFILE =
  "M-46 0C-48 -10 -52 -18 -60 -30C-104 -78 -138 -132 -136 -190C-134 -250 -92 -286 -46 -300C-40 -304 -40 -318 -46 -332L46 -332C40 -318 40 -304 46 -300C92 -286 134 -250 136 -190C138 -132 104 -78 60 -30C52 -18 48 -10 46 0Z";

/** The glaze stops short of the foot, in the uneven line it leaves when it runs. */
export const GLAZE =
  "M-78 -52C-112 -92 -138 -138 -136 -190C-134 -250 -92 -286 -46 -300C-40 -304 -40 -318 -46 -332L46 -332C40 -318 40 -304 46 -300C92 -286 134 -250 136 -190C138 -138 112 -92 80 -54C66 -44 56 -58 42 -46C28 -36 18 -52 2 -44C-16 -36 -24 -50 -40 -44C-56 -38 -66 -44 -78 -52Z";

const RINGS = ["M-122 -140Q0 -112 122 -140", "M-135 -184Q0 -154 135 -184", "M-124 -238Q0 -212 124 -238"];

type Props = {
  id: string;
  clayRef?: Ref<SVGPathElement>;
  glazeRef?: Ref<SVGPathElement>;
  shineRef?: Ref<SVGGElement>;
  className?: string;
};

export function Pot({ id, clayRef, glazeRef, shineRef, className }: Props) {
  return (
    <g className={className}>
      <defs>
        <linearGradient id={`${id}-round`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.32" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id={`${id}-pooled`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--rim)" />
          <stop offset="0.09" stopColor="var(--body)" />
          <stop offset="0.72" stopColor="var(--body)" />
          <stop offset="1" stopColor="var(--pool)" />
        </linearGradient>
      </defs>
      <path ref={clayRef} d={PROFILE} className="clay" />
      <path ref={glazeRef} d={GLAZE} className="glaze" fill={`url(#${id}-pooled)`} />
      <g className="rings">
        {RINGS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <path d={PROFILE} fill={`url(#${id}-round)`} />
      <g ref={shineRef} className="shine">
        <path d="M-92 -232C-104 -206 -106 -178 -100 -152C-92 -158 -86 -212 -70 -246C-78 -248 -86 -242 -92 -232Z" />
        <ellipse cx="-24" cy="-322" rx="12" ry="3" />
      </g>
      <ellipse cy="-332" rx="46" ry="9" className="mouth" />
    </g>
  );
}
