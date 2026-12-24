/** The 3D scene: one lens, the light going through it, and the photograph it takes. */

import { DirectionalLight, NeutralToneMapping, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { aim, FIELD, onScreen, studio } from "../../shared/camera";
import { discard } from "../../shared/lathe";
import { mix } from "../../shared/story";
import type { Now } from "../../shared/useStory";
import { SENSOR } from "./exposure";
import { DOUBLE_GAUSS, OPEN, sharpest, SINGLE } from "./optics";
import { makeBarrel, makeGlass, makeIris, makeRays, makeSensor, makeSingle, SENSOR_Z } from "./parts";
import { type Finder, Photo } from "./photo";
import type { Shot } from "./story";

export type View = { shot: Shot; now: Now; stop: number; focus: number; clock: number };

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD, 1, 0.1, 400);
  private barrel = makeBarrel();
  private glass = makeGlass();
  private single = makeSingle();
  private iris = makeIris();
  private sensor = makeSensor();
  private rays = makeRays(DOUBLE_GAUSS, 0, 19);
  private oneRays = makeRays(SINGLE, sharpest(DOUBLE_GAUSS, OPEN).x - sharpest(SINGLE, OPEN).x, 30);
  private photo = new Photo();
  private width = 1;
  private height = 1;
  private finder: Finder = { x: 0, y: 0, scale: 1 };

  /** Throws if the browser cannot draw 3D. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.scene.environment = studio(this.renderer, "#bdb4c9", 0.5, [
      { size: [12, 9], at: [-3, 13, 5], bright: 4.4 },
      { size: [3.4, 17], at: [-13, 2, 5], bright: 4.4, tint: "#f1e9ff" },
      { size: [2.4, 15], at: [12.6, 2, 7], bright: 4.6 },
      { size: [5, 5], at: [4.5, 6, 12.5], bright: 3.6 },
      { size: [14, 3], at: [-2, -9, 11], bright: 0.7, tint: "#c9b2ff" },
      { size: [3, 10], at: [8, 3, -12], bright: 3 },
    ]);
    const key = new DirectionalLight("#ffffff", 1.1);
    key.position.set(5, 9, 8);
    this.scene.add(
      key,
      this.barrel.root,
      this.sensor.root,
      this.iris.root,
      this.glass.root,
      this.single.root,
      this.rays.root,
      this.oneRays.root,
    );
    // Clear things last, over what is behind them.
    [this.glass.root, this.single.root, this.rays.root, this.oneRays.root].forEach((group, i) =>
      group.traverse((object) => void (object.renderOrder = 2 + i)),
    );
  }

  resize(width: number, height: number, density: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(density);
    this.renderer.setSize(width, height, false);
  }

  draw({ shot, now, stop, focus, clock }: View) {
    const { frame, intro } = now;
    // The first picture opens with the lens already apart and closes it.
    const open = Math.max(shot.open, intro * 0.85);
    const spread = Math.max(shot.spread, intro * 0.7);
    this.barrel.show(open);
    this.glass.show(shot.six, spread);
    this.single.show(shot.one, 0);
    this.rays.show(shot.rays * shot.six * shot.night, clock);
    this.oneRays.show(shot.rays * shot.one * shot.night, clock);
    this.sensor.show(shot.rays * shot.night);
    // The blades swing right back as the camera goes through them.
    this.iris.set(mix(stop, 2, Math.min(1, shot.photo * 2.2)), shot.blades);

    this.finder = {
      x: (frame.x + frame.w / 2) * this.width,
      y: (frame.y + frame.h / 2) * this.height,
      scale: Math.min((frame.w * this.width) / SENSOR.width, (frame.h * this.height) / SENSOR.height),
    };
    const free = 1 - shot.photo;
    aim(this.camera, {
      target: shot.target,
      round: shot.round + (now.round - intro * 58) * free,
      up: Math.min(80, Math.max(-80, shot.up + (now.up + intro * 12) * free)),
      fit: shot.fit,
      frame,
      width: this.width,
      height: this.height,
    });
    const whole = shot.photo > 0.985;
    if (!whole) this.renderer.render(this.scene, this.camera);
    if (shot.blades > 0.9) {
      this.photo.draw(this.renderer, this.width, this.height, this.finder, stop, focus, clock, !whole);
    }
  }

  /** Where the sensor is on screen. */
  sensorSpot() {
    return onScreen(this.camera, [0, 1.5, SENSOR_Z], this.width, this.height);
  }

  /** The distance, in metres, of the light nearest to a place on screen. */
  distanceAt(x: number, y: number) {
    const { finder } = this;
    return this.photo.distanceAt((x - finder.x) / finder.scale, (finder.y - y) / finder.scale);
  }

  /** The picture as a PNG, 2400 pixels wide. */
  async develop(stop: number, focus: number, clock: number): Promise<Blob | null> {
    const { renderer, width, height } = this;
    const density = renderer.getPixelRatio();
    const w = 2400;
    const h = (w * SENSOR.height) / SENSOR.width;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    this.photo.draw(renderer, w, h, { x: w / 2, y: h / 2, scale: w / SENSOR.width }, stop, focus, clock, false);
    const blob = new Promise<Blob | null>((done) => renderer.domElement.toBlob(done, "image/png"));
    this.resize(width, height, density);
    return blob;
  }

  async warm() {
    const hidden = [this.iris.root, this.single.root, this.oneRays.root, this.rays.root, this.sensor.root].filter((group) => !group.visible);
    hidden.forEach((group) => void (group.visible = true));
    const ready = this.renderer.compileAsync(this.scene, this.camera);
    hidden.forEach((group) => void (group.visible = false));
    await ready;
  }

  dispose() {
    for (const { root } of [this.barrel, this.glass, this.single, this.iris, this.sensor, this.rays, this.oneRays]) discard(root);
    this.photo.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
