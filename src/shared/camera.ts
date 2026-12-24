/** Points a camera so that its subject fills the space beside the text, whatever the size of the screen. */

import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from "three";
import type { Frame } from "./story";

export const FIELD = 24;
const RAD = Math.PI / 180;

export type Aim = {
  target: readonly [x: number, y: number, z: number];
  /** Camera direction in degrees: round from the front, and up from level. */
  round: number;
  up: number;
  /** Width and height, in the scene's units, that must fit in the frame. */
  fit: readonly [w: number, h: number];
  frame: Frame;
  width: number;
  height: number;
  /** How far beyond the subject things may still show. */
  beyond?: number;
};

const at = new Vector3();

/** Returns the distance from the camera to its target. */
export function aim(camera: PerspectiveCamera, { target, round, up, fit, frame, width, height, beyond = 80 }: Aim) {
  const need = Math.max(fit[0] / (frame.w * width), fit[1] / (frame.h * height));
  const distance = (need * height) / (2 * Math.tan((camera.fov / 2) * RAD));
  at.set(...target);
  camera.position.set(
    at.x + distance * Math.sin(round * RAD) * Math.cos(up * RAD),
    at.y + distance * Math.sin(up * RAD),
    at.z + distance * Math.cos(round * RAD) * Math.cos(up * RAD),
  );
  camera.aspect = width / height;
  camera.near = distance * 0.05;
  camera.far = distance * 6 + beyond;
  camera.lookAt(at);
  // Slide the picture so the target lands in the middle of the frame, beside the text.
  camera.setViewOffset(
    width,
    height,
    (0.5 - (frame.x + frame.w / 2)) * width,
    (0.5 - (frame.y + frame.h / 2)) * height,
    width,
    height,
  );
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return distance;
}

/** Where a point is on screen, in pixels from the top left of the canvas. */
export function onScreen(camera: PerspectiveCamera, point: readonly [number, number, number], width: number, height: number) {
  at.set(...point).project(camera);
  return { x: ((at.x + 1) / 2) * width, y: ((1 - at.y) / 2) * height };
}

export type Panel = { size: [w: number, h: number]; at: [x: number, y: number, z: number]; bright: number; tint?: string };

/** A photographer's studio for the subject to reflect: bright panels in a dim room. */
export function studio(renderer: WebGLRenderer, wall: string, dim: number, panels: Panel[], blur = 0.012): Texture {
  const room = new Scene();
  const paint = (colour: string, strength: number) => new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(strength) });
  const walls = new Mesh(new BoxGeometry(30, 30, 30), paint(wall, dim));
  walls.material.side = BackSide;
  room.add(walls);
  for (const { size, at, bright, tint = "#ffffff" } of panels) {
    const panel = new Mesh(new PlaneGeometry(...size), paint(tint, bright));
    panel.position.set(...at);
    panel.lookAt(0, 0, 0);
    room.add(panel);
  }
  const pmrem = new PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(room, blur);
  room.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    object.material.dispose();
  });
  pmrem.dispose();
  return texture;
}
