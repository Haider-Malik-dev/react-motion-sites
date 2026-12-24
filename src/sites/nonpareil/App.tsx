import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { About } from "../../shared/About";
import { less } from "../../shared/Jump";
import { DARK, INKS, type Pattern, PATTERNS, recipe, SETS } from "./recipes";
import { type Hung, Sheet } from "./Sheet";
import { createTray, type Title, type Tool, type Tray } from "./tray";

const TOOLS: { id: Tool; name: string; how: string }[] = [
  { id: "stylus", name: "Stylus", how: "Drag to draw through the ink." },
  { id: "comb", name: "Comb", how: "Drag nine teeth at once." },
  { id: "drop", name: "Dropper", how: "Press and hold for a bigger drop." },
];

const TITLE: Title = { text: "Nonpareil", face: '"Grenze Gotisch Variable", serif', colour: "#fbf4e4" };

type Hand = { x: number; y: number; faceX: number; faceY: number };

export function App() {
  const box = useRef<HTMLDivElement>(null);
  const tray = useRef<Tray>(null);
  const hand = useRef<Hand>(null);
  const comb = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>("stylus");
  const [ink, setInk] = useState(INKS[2]!);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<Hung | null>(null);
  const [line, setLine] = useState<Hung[]>([]);
  const [said, setSaid] = useState("");
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const turn = useRef(Math.floor(Math.random() * SETS.length));

  useEffect(() => {
    const made = createTray(box.current!, less(), setBusy);
    tray.current = made;
    let gone = false;
    const resize = () => made.size(box.current!.clientWidth, box.current!.clientHeight);
    resize();
    const watch = new ResizeObserver(resize);
    watch.observe(box.current!);
    void document.fonts.load(`600 100px ${TITLE.face}`, TITLE.text).then(() => {
      if (!gone) made.play(recipe("Nonpareil", box.current!.clientWidth, box.current!.clientHeight, DARK, Math.random, DARK[2]), TITLE);
    });
    return () => {
      gone = true;
      watch.disconnect();
      made.destroy();
      tray.current = null;
    };
  }, []);

  const play = (pattern: Pattern) => {
    turn.current = (turn.current + 1) % SETS.length;
    tray.current!.play(recipe(pattern, box.current!.clientWidth, box.current!.clientHeight, SETS[turn.current]!, Math.random));
    setSaid(`Making ${pattern}.`);
  };

  const spot = (event: PointerEvent) => {
    const edge = box.current!.getBoundingClientRect();
    return { x: event.clientX - edge.left, y: event.clientY - edge.top };
  };

  /** Moves the drawn comb to the hand, square to the way it is going. */
  const showComb = ({ x, y, faceX, faceY }: Hand) => {
    if (comb.current) comb.current.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(faceY, faceX)}rad)`;
  };

  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setCursor(null);
    const at = spot(event);
    hand.current = { ...at, faceX: hand.current?.faceX ?? 1, faceY: hand.current?.faceY ?? 0 };
    if (tool === "drop") tray.current!.press(at.x, at.y, ink.colour);
    else tray.current!.begin();
  };

  const move = (event: PointerEvent) => {
    const at = spot(event);
    const pressed = event.currentTarget.hasPointerCapture(event.pointerId);
    const from = hand.current;
    if (!from) {
      hand.current = { ...at, faceX: 1, faceY: 0 };
      return;
    }
    const dx = at.x - from.x;
    const dy = at.y - from.y;
    const far = Math.hypot(dx, dy);
    // The comb swings round to follow the hand instead of jumping.
    const ease = Math.min(1, far / 60);
    const faceX = from.faceX + (dx / (far || 1) - from.faceX) * ease;
    const faceY = from.faceY + (dy / (far || 1) - from.faceY) * ease;
    if (pressed && tool !== "drop") tray.current!.stroke(tool, from.x, from.y, at.x, at.y, faceX, faceY);
    hand.current = { ...at, faceX, faceY };
    showComb(hand.current);
  };

  const up = () => tray.current!.end();

  const keys = (event: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    const { clientWidth: w, clientHeight: h } = box.current!;
    const from = cursor ?? { x: w / 2, y: h / 2 };
    if (way) {
      event.preventDefault();
      const far = event.shiftKey ? 26 : 34;
      const to = { x: Math.min(w, Math.max(0, from.x + way[0]! * far)), y: Math.min(h, Math.max(0, from.y + way[1]! * far)) };
      if (event.shiftKey) {
        if (!event.repeat) tray.current!.begin();
        tray.current!.stroke(tool === "comb" ? "comb" : "stylus", from.x, from.y, to.x, to.y, way[0]!, way[1]!);
      }
      setCursor(to);
    } else if (event.key === " ") {
      event.preventDefault();
      if (event.repeat) return;
      setCursor(from);
      tray.current!.press(from.x, from.y, ink.colour);
    }
  };

  const pull = () => {
    if (tray.current!.empty) return setSaid("The tray is empty. Drop some ink first.");
    const picture = tray.current!.picture(Math.min(3, 2600 / box.current!.clientWidth));
    picture.toBlob((file) => {
      if (!file) return setSaid("Your browser could not make the picture.");
      const hung = { id: Date.now(), url: URL.createObjectURL(file), wide: picture.width, tall: picture.height };
      setSheet(hung);
      setLine((all) => {
        for (const old of all.slice(3)) URL.revokeObjectURL(old.url);
        return [hung, ...all.slice(0, 3)];
      });
      tray.current?.clear();
    }, "image/png");
  };

  return (
    <div className="page">
      <aside>
        <header>
          <h1 translate="no">Nonpareil</h1>
          <p>This is a tray of wet ink. Drag through it.</p>
        </header>

        <fieldset className="tools">
          <legend>In your hand</legend>
          {TOOLS.map(({ id, name, how }) => (
            <label key={id}>
              <input type="radio" name="tool" checked={tool === id} onChange={() => setTool(id)} />
              <span>{name}</span>
              <small>{how}</small>
            </label>
          ))}
        </fieldset>

        <fieldset className="inks">
          <legend>Ink</legend>
          <div>
            {INKS.map((one) => (
              <label key={one.name} title={one.name} style={{ background: one.colour }}>
                <input
                  type="radio"
                  name="ink"
                  aria-label={one.name}
                  checked={ink === one}
                  onChange={() => {
                    setInk(one);
                    setTool("drop");
                  }}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="patterns" role="group" aria-labelledby="patterns">
          <h2 id="patterns">Watch a pattern being made</h2>
          {PATTERNS.map((pattern) => (
            <button key={pattern} type="button" onClick={() => play(pattern)}>
              {pattern}
            </button>
          ))}
        </div>

        <div className="finish">
          <button type="button" className="main" onClick={pull}>
            Lay the paper
          </button>
          <button type="button" onClick={() => setSaid(tray.current!.undo() ? "Undone." : "Nothing to undo.")}>
            Undo
          </button>
          <button type="button" onClick={() => tray.current!.clear()}>
            Empty the tray
          </button>
        </div>

        {line.length > 0 && (
          <ul className="line" aria-label="Your sheets">
            {line.map((hung, i) => (
              <li key={hung.id}>
                <button type="button" onClick={() => setSheet(hung)} aria-label={`Look at sheet ${line.length - i} again`}>
                  <img src={hung.url} alt="" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <About brand="Nonpareil" slug="nonpareil" thing="workshop">
          <p>
            Marblers float ink on thickened water, comb it and lay paper on top. The paper takes all the ink with it, so no two sheets
            are the same. Nonpareil is the pattern left by a fine comb, and the word means without equal.
          </p>
          <p>
            Every blob here is an outline of points. A drop pushes the others outwards and a comb drags them along, and neither changes
            the area of any blob, because ink on water cannot be squashed. The sums follow Aubrey Jaffer's work on the mathematics of
            marbling.
          </p>
        </About>
      </aside>

      <main ref={box} data-tool={tool}>
        <div
          className="reach"
          role="application"
          tabIndex={0}
          aria-label="Tray of ink"
          aria-describedby="keys"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={keys}
          onKeyUp={(event) => (event.key === " " || event.key === "Shift") && tray.current!.end()}
          onBlur={() => {
            setCursor(null);
            tray.current!.end();
          }}
        />
        {tool === "comb" && <div className="comb" ref={comb} aria-hidden="true" />}
        {cursor && <div className="cursor" style={{ left: cursor.x, top: cursor.y }} aria-hidden="true" />}
        <p id="keys" className="sr-only">
          Arrow keys move. Hold Shift with an arrow key to drag through the ink. Hold Space to drop ink.
        </p>
      </main>
      <p className="sr-only" role="status">
        {busy ? said : said && !said.startsWith("Making") ? said : ""}
      </p>
      {sheet && <Sheet key={sheet.id} sheet={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
