/** Small versions of the sites, drawn from the same code the sites use. `t` runs from 0 to 1. */

import { type ComponentType, useCallback, useEffect, useRef } from "react";
import { clamp01, smooth, zoomed } from "../../shared/story";
import { bend, CONES, conePath, inkColour, kilnColour, melt, potColour, potScale } from "../cone-nine/heat";
import { GLAZE, PROFILE } from "../cone-nine/Pot";
import { canopy, crowd, isDry, panels } from "../dry-bunting/umbrella";
import { FlatGear } from "../norrvik/FlatGear";
import { blur, FOCAL_MM } from "../pellam/exposure";
import { HORIZON, harbour, hill } from "../pellam/harbour";
import { FlatLock } from "../pinfold/FlatLock";
import { FIRST_LOCK } from "../pinfold/lock";
import { ISLANDS, outline } from "../skerry-line/islands";
import { positionAt, ROUTE_PATH } from "../skerry-line/route";
import { TowerShape } from "../swayne/FlatTower";
import { DEFAULTS, result, without, WORST_WIND } from "../swayne/tower";

type Vignette = ComponentType<{ t: number }>;

export const Gear: Vignette = ({ t }) => (
  <svg viewBox="-2.4 -1.62 4.8 1.5" preserveAspectRatio="xMidYMid slice">
    <FlatGear ratio={50} motor={Math.PI * (0.95 - t * 0.9)} />
  </svg>
);

/** The key slides home, and then the shackle comes out. */
export const Padlock: Vignette = ({ t }) => (
  <FlatLock lock={FIRST_LOCK} cuts={FIRST_LOCK} out={3.3 * (1 - clamp01(t / 0.72)) ** 1.4} open={smooth(0.8, 0.96, t)} />
);

const STORM = { ...DEFAULTS, wind: WORST_WIND };
/** How much of the sway is left with the ball in place. */
const LEFT = result(STORM).sway / without(STORM).sway;

/** Two towers in the same wind. The ball follows a quarter of a swing behind its own. */
export const Towers: Vignette = ({ t }) => {
  const turn = t * Math.PI * 3;
  const lean = (share: number) => `translate(50 173) skewX(${-7.5 * share * Math.sin(turn)}) translate(-50 -173)`;
  return (
    <svg viewBox="-38 8 176 95" preserveAspectRatio="xMidYMin slice">
      <g transform={lean(1)}>
        <path className="bare" d="M35 172V16H65V172Z" />
      </g>
      <g transform={lean(LEFT)}>
        <TowerShape swing={-5.5 * Math.cos(turn)} />
      </g>
    </svg>
  );
};

const LIGHTS = harbour();

/** The harbour from the lens maker's site, drawn flat. Moving across it changes what the lens is focused on. */
export const Harbour: Vignette = ({ t }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(t);

  const draw = useCallback(() => {
    const surface = canvas.current!;
    const c = surface.getContext("2d");
    const { clientWidth: width, clientHeight: height } = surface;
    if (!c || !width) return;
    const density = Math.min(2, window.devicePixelRatio);
    surface.width = width * density;
    surface.height = height * density;
    // Millimetres on the sensor, with a wider view than the real lens has.
    const scale = Math.max(width / 58, height / 20.5) * density;
    const x = (mm: number) => surface.width * 0.5 + (mm - 3) * scale;
    const y = (mm: number) => surface.height * 0.5 - mm * scale;

    const sky = c.createLinearGradient(0, y(9), 0, y(HORIZON));
    sky.addColorStop(0, "#110c23");
    sky.addColorStop(1, "#45243d");
    c.fillStyle = sky;
    c.fillRect(0, 0, surface.width, surface.height);
    c.fillStyle = "#0d0816";
    c.beginPath();
    c.moveTo(0, y(HORIZON));
    for (let px = 0; px <= surface.width; px += 6) c.lineTo(px, y(HORIZON + hill((px - x(0)) / scale) * (FOCAL_MM / 640)));
    c.lineTo(surface.width, y(HORIZON));
    c.fill();
    const sea = c.createLinearGradient(0, y(HORIZON), 0, y(-11));
    sea.addColorStop(0, "#1a0e1f");
    sea.addColorStop(1, "#160d22");
    c.fillStyle = sea;
    c.fillRect(0, y(HORIZON), surface.width, surface.height);

    const focus = zoomed(0.75, 110, now.current);
    const point = Math.max(1.2 * density, 0.1 * scale);
    c.globalCompositeOperation = "lighter";
    for (const light of LIGHTS) {
      const px = x((FOCAL_MM * light.x) / light.z);
      const py = y((FOCAL_MM * light.y) / light.z + HORIZON);
      const radius = Math.hypot((blur(light.z, focus, 2) / 2) * scale, point);
      if (px < -radius || px > surface.width + radius || py > surface.height + radius) continue;
      c.fillStyle = light.colour;
      c.globalAlpha = Math.min(1, light.power * 3 * (point / radius) ** 1.3);
      c.beginPath();
      c.arc(px, py, radius, 0, Math.PI * 2);
      c.fill();
    }
  }, []);

  useEffect(() => {
    now.current = t;
    draw();
  }, [t, draw]);

  useEffect(() => {
    const watch = new ResizeObserver(draw);
    watch.observe(canvas.current!);
    return () => watch.disconnect();
  }, [draw]);

  return <canvas ref={canvas} />;
};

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
