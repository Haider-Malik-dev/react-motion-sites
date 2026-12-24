import gsap from "gsap";
import { useEffect, useRef } from "react";
import { mix, smooth } from "../../shared/story";
import { useStory } from "../../shared/useStory";
import { FlatLock } from "./FlatLock";
import { CEILING, type Cuts, DRIVER, FIRST_LOCK, GAP, HOLES, lift, pinLength, PINS, RADIUS, REST, type Setting } from "./lock";
import type { Stage } from "./stage";
import { SECTIONS, SHOTS, shotAt, viewBetween } from "./story";

type Props = {
  setting: Setting;
  open: boolean;
  /** Goes up by one each time somebody tries the key. */
  tries: number;
  /** A click or tap on one of the cuts. */
  onCut: (place: number) => void;
};

/** What the tool has done to the lock. The story adds its own movements on top. */
type Live = {
  lock: Cuts;
  key: Record<number, number>;
  out: number;
  turn: number;
  jump: number;
  /** A turn that does not get anywhere, in degrees. */
  twist: number;
  clock: number;
};

const spread = (cuts: Cuts): Record<number, number> => ({ ...cuts });

/** Somebody twisting a locked lock: a tug, two more, and a rest. */
function tug(seconds: number): number {
  const t = seconds % 2.4;
  const pull = (at: number) => smooth(at, at + 0.07, t) * (1 - smooth(at + 0.22, at + 0.42, t));
  return 1.8 * Math.max(pull(0.2), pull(0.75), pull(1.15));
}

/** Labels that point at one pin of the story's lock. */
const LAST = PINS - 1;
const TOP = REST + pinLength(FIRST_LOCK[LAST]!);
const LABELS = [
  { text: "Spring", x: HOLES[LAST]! + 0.12, y: (CEILING + TOP + DRIVER) / 2, section: 1 },
  { text: "Steel pin", x: HOLES[LAST]! + RADIUS, y: TOP + DRIVER * 0.6, section: 1 },
  { text: "Coloured pin", x: HOLES[LAST]! + RADIUS, y: TOP - 0.13, section: 1 },
  { text: "The gap", x: HOLES[LAST]! + RADIUS + 0.03, y: GAP, section: 2 },
];

