import gsap from "gsap";
import { type RefObject, useEffect, useRef } from "react";
import { clamp01, smooth } from "../../shared/story";
import { type Now, useStory } from "../../shared/useStory";
import { FlatTower } from "./FlatTower";
import type { Stage } from "./stage";
import { SECTIONS, type Shot, shotAt } from "./story";
import { advance, ballRadius, DEFAULTS, PERIOD, result, type Setting, settled, type State, without } from "./tower";

/** Which parts of the header and controls the storm has reached. */
export type Place = { mark: boolean; menu: boolean; button: boolean; idle: boolean };

export type Trace = { tower: SVGPathElement | null; ball: SVGPathElement | null };

type Props = {
  setting: Setting;
  running: boolean;
  trace: RefObject<Trace>;
  onPlace: (place: Place) => void;
};

/** The moving picture runs this many times faster than life. */
export const PACE = 2;
const CALM = "#cfe0d4";
const DARK = "#1f403b";
/** How wide the edge of the storm is, as a share of the window. */
const SOFT = 0.4;
/** The eddies in the picture, in scene units and seconds. */
const EDDIES = { period: PERIOD / PACE, speed: 4.2 };

/** The trace under "It always swings a little late": this many points, this many seconds apart. */
const SAMPLES = 110;
const GAP = PERIOD / 44;
export const TRACE = { width: 440, height: 110 };

type Live = {
  sim: State;
  /** What the picture still has to catch up on after a jump in the sums. */
  lag: { x: number; y: number; bare: number };
  key: string;
  clock: number;
  speed: number;
  size: number;
  cable: number;
  history: { x: number; y: number }[];
  since: number;
  place: string;
};

function begin(): Live {
  const sim = settled(DEFAULTS, -GAP * SAMPLES, 1);
  const history: Live["history"] = [];
  for (let i = 0; i < SAMPLES; i++) {
    advance(sim, DEFAULTS, GAP, 1);
    history.push({ x: sim.x, y: sim.y });
  }
  return {
    sim, history, since: 0, lag: { x: 0, y: 0, bare: 0 }, key: "", clock: 0, speed: 1, place: "",
    size: ballRadius(DEFAULTS.tonnes), cable: DEFAULTS.cable,
  };
}

