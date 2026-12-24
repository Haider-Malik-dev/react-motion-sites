import { type CSSProperties, useId, useState } from "react";
import { FlatKey } from "./FlatLock";
import { type Cuts, FIRST_LOCK, keyIndex, keyNumber, KEYS } from "./lock";

const count = (n: number) => n.toLocaleString("en-GB");

/** Every key there is, one at a time. */
export function KeyRing({ onUse }: { onUse: (cuts: Cuts) => void }) {
  const id = useId();
  const [index, setIndex] = useState(() => keyIndex(FIRST_LOCK));
  const cuts = keyNumber(index);
  return (
    <div className="ring">
      <FlatKey cuts={cuts} />
      <div className="number">
        <label htmlFor={id}>Key number</label>
        <output htmlFor={id}>{count(index + 1)}</output>
        <input
          id={id}
          type="range"
          min={0}
          max={KEYS - 1}
          step={1}
          value={index}
          aria-valuetext={`${count(index + 1)}, cut ${cuts.join(" ")}`}
          style={{ "--part": index / (KEYS - 1) } as CSSProperties}
          onChange={(event) => setIndex(Number(event.target.value))}
        />
        <p className="copy">
          <button type="button" className="button" onClick={() => onUse(cuts)}>
            Make a lock for this key
          </button>
          <button type="button" className="plain" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            Previous
          </button>
          <button type="button" className="plain" disabled={index === KEYS - 1} onClick={() => setIndex(index + 1)}>
            Next
          </button>
        </p>
      </div>
    </div>
  );
}
