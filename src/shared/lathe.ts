/** Shapes for turned and cut parts. The axis is z. */

import {
  type BufferGeometry,
  type Group,
  InstancedMesh,
  LatheGeometry,
  type Material,
  Mesh,
  type Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const TAU = Math.PI * 2;

export type Point = [x: number, y: number];
export type Turn = [r: number, z: number][];

export function merged(pieces: BufferGeometry[]): BufferGeometry {
  const whole = mergeGeometries(pieces)!;
  pieces.forEach((piece) => piece.dispose());
  return whole;
}

/** Turns a profile round the z axis, like a lathe. Each run is smooth; edges between runs stay sharp. */
export function turned(runs: Turn[], segments = 128): BufferGeometry {
  return merged(
    runs.map((run) => new LatheGeometry(run.map(([r, z]) => new Vector2(Math.max(r, 1e-4), z)), segments)),
  ).rotateX(Math.PI / 2);
}

/** Every straight line of a profile as its own run, so all its edges are crisp. */
export const crisp = (profile: Turn): Turn[] => profile.slice(1).map((point, i) => [profile[i]!, point]);

/** A quarter circle for rounding an edge, from angle `a` to `b`. */
export const fillet = (r: number, z: number, size: number, a: number, b: number): Turn =>
  Array.from({ length: 9 }, (_, i) => {
    const at = a + ((b - a) * i) / 8;
    return [r + size * Math.cos(at), z + size * Math.sin(at)];
  });

/** A closed cylinder with rounded ends, from z = a to z = b. */
export const drum = (r: number, a: number, b: number, round = 0.12, segments = 64) =>
  turned(
    [
      [[0, a], [r - round, a]],
      fillet(r - round, a + round, round, -Math.PI / 2, 0),
      [[r, a + round], [r, b - round]],
      fillet(r - round, b - round, round, 0, Math.PI / 2),
      [[r - round, b], [0, b]],
    ],
    segments,
  );

/**
 * Part of a ring, cut open. `outline` is its closed cross-section, listed so that the solid is on the left.
 * Gives the turned surface and the two flat faces where it was cut, so those can be painted.
 */
export function cutRing(outline: Turn, start: number, sweep: number, segments = 96) {
  const loop: Turn = [...outline, outline[0]!];
  // Lathe angles run from the y axis after the turn below, so shift them to run from the x axis.
  const skin = merged(
    crisp(loop).map(
      (run) => new LatheGeometry(run.map(([r, z]) => new Vector2(r, z)), segments, start + Math.PI / 2, sweep),
    ),
  ).rotateX(Math.PI / 2);
  const face = (angle: number) => {
    const flat = new ShapeGeometry(new Shape(outline.map(([r, z]) => new Vector2(r, z))));
    return flat.rotateX(Math.PI / 2).rotateZ(angle);
  };
  return { skin, faces: merged([face(start), face(start + sweep)]) };
}

export const path = <T extends Path>(into: T, points: Point[]): T => {
  into.setFromPoints(points.map(([x, y]) => new Vector2(x, y)));
  return into;
};

export const circle = (r: number, count = 180, x = 0, y = 0): Point[] =>
  Array.from({ length: count }, (_, i) => [x + r * Math.cos((i / count) * TAU), y + r * Math.sin((i / count) * TAU)]);

/** Frees the graphics memory of everything under a group. */
export function discard(group: Group) {
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material as Material | Material[]].flat()) material.dispose();
    if (object instanceof InstancedMesh) object.dispose();
  });
}
