import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import { About } from "../../shared/About";
import { less } from "../../shared/Jump";
import type { Mode } from "./flock";
import { clock, css, EARLIEST, LATEST, skyAt } from "./sky";
import type { World } from "./world";
import { FACE, LONGEST } from "./words";

const START = -16;

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bank = useRef<HTMLDivElement>(null);
  const world = useRef<World>(null);
  const hello = useRef(0);
  const [still] = useState(less);
  const [minutes, setMinutes] = useState(START);
  const [mode, setMode] = useState<Mode>("fly");
  const [word, setWord] = useState("");
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(false);
  const [said, setSaid] = useState("");

  useEffect(() => {
    const el = canvas.current!;
    const ground = bank.current!;
    let gone = false;
    let made: World | undefined;
    const resize = () => made?.size(window.innerWidth, window.innerHeight, ground.offsetHeight);
    const watch = new ResizeObserver(resize);
    void Promise.all([import("./world"), document.fonts.load(`800 40px ${FACE}`, "Roost")]).then(([{ createWorld }]) => {
      if (gone) return;
      made = createWorld({ canvas: el, still: less(), minutes: START, onMinutes: setMinutes, onMode: setMode });
      world.current = made;
      resize();
      watch.observe(ground);
      watch.observe(document.documentElement);
      // The birds write the title themselves, unless the visitor got there first.
      if (!less()) hello.current = window.setTimeout(() => !touched && made?.write("Roost"), 2600);
    });
    // A press on any button counts, even if the scene is still loading.
    let touched = false;
    const cancel = () => {
      touched = true;
      window.clearTimeout(hello.current);
    };
    ground.addEventListener("pointerdown", cancel);
    ground.addEventListener("keydown", cancel);
    return () => {
      gone = true;
      cancel();
      ground.removeEventListener("pointerdown", cancel);
      ground.removeEventListener("keydown", cancel);
      watch.disconnect();
      world.current = null;
      made?.destroy();
    };
  }, []);

  const write = (event: FormEvent) => {
    event.preventDefault();
    window.clearTimeout(hello.current);
    if (paused) toggle();
    if (world.current?.write(word)) setSaid(`The birds are writing ${word.trim()}.`);
    else setSaid("Type a word first.");
  };

  function toggle() {
    world.current?.pause(!paused);
    setPaused(!paused);
  }

  const asleep = mode === "roost";
  const sky = skyAt(minutes);
  const air = `linear-gradient(${css(sky.high)}, ${css(sky.upper)} 30%, ${css(sky.middle)} 58%, ${css(sky.low)} 76%, ${css(sky.edge)} 84%)`;

  return (
    <div className="page" style={{ "--bank": css(sky.bank), "--air": air, "--glow": css(sky.sun) } as CSSProperties}>
      <canvas
        ref={canvas}
        aria-hidden="true"
        onPointerMove={(event) => world.current?.chase(event.clientX, event.clientY)}
        onPointerDown={(event) => world.current?.chase(event.clientX, event.clientY)}
        onPointerLeave={() => world.current?.leave()}
      />

      <header>
        <h1>
          <span translate="no">Roost</span>
          <span>{still ? "Ten thousand starlings over a lake. Give them a word to write." : "Ten thousand starlings at dusk. You are the falcon."}</span>
        </h1>
        <About brand="Roost" slug="roost" thing="place">
          <p>
            Before they sleep, starlings gather and fly together until it is nearly dark. No bird is in charge. Each of the ten thousand
            here watches the seven birds nearest to it: it turns when they turn, keeps close and tries not to bump into them. The shapes
            come from that.
          </p>
          <p>
            Seven comes from a study of real flocks over Rome (Ballerini and others, 2008). The sound is made by the page as the birds
            move. Nothing is recorded.
          </p>
        </About>
      </header>

      <div className="bank" ref={bank}>
        <form onSubmit={write}>
          <label htmlFor="word" className="sr-only">
            A word for the birds to write
          </label>
          <input
            id="word"
            value={word}
            maxLength={LONGEST}
            placeholder="A word for the sky"
            autoComplete="off"
            enterKeyHint="go"
            onChange={(event) => setWord(event.target.value)}
          />
          <button>Write it</button>
        </form>

        <div className="sun">
          <label htmlFor="sun">{clock(minutes)}</label>
          <input
            id="sun"
            type="range"
            min={EARLIEST}
            max={LATEST}
            step={1}
            value={Math.round(minutes)}
            aria-valuetext={clock(minutes)}
            onChange={(event) => {
              const to = Number(event.target.value);
              setMinutes(to);
              world.current?.setSun(to);
            }}
          />
        </div>

        <div className="more">
          <button type="button" onClick={() => (asleep ? world.current?.wake() : world.current?.roost())}>
            {asleep ? "Wake them" : "Send them to bed"}
          </button>
          {!still && (
            <>
              <button type="button" onClick={() => world.current?.strike()} disabled={paused || asleep}>
                Send the falcon
              </button>
              <button
                type="button"
                aria-pressed={sound}
                onClick={() => {
                  world.current?.sound(!sound);
                  setSound(!sound);
                }}
              >
                {sound ? "Sound off" : "Sound on"}
              </button>
              <button type="button" onClick={toggle}>
                {paused ? "Play" : "Pause"}
              </button>
            </>
          )}
        </div>
        <p className="sr-only" role="status">
          {said}
        </p>
      </div>
    </div>
  );
}
