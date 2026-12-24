/** The 3D scene: one padlock and its key. */

import { DirectionalLight, Mesh, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer } from "three";
import { aim, FIELD, onScreen, studio } from "../../shared/camera";
import { discard } from "../../shared/lathe";
import type { Now } from "../../shared/useStory";
import { makeLock, type Pose } from "./parts";
import type { Shot } from "./story";

const RAD = Math.PI / 180;

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD, 1, 0.1, 400);
  private lock = makeLock();
  private wall = new Mesh(new PlaneGeometry(80, 80), new ShadowMaterial({ color: "#7a1830", opacity: 0.32 }));
  private width = 1;
  private height = 1;

  /** Throws if the browser cannot draw 3D. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.environment = studio(this.renderer, "#e6c4bb", 0.62, [
      { size: [18, 6], at: [-4, 4, 14], bright: 1.9, tint: "#fff3ee" },
      { size: [13, 8], at: [-2, 13, 5], bright: 4.2 },
      { size: [3.2, 17], at: [-13, 1, 6], bright: 4.4, tint: "#fff1ea" },
      { size: [2.4, 15], at: [12.4, 2, 7], bright: 5 },
      { size: [16, 3], at: [0, -10, 10], bright: 0.9, tint: "#ffb7c4" },
      { size: [4, 12], at: [7, 2, -12], bright: 2.6 },
    ]);
    const sun = new DirectionalLight("#fff4e6", 2.1);
    sun.position.set(-4, 9, 11);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 2.5;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.012;
    sun.shadow.intensity = 0.75;
    Object.assign(sun.shadow.camera, { left: -8.5, right: 7, top: 8, bottom: -8, near: 1, far: 34 });
    // A wall to hang the lock on. Only its shadow shows, so the page's own colour stays as it is.
    this.wall.position.z = -2.4;
    this.wall.receiveShadow = true;
    this.scene.add(sun, this.lock.root, this.wall);
  }

  resize(width: number, height: number, density: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(density);
    this.renderer.setSize(width, height, false);
  }

  draw(shot: Shot, now: Now, pose: Pose) {
    this.lock.show(pose);
    this.lock.root.rotation.z = (shot.roll - now.intro * 26) * RAD;
    aim(this.camera, {
      target: shot.target,
      round: shot.round + now.round - now.intro * 75,
      up: Math.min(80, Math.max(-60, shot.up + now.up)),
      fit: shot.fit,
      frame: now.frame,
      width: this.width,
      height: this.height,
    });
    this.renderer.render(this.scene, this.camera);
  }

  /** Where a point of the lock is on screen, while it lies on its side. */
  spot(x: number, y: number) {
    return onScreen(this.camera, [x, y, 0], this.width, this.height);
  }

  warm() {
    return this.renderer.compileAsync(this.scene, this.camera);
  }

  dispose() {
    this.lock.dispose();
    discard(this.lock.root);
    this.wall.geometry.dispose();
    this.wall.material.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
