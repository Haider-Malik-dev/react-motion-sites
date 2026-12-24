import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { atFor, type Frame, frameFor, type Span, textOpacity, WIDE } from "./story";
import { REDUCED_MOTION, useMedia } from "./useMedia";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export type StoryStage = {
  resize(width: number, height: number, density: number): void;
  /** Prepares materials ahead of time, so their first appearance does not stutter. */
  warm?(): Promise<unknown>;
  dispose(): void;
};

export type Now = {
  /** 0 on the first section, 1 on the second, and so on. */
  at: number;
  /** Runs from 1 to 0 when the page opens. */
  intro: number;
  /** Extra turn of the camera from dragging, in degrees. */
  round: number;
  up: number;
  /** Seconds since the last frame. */
  seconds: number;
  frame: Frame;
  width: number;
  height: number;
  wide: boolean;
  still: boolean;
};

type Options<S extends StoryStage> = {
  sections: readonly string[];
  /** Loads the 3D code, which arrives after the page's text. What it gives throws if 3D is not possible here. */
  load: () => Promise<(canvas: HTMLCanvasElement) => S>;
  /** Moves things on by `now.seconds`. Return true if the picture changed. */
  step?: (now: Now) => boolean;
  /** Paints one frame. `stage` is null while it loads, and stays null where 3D is not possible. */
  draw: (now: Now, stage: S | null) => void;
  /** A click or tap that was not a drag, in pixels from the top left. */
  tap?: (x: number, y: number, stage: S) => void;
  /** How long the opening move takes, in seconds. */
  opening?: number;
};

/**
 * Draws a scene behind the sections of the `.story` around it, and moves it with the scroll position.
 * Nothing here re-renders React while you scroll.
 */
