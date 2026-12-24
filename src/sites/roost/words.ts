import { fill } from "./flock";
import type { View } from "./view";

export const FACE = '"Gabarito Variable", "Noto Sans Arabic", Arial, sans-serif';
export const LONGEST = 24;

/** Cuts a message into at most three lines of similar length. */
export function lines(message: string, narrow: boolean): string[] {
  const words = message.trim().split(/\s+/).filter(Boolean);
  const room = narrow ? 8 : 13;
  const out: string[] = [];
  for (const word of words) {
    const last = out.at(-1);
    if (last !== undefined && (last.length + 1 + word.length <= room || out.length === 3)) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out;
}

/** Turns a message into a place in the sky for every bird. Returns nothing if there is nothing to write. */
export function placesFor(message: string, view: View, count: number): Float32Array | null {
  const rows = lines(message, view.wide < 70);
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!rows.length || !c) return null;
  const font = `800 100px ${FACE}`;
  c.font = font;
  const longest = Math.max(...rows.map((row) => c.measureText(row).width));
  const width = Math.ceil(longest + 24);
  const height = rows.length * 92 + 44;
  c.canvas.width = width;
  c.canvas.height = height;
  c.font = font;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  rows.forEach((row, i) => c.fillText(row, width / 2, 84 + i * 92));
  const pixels = c.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  let any = false;
  for (let i = 0; i < mask.length; i++) {
    if (pixels[i * 4 + 3]! > 110) {
      mask[i] = 1;
      any = true;
    }
  }
  if (!any) return null;
  // As large as the sky allows, with room above the water.
  const metre = Math.min((view.wide * 0.88) / width, (view.tall * 0.6) / height, 0.2);
  const middle = Math.max(view.tall * 0.52, 5 + (height * metre) / 2);
  const spots = fill(mask, width, height, count);
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    out[i * 3] = (spots[i * 2]! - 0.5) * width * metre;
    out[i * 3 + 1] = middle + (spots[i * 2 + 1]! - 0.5) * height * metre;
    out[i * 3 + 2] = (Math.random() - 0.5) * 2;
  }
  return out;
}
