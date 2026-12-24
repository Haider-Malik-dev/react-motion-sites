import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { About } from "../../shared/About";
import { less } from "../../shared/Jump";
import { bunch, describe, flowerFor, fromHash, LONGEST, MOST, spread, tidy, toHash } from "./flower";
import { FlatFlower } from "./FlatFlower";
import { keepPicture, widthInEms } from "./keep";
import type { Stage } from "./stage";

type Slot = { id: number; name: string };

const FIRST = "Rosalind";
const SOME = [
  "Amina", "Oscar", "Priya", "Mateo", "Zara", "Hugo", "Leila", "Kofi", "Ingrid", "Yusuf", "Clara", "Dmitri", "Aiko", "Tomás", "Noor",
  "Freya", "Idris", "Beatriz", "Callum", "Mei", "Ronan", "Safiya", "Elio", "Greta", "Omar", "Wren", "Anselm", "Farah", "Jonah", "Lucía",
];

let ids = 0;
const slot = (name: string): Slot => ({ id: ids++, name });

const listed = (names: string[]) => new Intl.ListFormat("en-GB", { type: "conjunction" }).format(names);

export function App() {
  const [slots, setSlots] = useState<Slot[]>(() => {
    const given = fromHash(window.location.hash);
    return (given.length ? given : [FIRST]).map(slot);
  });
  const [active, setActive] = useState(() => slots.at(-1)!.id);
  const [settled, setSettled] = useState(slots);
  const [ems, setEms] = useState(4);
  const [said, setSaid] = useState("");
  const [blind, setBlind] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage>(null);
  const field = useRef<HTMLInputElement>(null);

  const now = slots.find((s) => s.id === active) ?? slots.at(-1)!;
  // Wait for a pause in the typing before growing a new flower.
  useEffect(() => {
    const wait = window.setTimeout(() => setSettled(slots), 420);
    return () => window.clearTimeout(wait);
  }, [slots]);

  const grown = useMemo(
    () => settled.filter((s) => tidy(s.name)).map((s) => ({ key: String(s.id), name: s.name, flower: flowerFor(s.name) })),
    [settled],
  );
  const shown = grown.find((g) => g.key === String(active)) ?? grown.at(-1);
  const [palette, setPalette] = useState(() => flowerFor(now.name).palette);
  const [about, setAbout] = useState(() => describe(flowerFor(now.name)));
  if (shown && (shown.flower.palette !== palette || describe(shown.flower) !== about)) {
    setPalette(shown.flower.palette);
    setAbout(describe(shown.flower));
  }

  const latest = useRef(grown);
  useEffect(() => {
    latest.current = grown;
    stage.current?.show(grown);
    const hash = toHash(grown.map((g) => g.name));
    if (grown.length && hash !== toHash([FIRST])) window.history.replaceState(null, "", `#${hash}`);
  }, [grown]);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", palette.page);
  }, [palette]);

  useEffect(() => {
    const el = canvas.current!;
    let gone = false;
    let made: Stage | undefined;
    const resize = () => made?.size(el.clientWidth, el.clientHeight);
    const point = (event: PointerEvent) => {
      if (event.pointerType === "mouse") made?.lookAt((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    };
    void import("./stage").then(({ createStage }) => {
      if (gone) return;
      try {
        made = createStage({ canvas: el, still: less() });
      } catch {
        setBlind(true);
        return;
      }
      stage.current = made;
      resize();
      made.show(latest.current);
    });
    const watch = new ResizeObserver(resize);
    watch.observe(el);
    window.addEventListener("pointermove", point);
    return () => {
      gone = true;
      watch.disconnect();
      window.removeEventListener("pointermove", point);
      stage.current = null;
      made?.destroy();
    };
  }, []);

  // The name is as large as it can be without running off the page.
  useEffect(() => {
    let gone = false;
    const measure = () => !gone && setEms(widthInEms(now.name || "Whose?"));
    measure();
    void document.fonts.ready.then(measure);
    return () => {
      gone = true;
    };
  }, [now.name]);

  useEffect(() => {
    if (!said) return;
    const clear = window.setTimeout(() => setSaid(""), 4000);
    return () => window.clearTimeout(clear);
  }, [said]);

  const rename = (name: string) => setSlots((all) => all.map((s) => (s.id === now.id ? { ...s, name } : s)));

  const full = slots.length >= MOST;
  const add = () => {
    field.current!.focus();
    if (!tidy(now.name)) return;
    const empty = slots.find((s) => !tidy(s.name));
    if (empty) return setActive(empty.id);
    if (full) return setSaid(`A bunch holds ${MOST} flowers.`);
    const next = slot("");
    setSlots([...slots, next]);
    setActive(next.id);
  };

  const remove = (id: number) => {
    const left = slots.filter((s) => s.id !== id);
    setSlots(left);
    if (id === active) setActive(left.at(-1)!.id);
    field.current!.focus();
  };

  const another = () => {
    const free = SOME.filter((name) => !slots.some((s) => tidy(s.name) === tidy(name)));
    rename(free[Math.floor(Math.random() * free.length)]!);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0] + "#" + toHash(grown.map((g) => g.name)));
      setSaid("Link copied. Whoever opens it sees the same flowers.");
    } catch {
      setSaid("Your browser would not copy. The link is in the address bar.");
    }
  };

  const keep = async () => {
    setSaid("Drawing the picture…");
    const done = await keepPicture(stage.current!, palette, listed(grown.map((g) => g.name)));
    setSaid(done ? "Saved to your downloads." : "Your browser could not make the picture.");
  };

  const others = slots.filter((s) => s.id !== now.id && tidy(s.name));
  const flat = bunch(Math.max(1, grown.length));
  const out = spread(grown.length);

  return (
    <div className="page" style={{ "--page": palette.page, "--ink": palette.ink, "--ems": ems } as CSSProperties}>
      <header>
        <h1>
          <span translate="no">Namesake</span>
          <span>Every name grows its own flower. Type yours.</span>
        </h1>
        <About brand="Namesake" slug="namesake">
          <p>
            The letters of a name become one large number, and that number decides everything: how many petals, their shape, how they
            curl and what colour they are. The same name always gives the same flower. Capitals make no difference.
          </p>
          <p>Press Enter after a name to add another, up to {MOST} in a bunch. The names stay in your browser and in the link you copy.</p>
        </About>
      </header>

      <main>
        <canvas ref={canvas} hidden={blind} aria-hidden="true" />
        {blind && (
          <svg className="flat" viewBox={`${-out - 1.2} ${-out - 1.2} ${2 * out + 2.4} ${2 * out + 2.4}`} aria-hidden="true">
            {grown.map((g, i) => (
              <g key={g.key} transform={`translate(${flat[i]!.x * out * 1.2} ${flat[i]!.z * out * 1.2})`}>
                <FlatFlower flower={g.flower} />
              </g>
            ))}
          </svg>
        )}

        <div className="name">
          <label htmlFor="name" className="sr-only">
            Name
          </label>
          <input
            ref={field}
            id="name"
            value={now.name}
            maxLength={LONGEST}
            placeholder="Whose?"
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="next"
            translate="no"
            onChange={(event) => rename(event.target.value.replaceAll(",", ""))}
            onFocus={(event) => event.target.select()}
            onKeyDown={onKeyDown}
          />
        </div>
        <p className="petals" aria-live="polite">
          {tidy(now.name) ? about : "Type the next name for your bunch"}
        </p>

        {others.length > 0 && (
          <ul className="others" aria-label="Also in the bunch">
            {others.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => { setActive(s.id); field.current!.focus(); }} translate="no">
                  <span className="sr-only">Change </span>
                  {s.name}
                </button>
                <button type="button" onClick={() => remove(s.id)} aria-label={`Take ${s.name} out`}>
                  <svg viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M1.500 1.500l7 7m0-7l-7 7" />
                  </svg>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="tools">
          <button type="button" className="main" onClick={add} disabled={full && tidy(now.name) !== ""}>
            Add a name
          </button>
          <button type="button" onClick={another}>
            Pick one for me
          </button>
          {!blind && (
            <button type="button" onClick={keep} disabled={!grown.length}>
              Save the picture
            </button>
          )}
          <button type="button" onClick={copy} disabled={!grown.length}>
            Copy a link
          </button>
        </div>
        <p className="said" role="status">
          {said}
        </p>
      </main>
    </div>
  );
}
