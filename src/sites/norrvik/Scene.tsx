import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { REDUCED_MOTION, useMedia } from "../../shared/useMedia";
import { FlatGear } from "./FlatGear";
import { type Joint, size } from "./joint";
import type { Frame, Mark, Stage } from "./stage";
import { atFor, SECTIONS, type Shot, shotAt, smooth, type Span, textOpacity } from "./story";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export const WIDE = "(min-width: 900px), (min-aspect-ratio: 5/4)";

/** Where the drive sits: beside the text on a wide screen, above it on a phone, and below the menu on both. */
function frameFor(wide: boolean, height: number): Frame {
  const y = Math.min(0.3, Math.max(0.11, 66 / height));
  return wide ? { x: 0.43, y, w: 0.54, h: 0.93 - y } : { x: 0.05, y, w: 0.9, h: 0.96 - y };
}

const PARTS: { mark: Mark; name: string }[] = [
  { mark: "plug", name: "Plug" },
  { mark: "ring", name: "Ring" },
  { mark: "cup", name: "Cup" },
];

/** What the parts of the page outside the scene need to know. */
export type Place = {
  /** Whether the blue has reached the wordmark, the menu and the motor button. */
  mark: boolean;
  menu: boolean;
  button: boolean;
  /** Nothing is turning here, so there is no motor to stop. */
  idle: boolean;
};

type Props = {
  joint: Joint;
  running: boolean;
  /** Receives the motor's and the cup's turns, many times a second. */
  onTurn: (motor: number, cup: number) => void;
  onPlace: (place: Place) => void;
};

