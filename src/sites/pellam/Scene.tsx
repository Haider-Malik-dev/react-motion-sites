import gsap from "gsap";
import { type RefObject, useEffect, useRef } from "react";
import { mix, smooth } from "../../shared/story";
import { type Now, useStory } from "../../shared/useStory";
import type { Setting } from "./exposure";
import { SENSOR } from "./exposure";
import { edge, shiftFor, turnFor } from "./iris";
import { Section as Drawing } from "./Prescription";
import type { Stage } from "./stage";
import { SECTIONS, shotAt } from "./story";

/** Which parts of the header and controls lie on the dark page. */
export type Place = { mark: boolean; menu: boolean; button: boolean; idle: boolean };

export type Camera = { save: () => Promise<Blob | null> };

type Props = {
  setting: Setting;
  running: boolean;
  camera: RefObject<Camera | null>;
  onPlace: (place: Place) => void;
  onFocus: (metres: number) => void;
  /** The browser cannot draw in 3D, so there will be no picture. */
  onBlind: () => void;
};

/** The dark arrives as a closing iris: nine curved sides around the subject. */
const SIDES = Array.from({ length: 108 }, (_, i) => {
  const a = (i / 108) * Math.PI * 2;
  const r = edge(shiftFor(turnFor(5.6)), a) / edge(shiftFor(turnFor(5.6)), 0);
  return [Math.cos(a + 0.2) * r, Math.sin(a + 0.2) * r] as const;
});

export function Scene({ setting, running, camera, onPlace, onFocus, onBlind }: Props) {
  const live = useRef({ stop: setting.stop as number, focus: setting.focus, clock: 0, speed: running ? 1 : 0, place: "" });
  const finder = useRef<HTMLDivElement>(null);
  const patch = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const sensor = useRef<HTMLSpanElement>(null);

  const darken = (now: Now, night: number) => {
    const holder = root.current!.closest(".story")!;
    const x = (now.frame.x + now.frame.w / 2) * now.width;
    const y = (now.frame.y + now.frame.h / 2) * now.height;
    const far = Math.hypot(Math.max(x, now.width - x), Math.max(y, window.innerHeight - y)) * 1.15;
    const hole = night >= 1 ? 0 : far * (1 - night) ** 1.6;
    const cut = hole
      ? `path(evenodd, "M0 0H${now.width}V${window.innerHeight}H0Z M${SIDES.map(([c, s]) => `${(x + c * hole).toFixed(1)} ${(y + s * hole).toFixed(1)}`).join("L")}Z")`
      : "none";
    for (const el of holder.querySelectorAll<HTMLElement>(".night")) {
      el.style.visibility = night > 0 ? "visible" : "hidden";
      el.style.clipPath = cut;
    }
    const covers = (px: number, py: number) => night > 0 && Math.hypot(px - x, py - y) > hole;
    return {
      mark: covers(40, 30),
      menu: covers(now.width - 200, 30),
      button: covers(now.width - 100, now.height - 40),
    };
  };

  const { root, canvas, stage, failed, redraw, still } = useStory<Stage>({
    sections: SECTIONS,
    load: async () => {
      const [{ Stage }] = await Promise.all([import("./stage"), document.fonts.load("600 20px 'National Park Variable'")]);
      return (surface) => new Stage(surface);
    },
    step(now) {
      const state = live.current;
      if (state.speed < 0.001 || still) return false;
      state.clock += now.seconds * state.speed;
      return true;
    },
    draw(now, stage) {
      const state = live.current;
      const shot = shotAt(now.at);
      const place: Place = { ...darken(now, shot.night), idle: still || failed };
      if (JSON.stringify(place) !== state.place) onPlace(place);
      state.place = JSON.stringify(place);

      const showing = smooth(0.9, 1, shot.photo);
      const scale = Math.min((now.frame.w * now.width) / SENSOR.width, (now.frame.h * now.height) / SENSOR.height);
      const box = finder.current!;
      box.style.opacity = failed ? "0" : showing.toFixed(3);
      shade.current!.style.opacity = smooth(0.25, 0.9, shot.photo).toFixed(3);
      box.style.width = `${SENSOR.width * scale}px`;
      box.style.height = `${SENSOR.height * scale}px`;
      box.style.left = `${(now.frame.x + now.frame.w / 2) * now.width - (SENSOR.width * scale) / 2}px`;
      box.style.top = `${(now.frame.y + now.frame.h / 2) * now.height - (SENSOR.height * scale) / 2}px`;
      canvas.current!.style.cursor = shot.photo > 0.9 ? "crosshair" : "";
      if (!stage) return;
      // On the opening shots the lens turns a little on its own.
      const sway = Math.sin(state.clock * 0.5) * 5 * (1 - smooth(1, 1.6, now.at));
      stage.draw({ shot: { ...shot, round: shot.round + sway }, now, stop: state.stop, focus: state.focus, clock: state.clock });
      const tag = sensor.current!;
      tag.style.opacity = (shot.rays * smooth(0.9, 1, shot.night)).toFixed(3);
      const spot = stage.sensorSpot();
      tag.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
    },
    tap(x, y, stage) {
      if (Number(finder.current!.style.opacity) < 0.9) return;
      onFocus(stage.distanceAt(x, y));
      gsap.set(patch.current, { x, y });
      gsap.fromTo(patch.current, { scale: still ? 1 : 1.7, autoAlpha: 1 }, { scale: 1, duration: 0.35, ease: "power3.out", overwrite: true });
      gsap.to(patch.current, { autoAlpha: 0, delay: 1, duration: 0.3 });
    },
  });

  useEffect(() => {
    if (failed) onBlind();
  }, [failed, onBlind]);

  useEffect(() => {
    camera.current = { save: () => stage.current?.develop(setting.stop, setting.focus, live.current.clock) ?? Promise.resolve(null) };
  });

  // The iris and the focus ring turn, rather than jump, to a new setting.
  useEffect(() => {
    const state = live.current;
    const from = { stop: Math.log2(state.stop), focus: Math.log(state.focus) };
    const to = { stop: Math.log2(setting.stop), focus: Math.log(setting.focus) };
    const turn = { t: 0 };
    const tween = gsap.to(turn, {
      t: 1,
      duration: still ? 0 : 0.8,
      ease: "power3.out",
      onUpdate() {
        state.stop = 2 ** mix(from.stop, to.stop, turn.t);
        state.focus = Math.exp(mix(from.focus, to.focus, turn.t));
        redraw();
      },
    });
    return () => void tween.kill();
  }, [setting.stop, setting.focus, still, redraw]);

  useEffect(() => {
    const tween = gsap.to(live.current, { speed: running ? 1 : 0, duration: 0.6 });
    return () => void tween.kill();
  }, [running]);

  return (
    <div className="tracks" aria-hidden="true">
      <div className="track">
        <div className="page-back">
          <div className="night" />
        </div>
      </div>
      <div className="track">
        <div className="stage" ref={root}>
          <div className="night" />
          {failed && (
            <div className="flat">
              <Drawing />
            </div>
          )}
          <canvas ref={canvas} hidden={failed} />
          <div className="shade" ref={shade} />
          <div className="finder" ref={finder} />
          <div className="patch" ref={patch} />
          <span className="pin sensor" ref={sensor}>
            <span>Sensor</span>
          </span>
        </div>
      </div>
    </div>
  );
}
