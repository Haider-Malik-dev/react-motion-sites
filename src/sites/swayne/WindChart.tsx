import { type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULTS, LIMITS, result, verdict, without } from "./tower";

const { min: FROM, max: TO } = LIMITS.wind;
const POINTS = Array.from({ length: TO - FROM + 1 }, (_, i) => {
  const wind = FROM + i;
  return { wind, ball: result({ ...DEFAULTS, wind }).shake, bare: without({ ...DEFAULTS, wind }).shake };
});
const TALL = 60;
/** Limits in common use for the top floor: the upper end of the range for each. */
const RULES = [
  { at: 15, name: "Limit for homes, 15" },
  { at: 25, name: "Limit for offices, 25" },
];

export function WindChart() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [seen, setSeen] = useState<number | null>(null);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry!.contentRect.width)));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const small = width < 560;
  const height = small ? 330 : 440;
  const room = { left: 34, right: small ? 8 : 128, top: 22, bottom: 48 };
  const x = (wind: number) => room.left + ((wind - FROM) / (TO - FROM)) * (width - room.left - room.right);
  const y = (shake: number) => height - room.bottom - (shake / TALL) * (height - room.top - room.bottom);
  const lines = useMemo(() => {
    const line = (key: "ball" | "bare") => `M${POINTS.map((p) => `${x(p.wind).toFixed(1)} ${y(p[key]).toFixed(1)}`).join("L")}`;
    return { ball: line("ball"), bare: line("bare") };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const point = (event: PointerEvent) => {
    const at = event.clientX - box.current!.getBoundingClientRect().left;
    const wind = FROM + ((at - room.left) / (width - room.left - room.right)) * (TO - FROM);
    setSeen(Math.min(TO, Math.max(FROM, Math.round(wind))));
  };
  const key = (event: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!by) return;
    event.preventDefault();
    setSeen((now) => Math.min(TO, Math.max(FROM, (now ?? DEFAULTS.wind) + by)));
  };
  const now = seen === null ? null : POINTS[seen - FROM]!;
  const last = POINTS.at(-1)!;

  return (
    <figure className="chart">
      <ul className="legend">
        <li className="ball">With the ball</li>
        <li className="bare">Without</li>
      </ul>
      <div
        ref={box}
        className="plot"
        role="slider"
        tabIndex={0}
        aria-label="Wind speed to read off the chart"
        aria-valuemin={FROM}
        aria-valuemax={TO}
        aria-valuenow={seen ?? DEFAULTS.wind}
        aria-valuetext={
          now ? `${now.wind} metres a second: ${now.ball.toFixed(0)} milli-g with the ball, ${now.bare.toFixed(0)} without` : "Use the arrow keys to read values"
        }
        onKeyDown={key}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(event) => event.pointerType === "mouse" && setSeen(null)}
        onBlur={() => setSeen(null)}
      >
        <svg width={width} height={height} aria-hidden="true">
          {[0, 20, 40, 60].map((v) => (
            <g key={v}>
              <path className="grid" d={`M${room.left} ${y(v)}H${width - room.right}`} />
              <text x={room.left - 8} y={y(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[10, 20, 30, 40, 50].map((v) => (
            <text key={v} x={x(v)} y={height - room.bottom + 22} textAnchor="middle">
              {v}
            </text>
          ))}
          <text x={(room.left + width - room.right) / 2} y={height - 6} textAnchor="middle">
            Wind at the top, m/s
          </text>
          {RULES.map(({ at, name }) => (
            <g key={at}>
              <path className="rule" d={`M${room.left} ${y(at)}H${width - room.right}`} />
              <text className="rule-name" x={room.left + 6} y={y(at) - 7}>
                {name}
              </text>
            </g>
          ))}
          <path className="line bare" d={lines.bare} />
          <path className="line ball" d={lines.ball} />
          {!small && (
            <>
              <text className="end" x={x(TO) + 14} y={y(last.bare) + 5}>
                Without
              </text>
              <text className="end" x={x(TO) + 14} y={y(last.ball) + 5}>
                With the ball
              </text>
            </>
          )}
          {now && (
            <g>
              <path className="hair" d={`M${x(now.wind)} ${room.top}V${height - room.bottom}`} />
              <circle className="dot bare" cx={x(now.wind)} cy={y(now.bare)} r={5} />
              <circle className="dot ball" cx={x(now.wind)} cy={y(now.ball)} r={5} />
            </g>
          )}
        </svg>
        {now && (
          <div className={x(now.wind) > width * 0.5 ? "tip left" : "tip"} style={{ left: x(now.wind), top: room.top }}>
            <strong>{now.wind} m/s</strong>
            <span className="bare">Without {now.bare.toFixed(0)}</span>
            <span className="ball">With the ball {now.ball.toFixed(0)}</span>
            <span>{verdict(now.ball)}</span>
          </div>
        )}
      </div>
      <details>
        <summary>See these figures as a table</summary>
        <div className="table">
          <table>
            <thead>
              <tr>
                <th scope="col">Wind, m/s</th>
                <th scope="col">With the ball, milli-g</th>
                <th scope="col">Without, milli-g</th>
                <th scope="col" className="verdict">Verdict with the ball</th>
              </tr>
            </thead>
            <tbody>
              {POINTS.filter((p) => p.wind % 5 === 0).map((p) => (
                <tr key={p.wind}>
                  <th scope="row">{p.wind}</th>
                  <td>{p.ball.toFixed(1)}</td>
                  <td>{p.bare.toFixed(1)}</td>
                  <td className="verdict">{verdict(p.ball)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