export function useStory<S extends StoryStage>(options: Options<S>) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<S | null>(null);
  const [failed, setFailed] = useState(false);
  const still = useMedia(REDUCED_MOTION);
  const wide = useMedia(WIDE);
  const stale = useRef(true);
  const redraw = useCallback(() => void (stale.current = true), []);
  const live = useRef(options);
  useLayoutEffect(() => {
    live.current = options;
  });

  useGSAP(
    (_, contextSafe) => {
      const box = root.current;
      // Found from here, because a parent's ref is not set yet when a child's effect first runs.
      const holder = box?.closest<HTMLElement>(".story");
      const surface = canvas.current;
      if (!box || !holder || !surface || !contextSafe) return;
      const sections = live.current.sections.map((id) => holder.querySelector<HTMLElement>(`#${id}`)!);
      const texts = sections.map((section) => section.querySelector<HTMLElement>(".text")!);
      const now: Now = {
        at: 0, intro: 0, round: 0, up: 0, seconds: 0,
        frame: frameFor(wide, box.clientHeight), width: box.clientWidth, height: box.clientHeight, wide, still,
      };

      let stage: S | null = null;
      let gone = false;
      let spans: Span[] = [];
      let view = 1;
      let onScreen = true;
      let density = Math.min(window.devicePixelRatio || 1, 2);
      let slow = 0;
      let lastAt = -1;

      const place = () => atFor(window.scrollY, view, spans);
      const glide = gsap.quickTo(now, "at", { duration: still ? 0 : 0.7, ease: "power3.out" });
      const follow = () => {
        if (still) now.at = Math.round(place());
        else glide(place());
      };
      const measure = () => {
        const { scrollY } = window;
        view = window.innerHeight;
        spans = sections.map((section) => {
          const rect = section.getBoundingClientRect();
          return { top: rect.top + scrollY, height: rect.height };
        });
        now.width = box.clientWidth;
        now.height = box.clientHeight;
        now.frame = frameFor(wide, now.height);
        stage?.resize(now.width, now.height, density);
        redraw();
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
          redraw();
        },
      });
      measure();
      now.at = still ? Math.round(place()) : place();

      const paint = () => {
        texts.forEach((text, i) => {
          text.style.opacity = textOpacity(now.at, i).toFixed(3);
        });
        live.current.draw(now, stage);
      };
      const tick = (_time: number, delta: number) => {
        if (!onScreen || document.hidden) return;
        now.seconds = Math.min(delta, 100) / 1000;
        if (live.current.step?.(now)) redraw();
        if (now.at !== lastAt) redraw();
        lastAt = now.at;
        if (!stale.current) return;
        stale.current = false;
        paint();
        if (!stage) return;
        // Draw fewer pixels on a computer that cannot keep up.
        slow = delta > 26 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 45 && density > 1) {
          density = Math.max(1, density * 0.75);
          slow = 0;
          stage.resize(now.width, now.height, density);
        }
      };
      gsap.ticker.add(tick);
      paint();

      const begin = contextSafe(() => {
        gsap.fromTo(surface, { autoAlpha: 0 }, { autoAlpha: 1, duration: still ? 0 : 0.7, ease: "power1.out" });
        if (still || now.at > 0.4) return;
        gsap.fromTo(now, { intro: 1 }, { intro: 0, duration: live.current.opening ?? 2.6, ease: "power3.inOut", onUpdate: redraw });
      });
      const giveUp = () => {
        if (gone) return;
        setFailed(true);
        redraw();
      };
      live.current.load().then((make) => {
        if (gone) return;
        try {
          stage = make(surface);
        } catch {
          giveUp();
          return;
        }
        stageRef.current = stage;
        measure();
        begin();
        gsap.delayedCall(still ? 0 : (live.current.opening ?? 2.6) + 0.1, () => void stage?.warm?.());
      }, giveUp);

      // Dragging turns the camera. It swings back when you let go.
      let grip: { x: number; y: number; round: number; up: number; moved: boolean } | null = null;
      const press = (event: PointerEvent) => {
        if (event.button !== 0) return;
        grip = { x: event.clientX, y: event.clientY, round: now.round, up: now.up, moved: false };
        surface.setPointerCapture(event.pointerId);
      };
      const drag = contextSafe((event: PointerEvent) => {
        if (!grip) return;
        if (Math.hypot(event.clientX - grip.x, event.clientY - grip.y) > 5) grip.moved = true;
        if (!grip.moved) return;
        const tilt = event.pointerType === "mouse" ? grip.up + (event.clientY - grip.y) * 0.25 : grip.up;
        gsap.to(now, {
          round: grip.round - (event.clientX - grip.x) * 0.35,
          up: Math.min(60, Math.max(-60, tilt)),
          duration: still ? 0 : 0.45,
          ease: "power2.out",
          overwrite: "auto",
          onUpdate: redraw,
        });
      });
      const release = contextSafe((event: PointerEvent) => {
        if (!grip) return;
        if (!grip.moved && event.type === "pointerup" && stage) {
          const rect = surface.getBoundingClientRect();
          live.current.tap?.(event.clientX - rect.left, event.clientY - rect.top, stage);
        }
        grip = null;
        gsap.to(now, {
          round: 0, up: 0, delay: 1.4, duration: still ? 0 : 1.6, ease: "power3.inOut", overwrite: "auto", onUpdate: redraw,
        });
      });
      surface.addEventListener("pointerdown", press);
      surface.addEventListener("pointermove", drag);
      surface.addEventListener("pointerup", release);
      surface.addEventListener("pointercancel", release);

      void document.fonts.ready.then(() => !gone && ScrollTrigger.refresh());
      return () => {
        gone = true;
        gsap.ticker.remove(tick);
        surface.removeEventListener("pointerdown", press);
        surface.removeEventListener("pointermove", drag);
        surface.removeEventListener("pointerup", release);
        surface.removeEventListener("pointercancel", release);
        stage?.dispose();
        stage = stageRef.current = null;
      };
    },
    { dependencies: [still, wide], revertOnUpdate: true },
  );

  return { root, canvas, stage: stageRef, failed, redraw, still, wide };
}
