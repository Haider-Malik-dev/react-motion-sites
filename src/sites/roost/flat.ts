import type { Flock } from "./flock";
import { css, height as sunHeight, skyAt } from "./sky";
import { type Frame, type Painter, type Reed, toScreen, type View } from "./view";

/** The same scene drawn plainly, for browsers without WebGL. */
export function createFlat(canvas: HTMLCanvasElement, flock: Flock): Painter {
  const c = canvas.getContext("2d")!;
  let view: View | undefined;
  let reeds: Reed[] = [];
  return {
    size(next, planted) {
      view = next;
      reeds = planted;
      canvas.width = next.width;
      canvas.height = next.height;
    },
    moved() {},
    draw({ minutes, lag, falcon }: Frame) {
      if (!view) return;
      const { width, height, horizon, bank } = view;
      const line = height - horizon;
      const now = skyAt(minutes);
      const air = c.createLinearGradient(0, 0, 0, line);
      [now.high, now.upper, now.middle, now.low, now.edge].forEach((colour, i) => air.addColorStop([0, 0.36, 0.68, 0.9, 1][i]!, css(colour)));
      c.fillStyle = air;
      c.fillRect(0, 0, width, line);
      c.fillStyle = css(now.sun);
      c.beginPath();
      c.arc(width / 2 + Math.min(line * 0.62, width * 0.27), line - (sunHeight(minutes) / 30) * line, line * 0.045, 0, 7);
      c.fill();
      const water = c.createLinearGradient(0, line, 0, height - bank);
      water.addColorStop(0, css(now.low));
      water.addColorStop(1, css(now.high));
      c.fillStyle = water;
      c.fillRect(0, line, width, horizon);
      c.fillStyle = css(now.hills);
      c.fillRect(0, line - 6, width, 7);
      c.strokeStyle = css(now.bank);
      c.beginPath();
      for (const reed of reeds) {
        const [x, y] = toScreen(view, reed.x, 0, reed.z);
        const [tipX, tipY] = toScreen(view, reed.x + reed.lean * reed.tall * 0.5, reed.tall, reed.z);
        c.moveTo(x, y);
        c.lineTo(tipX, tipY);
      }
      c.stroke();
      c.strokeStyle = css(now.bird);
      c.lineWidth = 1.4;
      c.beginPath();
      const { p, v, asleep, count } = flock;
      for (let i = 0; i < count; i++) {
        const ahead = asleep[i]! > 0 ? 0 : lag;
        const [x, y, s] = toScreen(view, p[i * 3]! + v[i * 3]! * ahead, p[i * 3 + 1]! + v[i * 3 + 1]! * ahead, p[i * 3 + 2]!);
        const wing = s * 0.24;
        c.moveTo(x - wing, y - wing * 0.4);
        c.lineTo(x, y);
        c.lineTo(x + wing, y - wing * 0.4);
      }
      if (falcon && falcon.seen > 0) {
        const [x, y, s] = toScreen(view, falcon.x, falcon.y, 0);
        c.moveTo(x - s * 1.8, y - s * 0.5);
        c.lineTo(x, y);
        c.lineTo(x + s * 1.8, y - s * 0.5);
      }
      c.stroke();
      c.fillStyle = css(now.bank);
      c.fillRect(0, height - bank, width, bank);
    },
    destroy() {},
  };
}
