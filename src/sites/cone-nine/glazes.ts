export type Glaze = {
  id: string;
  name: string;
  note: string;
  body: string;
  rim: string;
  pool: string;
};

export const GLAZES: Glaze[] = [
  {
    id: "celadon",
    name: "Celadon",
    note: "A very little iron, fired short of air. It gathers darker wherever a finger left a groove.",
    body: "#8fb09b",
    rim: "#c4d6c4",
    pool: "#5f8a76",
  },
  {
    id: "tenmoku",
    name: "Tenmoku",
    note: "A lot of iron. Nearly black where it lies thick, and rust where it thins over the rim.",
    body: "#2a1710",
    rim: "#a4531f",
    pool: "#0f0705",
  },
  {
    id: "shino",
    name: "Shino",
    note: "Mostly feldspar, put on thick. It crawls, it blushes, and it never comes out the same twice.",
    body: "#ece0d6",
    rim: "#d9814f",
    pool: "#f8f3ee",
  },
  {
    id: "chun",
    name: "Chun",
    note: "There is no blue in it. The colour comes from light scattering inside the glass, as it does in the sky.",
    body: "#7f9dcb",
    rim: "#b7a58e",
    pool: "#4f70ad",
  },
];
