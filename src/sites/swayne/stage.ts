/** The 3D scene: a tower in a city, the storm that pushes it, and the ball that pushes back. */

import { Color, DirectionalLight, HemisphereLight, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { aim, FIELD, onScreen, studio } from "../../shared/camera";
import { discard } from "../../shared/lathe";
import { mix, smooth } from "../../shared/story";
import type { Now } from "../../shared/useStory";
import { CEILING, FLOOR, lean, makeCity, makeGhost, makeHall, makeTower, makeWind, PLANE, TOP, type Weather } from "./parts";
import type { Shot } from "./story";

export type View = {
  shot: Shot;
  now: Now;
  /** Lean at the top in scene units, with and without the ball. */
  x: number;
  bare: number;
  /** The ball: how far it has swung, its cables and its radius, in scene units. */
  swing: number;
  cable: number;
  size: number;
  /** How hard the pistons are working, 0 to 1. */
  glow: number;
  /** Where the storm's edge is, and how wide it is. */
  front: number;
  soft: number;
};

/** The colour as the screen shows it, with no conversion. */
const plain = (hex: string) => {
  const c = new Color();
  c.setStyle(hex, "srgb-linear");
  return c;
};

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD, 1, 0.1, 400);
  private weather: Weather;
  private sun = new DirectionalLight("#fff4df", 2.1);
  private tower;
  private ghost;
  private hall;
  private city;
  private wind;
  private near = false;
  private frames = 0;
  private width = 1;
  private height = 1;

  /** Throws if the browser cannot draw 3D. */
  constructor(canvas: HTMLCanvasElement, calm: string, dark: string, eddies: { period: number; speed: number }) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.weather = {
      uFront: { value: 1 }, uSoft: { value: 1 }, uWide: { value: 1 }, uRise: { value: 1 },
      uCalm: { value: plain(calm) }, uDark: { value: plain(dark) },
    };
    this.tower = makeTower(this.weather);
    this.ghost = makeGhost(this.weather);
    this.hall = makeHall(this.weather);
    this.city = makeCity(this.weather);
    this.wind = makeWind(eddies);
    this.scene.environment = studio(this.renderer, "#b4c0b8", 0.5, [
      { size: [16, 10], at: [-4, 13, 4], bright: 3.2 },
      { size: [5, 18], at: [-13, 3, 6], bright: 3.4, tint: "#fbfff9" },
      { size: [3, 16], at: [12, 3, 8], bright: 4.2, tint: "#fff3dc" },
      { size: [18, 4], at: [0, -8, 11], bright: 0.5 },
      { size: [4, 12], at: [7, 3, -12], bright: 2.4 },
    ]);
    this.scene.environmentIntensity = 0.5;
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.05;
    Object.assign(sun.shadow.camera, { near: 1, far: 130 });
    this.focus(false);
    this.scene.add(
      sun, sun.target, new HemisphereLight("#f7fff9", "#8fab9e", 1.15),
      this.city.root, this.tower.root, this.ghost.root, this.hall.root, this.wind.root,
    );
  }

  resize(width: number, height: number, density: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(density);
    this.renderer.setSize(width, height, false);
    this.weather.uWide.value = width * density;
  }

  private focus(near: boolean) {
    this.near = near;
    const { shadow, position, target } = this.sun;
    const reach = near ? 2.4 : 40;
    const middle = near ? 29.6 : 0;
    target.position.y = middle;
    position.set(30, 44 + middle, 26);
    if (near) position.set(9, 13 + middle, 20);
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = near ? 0.006 : 0.05;
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Moves the air on. */
  blow(time: number, seconds: number) {
    this.wind.step(time, seconds);
  }

  draw({ shot, now, x, bare, swing, cable, size, glow, front, soft }: View) {
    const { weather } = this;
    const rise = smooth(0.05, 0.8, 1 - now.intro);
    weather.uRise.value = rise;
    weather.uFront.value = front;
    weather.uSoft.value = soft;
    this.city.root.visible = shot.fit[1] > 5;
    // Close up, the sun's shadows only have to cover the hall, so they can be finer and move.
    const near = shot.fit[1] < 7;
    if (near !== this.near) this.focus(near);
    // Things move slowly here, so every other picture can use the last one's shadows.
    if (near && this.frames++ % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.sun.shadow.intensity = smooth(0.85, 1, rise) * smooth(0, 1.6, Math.abs(shot.fit[1] - 7));
    const own = mix(x, bare, shot.bare);
    this.tower.show(own, shot.open, near);
    this.ghost.show(bare, shot.ghost);
    this.hall.show(own, swing, cable, size, glow, rise);
    this.wind.show(shot.air, own * lean(PLANE));
    const [tx, ty, tz] = shot.target;
    aim(this.camera, {
      target: [tx + own * lean(ty) * shot.ride, ty, tz],
      round: shot.round + now.round - now.intro * 50,
      up: Math.min(86, Math.max(1, shot.up + now.up + now.intro * 14)),
      fit: shot.fit,
      frame: now.frame,
      width: this.width,
      height: this.height,
      beyond: 160,
    });
    this.renderer.render(this.scene, this.camera);
  }

  /** Where some things are on screen: the ball, the top of the tower and the top of the tower without a ball. */
  spots(x: number, bare: number) {
    const at = (point: [number, number, number]) => onScreen(this.camera, point, this.width, this.height);
    const { root, ball } = this.hall;
    return {
      ball: at([root.position.x + ball.position.x, ball.position.y, ball.position.z]),
      top: at([x, TOP + 0.35, 0]),
      ghost: at([bare, TOP + 0.35, 0]),
      ceiling: at([root.position.x, CEILING * FLOOR, 0]),
    };
  }

  async warm() {
    const hidden = [this.ghost.root, this.wind.root].filter((mesh) => !mesh.visible);
    hidden.forEach((mesh) => void (mesh.visible = true));
    const ready = this.renderer.compileAsync(this.scene, this.camera);
    hidden.forEach((mesh) => void (mesh.visible = false));
    await ready;
  }

  dispose() {
    for (const { root } of [this.tower, this.hall, this.city]) discard(root);
    for (const { root } of [this.ghost, this.wind]) {
      root.geometry.dispose();
      root.material.dispose();
    }
    this.scene.environment?.dispose();
    this.sun.dispose();
    this.renderer.dispose();
  }
}
