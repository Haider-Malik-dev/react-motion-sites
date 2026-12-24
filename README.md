# react-motion-sites

Eight websites in React, each designed around one idea for how it moves.

**See them live: https://haider-malik-dev.github.io/react-motion-sites/**

The businesses are invented, and every page says so in its footer. There are no photographs, stock
illustrations or downloaded 3D models: the gear, the lens, the tower, the lock, the chart, the pot, the puppet and
the rain are all drawn in code.

| | |
|---|---|
| [![A steel gear in 3D beside the words The gear that works by bending](public/previews/norrvik.jpg)](https://haider-malik-dev.github.io/react-motion-sites/norrvik/) | **[Norrvik](https://haider-malik-dev.github.io/react-motion-sites/norrvik/)**, gears for robot joints. Scrolling takes a strain wave gear apart in real-time 3D, goes in close on its teeth and ends inside the shoulder of a working robot arm. Then you size a joint, and the arm changes to match. |
| [![A camera lens in 3D beside the words Six pieces of glass, one sharp point](public/previews/pellam.jpg)](https://haider-malik-dev.github.io/react-motion-sites/pellam/) | **[Pellam](https://haider-malik-dev.github.io/react-motion-sites/pellam/)**, a camera lens. Scrolling opens the lens, sends light through its six pieces of glass and closes the iris. Then you focus on a harbour at night, choose an aperture and keep the picture. |
| [![A golden ball on cables with pistons round it, inside the top of a tower](public/previews/swayne.jpg)](https://haider-malik-dev.github.io/react-motion-sites/swayne/) | **[Swayne](https://haider-malik-dev.github.io/react-motion-sites/swayne/)**, tuned mass dampers. Scrolling brings in a storm and climbs a swaying tower to the 400 tonne ball that steadies it. Then you tune the ball, and the same tower without one sways beside it. |
| [![A padlock cut open, with a key lifting six coloured pins](public/previews/pinfold.jpg)](https://haider-malik-dev.github.io/react-motion-sites/pinfold/) | **[Pinfold](https://haider-malik-dev.github.io/react-motion-sites/pinfold/)**, brass padlocks. Scrolling takes the front off a padlock, slides the key in and turns it. Then you cut a key for a new lock, one of 97,127 it could need. |
| [![A nautical chart with a ferry at the island of Ansey](public/previews/skerry-line.jpg)](https://haider-malik-dev.github.io/react-motion-sites/skerry-line/) | **[Skerry Line](https://haider-malik-dev.github.io/react-motion-sites/skerry-line/)**, an island ferry. Scrolling sails the boat along a nautical chart and stops at each port. The timetable under it finds your next boat. |
| [![A glowing pot in a kiln at 1,000 degrees](public/previews/cone-nine.jpg)](https://haider-malik-dev.github.io/react-motion-sites/cone-nine/) | **[Cone Nine](https://haider-malik-dev.github.io/react-motion-sites/cone-nine/)**, a pottery studio. Scrolling fires a pot from 20 to 1,280 °C, and the whole page takes its colours from the kiln. Then you pick a glaze. |
| [![The words Loose Strings hanging on strings](public/previews/loose-strings.jpg)](https://haider-malik-dev.github.io/react-motion-sites/loose-strings/) | **[Loose Strings](https://haider-malik-dev.github.io/react-motion-sites/loose-strings/)**, a puppet festival. The title hangs on twelve strings you can pull. Choose a show and a marionette acts it out. |
| [![A crowd in the rain under a yellow and white umbrella](public/previews/dry-bunting.jpg)](https://haider-malik-dev.github.io/react-motion-sites/dry-bunting/) | **[Dry Bunting](https://haider-malik-dev.github.io/react-motion-sites/dry-bunting/)**, weather cover for events. The umbrella is as wide as the cover you choose, and the rain lands on whoever is left outside it. |

## How the motion works

Each site keeps its movement in a small file of plain functions with no React in it, so it can be tested
without a browser.

| Site | File | What it works out |
|---|---|---|
| Norrvik | [`gear.ts`](src/sites/norrvik/gear.ts) | The shape of every tooth, and where the cup is at any motor angle as it bends |
| Norrvik | [`arm.ts`](src/sites/norrvik/arm.ts) | Joint angles that carry the load from one spot to the other |
| Norrvik | [`story.ts`](src/sites/norrvik/story.ts) | One camera shot per section, and the moves between them |
| Pellam | [`optics.ts`](src/sites/pellam/optics.ts) | The path of any ray through every glass surface, by Snell's law |
| Pellam | [`iris.ts`](src/sites/pellam/iris.ts) | How far nine blades turn for each f-number, and the shape of the hole they leave |
| Pellam | [`exposure.ts`](src/sites/pellam/exposure.ts) | How wide a disc each light makes on the sensor, and which distances look sharp |
| Swayne | [`tower.ts`](src/sites/swayne/tower.ts) | How far the tower and its ball swing in any wind, on cables of any length |
| Swayne | [`flow.ts`](src/sites/swayne/flow.ts) | The eddies that peel off the tower, first on one side and then on the other |
| Pinfold | [`lock.ts`](src/sites/pinfold/lock.ts) | How high a key lifts each pin on its way in, and a number for every key there can be |
| Skerry Line | [`route.ts`](src/sites/skerry-line/route.ts) | Where the boat is and which way it points, at a steady speed along each leg |
| Cone Nine | [`heat.ts`](src/sites/cone-nine/heat.ts) | Colours for any temperature, how far each cone has bent, and how much the pot has shrunk |
| Loose Strings | [`strings.ts`](src/sites/loose-strings/strings.ts) | A weight on a string that pulls when tight and sags when slack |
| Loose Strings | [`pose.ts`](src/sites/loose-strings/pose.ts) | Joint positions for the puppet, from a list of angles |
| Dry Bunting | [`umbrella.ts`](src/sites/dry-bunting/umbrella.ts) | The canopy, who is under it, and where the rain hits |

GSAP runs the timelines and ScrollTrigger ties six of the sites to the scroll position. Changing values go
straight to the SVG or the 3D scene through refs, so React does not re-render on every frame.

Norrvik, Pellam, Swayne and Pinfold are drawn with Three.js, and every part is built from numbers when the page
loads. Each has one camera shot per section, and scrolling moves between them. In Norrvik the cup bends in a vertex
shader that does the same sum as `gear.ts`, and in Pellam a shader draws every light in the harbour as the exact disc
that lens would make of it. The 3D code loads after the text, draws nothing while nothing moves, and lowers its
resolution on a computer that cannot keep up.

## Accessibility

- With reduced motion switched on, nothing moves by itself. The 3D scenes, the ferry and the kiln step from one
  stop to the next, the letters hang still and the rain is a single frame.
- Everything works from the keyboard. Dragging a letter is a bonus, and there is a button that shakes them.
- Cone Nine switches between black and white text as the kiln heats up. A test checks every degree from 20
  to 1,280 for a contrast of at least 4.5 to 1.
- The rain, the motor, the lens and the tower each have a stop button.
- Without WebGL, the four 3D sites show a flat drawing instead, made from the same numbers.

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

They check things that would be easy to get wrong and hard to notice: that the gear's teeth never cut into each
other at any ratio or motor angle, that the robot arm never puts its load through the floor, that six pieces of glass
bring light to a spot over ten times smaller than one can, that the ball cuts the sway of its tower by about
half in a storm, that a key with one wrong cut never opens the lock, that the ferry never touches a coastline, that journey times quoted in the text match the timetable, that no puppet has a foot through the
floor, that the price is always lower than the payout, and that a damaged link still opens a sensible page.

## Licences

The code is [MIT](LICENSE). [Three.js](https://github.com/mrdoob/three.js) is MIT too, and
[GSAP](https://gsap.com/standard-license) has its own free licence. The typefaces are Mona Sans, National
Park, Big Shoulders, Libre Franklin, Besley, Familjen Grotesk, Young Serif, Instrument Sans, Anybody, Gabarito and
Archivo, all under the SIL Open Font License and
served from the site itself.