export function Scene({ setting, open, tries, onCut }: Props) {
  const live = useRef<Live>(null);
  live.current ??= { lock: setting.lock, key: spread(setting.key), out: 0, turn: 0, jump: 0, twist: 0, clock: 0 };
  const shade = useRef<HTMLDivElement>(null);
  const labels = useRef<(HTMLSpanElement | null)[]>([]);

  const atTool = () => root.current!.closest(".story")!.querySelector("#cut")!.getBoundingClientRect().top < 40;

  const { root, canvas, failed, redraw, still } = useStory<Stage>({
    sections: SECTIONS,
    load: async () => {
      const { Stage } = await import("./stage");
      // The maker's name is stamped on the lock, so its font has to be here first.
      await document.fonts.load("800 176px 'Besley Variable'").catch(() => undefined);
      return (surface) => new Stage(surface);
    },
    step(now) {
      const force = shotAt(now.at).force;
      if (still || force <= 0) return false;
      live.current!.clock += now.seconds;
      return true;
    },
    draw(now, stage) {
      const state = live.current!;
      const shot = shotAt(now.at, now.wide);
      // The story's own lock hands over to the visitor's on the way to the last section.
      const tool = smooth(4.62, 4.95, now.at);
      const view = tool > 0 ? viewBetween(shot, SHOTS.turn, tool * smooth(0, 1, state.turn)) : shot;
      shade.current!.style.opacity = failed ? "0" : view.near.toFixed(3);

      if (!stage) return;

      const lock = tool > 0 ? state.lock : FIRST_LOCK;
      const key = HOLES.map((_, i) => mix(FIRST_LOCK[i]!, state.key[i]!, tool));
      const out = shot.out + tool * state.out;
      stage.draw({ ...shot, ...view }, now, {
        open: shot.open,
        out,
        angle: 90 * Math.max(shot.turn, tool * state.turn) + shot.force * tug(state.clock) + tool * state.twist,
        jump: Math.max(shot.lift, tool * state.jump),
        lock,
        key,
        pins: HOLES.map((_, i) => lift(key, i, out)),
      });

      // The labels follow the camera, so they come after it has moved.
      labels.current.forEach((label, i) => {
        const { x, y, section } = LABELS[i]!;
        const solid = 1 - smooth(0.04, 0.2, Math.abs(now.at - section));
        label!.style.opacity = solid.toFixed(3);
        if (solid <= 0) return;
        const from = stage.spot(x, y);
        const to = stage.spot(0.1, y);
        label!.style.transform = `translate(${from.x.toFixed(1)}px, ${from.y.toFixed(1)}px)`;
        label!.style.setProperty("--reach", `${(to.x - from.x).toFixed(1)}px`);
      });
    },
    tap(x, y, stage) {
      if (!atTool()) return;
      const near = HOLES.map((hole) => stage.spot(hole, 0.1));
      const place = near.findIndex((spot, i) => {
        const half = Math.abs(near[i ? i - 1 : 1]!.x - spot.x) / 2;
        return Math.abs(spot.x - x) < half && Math.abs(spot.y - y) < half * 4;
      });
      if (place >= 0 && live.current!.turn === 0) onCut(place);
    },
  });

  // A new cut, or a new lock.
  useEffect(() => {
    const state = live.current!;
    const pace = still ? 0 : 1;
    const line = gsap.timeline({ onUpdate: redraw, onComplete: redraw });
    if (state.jump > 0) line.to(state, { jump: 0, duration: 0.25 * pace, ease: "power2.in" });
    if (state.turn > 0) line.to(state, { turn: 0, duration: 0.45 * pace, ease: "power2.inOut" });
    if (state.lock !== setting.lock) {
      line.to(state, { out: 4.6, duration: 0.6 * pace, ease: "power2.in" });
      line.call(() => {
        state.lock = setting.lock;
        state.key = spread(setting.key);
      });
      line.to(state, { out: 0, duration: 1.1 * pace, ease: "power2.out" });
    } else {
      line.to(state.key, { ...spread(setting.key), duration: 0.35 * pace, ease: "power3.out" });
      line.to(state, { out: 0, duration: 0.4 * pace }, "<");
    }
    return () => void line.kill();
  }, [setting, still, redraw]);

  // Trying the key, and locking again.
  const tried = useRef(tries);
  useEffect(() => {
    const state = live.current!;
    const pace = still ? 0 : 1;
    const line = gsap.timeline({ onUpdate: redraw, onComplete: redraw });
    if (open) {
      line.to(state, { turn: 1, duration: 0.9 * pace, ease: "power2.inOut" });
      line.to(state, { jump: 1, duration: 0.5 * pace, ease: "back.out(1.5)" }, "-=0.12");
    } else if (tried.current !== tries) {
      line.to(state, { keyframes: { twist: still ? [0] : [0, 1.8, 0.4, 1.8, 0.4, 1.8, 0] }, duration: 0.75 * pace, ease: "none" });
    } else if (state.turn > 0) {
      line.to(state, { jump: 0, duration: 0.25 * pace, ease: "power2.in" });
      line.to(state, { turn: 0, duration: 0.6 * pace, ease: "power2.inOut" });
    }
    tried.current = tries;
    return () => {
      line.kill();
      state.twist = 0;
    };
  }, [open, tries, still, redraw]);

  return (
    <div className="tracks" aria-hidden="true">
      <div className="track">
        <div className="stage" ref={root}>
          {failed && (
            <div className="flat">
              <FlatLock lock={setting.lock} cuts={setting.key} open={open ? 1 : 0} />
            </div>
          )}
          <canvas ref={canvas} hidden={failed} />
          <div className="shade" ref={shade} />
          {LABELS.map(({ text }, i) => (
            <span className="pin label" key={text} ref={(el) => void (labels.current[i] = el)}>
              <span>{text}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
