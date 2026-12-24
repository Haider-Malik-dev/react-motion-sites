/** The 3D scene: one drive, one arm, one camera. React tells it what to show and it draws that. */

import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  Vector3,
  WebGLRenderer,
} from "three";
import { FLOOR, links, moment, TOOL } from "./arm";
import { cupAngle, gear } from "./gear";
import type { Joint } from "./joint";
import { type Arm, type Drive, discard, makeArm, makeDrive } from "./parts";
import type { Shot } from "./story";

/** The part of the canvas the subject should sit in, as fractions of its width and height. */
export type Frame = { x: number; y: number; w: number; h: number };

export type View = {
  shot: Shot;
  frame: Frame;
  /** Motor angle in radians. */
  motor: number;
  /** Seconds the arm has been working. */
  working: number;
  joint: Joint;
  /** Extra turn of the camera from dragging, in degrees. */
  drag: { round: number; up: number };
};

export const MARKS = ["plug", "cup", "ring", "joint", "load", "reach"] as const;
export type Mark = (typeof MARKS)[number];
export type Spot = { x: number; y: number };

const FIELD = 24;
const RAD = Math.PI / 180;

/** A photographer's studio: soft panels in a dim room, for the steel to reflect. */
function studio(): Scene {
  const scene = new Scene();
  const panel = (w: number, h: number, at: [number, number, number], strength: number, tint = "#ffffff") => {
    const mesh = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(strength) }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  scene.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: new Color("#a9b4bc").multiplyScalar(0.62), side: BackSide })));
  panel(14, 10, [0, 13, 4], 4.2);
  panel(4, 18, [-13, 2, 4], 4.6, "#eef4ff");
  panel(2.6, 16, [12.5, 1, 6], 4.4);
  panel(3, 12, [9, 3, -11], 3.4);
  // In front, bright above and darker below, so flat faces shade from top to bottom.
  panel(20, 7, [-3, 6.5, 13], 1.55);
  panel(16, 5, [5, -6, 13], 0.22, "#8fa0b3");
  panel(1.6, 9, [4.6, 2, 12.6], 0.1);
  panel(16, 8, [0, -13, 2], 0.5, "#b9c6d8");
  return scene;
}

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD, 1, 0.1, 400);
  private drive: Drive;
  private arm: Arm = makeArm();
  private armHolder = new Group();
  private ratio: number;
  private sun = new DirectionalLight("#ffffff", 1.7);
  private sky = new HemisphereLight("#ffffff", "#7f96dc", 0.25);
  private floor: Mesh<PlaneGeometry, ShadowMaterial>;
  private width = 1;
  private height = 1;
  private spot = new Vector3();
  private sized = "";

  /** Throws if the browser cannot draw 3D. */
  constructor(canvas: HTMLCanvasElement, ratio: number) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    const pmrem = new PMREMGenerator(this.renderer);
    const room = studio();
    this.scene.environment = pmrem.fromScene(room, 0.012).texture;
    room.traverse((object) => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    pmrem.dispose();

    this.sun.position.set(-9, 30, 24);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.radius = 5;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    const box = this.sun.shadow.camera;
    [box.left, box.right, box.top, box.bottom, box.near, box.far] = [-20, 32, 24, -24, 1, 90];
    this.floor = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ color: "#040d33", opacity: 0.42 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = FLOOR;
    this.floor.receiveShadow = true;
    this.armHolder.add(this.arm.root, this.floor);
    this.scene.add(this.sun, this.sun.target, this.sky, this.armHolder);

    this.ratio = ratio;
    this.drive = makeDrive(ratio);
    this.scene.add(this.drive.root);
  }

  resize(width: number, height: number, density: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(density);
    this.renderer.setSize(width, height, false);
  }

  draw({ shot, frame, motor, working, joint, drag }: View) {
    if (joint.ratio !== this.ratio) {
      this.scene.remove(this.drive.root);
      discard(this.drive.root);
      this.ratio = joint.ratio;
      this.drive = makeDrive(joint.ratio);
      this.scene.add(this.drive.root);
    }
    this.drive.update(motor, shot.apart, shot.dye);

    const showArm = shot.fitted > 0.001;
    this.armHolder.visible = this.sun.visible = this.sky.visible = showArm;
    if (showArm) {
      const sized = `${joint.reach} ${joint.kg}`;
      if (sized !== this.sized) {
        this.arm.setReach(joint.reach);
        this.arm.setLoad(joint.kg);
        this.sized = sized;
      }
      const now = moment(working, joint.reach, joint.kg);
      this.arm.pose(now, shot.hold);
      // The arm slides up from behind until the drive sits in its shoulder.
      const away = 1 - shot.fitted;
      this.armHolder.position.set(0, away * away * -5, away * -46);
      // The drive follows the base when the arm swings round.
      const yaw = now.yaw * (1 - shot.hold) * shot.fitted;
      this.drive.root.position.set(3.55 * Math.sin(yaw), 0, -3.55 + 3.55 * Math.cos(yaw));
      this.drive.root.rotation.set(0, yaw, now.shoulder * (1 - shot.hold) * shot.fitted);
      this.renderer.shadowMap.needsUpdate = true;
    } else {
      this.drive.root.position.set(0, 0, 0);
      this.drive.root.rotation.set(0, 0, 0);
    }

    this.aim(shot, frame, joint, drag);
    this.renderer.render(this.scene, this.camera);
  }

  private aim(shot: Shot, frame: Frame, joint: Joint, drag: View["drag"]) {
    const { camera, width, height } = this;
    // A longer arm needs more room, once the arm is what we are looking at.
    const grow = 1 + (joint.reach / 0.85 - 1) * 0.86 * shot.fitted;
    const tall = 1 + (grow - 1) * 0.45;
    const need = Math.max((shot.fit[0] * grow) / (frame.w * width), (shot.fit[1] * tall) / (frame.h * height));
    const distance = (need * height) / (2 * Math.tan((FIELD / 2) * RAD));
    const round = (shot.round + drag.round) * RAD;
    const up = Math.min(80, Math.max(shot.fitted > 0.5 ? -6 : -80, shot.up + drag.up)) * RAD;
    const target = this.spot.set(shot.target[0] * grow, shot.target[1], shot.target[2]);
    camera.position.set(
      target.x + distance * Math.sin(round) * Math.cos(up),
      target.y + distance * Math.sin(up),
      target.z + distance * Math.cos(round) * Math.cos(up),
    );
    camera.aspect = width / height;
    camera.near = distance * 0.05;
    camera.far = distance * 6 + 80;
    camera.lookAt(target);
    // Slide the picture so the target lands in the middle of the frame, beside the text.
    const shiftX = (0.5 - (frame.x + frame.w / 2)) * width;
    const shiftY = (0.5 - (frame.y + frame.h / 2)) * height;
    camera.setViewOffset(width, height, shiftX, shiftY, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Where a labelled point is on screen, in pixels from the top left of the canvas. */
  locate(mark: Mark, joint: Joint, apart: number): Spot {
    const l = links(joint.reach);
    const out = l.upper + l.fore + TOOL;
    const at = this.spot;
    if (mark === "plug") at.set(0, 0.76, apart * 1.55 - 0.1);
    else if (mark === "cup") at.set(0, 0.95, apart * -0.85 - 0.75);
    else if (mark === "ring") at.set(0, 1.52, apart * 0.35 - 0.1);
    else if (mark === "joint") at.set(0, 1.74, 0.1);
    else if (mark === "load") at.set(out, 0, -1.15);
    else at.set(out / 2, 0, -1.15);
    at.project(this.camera);
    return { x: ((at.x + 1) / 2) * this.width, y: ((1 - at.y) / 2) * this.height };
  }

  /** How far the output has gone round, in turns. */
  output(motor: number) {
    return cupAngle(gear(this.ratio), motor) / (Math.PI * 2);
  }

  /** Prepares the arm's materials ahead of time, so its first appearance does not stutter. */
  async warm() {
    const was = this.armHolder.visible;
    this.armHolder.visible = this.sun.visible = this.sky.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
    this.armHolder.visible = this.sun.visible = this.sky.visible = was;
  }

  dispose() {
    discard(this.drive.root);
    discard(this.arm.root);
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
