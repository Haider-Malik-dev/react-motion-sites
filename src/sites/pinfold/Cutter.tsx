import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { advice, BLANK, DEPTHS, keyIndex, KEYS, PINS, ready, type Setting, STEP, toSearch } from "./lock";
import { COLOURS } from "./shape";

type Props = {
  setting: Setting;
  open: boolean;
  /** Set after a try that failed, until something changes. */
  stuck: boolean;
  onCut: (place: number, depth: number) => void;
  onTry: () => void;
  onNew: () => void;
};

const count = (n: number) => n.toLocaleString("en-GB");

export function Cutter({ setting, open, stuck, onCut, onTry, onNew }: Props) {
  const id = useId();
  const { lock, key } = setting;
  const level = ready(setting);
  const [copied, setCopied] = useState<"" | "yes" | "no">("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const link = `${window.location.origin}${window.location.pathname}${toSearch({ lock, key: BLANK })}#cut`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(""), 4000);
  };

  return (
    <div className="cutter">
      <fieldset>
        <legend className="sr-only">
          Depth of each cut, from the tip of the key. The lock’s pins are {lock.map((d) => COLOURS[d]!.name).join(", ")}.
        </legend>
        {Array.from({ length: PINS }, (_, i) => {
          const depth = key[i]!;
          const { name, paint } = COLOURS[depth]!;
          return (
            <div className="cut" key={i} style={{ "--paint": paint, "--part": depth / (DEPTHS - 1) } as CSSProperties}>
              <label className="sr-only" htmlFor={`${id}${i}`}>
                Cut {i + 1}
              </label>
              <input
                id={`${id}${i}`}
                type="range"
                min={0}
                max={DEPTHS - 1}
                step={1}
                value={depth}
                aria-orientation="vertical"
                aria-valuetext={`${(depth * STEP * 10).toFixed(1)} millimetres deep, for a ${name} pin`}
                onChange={(event) => onCut(i, Number(event.target.value))}
              />
              <output htmlFor={`${id}${i}`}>{depth}</output>
            </div>
          );
        })}
      </fieldset>
      <p className="verdict" role="status">
        {open ? (
          <>
            <strong>It opens.</strong> That was key number {count(keyIndex(key) + 1)} of {count(KEYS)}.
          </>
        ) : (
          <>
            <strong>
              {level} of {PINS} pins end at the gap.
            </strong>{" "}
            {level === PINS ? "Try the key." : stuck ? advice(setting) : ""}
          </>
        )}
      </p>
      <div className="copy">
        <button type="button" className="button" onClick={onTry}>
          {open ? "Lock it again" : "Try the key"}
        </button>
        <button type="button" className="plain" onClick={onNew}>
          Get a new lock
        </button>
        <button type="button" className="plain" onClick={copy}>
          Copy a link to this lock
        </button>
        <span role="status">
          {copied === "yes" && "Copied. The link opens this lock with a blank key."}
          {copied === "no" && "Your browser blocked copying. The address bar has a link to this lock."}
        </span>
      </div>
    </div>
  );
}
