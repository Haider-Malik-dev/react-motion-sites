import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { REDUCED_MOTION, useMedia } from "../../shared/useMedia";
import { canopy, crowd, isDry, panels, roofAt, type Scene } from "./umbrella";

gsap.registerPlugin(useGSAP);

type Drop = { x: number; y: number; speed: number };
type Splash = { x: number; y: number; age: number };

const WIND = -0.09;

type Props = {
  share: number;
  mm: number;
  raining: boolean;
  label: string;
  /** The scene runs up behind this, and the umbrella stops short of it. */
  headline: RefObject<HTMLElement | null>;
};

/** The rain is drawn on a canvas and lands on the same umbrella the drawing shows. */
export function Weather({ share, mm, raining, label, headline }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene>({ width: 0, height: 0 });
  const reduced = useMedia(REDUCED_MOTION);
  const open = useRef({ share: 0 });
  const people = useMemo(() => crowd(scene), [scene]);

  useLayoutEffect(() => {
    const root = box.current!;
    const measure = () => {
      const words = headline.current?.getBoundingClientRect().bottom ?? 0;
      const clear = Math.max(0, words - root.getBoundingClientRect().top);
      setScene({ width: root.clientWidth, height: root.clientHeight, clear });
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(root);
    return () => watcher.disconnect();
  }, [headline]);

  useGSAP(
    () => {
      const root = box.current;
      if (!root || scene.width === 0) return;
      const cloth = root.querySelectorAll(".panel");
      const pole = root.querySelector(".pole")!;
      const crowdNodes = root.querySelectorAll(".person");

      function draw() {
        const c = canopy(scene, Math.max(open.current.share, 0.02));
        panels(c).forEach((d, i) => cloth[i]!.setAttribute("d", d));
        pole.setAttribute("d", `M${c.cx} ${scene.height}V${c.rim - c.rise - 16}`);
        people.forEach((p, i) => crowdNodes[i]!.classList.toggle("wet", !isDry(c, p.x)));
      }

      draw();
      gsap.to(open.current, {
        share: share / 100,
        duration: reduced ? 0 : 0.9,
        ease: "back.out(1.6)",
        overwrite: true,
        onUpdate: draw,
      });
    },
    { dependencies: [share, scene, people, reduced], scope: box },
  );

  useEffect(() => {
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    if (!surface || !context || scene.width === 0) return;
    const { width, height } = scene;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = width * ratio;
    surface.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (!raining) return;

    const amount = Math.round((width / 1000) * (70 + Math.min(mm, 20) * 13));
    const length = 13 + mm * 0.9;
    const ground = height - 6;
    const drops: Drop[] = Array.from({ length: amount }, () => ({
      x: Math.random() * width * 1.1,
      y: Math.random() * height,
      speed: 620 + Math.random() * 320 + mm * 12,
    }));
    let splashes: Splash[] = [];

    function frame(delta: number) {
      const c = canopy(scene, Math.max(open.current.share, 0.02));
      context!.clearRect(0, 0, width, height);
      context!.strokeStyle = "rgb(28 43 74 / 0.5)";
      context!.lineWidth = 1.6;
      context!.beginPath();
      for (const drop of drops) {
        const roof = roofAt(c, drop.x);
        const floor = roof ?? ground;
        drop.y += drop.speed * delta;
        drop.x += drop.speed * delta * WIND;
        if (drop.y >= floor) {
          if (drop.y - floor < drop.speed * delta + 30) splashes.push({ x: drop.x, y: floor, age: 0 });
          drop.y = -Math.random() * height * 0.4;
          drop.x = Math.random() * width * 1.1;
          continue;
        }
        context!.moveTo(drop.x, drop.y);
        context!.lineTo(drop.x - length * WIND, drop.y - length);
      }
      context!.stroke();

      splashes = splashes.filter((s) => (s.age += delta) < 0.2).slice(-160);
      context!.beginPath();
      for (const s of splashes) {
        const out = 3 + s.age * 42;
        const up = 9 * Math.sin((s.age / 0.2) * Math.PI);
        context!.moveTo(s.x - out, s.y - up);
        context!.lineTo(s.x - out - 2, s.y - up - 3);
        context!.moveTo(s.x + out, s.y - up);
        context!.lineTo(s.x + out + 2, s.y - up - 3);
      }
      context!.stroke();
    }

    if (reduced) {
      frame(0);
      return;
    }

    const tick = (_time: number, delta: number) => frame(Math.min(delta, 50) / 1000);
    const inView = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) gsap.ticker.add(tick);
      else gsap.ticker.remove(tick);
    });
    inView.observe(surface);
    return () => {
      inView.disconnect();
      gsap.ticker.remove(tick);
    };
  }, [scene, mm, raining, reduced]);

  return (
    <div className="weather" ref={box} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${scene.width || 1} ${scene.height || 1}`}>
        <path className="pole" />
        {people.map((p, i) => (
          <g key={i} className="person" transform={`translate(${p.x} ${scene.height})`}>
            <path
              d={`M-10 0V${-p.height * 0.5}Q-10 ${-p.height * 0.7} 0 ${-p.height * 0.7}Q10 ${-p.height * 0.7} 10 ${-p.height * 0.5}V0Z`}
              style={{ fill: p.colour }}
              className="coat"
            />
            <circle cy={-p.height * 0.86} r="8.5" className="face" />
            {p.hat && <path d={`M-14 ${-p.height * 0.92}H14M-8 ${-p.height * 0.98}H8`} className="hat" />}
            <path d={`M-19 ${-p.height * 0.98}L0 ${-p.height * 1.16}L19 ${-p.height * 0.98}Z`} className="paper" />
          </g>
        ))}
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} className={`panel ${i % 2 === 0 ? "light" : "dark"}`} />
        ))}
      </svg>
      <canvas ref={canvas} />
    </div>
  );
}
