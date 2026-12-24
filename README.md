# react-motion-sites

Four websites in React, each designed around one idea for how it moves.

**See them live: https://haider-malik-dev.github.io/react-motion-sites/**

The businesses are invented, and every page says so in its footer. There are no photographs or stock
illustrations: the chart, the pot, the puppet and the rain are all drawn in code.

| | |
|---|---|
| [![A nautical chart with a ferry at the island of Ansey](public/previews/skerry-line.jpg)](https://haider-malik-dev.github.io/react-motion-sites/skerry-line/) | **[Skerry Line](https://haider-malik-dev.github.io/react-motion-sites/skerry-line/)**, an island ferry. Scrolling sails the boat along a nautical chart and stops at each port. The timetable under it finds your next boat. |
| [![A glowing pot in a kiln at 1,000 degrees](public/previews/cone-nine.jpg)](https://haider-malik-dev.github.io/react-motion-sites/cone-nine/) | **[Cone Nine](https://haider-malik-dev.github.io/react-motion-sites/cone-nine/)**, a pottery studio. Scrolling fires a pot from 20 to 1,280 °C, and the whole page takes its colours from the kiln. Then you pick a glaze. |
| [![The words Loose Strings hanging on strings](public/previews/loose-strings.jpg)](https://haider-malik-dev.github.io/react-motion-sites/loose-strings/) | **[Loose Strings](https://haider-malik-dev.github.io/react-motion-sites/loose-strings/)**, a puppet festival. The title hangs on twelve strings you can pull. Choose a show and a marionette acts it out. |
| [![A crowd in the rain under a yellow and white umbrella](public/previews/dry-bunting.jpg)](https://haider-malik-dev.github.io/react-motion-sites/dry-bunting/) | **[Dry Bunting](https://haider-malik-dev.github.io/react-motion-sites/dry-bunting/)**, weather cover for events. The umbrella is as wide as the cover you choose, and the rain lands on whoever is left outside it. |

## How the motion works

Each site keeps its movement in a small file of plain functions with no React in it, so it can be tested
without a browser.

| Site | File | What it works out |
|---|---|---|
| Skerry Line | [`route.ts`](src/sites/skerry-line/route.ts) | Where the boat is and which way it points, at a steady speed along each leg |
| Cone Nine | [`heat.ts`](src/sites/cone-nine/heat.ts) | Colours for any temperature, how far each cone has bent, and how much the pot has shrunk |
| Loose Strings | [`strings.ts`](src/sites/loose-strings/strings.ts) | A weight on a string that pulls when tight and sags when slack |
| Loose Strings | [`pose.ts`](src/sites/loose-strings/pose.ts) | Joint positions for the puppet, from a list of angles |
| Dry Bunting | [`umbrella.ts`](src/sites/dry-bunting/umbrella.ts) | The canopy, who is under it, and where the rain hits |

GSAP runs the timelines and ScrollTrigger ties two of them to the scroll position. Changing values go
straight to the SVG through refs, so React does not re-render while you scroll.

## Accessibility

- With reduced motion switched on, nothing moves by itself. The ferry and the kiln step from one stop to
  the next, the letters hang still and the rain is a single frame.
- Everything works from the keyboard. Dragging a letter is a bonus, and there is a button that shakes them.
- Cone Nine switches between black and white text as the kiln heats up. A test checks every degree from 20
  to 1,280 for a contrast of at least 4.5 to 1.
- The rain has a stop button.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev      # then open http://localhost:5173/react-motion-sites/
npm test
npm run build
```

Every push to `main` runs the tests, builds the sites and publishes them to GitHub Pages.

## What the tests cover

They check things that would be easy to get wrong and hard to notice: that the ferry never touches a
coastline, that journey times quoted in the text match the timetable, that no puppet has a foot through the
floor, that the price is always lower than the payout, and that a damaged link still opens a sensible page.

## Licences

The code is [MIT](LICENSE). [GSAP](https://gsap.com/standard-license) has its own free licence. The
typefaces are Familjen Grotesk, Young Serif, Instrument Sans, Anybody, Gabarito and Archivo, all under the
SIL Open Font License and served from the site itself.
