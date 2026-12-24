# react-motion-sites

Eleven websites in React, each designed around one idea for how it moves.

**See them live: https://haider-malik-dev.github.io/react-motion-sites/**

[![The gallery: eleven coloured spines with a site's name on each, and one of them open](public/previews/gallery.jpg)](https://haider-malik-dev.github.io/react-motion-sites/)

The names are invented, and every site says so. There are no photographs, stock illustrations or downloaded
3D models: the flowers, the birds, the ink, the gear, the lens, the tower, the lock, the chart, the pot, the puppet
and the rain are all drawn in code.

Three of them fill the screen and are there to be played with:

| | |
|---|---|
| [![An orange flower growing through the name Oscar](public/previews/namesake.jpg)](https://haider-malik-dev.github.io/react-motion-sites/namesake/) | **[Namesake](https://haider-malik-dev.github.io/react-motion-sites/namesake/)**, a flower for every name. Type a name and its flower opens in real-time 3D. The letters decide the petals, the shape and the colours, so the same name always grows the same flower. Up to twelve names make a bunch, which you can save as a picture or send as a link. |
| [![Thousands of birds spelling hello over a lake at sunset](public/previews/roost.jpg)](https://haider-malik-dev.github.io/react-motion-sites/roost/) | **[Roost](https://haider-malik-dev.github.io/react-motion-sites/roost/)**, ten thousand starlings at sunset. Each bird steers by the seven nearest to it, and the shapes come out of that. They scatter from your pointer, fly into the letters of any word you type, and go down into the reeds when the sun has set. The sound is made in the browser too. |
| [![The word Nonpareil in marbled ink, with a line dragged through it](public/previews/nonpareil.jpg)](https://haider-malik-dev.github.io/react-motion-sites/nonpareil/) | **[Nonpareil](https://haider-malik-dev.github.io/react-motion-sites/nonpareil/)**, a tray of marbling ink. Drop ink, drag a stylus or a comb through it, or watch one of four old patterns being made. Then lay the paper on it and keep the print. |

The other eight are for invented businesses:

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
| Namesake | [`flower.ts`](src/sites/namesake/flower.ts) | A flower from the letters of a name, and where every petal is as it opens |
| Roost | [`flock.ts`](src/sites/roost/flock.ts) | Where each of 10,000 birds flies next, thirty times a second, or twenty on a slow computer |
| Roost | [`sky.ts`](src/sites/roost/sky.ts) | The colours of the sky from an hour before sunset to an hour after |
| Nonpareil | [`ink.ts`](src/sites/nonpareil/ink.ts) | How drops, styluses and combs move ink without squeezing it, so every blob keeps its area |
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

Namesake and Roost are drawn with Three.js. Nonpareil keeps every blob of ink as an outline, which is what gets
printed, and a small WebGL shader shows the drag while your hand is moving. The outlines catch up when you let go.

Norrvik, Pellam, Swayne and Pinfold are drawn with Three.js as well, and every part is built from numbers when the page
loads. Each has one camera shot per section, and scrolling moves between them. In Norrvik the cup bends in a vertex
shader that does the same sum as `gear.ts`, and in Pellam a shader draws every light in the harbour as the exact disc
that lens would make of it. The 3D code loads after the text, draws nothing while nothing moves, and lowers its
resolution on a computer that cannot keep up.

The clips in the gallery are recordings of the sites themselves. Only the one you open is played.

## Accessibility

- With reduced motion switched on, nothing moves by itself. The 3D scenes, the ferry and the kiln step from one
  stop to the next, flowers and patterns appear finished, the flock and the letters hang still, the rain is a single
  frame, and the clips in the gallery wait for you to press Play.
- Everything works from the keyboard, the ink tray included: arrow keys move the stylus, Shift with an arrow drags it
  and Space lets a drop fall. Dragging a letter is a bonus, and there is a button that shakes them.
- Cone Nine switches between black and white text as the kiln heats up. A test checks every degree from 20
  to 1,280 for a contrast of at least 4.5 to 1.
- The rain, the motor, the lens, the tower, the flock and the clips each have a stop button.
- Without WebGL, the 3D sites show a flat drawing instead, made from the same numbers. Roost and Nonpareil still work.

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

They check things that would be easy to get wrong and hard to notice: that capitals and stray spaces never change a
name's flower, that each bird really has found its seven nearest neighbours, that ink keeps its area to within 2%
when a stylus or a comb is dragged through it, that the gear's teeth never cut into each
other at any ratio or motor angle, that the robot arm never puts its load through the floor, that six pieces of glass
bring light to a spot over ten times smaller than one can, that the ball cuts the sway of its tower by about
half in a storm, that a key with one wrong cut never opens the lock, that the ferry never touches a coastline, that
journey times quoted in the text match the timetable, that no puppet has a foot through the floor, that the price is always lower than the payout, and that a damaged link still opens a sensible page.

## Licences

The code is [MIT](LICENSE). [Three.js](https://github.com/mrdoob/three.js) is MIT too, and
[GSAP](https://gsap.com/standard-license) has its own free licence. The typefaces are Mona Sans, National
Park, Big Shoulders, Libre Franklin, Besley, Familjen Grotesk, Young Serif, Instrument Sans, Anybody, Gabarito,
Archivo, Kalnia, Hedvig Letters Serif, Grenze and Grenze Gotisch, all under the SIL Open Font License and served from
the site itself.
