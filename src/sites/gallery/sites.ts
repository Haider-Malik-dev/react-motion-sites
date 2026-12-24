export type Site = {
  slug: string;
  name: string;
  what: string;
  move: string;
  back: string;
  ink: string;
};

/** In shelf order. No two neighbours share a colour. */
export const SITES: Site[] = [
  {
    slug: "namesake",
    name: "Namesake",
    what: "A flower for every name",
    move: "Type a name and its flower opens in 3D. The letters decide the petals, so the same name always grows the same flower.",
    back: "#ffce2e",
    ink: "#4a1206",
  },
  {
    slug: "nonpareil",
    name: "Nonpareil",
    what: "A tray of marbling ink",
    move: "Drop ink, drag through it and comb it into patterns. Then lay the paper on it and keep the print.",
    back: "#46121b",
    ink: "#fbf4e4",
  },
  {
    slug: "roost",
    name: "Roost",
    what: "Ten thousand starlings at sunset",
    move: "They scatter from your pointer. Type a word and they fly into its letters. Each bird follows the seven nearest to it.",
    back: "#f2a27c",
    ink: "#1c2748",
  },
  {
    slug: "norrvik",
    name: "Norrvik",
    what: "Gears for robot joints",
    move: "Scrolling takes a gear apart in 3D, goes in close on its teeth and ends inside a robot arm.",
    back: "#1d3bc1",
    ink: "#ffffff",
  },
  {
    slug: "pinfold",
    name: "Pinfold",
    what: "Brass padlocks",
    move: "Scrolling takes the front off a padlock and slides the key in. Then you cut a key for a new one.",
    back: "#f3b6c4",
    ink: "#4f0f1d",
  },
  {
    slug: "swayne",
    name: "Swayne",
    what: "Tuned mass dampers",
    move: "Scrolling climbs a tower in a storm, up to the 400 tonne ball that steadies it. Then you tune the ball.",
    back: "#cfe0d4",
    ink: "#14211f",
  },
  {
    slug: "pellam",
    name: "Pellam",
    what: "A camera lens",
    move: "Scrolling follows light through six pieces of glass. Then you focus on a harbour at night and keep the picture.",
    back: "#160d22",
    ink: "#ffffff",
  },
  {
    slug: "cone-nine",
    name: "Cone Nine",
    what: "A pottery studio",
    move: "Scrolling fires a pot. The page takes its colours from the heat of the kiln.",
    back: "#e8701c",
    ink: "#1c0a02",
  },
  {
    slug: "loose-strings",
    name: "Loose Strings",
    what: "A puppet festival",
    move: "The title hangs on twelve strings you can pull, and a puppet acts out the programme.",
    back: "#0b3b36",
    ink: "#f7a8c0",
  },
  {
    slug: "skerry-line",
    name: "Skerry Line",
    what: "An island ferry",
    move: "Scrolling sails the boat along a nautical chart, and each port is a stop.",
    back: "#a7d4e8",
    ink: "#17303b",
  },
  {
    slug: "dry-bunting",
    name: "Dry Bunting",
    what: "Weather cover for events",
    move: "The umbrella is as wide as the cover you choose, and the rain lands on whoever is left outside it.",
    back: "#2a744b",
    ink: "#ffffff",
  },
];

/** The book a link such as /#roost asks for, or the first one. */
export const bookFrom = (hash: string) => Math.max(0, SITES.findIndex((site) => `#${site.slug}` === hash));
