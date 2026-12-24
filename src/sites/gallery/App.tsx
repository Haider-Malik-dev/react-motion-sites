import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { type ComponentType, type CSSProperties, type PointerEvent, useRef, useState } from "react";
import { REDUCED_MOTION } from "../../shared/useMedia";
import { Ferry, Gear, Harbour, inkColour, Kiln, kilnAt, kilnColour, Letters, Padlock, Towers, Umbrella } from "./vignettes";

gsap.registerPlugin(useGSAP);

type Site = {
  slug: string;
  name: string;
  what: string;
  move: string;
  Picture: ComponentType<{ t: number }>;
  start: number;
  colours: (t: number) => { back: string; ink: string };
};

const fixed = (back: string, ink: string) => () => ({ back, ink });

const SITES: Site[] = [
  {
    slug: "norrvik",
    name: "Norrvik",
    what: "Gears for robot joints",
    move: "Scrolling takes a gear apart in 3D, goes in close on its teeth and ends inside a robot arm.",
    Picture: Gear,
    start: 0.42,
    colours: fixed("#dfe4e6", "#10171d"),
  },
  {
    slug: "pinfold",
    name: "Pinfold",
    what: "Brass padlocks",
    move: "Scrolling takes the front off a padlock and slides the key in. Then you cut a key for a new one.",
    Picture: Padlock,
    start: 0.3,
    colours: fixed("#f3b6c4", "#4f0f1d"),
  },
  {
    slug: "swayne",
    name: "Swayne",
    what: "Tuned mass dampers",
    move: "Scrolling climbs a tower in a storm, up to the 400 tonne ball that steadies it. Then you tune the ball.",
    Picture: Towers,
    start: 0.14,
    colours: fixed("#cfe0d4", "#14211f"),
  },
  {
    slug: "pellam",
    name: "Pellam",
    what: "A camera lens",
    move: "Scrolling follows light through six pieces of glass. Then you focus on a harbour at night and keep the picture.",
    Picture: Harbour,
    start: 0.11,
    colours: fixed("#160d22", "#ffffff"),
  },
  {
    slug: "skerry-line",
    name: "Skerry Line",
    what: "An island ferry",
    move: "Scrolling sails the boat along a nautical chart, and each port is a stop.",
    Picture: Ferry,
    start: 0.42,
    colours: fixed("#fbfcf8", "#17303b"),
  },
  {
    slug: "cone-nine",
    name: "Cone Nine",
    what: "A pottery studio",
    move: "Scrolling fires a pot. The page takes its colours from the heat of the kiln.",
    Picture: Kiln,
    start: 0.8,
    colours: (t) => ({ back: kilnColour(kilnAt(t)), ink: inkColour(kilnAt(t)) }),
  },
  {
    slug: "loose-strings",
    name: "Loose Strings",
    what: "A puppet festival",
    move: "The title hangs on twelve strings you can pull, and a puppet acts out the programme.",
    Picture: Letters,
    start: 0.2,
    colours: fixed("#0b3b36", "#ffffff"),
  },
  {
    slug: "dry-bunting",
    name: "Dry Bunting",
    what: "Weather cover for events",
    move: "The umbrella is as wide as the cover you choose, and the rain lands on it.",
    Picture: Umbrella,
    start: 0.55,
    colours: fixed("#b9c9d3", "#1c2b4a"),
  },
];

/** Move the pointer across a panel to scrub its animation, or tab to it to play it through. */
function Panel({ site }: { site: Site }) {
  const [t, setT] = useState(site.start);
  const link = useRef<HTMLAnchorElement>(null);
  const state = useRef({ t: site.start });
  const { contextSafe } = useGSAP({ scope: link });

  const glide = contextSafe((to: number, duration: number) => {
    if (window.matchMedia(REDUCED_MOTION).matches) return;
    gsap.to(state.current, {
      t: to,
      duration,
      ease: "power2.out",
      overwrite: true,
      onUpdate: () => setT(state.current.t),
    });
  });

  const scrub = (event: PointerEvent<HTMLAnchorElement>) => {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    glide(gsap.utils.clamp(0, 1, (event.clientX - rect.left) / rect.width), 0.5);
  };

  const { back, ink } = site.colours(t);
  return (
    <a
      ref={link}
      className={`panel ${site.slug}`}
      href={`${import.meta.env.BASE_URL}${site.slug}/`}
      style={{ "--back": back, "--ink": ink } as CSSProperties}
      onPointerMove={scrub}
      onPointerLeave={() => glide(site.start, 0.9)}
      onFocus={(event) => {
        if (!event.currentTarget.matches(":focus-visible")) return;
        state.current.t = 0;
        glide(1, 2.4);
      }}
      onBlur={() => glide(site.start, 0.9)}
    >
      <span className="picture" aria-hidden="true">
        <site.Picture t={t} />
      </span>
      <span className="words">
        <strong translate="no">{site.name}</strong>
        <span>{site.what}</span>
        <span>{site.move}</span>
      </span>
    </a>
  );
}

export function App() {
  return (
    <>
      <header>
        <h1>Eight websites, each built around one movement</h1>
        <p>
          Design and code by <a href="https://haider-malik-dev.github.io/">Malik Haider</a>, in React,
          GSAP and Three.js. The businesses are invented. The gear, the lock, the tower, the harbour and the
          rain are all drawn in code.
        </p>
      </header>
      <main>
        {SITES.map((site) => (
          <Panel key={site.slug} site={site} />
        ))}
      </main>
      <footer>
        <p>
          The <a href="https://github.com/Haider-Malik-dev/react-motion-sites">source is on GitHub</a>. All
          eight sites work from the keyboard and hold still if your device asks for less motion.
        </p>
      </footer>
    </>
  );
}