export function Scene({ setting, running, trace, onPlace }: Props) {
  const live = useRef<Live>(null);
  live.current ??= begin();
  const shade = useRef<HTMLDivElement>(null);
  const ballPin = useRef<HTMLSpanElement>(null);
  const withPin = useRef<HTMLSpanElement>(null);
  const withoutPin = useRef<HTMLSpanElement>(null);

  /** The sky darkens from the right. The scene works out the same edge for itself, so the two always match. */
  const cloud = (now: Now, storm: number) => {
    const front = 1 - storm * (1 + SOFT);
    const sky =
      storm <= 0 ? CALM : storm >= 1 ? DARK : `linear-gradient(90deg, ${CALM} ${(front * 100).toFixed(2)}%, ${DARK} ${((front + SOFT) * 100).toFixed(2)}%)`;
    for (const el of root.current!.closest(".story")!.querySelectorAll<HTMLElement>(".sky")) el.style.background = sky;
    const dark = (x: number) => clamp01((x / now.width - front) / SOFT) > 0.45;
    return { front, mark: dark(70), menu: dark(now.width - 260), button: dark(now.width - 70) };
  };

  /** Follows the storm, and when the sums change, glides to the new answer. */
  const follow = (shot: Shot, chosen: Setting) => {
    const state = live.current!;
    const key = shot.steady ? "steady" : JSON.stringify(chosen);
    if (key === state.key) return;
    const { x, y, bare } = state.sim;
    if (state.key || !shot.steady) state.sim = settled(shot.steady ? DEFAULTS : chosen, state.sim.time, shot.steady);
    state.lag.x += x - state.sim.x;
    state.lag.y += y - state.sim.y;
    state.lag.bare += bare - state.sim.bare;
    state.key = key;
  };

  const { root, canvas, stage, failed, redraw, still } = useStory<Stage>({
    sections: SECTIONS,
    load: async () => {
      const { Stage } = await import("./stage");
      return (surface) => new Stage(surface, CALM, DARK, EDDIES);
    },
    step(now) {
      const state = live.current!;
      const shot = shotAt(now.at);
      follow(shot, setting);
      const fade = Math.exp(-now.seconds * 3.2);
      state.lag.x *= fade;
      state.lag.y *= fade;
      state.lag.bare *= fade;
      const seconds = still ? 0 : now.seconds * state.speed;
      if (seconds < 1e-5) return Math.abs(state.lag.x) + Math.abs(state.lag.bare) > 1e-4;
      state.clock += seconds;
      // The trace needs evenly spaced points, whatever the frame rate.
      for (let left = seconds * PACE; left > 1e-9; ) {
        const part = Math.min(left, GAP - state.since);
        advance(state.sim, shot.steady ? DEFAULTS : setting, part, shot.steady);
        left -= part;
        state.since += part;
        if (state.since < GAP - 1e-9) continue;
        state.since = 0;
        state.history.push({ x: state.sim.x, y: state.sim.y });
        if (state.history.length > SAMPLES) state.history.shift();
      }
      if (shot.air > 0) stage.current?.blow(state.clock, seconds);
      return true;
    },
    draw(now, stage) {
      const state = live.current!;
      const shot = shotAt(now.at);
      const { front, ...reached } = cloud(now, shot.storm);
      const place: Place = { ...reached, idle: still };
      if (JSON.stringify(place) !== state.place) onPlace(place);
      state.place = JSON.stringify(place);
      shade.current!.style.opacity = Math.max(shot.open, shot.air * 0.85).toFixed(3);

      // Without motion, the tool shows the tower at the furthest point of its sway.
      const held = still && !shot.steady;
      const peak = held ? { x: result(setting).sway / 100, bare: without(setting).sway / 100, y: 0 } : null;
      const metres = peak ?? {
        x: state.sim.x + state.lag.x,
        y: state.sim.y + state.lag.y,
        bare: state.sim.bare + state.lag.bare,
      };

      if (Math.abs(now.at - 3) < 0.4 && trace.current.tower) {
        const { width, height } = TRACE;
        const right = width - 8;
        const line = (value: (p: { x: number; y: number }) => number, tall: number) =>
          state.history
            .map((p, i) => {
              const back = (state.history.length - 1 - i + state.since / GAP) / (SAMPLES - 1);
              return `${(right - back * right).toFixed(1)} ${(height / 2 - (value(p) / tall) * height * 0.42).toFixed(1)}`;
            })
            .join("L");
        trace.current.tower.setAttribute("d", `M${line((p) => p.x, 0.18)}`);
        trace.current.ball!.setAttribute("d", `M${line((p) => p.y, 1.22)}`);
      }
      if (!stage) return;

      const gain = shot.gain / 10;
      const [x, bare] = [metres.x * gain, metres.bare * gain];
      const busy = smooth(3.35, 3.9, now.at) * (1 - smooth(4.1, 4.5, now.at));
      stage.draw({
        shot,
        now,
        x,
        bare,
        // The ball is drawn to scale.
        swing: Math.max(-0.28, Math.min(0.28, metres.y / 10)),
        cable: state.cable / 10,
        size: state.size / 10,
        glow: busy * clamp01((state.sim.vy / 1.05) ** 2) * 0.95,
        front,
        soft: SOFT,
      });

      const spots = stage.spots(x, bare);
      const put = (pin: HTMLElement | null, spot: { x: number; y: number }, solid: number) => {
        pin!.style.opacity = solid.toFixed(3);
        pin!.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
      };
      put(ballPin.current, spots.ball, (1 - smooth(0.03, 0.2, now.at)) * (1 - smooth(0, 0.05, now.intro)));
      const last = smooth(4.85, 5, now.at);
      const near = Math.abs(spots.top.x - spots.ghost.x) < 105;
      put(withPin.current, spots.top, last);
      put(withoutPin.current, spots.ghost, last);
      // The two names step aside for each other when the towers cross.
      withPin.current!.classList.toggle("low", near);
    },
  });

  useEffect(() => {
    const state = live.current!;
    const tween = gsap.to(state, {
      size: ballRadius(setting.tonnes),
      cable: setting.cable,
      duration: still ? 0 : 0.6,
      ease: "power3.out",
      onUpdate: redraw,
    });
    return () => void tween.kill();
  }, [setting.tonnes, setting.cable, still, redraw]);

  useEffect(() => {
    const tween = gsap.to(live.current!, { speed: running ? 1 : 0, duration: 0.6 });
    return () => void tween.kill();
  }, [running]);

  return (
    <div className="tracks" aria-hidden="true">
      <div className="track">
        <div className="page-back">
          <div className="sky" />
        </div>
      </div>
      <div className="track">
        <div className="stage" ref={root}>
          <div className="sky" />
          {failed && (
            <div className="flat">
              <FlatTower />
            </div>
          )}
          <canvas ref={canvas} hidden={failed} />
          <div className="shade" ref={shade} />
          <span className="pin pointer" ref={ballPin}>
            <span>The ball</span>
          </span>
          <span className="pin name" ref={withPin}>
            <span>With the ball</span>
          </span>
          <span className="pin name" ref={withoutPin}>
            <span>Without</span>
          </span>
        </div>
      </div>
    </div>
  );
}
