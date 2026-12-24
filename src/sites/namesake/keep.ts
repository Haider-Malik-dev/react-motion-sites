import type { Palette } from "./flower";
import type { Stage } from "./stage";

export const FACE = '"Kalnia Variable", "Noto Naskh Arabic", Georgia, serif';
const WEIGHT = 500;

let ruler: CanvasRenderingContext2D | null = null;

/** Width of some text as a multiple of its size. */
export function widthInEms(text: string): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * 0.7;
  ruler.font = `${WEIGHT} 100px ${FACE}`;
  return Math.max(1.6, ruler.measureText(text).width / 100 + 0.12);
}

/** Puts the flowers and the names on one sheet and saves it as a file. */
export async function keepPicture(stage: Stage, palette: Palette, names: string): Promise<boolean> {
  const flowers = stage.picture(window.innerWidth < 700 ? 3 : 2);
  const sheet = document.createElement("canvas");
  sheet.width = flowers.width;
  sheet.height = flowers.height;
  const c = sheet.getContext("2d")!;
  c.fillStyle = palette.page;
  c.fillRect(0, 0, sheet.width, sheet.height);
  const size = Math.min(sheet.height * 0.16, (sheet.width * 0.9) / widthInEms(names));
  c.font = `${WEIGHT} ${size}px ${FACE}`;
  c.letterSpacing = "0.01px"; // Any spacing at all turns off joined letters, which lose the dot of an i.
  c.textAlign = "center";
  c.fillStyle = palette.ink;
  c.fillText(names, sheet.width / 2, sheet.height * 0.94);
  c.drawImage(flowers, 0, 0);
  const file = await new Promise<Blob | null>((done) => sheet.toBlob(done, "image/png"));
  if (!file) return false;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "namesake.png";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return true;
}