/** Draws the drive behind the sections of the `.story` around it, and moves it with the scroll position. */
export function Scene({ joint, running, onTurn, onPlace }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const [failed, setFailed] = useState(false);
  const still = useMedia(REDUCED_MOTION);
  const wide = useMedia(WIDE);

  // What the frame loop reads. Kept out of React, so nothing re-renders while you scroll.
  const live = useRef({
    at: 0, intro: 0, swap: 0, speed: 1, motor: 1.42, working: 2.6, round: 0, up: 0,
    reach: joint.reach, kg: joint.kg, ratio: joint.ratio, target: joint, onTurn, onPlace,
  });
  const redraw = useRef(true);
  useLayoutEffect(() => {
    Object.assign(live.current, { target: joint, onTurn, onPlace });
  });

  useGSAP(
    (_, contextSafe) => {
      const box = root.current;
      // Found from here, because a parent's ref is not set yet when a child's effect first runs.
      const holder = box?.closest<HTMLElement>(".story");
      const surface = canvas.current;
      if (!box || !holder || !surface || !contextSafe) return;
      const state = live.current;
      const sections = SECTIONS.map((id) => holder.querySelector<HTMLElement>(`#${id}`)!);
      const texts = sections.map((section) => section.querySelector<HTMLElement>(".text")!);
      const floods = [...holder.querySelectorAll<HTMLElement>(".flood")];
      const labels = new Map([...box.querySelectorAll<HTMLElement>("[data-mark]")].map((el) => [el.dataset.mark as Mark, el]));
      const rim = box.querySelector<SVGElement>(".rim")!;
      let frame = frameFor(wide, box.clientHeight);

      let stage: Stage | null = null;
      let gone = false;
      let flat = false;
      let spans: Span[] = [];
      let view = 1;
      let onScreen = true;
      let density = Math.min(window.devicePixelRatio || 1, 2);
      let slow = 0;
      let lastAt = -1;
      let place = "";

      const glide = gsap.quickTo(state, "at", { duration: still ? 0 : 0.7, ease: "power3.out" });
      const follow = () => {
        const at = atFor(window.scrollY, view, spans);
        if (still) state.at = Math.round(at);
        else glide(at);
      };
      const measure = () => {
        const { scrollY } = window;
        view = window.innerHeight;
        spans = sections.map((section) => {
          const rect = section.getBoundingClientRect();
          return { top: rect.top + scrollY, height: rect.height };
        });
        frame = frameFor(wide, box.clientHeight);
        stage?.resize(box.clientWidth, box.clientHeight, density);
        redraw.current = true;
        follow();
      };
      ScrollTrigger.create({
        trigger: holder,
        start: "top top",
        end: "bottom top",
        onUpdate: follow,
        onRefresh: measure,
        onToggle: (self) => {
          onScreen = self.isActive || self.progress === 0;
          redraw.current = true;
        },
      });
      measure();
      state.at = still ? Math.round(atFor(window.scrollY, view, spans)) : atFor(window.scrollY, view, spans);

      const paintPage = (at: number, { flood, loupe }: Shot) => {
        texts.forEach((text, i) => {
          const opacity = textOpacity(at, i);
          text.style.opacity = opacity.toFixed(3);
        });
        const x = (frame.x + frame.w / 2) * box.clientWidth;
        const y = (frame.y + frame.h / 2) * box.clientHeight;
        const right = box.clientWidth;
        const reach = Math.hypot(Math.max(x, right - x), Math.max(y, window.innerHeight - y)) * 1.02;
        const covers = (px: number, py: number) => flood * reach > Math.hypot(px - x, py - y);
        for (const el of floods) {
          el.style.visibility = flood > 0 ? "visible" : "hidden";
          el.style.clipPath = flood >= 1 ? "none" : `circle(${(flood * reach).toFixed(1)}px at ${x}px ${y}px)`;
        }
        // The loupe closes in evenly: each step shrinks it by the same proportion.
        const lens = Math.min(frame.w * right, frame.h * box.clientHeight) / 2;
        const open = lens * (reach / lens) ** (1 - loupe);
        const looking = loupe > 0 && !flat;
        surface.style.clipPath = looking ? `circle(${open.toFixed(1)}px at ${x}px ${y}px)` : "none";
        rim.style.opacity = looking ? smooth(0.5, 1, loupe).toFixed(3) : "0";
        rim.style.transform = `translate(${x}px, ${y}px) scale(${(open / 100).toFixed(4)})`;

        const next: Place = {
          mark: covers(40, 30),
          menu: covers(right - 200, 30),
          button: covers(right - 100, box.clientHeight - 40),
          idle: at > 5.4 || flat,
        };
        if (JSON.stringify(next) !== place) state.onPlace(next);
        place = JSON.stringify(next);
      };

      const paintLabels = (at: number, apart: number, hold: number) => {
        if (!stage) return;
        const shownJoint = { ...state.target, reach: state.reach, kg: state.kg };
        const naming = smooth(0.75, 1, apart) * (state.intro > 0.02 ? 0 : 1);
        for (const { mark } of PARTS) {
          const el = labels.get(mark)!;
          const spot = stage.locate(mark, shownJoint, apart);
          el.style.opacity = naming.toFixed(3);
          el.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
          el.classList.toggle("current", SECTIONS[Math.round(at)] === mark);
        }
        const svg = overlay.current!;
        const sizing = smooth(0.92, 1, hold);
        svg.style.opacity = sizing.toFixed(3);
        const tags = ["joint", "reach", "load"] as const;
        for (const mark of tags) labels.get(mark)!.style.opacity = sizing.toFixed(3);
        if (sizing === 0) return;
        const from = stage.locate("joint", shownJoint, 0);
        const centre = stage.locate("reach", shownJoint, 0);
        const to = stage.locate("load", shownJoint, 0);
        const r = to.y - from.y; // Pixels from the joint's centre line to the top of its housing.
        const big = r * 1.35;
        const over = to.y - Math.max(r * 2.7, big + 54);
        const drop = Math.min(r * 2.4, r * (0.7 + state.kg * 0.09));
        const below = to.y + r * 1.05;
        svg.querySelector(".reach")!.setAttribute(
          "d",
          `M${from.x} ${over}H${to.x}M${from.x} ${over - 7}V${over + 9}M${to.x} ${over - 7}V${to.y - r * 1.1}`,
        );
        svg.querySelector(".weight")!.setAttribute(
          "d",
          `M${to.x} ${below}v${drop}m-6 -8l6 8l6 -8`,
        );
        svg.querySelector(".torque")!.setAttribute(
          "d",
          `M${from.x - big * 0.87} ${to.y - big * 0.5}A${big} ${big} 0 0 1 ${from.x + big * 0.5} ${to.y - big * 0.87}m-10 -3l10 3l-4 9.5`,
        );
        const put = (mark: Mark, x: number, y: number) => {
          labels.get(mark)!.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        };
        put("reach", centre.x, over);
        put("load", to.x, below + drop);
        put("joint", from.x, to.y - big);
      };

      const tick = (_time: number, delta: number) => {
        if (!onScreen || document.hidden) return;
        const seconds = Math.min(delta, 100) / 1000;
        const shot = shotAt(state.at);
        shot.apart = Math.max(shot.apart, state.intro * 1.5, state.swap * 0.3);
        const turning = shot.speed * state.speed;
        if (turning > 0.0005) {
          state.motor += turning * seconds * Math.PI * 2;
          state.working += seconds * state.speed * shot.fitted * (1 - shot.hold);
          redraw.current = true;
        }
        if (state.at !== lastAt) redraw.current = true;
        lastAt = state.at;
        if (!redraw.current) return;
        redraw.current = false;
        paintPage(state.at, shot);
        if (!stage) return; // Still loading, or not possible here. The text works without it.
        stage.draw({
          shot,
          frame,
          motor: state.motor,
          working: state.working,
          joint: { ...state.target, reach: state.reach, kg: state.kg, ratio: state.ratio },
          drag: { round: state.round - state.intro * 62, up: state.up + state.intro * 10 },
        });
        paintLabels(state.at, shot.apart, shot.hold);
        state.onTurn(state.motor / (Math.PI * 2), stage.output(state.motor));
        // Draw fewer pixels on a computer that cannot keep up.
        slow = delta > 26 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 45 && density > 1) {
          density = Math.max(1, density * 0.75);
          slow = 0;
          stage.resize(box.clientWidth, box.clientHeight, density);
        }
      };
      gsap.ticker.add(tick);
      paintPage(state.at, shotAt(state.at));

      const begin = contextSafe(() => {
        const arriving = !still && state.at < 0.4;
        gsap.fromTo(surface, { autoAlpha: 0 }, { autoAlpha: 1, duration: still ? 0 : 0.7, ease: "power1.out" });
        if (!arriving) return;
        gsap.fromTo(state, { intro: 1 }, { intro: 0, duration: 2.6, ease: "power3.inOut" });
      });

      const giveUp = () => {
        flat = true;
        redraw.current = true;
        setFailed(true);
      };
      import("./stage").then(
        ({ Stage }) => {
          if (gone) return;
          try {
            stage = new Stage(surface, state.ratio);
          } catch {
            giveUp();
            return;
          }
          measure();
          begin();
          gsap.delayedCall(still ? 0 : 2.7, () => void stage?.warm());
        },
        giveUp,
      );

      // Dragging turns the camera. It swings back when you scroll on.
      let grip: { x: number; y: number; round: number; up: number } | null = null;
      const press = (event: PointerEvent) => {
        if (event.button !== 0) return;
        grip = { x: event.clientX, y: event.clientY, round: state.round, up: state.up };
        surface.setPointerCapture(event.pointerId);
      };
      const drag = contextSafe((event: PointerEvent) => {
        if (!grip) return;
        const tilt = event.pointerType === "mouse" ? grip.up + (event.clientY - grip.y) * 0.25 : grip.up;
        gsap.to(state, {
          round: grip.round - (event.clientX - grip.x) * 0.35,
          up: Math.min(60, Math.max(-60, tilt)),
          duration: still ? 0 : 0.45,
          ease: "power2.out",
          overwrite: "auto",
          onUpdate: () => void (redraw.current = true),
        });
      });
      const release = contextSafe(() => {
        if (!grip) return;
        grip = null;
        gsap.to(state, {
          round: 0, up: 0, delay: 1.4, duration: still ? 0 : 1.6, ease: "power3.inOut", overwrite: "auto",
          onUpdate: () => void (redraw.current = true),
        });
      });
      surface.addEventListener("pointerdown", press);
      surface.addEventListener("pointermove", drag);
      surface.addEventListener("pointerup", release);
      surface.addEventListener("pointercancel", release);

      const settled = document.fonts.ready.then(() => !gone && ScrollTrigger.refresh());
      void settled;
      return () => {
        gone = true;
        gsap.ticker.remove(tick);
        surface.removeEventListener("pointerdown", press);
        surface.removeEventListener("pointermove", drag);
        surface.removeEventListener("pointerup", release);
        surface.removeEventListener("pointercancel", release);
        stage?.dispose();
        stage = null;
      };
    },
    { dependencies: [still, wide], revertOnUpdate: true },
  );

  // The motor runs up and down instead of switching.
  useEffect(() => {
    const tween = gsap.to(live.current, { speed: running ? 1 : 0, duration: 0.9, ease: "power2.inOut" });
    return () => void tween.kill();
  }, [running]);

  // The arm grows and shrinks to match the sliders.
  useEffect(() => {
    const tween = gsap.to(live.current, {
      reach: joint.reach, kg: joint.kg, duration: still ? 0 : 0.5, ease: "power3.out",
      onUpdate: () => void (redraw.current = true),
    });
    return () => void tween.kill();
  }, [joint.reach, joint.kg, still]);

  // Changing the ratio opens the drive, swaps the gears and closes it again.
  useEffect(() => {
    const state = live.current;
    if (state.ratio === joint.ratio) return;
    const half = still ? 0 : 0.34;
    const show = () => void (redraw.current = true);
    const change = gsap
      .timeline({ onUpdate: show })
      .to(state, { swap: 1, duration: half, ease: "power2.in" })
      .call(() => {
        state.ratio = joint.ratio;
        show();
      })
      .to(state, { swap: 0, duration: half * 1.7, ease: "power3.out" });
    return () => void change.kill();
  }, [joint.ratio, still]);

  const { torque, weight } = size(joint);
  return (
    <div className="tracks" aria-hidden="true">
      <div className="track">
        <div className="page-back">
          <div className="flood" />
        </div>
      </div>
      <div className="track">
        <div className="stage" ref={root}>
          <div className="flood" />
          {failed ? (
            <svg className="flat" viewBox="-1.55 -1.55 3.1 3.1">
              <FlatGear ratio={joint.ratio} motor={1.42} />
            </svg>
          ) : (
            <canvas ref={canvas} />
          )}
          <svg className="rim" viewBox="-100 -100 200 200">
            <circle r="100" />
          </svg>
          <svg className="dimensions" ref={overlay}>
            <path className="reach" />
            <path className="weight" />
            <path className="torque" />
          </svg>
          {PARTS.map(({ mark, name }) => (
            <span key={mark} className="part" data-mark={mark}>
              <span>{name}</span>
            </span>
          ))}
          <span className="figure above" data-mark="joint">
            <span>{torque.toFixed(1)} N·m</span>
          </span>
          <span className="figure on" data-mark="reach">
            <span>{joint.reach.toFixed(2)} m</span>
          </span>
          <span className="figure below" data-mark="load">
            <span>{weight.toFixed(0)} N</span>
          </span>
        </div>
      </div>
    </div>
  );
}
