import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { advice, FARTHEST, fromSlider, metres, type Setting, sharpRange, shutter, toSlider } from "./exposure";
import { TARGETS } from "./harbour";
import { openingPath, STOPS, type Stop } from "./iris";

const HOLES = new Map(STOPS.map((stop) => [stop, openingPath(stop)]));

type PickerProps = { name: string; value: Stop; onPick: (stop: Stop) => void };

export function StopPicker({ name, value, onPick }: PickerProps) {
  return (
    <fieldset className="stops">
      <legend>Aperture</legend>
      <div>
        {STOPS.map((stop) => (
          <label key={stop}>
            <input type="radio" name={name} checked={stop === value} onChange={() => onPick(stop)} aria-label={`f ${stop}`} />
            <span>
              <svg viewBox="-10 -10 20 20" aria-hidden="true">
                <circle r="9.4" />
                <path d={HOLES.get(stop)} />
              </svg>
              {stop}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Props = { setting: Setting; onChange: (part: Partial<Setting>) => void; onSave: () => Promise<boolean>; blind: boolean };

export function PhotoTool({ setting, onChange, onSave, blind }: Props) {
  const id = useId();
  const [near, far] = sharpRange(setting);
  const [saved, setSaved] = useState<"" | "yes" | "no">("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Read out the result once the slider rests, not at every step.
  const [spoken, setSpoken] = useState("");
  const first = useRef(setting);
  useEffect(() => {
    if (first.current === setting) return;
    const wait = setTimeout(() => setSpoken(`Shutter ${shutter(setting.stop)}. ${advice(setting)}`), 700);
    return () => clearTimeout(wait);
  }, [setting]);

  const save = async () => {
    setSaved((await onSave()) ? "yes" : "no");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(""), 4000);
  };

  const at = toSlider(setting.focus);
  return (
    <div className="photo-tool">
      <StopPicker name="photo-stop" value={setting.stop} onPick={(stop) => onChange({ stop })} />
      <div className="focus">
        <label htmlFor={id}>Focus distance</label>
        <output htmlFor={id}>{setting.focus >= FARTHEST ? "∞" : metres(setting.focus)}</output>
        <input
          id={id}
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={at}
          aria-valuetext={setting.focus >= FARTHEST ? "the horizon" : `${setting.focus} metres`}
          style={{ "--part": at } as CSSProperties}
          onChange={(event) => onChange({ focus: fromSlider(Number(event.target.value)) })}
        />
        <div className="targets">
          {TARGETS.map(({ name, focus }) => (
            <button key={name} type="button" className="plain" onClick={() => onChange({ focus })}>
              {name}, {metres(focus)}
            </button>
          ))}
        </div>
      </div>
      <dl>
        <div>
          <dt>Sharp from</dt>
          <dd>{metres(near)}</dd>
        </div>
        <div>
          <dt>to</dt>
          <dd>{metres(far)}</dd>
        </div>
        <div>
          <dt>Shutter</dt>
          <dd>{shutter(setting.stop)}</dd>
        </div>
      </dl>
      <p className="advice">{advice(setting)}</p>
      <p className="sr-only" role="status">
        {spoken}
      </p>
      <div className="save">
        {blind ? (
          <p>This browser cannot draw in 3D, so there is no picture here. The figures are still right.</p>
        ) : (
          <button type="button" className="button" onClick={save}>
            Save the picture
          </button>
        )}
        <span role="status">
          {saved === "yes" && "Saved to your downloads."}
          {saved === "no" && "This browser could not save the picture."}
        </span>
      </div>
    </div>
  );
}
