import { useState } from "react";
import { DOUBLE_GAUSS, OPEN, PIECES, places, reach, sag, sharpest, trace } from "./optics";

const X = places(DOUBLE_GAUSS);
const FOCUS = sharpest(DOUBLE_GAUSS, OPEN).x;

/** One surface from top to bottom, as SVG points. */
function curve(i: number, half: number): string[] {
  const { radius, half: clear } = DOUBLE_GAUSS[i]!;
  return Array.from({ length: 33 }, (_, k) => {
    const y = -half + (2 * half * k) / 32;
    const r = Math.min(Math.abs(y), clear + (half - clear < 1 ? half - clear : 0));
    return `${(X[i]! + sag(radius, r)).toFixed(2)} ${y.toFixed(2)}`;
  });
}

const GLASS = PIECES.map(([front, back]) => {
  const half = Math.max(DOUBLE_GAUSS[front]!.half, DOUBLE_GAUSS[back]!.half) + 0.5;
  return `M${curve(front, half).join("L")}L${curve(back, half).reverse().join("L")}Z`;
});

const RAYS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((h) => {
  const ray = trace(DOUBLE_GAUSS, [-16, OPEN * 0.985 * h, 0], [1, 0, 0])!;
  return `M${[...ray.points, reach(ray, FOCUS).point].map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}`;
});

/** The lens cut down the middle, drawn from the same numbers as the table. */
export function Section({ marked }: { marked?: number }) {
  return (
    <svg className="section" viewBox="-17 -17.5 88 35" role="img" aria-label="Cross-section of the lens, with nine rays meeting at one point on the sensor.">
      {GLASS.map((d, i) => (
        <path key={i} className="glass" d={d} />
      ))}
      {RAYS.map((d, i) => (
        <path key={i} className="ray" d={d} />
      ))}
      <path className="stop" d={`M${X[5]} -16V-8.55M${X[5]} 8.55V16`} />
      <path className="film" d={`M${FOCUS} -12V12`} />
      {marked !== undefined && marked !== 5 && <path className="marked" d={`M${curve(marked, DOUBLE_GAUSS[marked]!.half).join("L")}`} />}
      {marked === 5 && <path className="marked" d={`M${X[5]} -16V-8.55M${X[5]} 8.55V16`} />}
    </svg>
  );
}

const number = (v: number, places = 2) => v.toFixed(places).replace("-", "−");

export function Prescription() {
  const [marked, setMarked] = useState<number>();
  return (
    <section id="numbers" className="numbers">
      <div className="about">
        <h2 tabIndex={-1}>The whole lens fits in eleven lines</h2>
        <p className="lead">
          These numbers are all this page needs to trace the light. The design follows{" "}
          <a href="https://patents.google.com/patent/US2673491">US patent 2,673,491</a>, invented by Albrecht Tronnier for
          Voigtländer and granted in 1954, scaled here to 50 mm.
        </p>
        <Section marked={marked} />
      </div>
      <div className="table">
        <table onPointerLeave={() => setMarked(undefined)}>
          <caption>Point at a line to find it in the drawing. Lengths are in millimetres.</caption>
          <thead>
            <tr>
              <th scope="col">Surface</th>
              <th scope="col">Curve radius</th>
              <th scope="col">To the next</th>
              <th scope="col">Glass index</th>
              <th scope="col">Width</th>
            </tr>
          </thead>
          <tbody>
            {DOUBLE_GAUSS.map((surface, i) => (
              <tr key={i} className={marked === i ? "marked" : undefined} onPointerEnter={() => setMarked(i)}>
                <th scope="row">{surface.iris ? "Iris" : i < 5 ? i + 1 : i}</th>
                <td>{surface.radius === 0 ? "flat" : number(surface.radius)}</td>
                <td>{surface.gap === 0 ? number(FOCUS - X[i]!) : number(surface.gap)}</td>
                <td>{surface.index === 1 ? "air" : number(surface.index, 3)}</td>
                <td>{number(surface.half * 2, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
