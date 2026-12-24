import { type CSSProperties, type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { less } from "../../shared/Jump";
import { bookFrom, SITES, type Site } from "./sites";

const BASE = import.meta.env.BASE_URL;

type BookProps = {
  site: Site;
  place: number;
  open: number;
  playing: boolean;
  onOpen: (place: number) => void;
  onPlaying: (playing: boolean) => void;
};

/** A spine with the name on it. Opening it slides the books after it along, and the recording plays in the gap. */
function Book({ site, place, open, playing, onOpen, onPlaying }: BookProps) {
  const isOpen = place === open;
  const film = useRef<HTMLVideoElement>(null);
  // Nothing is fetched for a book until someone looks like opening it.
  const [wanted, setWanted] = useState(isOpen);
  if (isOpen && !wanted) setWanted(true);

  useEffect(() => {
    if (!isOpen || !playing) return film.current!.pause();
    // Closing a book before its recording has begun also ends up here, and that is no reason to stop the next one.
    film.current!.play().catch((reason: DOMException) => reason.name === "NotAllowedError" && onPlaying(false));
  }, [isOpen, playing, onPlaying]);

  const href = `${BASE}${site.slug}/`;
  return (
    <article
      className={`book ${site.slug}${isOpen ? " open" : ""}`}
      style={
        { "--back": site.back, "--ink": site.ink, "--place": place, "--past": place > open ? 1 : 0 } as CSSProperties
      }
    >
      <h2>
        <button
          type="button"
          translate="no"
          aria-expanded={isOpen}
          aria-disabled={isOpen}
          aria-controls={`${site.slug}-inside`}
          onClick={() => onOpen(place)}
          onPointerEnter={() => setWanted(true)}
          onFocus={() => setWanted(true)}
        >
          <span>{site.name}</span>
        </button>
      </h2>
      <div className="inside" id={`${site.slug}-inside`} inert={!isOpen}>
        <a className="film" href={href} tabIndex={-1} aria-hidden="true">
          <video
            ref={film}
            src={wanted ? `${BASE}clips/${site.slug}.mp4` : undefined}
            poster={wanted ? `${BASE}clips/${site.slug}.webp` : undefined}
            preload={isOpen ? "auto" : "metadata"}
            muted
            loop
            playsInline
          />
        </a>
        <div className="words">
          <p>
            <strong>{site.what}.</strong> {site.move}
          </p>
          <div className="ways">
            <a className="go" href={href}>
              Open {site.name}
            </a>
            <button type="button" className="hold" onClick={() => onPlaying(!playing)}>
              {playing ? "Pause" : "Play"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function App() {
  const [open, setOpen] = useState(() => bookFrom(window.location.hash));
  const [playing, setPlaying] = useState(() => !less());
  const shelf = useRef<HTMLElement>(null);
  /** Where the spine was on the screen when it was pressed. */
  const pressed = useRef<number | null>(null);

  const spines = () => [...shelf.current!.querySelectorAll<HTMLButtonElement>("h2 button")];

  const pick = (place: number) => {
    if (place === open) return;
    pressed.current = spines()[place]!.getBoundingClientRect().top;
    setOpen(place);
    window.history.replaceState(null, "", `#${SITES[place]!.slug}`);
  };

  useLayoutEffect(() => {
    const book = shelf.current!.children[open]!;
    if (pressed.current !== null && getComputedStyle(book).position === "static") {
      // The books are stacked on a phone, and closing one above would pull the pressed one away from the finger.
      window.scrollBy(0, book.getBoundingClientRect().top - pressed.current);
      book.scrollIntoView({ block: "nearest", behavior: less() ? "auto" : "smooth" });
    }
    pressed.current = null;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", SITES[open]!.back);
  }, [open]);

  useEffect(() => {
    const follow = () => setOpen(bookFrom(window.location.hash));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const walk = (event: KeyboardEvent) => {
    const all = spines();
    const at = all.indexOf(event.target as HTMLButtonElement);
    const step = STEPS[event.key];
    if (at < 0 || !step) return;
    event.preventDefault();
    all[(at + step + all.length) % all.length]!.focus();
  };

  const { back, ink } = SITES[open]!;
  return (
    <div className="page" style={{ "--back": back, "--ink": ink } as CSSProperties}>
      <header>
        <h1>Eleven websites, each built around one movement</h1>
        <p>
          Design and code by <a href="https://haider-malik-dev.github.io/">Malik Haider</a>, in React, GSAP and
          Three.js. The names are invented, and everything in them is drawn in code. The{" "}
          <a href="https://github.com/Haider-Malik-dev/react-motion-sites">source is on GitHub</a>.
        </p>
      </header>
      <main ref={shelf} className="shelf" onKeyDown={walk}>
        {SITES.map((site, place) => (
          <Book
            key={site.slug}
            site={site}
            place={place}
            open={open}
            playing={playing}
            onOpen={pick}
            onPlaying={setPlaying}
          />
        ))}
      </main>
    </div>
  );
}
