/** One umbrella, one crowd. The umbrella is exactly as wide as the share of the day that is covered. */

export type Scene = {
  width: number;
  height: number;
  /** Height at the top to keep free, because the headline is there. */
  clear?: number;
};

export type Canopy = {
  cx: number;
  /** Half the width. */
  half: number;
  /** The height of the rim, measured from the top of the scene. */
  rim: number;
  /** How far the dome rises above the rim. */
  rise: number;
};

const PANELS = 8;

const crowdHalf = (scene: Scene) => Math.min(scene.width * 0.46, 620);

export function canopy(scene: Scene, share: number): Canopy {
  const half = (crowdHalf(scene) + 14) * share;
  const rim = scene.height - Math.min(scene.height * 0.32, 138);
  return {
    cx: scene.width / 2,
    half,
    rim,
    rise: Math.max(36, Math.min(40 + half * 0.36, rim - (scene.clear ?? 0) - 36)),
  };
}

/** The top surface of the canopy above `x`, or null where there is only sky. */
export function roofAt(c: Canopy, x: number): number | null {
  const across = (x - c.cx) / c.half;
  if (Math.abs(across) >= 1) return null;
  return c.rim - c.rise * Math.sqrt(1 - across * across);
}

/** The ribs meet at the top and spread to the rim, which hangs in scallops between them. */
export function panels(c: Canopy): string[] {
  const top = c.rim - c.rise;
  const rib = (i: number) => c.cx + c.half * -Math.cos((i / PANELS) * Math.PI);
  return Array.from({ length: PANELS }, (_, i) => {
    const [x0, x1] = [rib(i), rib(i + 1)];
    const side = (x: number) => {
      const across = (x - c.cx) / c.half;
      return `${(c.half * Math.abs(across)).toFixed(1)} ${c.rise.toFixed(1)} 0 0`;
    };
    const lift = Math.min((x1 - x0) * 0.28, 16);
    return [
      `M${c.cx.toFixed(1)} ${top.toFixed(1)}`,
      `A${side(x0)} ${x0 < c.cx ? 0 : 1} ${x0.toFixed(1)} ${c.rim.toFixed(1)}`,
      `Q${((x0 + x1) / 2).toFixed(1)} ${(c.rim - lift).toFixed(1)} ${x1.toFixed(1)} ${c.rim.toFixed(1)}`,
      `A${side(x1)} ${x1 < c.cx ? 1 : 0} ${c.cx.toFixed(1)} ${top.toFixed(1)}Z`,
    ].join("");
  });
}

export type Person = { x: number; height: number; colour: string; hat: boolean };

const CLOTHES = ["#e5383b", "#1c2b4a", "#ffffff", "#f08a24", "#6b3fa0", "#0f7c8a"];

/** The crowd stands evenly across the whole event, so half an umbrella keeps half of it dry. */
export function crowd(scene: Scene): Person[] {
  const half = crowdHalf(scene);
  const count = Math.max(10, Math.round((half * 2) / 44));
  return Array.from({ length: count }, (_, i) => ({
    x: scene.width / 2 - half + ((i + 0.5) / count) * half * 2 + (((i * 17) % 7) - 3) * 1.6,
    height: 54 + ((i * 29) % 5) * 6 - (i % 4 === 1 ? 18 : 0),
    colour: CLOTHES[(i * 5) % CLOTHES.length]!,
    hat: i % 5 === 2,
  }));
}

export const isDry = (c: Canopy, x: number) => Math.abs(x - c.cx) < c.half;
