import { useEffect, useId, useRef, useState } from "react";
import { type Ratio, RATIOS } from "./gear";
import { advice, asText, EFFICIENCY, type Joint, LIMITS, size, toSearch } from "./joint";

type PickerProps = { name: string; value: Ratio; onPick: (ratio: Ratio) => void };

export function RatioPicker({ name, value, onPick }: PickerProps) {
  return (
    <fieldset className="ratios">
      <legend>Ratio</legend>
      <div>
        {RATIOS.map((ratio) => (
          <label key={ratio}>
            <input type="radio" name={name} checked={ratio === value} onChange={() => onPick(ratio)} />
            <span>{ratio}:1</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const FIELDS = [
  { key: "kg", label: "Load", show: (v: number) => `${v} kg`, say: (v: number) => `${v} kilograms` },
  { key: "reach", label: "Reach", show: (v: number) => `${v.toFixed(2)} m`, say: (v: number) => `${v} metres` },
  { key: "rpm", label: "Joint speed", show: (v: number) => `${v} rpm`, say: (v: number) => `${v} turns a minute` },
] as const;

type Props = { joint: Joint; onChange: (part: Partial<Joint>) => void };

export function Sizer({ joint, onChange }: Props) {
  const id = useId();
  const result = size(joint);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const timer = useRef(0);

  // Read out the result once the sliders rest, not at every step.
  const [spoken, setSpoken] = useState("");
  const first = useRef(joint);
  useEffect(() => {
    if (first.current === joint) return;
    const { torque, motorRpm } = size(joint);
    const wait = setTimeout(
      () => setSpoken(`Torque ${torque.toFixed(1)} newton metres. Motor speed ${motorRpm} rpm. ${advice(joint)}`),
      700,
    );
    return () => clearTimeout(wait);
  }, [joint]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const link = `${window.location.origin}${window.location.pathname}${toSearch(joint)}#size`;
    try {
      await navigator.clipboard.writeText(`${asText(joint)}\n${link}`);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), 4000);
  };

  return (
    <div className="sizer">
      {FIELDS.map(({ key, label, show, say }) => {
        const { min, max, step } = LIMITS[key];
        const value = joint[key];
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
              style={{ "--part": (value - min) / (max - min) } as React.CSSProperties}
              onChange={(event) => onChange({ [key]: Number(event.target.value) })}
            />
          </div>
        );
      })}
      <RatioPicker name="size-ratio" value={joint.ratio} onPick={(ratio) => onChange({ ratio })} />
      <dl className="results">
        <div className="main">
          <dt>Torque at the joint, arm straight out</dt>
          <dd>{result.torque.toFixed(1)} N·m</dd>
        </div>
        <div>
          <dt>Motor speed</dt>
          <dd>{result.motorRpm.toLocaleString("en-GB")} rpm</dd>
        </div>
        <div>
          <dt>Motor torque</dt>
          <dd>{result.motorTorque.toFixed(2)} N·m</dd>
        </div>
        <div>
          <dt>Power to lift</dt>
          <dd>{result.power.toFixed(0)} W</dd>
        </div>
      </dl>
      <p className="advice">{advice(joint)}</p>
      <p className="sr-only" role="status">
        {spoken}
      </p>
      <div className="copy">
        <button type="button" className="button" onClick={copy}>
          Copy these figures
        </button>
        <span role="status">
          {copied === "yes" && "Copied, with a link back to this joint."}
          {copied === "no" && "Your browser blocked copying. The address bar has a link to this joint."}
        </span>
      </div>
      <p className="small-print">
        Assumes {EFFICIENCY * 100}% efficiency and leaves out the weight of the arm itself. Good for a first estimate, not
        for a final design.
      </p>
    </div>
  );
}
