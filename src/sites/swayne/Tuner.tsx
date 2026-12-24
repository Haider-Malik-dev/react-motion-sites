import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { advice, asText, bestCable, LIMITS, result, type Setting, toSearch, verdict, without } from "./tower";

const FIELDS = [
  { key: "tonnes", label: "Weight of the ball", show: (v: number) => `${v} t`, say: (v: number) => `${v} tonnes` },
  { key: "cable", label: "Length of the cables", show: (v: number) => `${v.toFixed(1)} m`, say: (v: number) => `${v} metres` },
  { key: "wind", label: "Wind at the top", show: (v: number) => `${v} m/s`, say: (v: number) => `${v} metres a second` },
] as const;

/** The end of the scale for the bars, in thousandths of gravity. */
const FULL = 62;
const share = (shake: number) => Math.min(1, shake / FULL);

type Props = { setting: Setting; onChange: (part: Partial<Setting>) => void };

export function Tuner({ setting, onChange }: Props) {
  const id = useId();
  const now = result(setting);
  const bare = without(setting);
  const best = Number(bestCable(setting.tonnes).toFixed(1));
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Read out the result once the sliders rest, not at every step.
  const [spoken, setSpoken] = useState("");
  const first = useRef(setting);
  useEffect(() => {
    if (first.current === setting) return;
    const wait = setTimeout(() => {
      const { shake } = result(setting);
      setSpoken(`${shake.toFixed(0)} milli-g, against ${without(setting).shake.toFixed(0)} without the ball. ${verdict(shake)}. ${advice(setting)}`);
    }, 700);
    return () => clearTimeout(wait);
  }, [setting]);

  const copy = async () => {
    const link = `${window.location.origin}${window.location.pathname}${toSearch(setting)}#tune`;
    try {
      await navigator.clipboard.writeText(`${asText(setting)}\n${link}`);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), 4000);
  };

  return (
    <div className="tuner">
      {FIELDS.map(({ key, label, show, say }) => {
        const { min, max, step } = LIMITS[key];
        const value = setting[key];
        return (
          <div className="field" key={key}>
            <label htmlFor={`${id}${key}`}>{label}</label>
            <output htmlFor={`${id}${key}`}>{show(value)}</output>
            <input
              id={`${id}${key}`}
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              aria-valuetext={say(value)}
              style={{ "--part": (value - min) / (max - min) } as CSSProperties}
              onChange={(event) => onChange({ [key]: Number(event.target.value) })}
            />
          </div>
        );
      })}
      <div className="shake">
        <h3>What the top floor feels</h3>
        <dl style={{ "--homes": 15 / FULL, "--offices": 25 / FULL } as CSSProperties}>
          <div>
            <dt>With the ball</dt>
            <dd>{now.shake.toFixed(0)} milli-g</dd>
            <span className="bar with" style={{ "--long": share(now.shake) } as CSSProperties} />
          </div>
          <div>
            <dt>Without</dt>
            <dd>{bare.shake.toFixed(0)} milli-g</dd>
            <span className="bar" style={{ "--long": share(bare.shake) } as CSSProperties} />
          </div>
          <div className="marks" aria-hidden="true">
            <span>Homes</span>
            <span>Offices</span>
          </div>
        </dl>
      </div>
      <p className="advice">
        <strong>{verdict(now.shake)}.</strong> {advice(setting)}
      </p>
      <p className="sr-only" role="status">
        {spoken}
      </p>
      <div className="copy">
        <button type="button" className="button" disabled={Math.abs(setting.cable - best) < 0.05} onClick={() => onChange({ cable: best })}>
          Tune the cables
        </button>
        <button type="button" className="plain" onClick={copy}>
          Copy these figures
        </button>
        <span role="status">
          {copied === "yes" && "Copied, with a link back to this ball."}
          {copied === "no" && "Your browser blocked copying. The address bar has a link to this ball."}
        </span>
      </div>
    </div>
  );
}
