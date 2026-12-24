import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { type PointerEvent, useRef } from "react";
import { REDUCED_MOTION, useMedia } from "../../shared/useMedia";
import { type Hung, hang, isStill, shove, STEP, step, stringPath } from "./strings";

gsap.registerPlugin(useGSAP);

const ROWS = ["LOOSE", "STRINGS"];
/** An I needs less room than the other letters. Given the same, it splits the word in two. */
const roomFor = (letter: string) => (letter === "I" ? 0.62 : 1);
const LETTERS = ROWS.flatMap((word, row) => {
  const rooms = [...word].map(roomFor);
  const total = rooms.reduce((sum, room) => sum + room, 0);
  let used = 0;
  return [...word].map((letter, column) => {
    const middle = (used + rooms[column]! / 2) / total;
    used += rooms[column]!;
    return { letter, row, column, middle };
  });
});
/** Uneven on purpose: nobody ties twelve knots at the same height. */
const DROPS = [0, 0.05, -0.03, 0.06, -0.01, 0.02, -0.04, 0.05, -0.02, 0.03, -0.05, 0.01];

/** How far from the middle to tie the string, as a share of the letter's size. */
const TIES: Record<string, number> = { L: -0.24, N: -0.16 };

/** The festival's name on twelve strings. Drag a letter, brush past it, or shake the lot. */
export function HangingTitle() {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useMedia(REDUCED_MOTION);
  const sim = useRef({
    hung: [] as Hung[],
    size: 0,
    wake: () => {},
    last: { x: 0, y: 0, time: 0 },
  });

  useGSAP(
    () => {
      const root = box.current;
      if (!root) return;
      const letters = gsap.utils.toArray<HTMLElement>(".letter", root);
      const strings = gsap.utils.toArray<SVGPathElement>(".string", root);
      const state = sim.current;
      let owed = 0;
      let running = false;

      function draw() {
        state.hung.forEach((h, i) => {
          letters[i]!.style.transform = `translate(${h.x}px, ${h.y}px) translate(-50%, -50%) rotate(${h.angle}deg)`;
          strings[i]!.setAttribute("d", stringPath(h, state.size * 0.33, (TIES[LETTERS[i]!.letter] ?? 0) * state.size));
        });
      }

      function tick(_time: number, delta: number) {
        owed = Math.min(owed + delta / 1000, 0.05);
        while (owed >= STEP) {
          state.hung.forEach(step);
          owed -= STEP;
        }
        draw();
        if (state.hung.every(isStill)) {
          gsap.ticker.remove(tick);
          running = false;
        }
      }

      state.wake = () => {
        if (running || reduced) return;
        running = true;
        gsap.ticker.add(tick);
      };

      function layout(drop: boolean) {
        const { width, height } = root!.getBoundingClientRect();
        const size = Math.min(width / 4.4, height * 0.36);
        state.size = size;
        root!.style.setProperty("--size", `${size}px`);
        state.hung = LETTERS.map(({ row, middle }, i) => {
          const margin = width * 0.03;
          const rest = height * (row === 0 ? 0.36 : 0.76) + DROPS[i]! * size;
          const h = hang(margin + (width - margin * 2) * middle, -20, rest + 20);
          if (drop) {
            h.y = h.py = -size;
            h.x += ((i * 37) % 11) * 5 - 25;
            h.px = h.x;
          }
          return h;
        });
        draw();
      }

      layout(!reduced);
      state.wake();
      let known = root.clientWidth;
      const watcher = new ResizeObserver(() => {
        // Phones change the height when the address bar hides. Only a new width means a new layout.
        if (root.clientWidth === known) return;
        known = root.clientWidth;
        layout(false);
        state.wake();
      });
      watcher.observe(root);
      return () => {
        watcher.disconnect();
        gsap.ticker.remove(tick);
        running = false;
      };
    },
    { scope: box, dependencies: [reduced], revertOnUpdate: true },
  );

  const local = (event: PointerEvent) => {
    const rect = box.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  function grab(event: PointerEvent<HTMLElement>, index: number) {
    const h = sim.current.hung[index];
    if (reduced || !h) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    h.held = local(event);
    sim.current.wake();
  }

  function move(event: PointerEvent) {
    if (reduced) return;
    const { hung, last, size, wake } = sim.current;
    const at = local(event);
    const held = hung.find((h) => h.held);
    if (held) {
      held.held = at;
    } else if (event.pointerType === "mouse") {
      const seconds = Math.max((event.timeStamp - last.time) / 1000, 1 / 240);
      const vx = gsap.utils.clamp(-900, 900, (at.x - last.x) / seconds);
      const vy = gsap.utils.clamp(-900, 900, (at.y - last.y) / seconds);
      for (const h of hung) {
        if (Math.hypot(h.x - at.x, h.y - at.y) < size * 0.42) shove(h, vx * 0.07, vy * 0.07);
      }
      wake();
    }
    sim.current.last = { ...at, time: event.timeStamp };
  }

  const release = () => {
    for (const h of sim.current.hung) h.held = null;
  };

  function shake() {
    sim.current.hung.forEach((h, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      shove(h, side * (190 + ((i * 53) % 7) * 34), -420 - ((i * 31) % 5) * 80);
    });
    sim.current.wake();
  }

  return (
    <div className="title">
      <h1 className="sr-only">Loose Strings</h1>
      <div className="hang" ref={box} aria-hidden="true" onPointerMove={move}>
        <svg>
          {LETTERS.map(({ row, column }) => (
            <path key={`${row}-${column}`} className="string" />
          ))}
        </svg>
        {LETTERS.map(({ letter, row, column }, i) => (
          <span
            key={`${row}-${column}`}
            className={`letter row-${row}`}
            onPointerDown={(event) => grab(event, i)}
            onPointerUp={release}
            onPointerCancel={release}
          >
            {letter}
          </span>
        ))}
      </div>
      {!reduced && (
        <button type="button" className="shake" onClick={shake}>
          Shake the strings
        </button>
      )}
    </div>
  );
}
