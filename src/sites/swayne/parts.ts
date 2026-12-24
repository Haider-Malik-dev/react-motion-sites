/** The things in the scene. One unit is ten metres, up is y, and the wind blows towards -z. */

import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  type IUniform,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import { crisp, merged, path, type Point, TAU, turned } from "../../shared/lathe";
import { velocity } from "./flow";

export const FLOOR = 0.4;
export const FLOORS = 80;
export const TOP = FLOOR * FLOORS;
/** The ball hangs in a hall between these two floors. */
export const HALL = 71;
export const CEILING = 76;
const HOLE = 1.06;
/** The front of the hall is cut away along a flat plane, this far from the middle and facing this way. */
const CUT = 0.66;
const FACING = (20 * Math.PI) / 180;
const AHEAD: Point = [Math.sin(FACING), Math.cos(FACING)];

/** How much of the sway at the top reaches a height. The foot stands still. */
export const lean = (y: number) => (Math.max(0, y) / TOP) ** 1.6;

// ---- Weather

export type Weather = {
  /** Where the edge of the storm is across the picture, from 0 at the left to 1 at the right. */
  uFront: IUniform<number>;
  /** How wide that edge is. */
  uSoft: IUniform<number>;
  /** Width of the picture in dots. */
  uWide: IUniform<number>;
  uCalm: IUniform<Color>;
  uDark: IUniform<Color>;
  /** 0 to 1 while the city rises out of the ground. */
  uRise: IUniform<number>;
};

type Look = {
  weather: Weather;
  /** How dark the storm makes it: 0 is unchanged. */
  dim: number;
  /** Sideways lean at the top of the tower. Things without it stand still. */
  uLean?: IUniform<number>;
  /** Draws windows, some of which are lit in the storm. */
  windows?: "tower" | "city";
  /** Fades into the colour of the page away from the tower. */
  haze?: boolean;
};

/** Teaches a standard material about the storm, the sway and the windows. */
function dress<M extends MeshStandardMaterial | MeshLambertMaterial | MeshBasicMaterial>(material: M, look: Look): M {
  const { weather, dim, uLean, windows, haze } = look;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, weather, uLean ? { uLean } : {});
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uRise;
        varying vec3 vPlace;
        ${uLean ? "uniform float uLean;" : ""}
        ${windows ? "varying vec3 vCell;" : ""}
        ${windows === "tower" ? "attribute vec2 aCell;" : ""}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 foot = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          ${windows === "city" ? "transformed.y *= smoothstep(0.0, 0.5, uRise * 1.5 - length(foot.xz) / 60.0);" : ""}
          vPlace = (instanceMatrix * vec4(transformed, 1.0)).xyz;
          ${windows === "city" ? "vCell = vec3((abs(normal.x) > 0.5 ? vPlace.z : vPlace.x) / 0.34, vPlace.y / 0.4, abs(normal.y) > 0.5 ? -1.0 : fract(foot.x * 3.7 + foot.z * 5.3 + normal.x * 0.31 + normal.z * 0.17));" : ""}
        #else
          ${uLean ? `transformed.y *= smoothstep(0.0, 1.0, uRise); transformed.x += uLean * pow(max(transformed.y, 0.0) / ${TOP.toFixed(1)}, 1.6);` : ""}
          vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
          ${windows === "tower" ? "vCell = vec3(aCell, 0.5);" : ""}
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uFront, uSoft, uWide;
        uniform vec3 uCalm, uDark;
        varying vec3 vPlace;
        ${windows ? "varying vec3 vCell; float dice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }" : ""}
        float stormHere() { return clamp((gl_FragCoord.x / uWide - uFront) / uSoft, 0.0, 1.0); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float storm = stormHere();
        ${
          windows === "tower"
            ? "diffuseColor.rgb *= 1.0 - 0.34 * smoothstep(0.42, 0.5, abs(fract(vCell.x) - 0.5)) * (1.0 - smoothstep(0.2, 0.6, fwidth(vCell.x)));"
            : ""
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight *= mix(vec3(1.0), vec3(${[1 - dim * 1.12, 1 - dim, 1 - dim * 0.99].map((v) => Math.max(0, v).toFixed(3)).join(", ")}), storm);
        ${
          windows
            ? `vec3 cell = floor(vCell);
        cell.z = vCell.z;
        float lit = step(${windows === "tower" ? "0.62" : "0.7"}, dice(cell)) * step(0.0, vCell.z);
        vec2 pane = abs(fract(vCell.xy) - 0.5);
        lit *= step(pane.x, 0.36) * step(pane.y, ${windows === "tower" ? "0.5" : "0.3"});
        outgoingLight += vec3(1.0, 0.72, 0.36) * lit * storm * (${windows === "tower" ? "0.5 + 0.5" : "0.25 + 0.6"} * dice(cell + 3.1));`
            : ""
        }
        #include <opaque_fragment>`,
      );
    // The haze takes the exact colour of the page, so it goes in after the picture's own colour corrections.
    if (haze) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uCalm, uDark, storm), smoothstep(12.0, 46.0, length(vPlace.xz)));`,
      );
    }
  };
  material.customProgramCacheKey = () => [dim, !!uLean, windows, haze].join();
  return material;
}

// ---- Tower

const HALF = 1.8;
/** A square with round corners, as a distance from the middle at an angle. */
const plan = (a: number) => HALF / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** 0.2;

/** The edge of a floor at an angle. Each floor is turned a little from the one below, and the top is slimmer. */
function edge(floor: number, a: number, out = 1): Point {
  const up = floor / FLOORS;
  const r = plan(a - up * 1.05) * (1 - 0.13 * up * up) * out;
  return [r * Math.sin(a), r * Math.cos(a)];
}

const ahead = ([x, z]: Point) => x * AHEAD[0] + z * AHEAD[1];
type Side = "whole" | "back" | "front";

/** A closed curve, or the part of it on one side of the cut, ending exactly on the cut. */
function trimmed(points: Point[], side: Side): Point[] {
  if (side === "whole") return points;
  const keep = (p: Point) => (side === "front" ? ahead(p) > CUT : ahead(p) <= CUT);
  const n = points.length;
  const first = points.findIndex((p, i) => keep(p) && !keep(points[(i + n - 1) % n]!));
  if (first < 0) return keep(points[0]!) ? points : [];
  const meet = (a: Point, b: Point): Point => {
    const t = (CUT - ahead(a)) / (ahead(b) - ahead(a));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const run: Point[] = [meet(points[(first + n - 1) % n]!, points[first]!)];
  let i = first;
  for (; keep(points[i % n]!); i++) run.push(points[i % n]!);
  run.push(meet(points[(i - 1) % n]!, points[i % n]!));
  return run;
}

const ringAt = (of: (a: number) => Point, count: number) => Array.from({ length: count }, (_, i) => of((i / count) * TAU));

/** The glass of one floor, with a cell number for every window. */
function glazing(floor: number, side: Side, tall = FLOOR): BufferGeometry[] {
  const count = 72;
  const all = ringAt((a) => edge(floor, a), count);
  const run = trimmed(all, side);
  if (run.length < 2) return [];
  const line = side === "whole" ? [...run, run[0]!] : run;
  const y0 = floor * FLOOR + 0.06;
  const y1 = floor * FLOOR + tall;
  const position: number[] = [];
  const cell: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  line.forEach(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)]!;
    const [bx, bz] = line[Math.min(line.length - 1, i + 1)]!;
    const size = Math.hypot(bx - ax, bz - az);
    const turn = (Math.atan2(x, z) / TAU + 1) % 1;
    const u = (side === "whole" && i === line.length - 1 ? 1 : turn) * count;
    for (const y of [y0, y1]) {
      position.push(x, y, z);
      normal.push(-(bz - az) / size, 0, (bx - ax) / size);
      cell.push(u, floor + (y === y0 ? 0.001 : 0.999));
    }
    if (i) {
      const k = i * 2;
      index.push(k - 2, k, k - 1, k, k + 1, k - 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  // Angles here run clockwise seen from above, so the outward side is the other one.
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal).map((v) => -v), 3));
  geometry.setAttribute("aCell", new BufferAttribute(new Float32Array(cell), 2));
  geometry.setIndex(index);
  return [geometry];
}

/** One floor plate, cut and with a hole in the middle if there is one. */
function plate(floor: number, side: Side, hole: number, thick = 0.065): BufferGeometry[] {
  const outer = trimmed(ringAt((a) => edge(floor, a, 1.035), 72), side);
  if (outer.length < 3) return [];
  const flat = (points: Point[]) => points.map(([x, z]): Point => [x, -z]);
  const inner = hole ? trimmed(ringAt((a) => [hole * Math.sin(a), hole * Math.cos(a)], 72), side) : [];
  const shapes: Shape[] = [];
  if (side === "whole" || !inner.length) {
    const shape = path(new Shape(), flat(outer));
    if (inner.length) shape.holes.push(path(new Shape(), flat(inner)));
    shapes.push(shape);
  } else shapes.push(path(new Shape(), flat([...outer, ...inner.reverse()])));
  return [
    new ExtrudeGeometry(shapes, { depth: thick, bevelEnabled: false, curveSegments: 1 })
      .rotateX(-Math.PI / 2)
      .translate(0, floor * FLOOR, 0),
  ];
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const holeAt = (floor: number) => (floor > HALL && floor < CEILING ? HOLE : 0);

export type Tower = {
  root: Group;
  /** `x` is the lean at the top. `open` 1 takes the front off the hall. `near` leaves out what is far below. */
  show(x: number, open: number, near: boolean): void;
};

export function makeTower(weather: Weather): Tower {
  const root = new Group();
  const uLean = { value: 0 };
  const glass = (opacity: number) =>
    dress(
      new MeshStandardMaterial({
        color: "#6f9a94", roughness: 0.16, metalness: 0.55, envMapIntensity: 1.1,
        side: DoubleSide, transparent: opacity < 1, opacity, depthWrite: opacity === 1,
      }),
      { weather, dim: 0.62, uLean, windows: opacity === 1 ? "tower" : undefined },
    );
  const white = () => dress(new MeshLambertMaterial({ color: "#eef1ea" }), { weather, dim: 0.66, uLean });
  const add = (into: Group, geometry: BufferGeometry, material: Material, shadow = true) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.frustumCulled = false;
    into.add(mesh);
    return mesh;
  };

  const solid = [...range(0, HALL), ...range(CEILING + 1, FLOORS)];
  const clear = range(HALL, CEILING + 1);
  const DEEP = HALL - 9;
  const lower = new Group();
  for (const [group, a, b] of [[lower, 0, DEEP], [root, DEEP, HALL]] as const) {
    add(group, merged(range(a, b).flatMap((f) => glazing(f, "whole"))), glass(1));
    add(group, merged(range(a, b === HALL ? HALL + 1 : b).flatMap((f) => plate(f, "whole", 0))), white());
  }
  const tops = (side: Side) => [
    ...range(HALL + 1, FLOORS + 1).flatMap((f) => plate(f, side, holeAt(f))),
  ];
  const back = new Group();
  const front = new Group();
  for (const [group, side] of [[back, "back"], [front, "front"]] as const) {
    add(group, merged(solid.filter((f) => f > HALL).flatMap((f) => glazing(f, side))), glass(1));
    add(group, merged(clear.flatMap((f) => glazing(f, side))), glass(0.3), false).renderOrder = 3;
    add(group, merged([...glazing(FLOORS, side, 0.26)]), glass(0.55), false).renderOrder = 3;
    add(group, merged(tops(side)), white());
  }
  // The cut faces, painted like the walls on an architect's section.
  const flatAt = (x: number, y: number, w: number, h: number) =>
    new BoxGeometry(w, h, 0.006).translate(x, y, CUT + 0.002).rotateY(FACING);
  const across = ([x, z]: Point) => x * AHEAD[1] - z * AHEAD[0];
  const faces = range(HALL + 1, FLOORS + 1).flatMap((f) => {
    const ends = (points: Point[]) => {
      const run = trimmed(points, "back");
      return [across(run[0]!), across(run.at(-1)!)].sort((a, b) => a - b) as [number, number];
    };
    const [left, right] = ends(ringAt((a) => edge(f, a, 1.035), 72));
    const hole = holeAt(f) ? Math.sqrt(HOLE ** 2 - CUT ** 2) : 0;
    const y = f * FLOOR + 0.0325;
    return hole
      ? [flatAt((left - hole) / 2, y, -hole - left, 0.075), flatAt((right + hole) / 2, y, right - hole, 0.075)]
      : [flatAt((left + right) / 2, y, right - left, 0.075)];
  });
  const paint = dress(new MeshBasicMaterial({ color: "#f3f7ef", toneMapped: false }), { weather, dim: 0, uLean });
  const cut = add(back, merged(faces), paint, false);
  root.add(lower, back, front);

  return {
    root,
    show(x, open, near) {
      uLean.value = x;
      lower.visible = !near;
      front.visible = open < 0.995;
      front.position.set(AHEAD[0] * open * 2.4, 0, AHEAD[1] * open * 2.4);
      cut.visible = open > 0.004;
    },
  };
}

/** The tower as it would move without the ball: floor plates only, see-through. */
export function makeGhost(weather: Weather) {
  const uLean = { value: 0 };
  const material = dress(
    new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }),
    { weather, dim: 0, uLean },
  );
  const root = new Mesh(merged(range(0, FLOORS + 1).filter((f) => f % 2 === 0).flatMap((f) => plate(f, "whole", 0, 0.05))), material);
  root.frustumCulled = false;
  root.renderOrder = 4;
  return {
    root,
    show(x: number, solid: number) {
      uLean.value = x;
      root.visible = solid > 0.004;
      material.opacity = solid * 0.4;
    },
  };
}

// ---- The ball and what holds it

const UP = new Vector3(0, 1, 0);
const from = new Vector3();
const to = new Vector3();
const along = new Vector3();

/** Lays a cylinder of length 1 between two points. */
function lay(object: Object3D, a: Vector3, b: Vector3) {
  along.subVectors(b, a);
  const length = along.length();
  object.position.copy(a);
  object.quaternion.setFromUnitVectors(UP, along.divideScalar(length));
  object.scale.y = length;
}

const PLATES = 23;
const COLD = new Color("#f4f6f2");
const HOT = new Color("#ff4a12");

export function makeHall(weather: Weather) {
  const root = new Group();
  const make = (geometry: BufferGeometry, color: string, metalness: number, roughness: number, dim = 0.25) => {
    const mesh = new Mesh(
      geometry,
      dress(new MeshStandardMaterial({ color, metalness, roughness }), { weather, dim }),
    );
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };

  // A ball of round steel plates, each a little wider or narrower than the last.
  const ball = new Group();
  const steps = Array.from({ length: PLATES }, (_, i) => {
    const low = -1 + (i * 2) / PLATES;
    const high = low + 2 / PLATES;
    const r = Math.sqrt(1 - ((low + high) / 2) ** 2);
    const groove = r - 0.022;
    return crisp([[0, low], [groove, low], [groove, low + 0.006], [r, low + 0.006], [r, high - 0.006], [groove, high - 0.006], [groove, high], [0, high]]);
  });
  const steel = make(turned(steps.flat(), 96).rotateX(-Math.PI / 2), "#f7b02c", 0.82, 0.3, 0);
  const strap = (turn: number) => new TorusGeometry(1.03, 0.05, 10, 48, Math.PI).rotateZ(Math.PI).rotateY(turn);
  const lugs = [0, 1, 2, 3].map((i) => new BoxGeometry(0.16, 0.2, 0.3).translate(1.06, 0.02, 0).rotateY((i * Math.PI) / 2 + Math.PI / 4));
  const cradle = make(merged([strap(Math.PI / 4), strap(-Math.PI / 4)]), "#20302d", 0.5, 0.4);
  const brackets = make(merged(lugs), "#20302d", 0.5, 0.4);
  const pin = make(new CylinderGeometry(0.1, 0.1, 0.3, 24).translate(0, -1.12, 0), "#20302d", 0.5, 0.4);
  ball.add(steel, cradle, brackets, pin);
  root.add(ball);

  const cable = new CylinderGeometry(0.0065, 0.0065, 1, 10).translate(0, 0.5, 0);
  const cables = Array.from({ length: 8 }, () => make(cable, "#dfe8e4", 0.6, 0.35, 0.1));
  root.add(...cables);

  const body = new CylinderGeometry(0.036, 0.036, 1, 24).translate(0, 0.5, 0);
  const rod = new CylinderGeometry(0.015, 0.015, 1, 16).translate(0, 0.5, 0);
  const joint = new SphereGeometry(0.045, 20, 14);
  const pistonList = Array.from({ length: 8 }, () => ({
    body: make(body, "#f4f6f2", 0.1, 0.4, 0.2),
    rod: make(rod, "#c4d2cc", 0.9, 0.2, 0.1),
    foot: make(joint, "#20302d", 0.5, 0.4),
  }));
  pistonList.forEach((piston) => root.add(piston.body, piston.rod, piston.foot));

  // A ring round the pin stops the ball if it ever swings too far.
  const ring = new Group();
  ring.add(make(new TorusGeometry(0.3, 0.02, 14, 72).rotateX(Math.PI / 2), "#20302d", 0.5, 0.4));
  root.add(ring);

  const floorY = HALL * FLOOR + 0.065;
  const ceilingY = CEILING * FLOOR;
  const beams = make(
    merged([0, 1].map((i) => new BoxGeometry(2.3, 0.1, 0.12).translate(0, ceilingY - 0.05, 0).rotateY((i * Math.PI) / 2 + Math.PI / 4))),
    "#20302d", 0.3, 0.5,
  );
  // A rail along the edge of each gallery, and a few people, to show the size.
  const rails: BufferGeometry[] = [];
  const people: BufferGeometry[] = [];
  for (let floor = HALL + 1; floor < CEILING; floor++) {
    const y = floor * FLOOR + 0.065;
    const run = trimmed(ringAt((a) => [(HOLE + 0.03) * Math.sin(a), (HOLE + 0.03) * Math.cos(a)], 72), "back");
    run.slice(1).forEach(([x, z], i) => {
      const [px, pz] = run[i]!;
      const bar = new CylinderGeometry(0.006, 0.006, Math.hypot(x - px, z - pz), 6).rotateX(Math.PI / 2);
      rails.push(bar.rotateY(Math.atan2(x - px, z - pz)).translate((x + px) / 2, y + 0.11, (z + pz) / 2));
      if (i % 3 === 0) rails.push(new CylinderGeometry(0.004, 0.004, 0.11, 6).translate(x, y + 0.055, z));
    });
  }
  const person = (floor: number, a: number, r: number) => {
    const [x, z, y] = [r * Math.sin(a), r * Math.cos(a), floor * FLOOR + 0.065];
    people.push(new CapsuleGeometry(0.024, 0.09, 6, 14).translate(x, y + 0.07, z));
    people.push(new SphereGeometry(0.019, 14, 10).translate(x, y + 0.156, z));
  };
  person(72, 2.7, 1.2);
  person(72, 2.52, 1.2);
  person(73, -2.2, 1.18);
  person(74, 3.5, 1.2);
  person(74, 3.62, 1.24);
  person(71, -1.95, 1.22);
  person(75, 2.2, 1.2);
  root.add(
    beams,
    make(merged(rails), "#f4f6f2", 0.2, 0.5, 0.15),
    make(merged(people), "#14211f", 0, 0.8, 0.1),
  );

  /** Fixed ends of things, before the tower leans. */
  const quarter = (i: number) => (i * Math.PI) / 2 + Math.PI / 4;

  return {
    root,
    ball,
    /**
     * `x` is the lean at the top. `swing` is how far the ball is from the middle of the hall, `cable` the length
     * of its cables and `size` its radius. `glow` heats the pistons.
     */
    show(x: number, swing: number, cable: number, size: number, glow: number, rise: number) {
      root.visible = rise > 0.98;
      root.position.x = x * lean(ceilingY);
      const pivot = ceilingY - 0.04;
      const y = pivot - Math.sqrt(cable * cable - swing * swing);
      ball.position.set(swing, y, 0);
      ball.scale.setScalar(size);
      cables.forEach((mesh, i) => {
        const a = quarter(i >> 1);
        const off = (i & 1 ? 1 : -1) * 0.11 * size;
        const px = 1.07 * size * Math.cos(a) + off * Math.sin(a);
        const pz = 1.07 * size * Math.sin(a) - off * Math.cos(a);
        lay(mesh, from.set(px + swing, y + 0.1 * size, pz), to.set(px, pivot + 0.02, pz));
      });
      pistonList.forEach((piston, i) => {
        const a = (i / 8) * TAU + Math.PI / 8;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        from.set(0.84 * c, floorY + 0.05, 0.84 * s);
        to.set(swing + size * 0.8 * c, y - size * 0.6, size * 0.8 * s);
        piston.foot.position.copy(from);
        const reach = to.clone();
        lay(piston.rod, from, reach);
        const { quaternion } = piston.rod;
        piston.body.position.copy(from);
        piston.body.quaternion.copy(quaternion);
        piston.body.scale.y = 0.34;
        // The ones in line with the swing do most of the work.
        piston.body.material.color.lerpColors(COLD, HOT, glow * (0.15 + 0.85 * c * c));
      });
      ring.position.set(0, Math.max(floorY + 0.03, y - size * 1.2), 0);
    },
  };
}

// ---- City

/** The same city every time. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

export function makeCity(weather: Weather) {
  const root = new Group();
  const roll = dice(4127);
  const spots: Matrix4[] = [];
  const turn = new Quaternion();
  const STREET = 3.5;
  for (let i = -15; i <= 15; i++) {
    for (let k = -15; k <= 15; k++) {
      const [cx, cz] = [i * STREET, k * STREET];
      const away = Math.hypot(cx, cz);
      if (away < 5 || away > 44) continue;
      // Each block holds up to four buildings round a yard.
      for (const [dx, dz] of [[-0.68, -0.68], [0.68, -0.68], [-0.68, 0.68], [0.68, 0.68]] as const) {
        if (roll() < 0.12) continue;
        const w = 0.85 + roll() * 0.4;
        const d = 0.85 + roll() * 0.4;
        const tall = roll() ** 3 * 9 * Math.exp(-away / 34);
        const h = 0.7 + roll() * 1.7 + tall;
        spots.push(new Matrix4().compose(new Vector3(cx + dx, 0, cz + dz), turn, new Vector3(w, h, d)));
      }
    }
  }
  const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const houses = new InstancedMesh(
    box,
    dress(new MeshLambertMaterial({ color: "#dfe8e0" }), { weather, dim: 0.76, windows: "city", haze: true }),
    spots.length,
  );
  spots.forEach((at, i) => houses.setMatrixAt(i, at));
  houses.castShadow = houses.receiveShadow = true;
  houses.frustumCulled = false;
  const ground = new Mesh(
    new CircleGeometry(46.5, 72).rotateX(-Math.PI / 2),
    dress(new MeshLambertMaterial({ color: "#c6d8cc" }), { weather, dim: 0.72, haze: true }),
  );
  ground.receiveShadow = true;
  // Drawn after what stands on it, so hidden ground costs nothing.
  ground.renderOrder = 1;
  root.add(ground, houses);
  return { root };
}

// ---- Wind

const STREAKS = 300;
const POINTS = 22;
/** Seconds between the points of a trail. */
const BEAT = 0.045;
/** The wind is drawn at this height. */
export const PLANE = 24.1;
const FAR = 11;

export function makeWind(eddies: { period: number; speed: number }) {
  const roll = dice(977);
  const x = new Float32Array(STREAKS * POINTS);
  const z = new Float32Array(STREAKS * POINTS);
  const age = new Float32Array(STREAKS);
  const life = new Float32Array(STREAKS);
  const position = new Float32Array(STREAKS * POINTS * 6);
  const alpha = new Float32Array(STREAKS * POINTS * 2);
  const index: number[] = [];
  for (let i = 0; i < STREAKS; i++) {
    for (let k = 0; k < POINTS - 1; k++) {
      const v = (i * POINTS + k) * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geometry = new BufferGeometry();
  const places = new BufferAttribute(position, 3).setUsage(DynamicDrawUsage);
  const fades = new BufferAttribute(alpha, 1).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", places);
  geometry.setAttribute("aAlpha", fades);
  geometry.setIndex(index);
  const uShow = { value: 0 };
  const root = new Mesh(
    geometry,
    new ShaderMaterial({
      uniforms: { uShow },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: "attribute float aAlpha; varying float vAlpha; void main() { vAlpha = aAlpha; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float uShow; varying float vAlpha; void main() { gl_FragColor = vec4(0.88, 0.97, 0.93, vAlpha * uShow); }",
    }),
  );
  root.frustumCulled = false;
  root.renderOrder = 5;

  const plant = (i: number, anywhere: boolean) => {
    const px = (roll() * 2 - 1) * 8.5;
    const pz = anywhere ? (roll() * 2 - 1) * FAR : FAR * (0.55 + roll() * 0.45);
    for (let k = 0; k < POINTS; k++) {
      x[i * POINTS + k] = px;
      z[i * POINTS + k] = pz;
    }
    age[i] = 0;
    life[i] = 2.4 + roll() * 3.4;
  };
  for (let i = 0; i < STREAKS; i++) plant(i, true);

  let beat = 0;
  const step = (time: number, seconds: number) => {
    beat += seconds;
    const shift = beat >= BEAT;
    if (shift) beat %= BEAT;
    for (let i = 0; i < STREAKS; i++) {
      const at = i * POINTS;
      const [vx, vz] = velocity(x[at]!, z[at]!, time, eddies);
      const mx = x[at]! + vx * seconds * 0.5;
      const mz = z[at]! + vz * seconds * 0.5;
      const [wx, wz] = velocity(mx, mz, time, eddies);
      if (shift) {
        x.copyWithin(at + 1, at, at + POINTS - 1);
        z.copyWithin(at + 1, at, at + POINTS - 1);
      }
      x[at] = x[at]! + wx * seconds;
      z[at] = z[at]! + wz * seconds;
      age[i] = age[i]! + seconds;
      if (age[i]! > life[i]! || z[at]! < -FAR * 1.25) plant(i, false);
    }
  };

  return {
    root,
    /** `x` is how far the tower has moved at the height of the wind. */
    show(solid: number, lean: number) {
      root.visible = solid > 0.004;
      uShow.value = solid;
      if (!root.visible) return;
      for (let i = 0; i < STREAKS; i++) {
        const at = i * POINTS;
        const seen = Math.min(1, age[i]! / 0.5, (life[i]! - age[i]!) / 0.6);
        for (let k = 0; k < POINTS; k++) {
          const here = at + k;
          const a = at + Math.max(0, k - 1);
          const b = at + Math.min(POINTS - 1, k + 1);
          const dx = x[a]! - x[b]!;
          const dz = z[a]! - z[b]!;
          const size = Math.hypot(dx, dz) || 1;
          const part = 1 - k / (POINTS - 1);
          const wide = (0.014 + 0.04 * part) * Math.min(1, size * 40);
          // The air close to the tower goes along with it.
          const px = x[here]! + lean * Math.exp(-(x[here]! ** 2 + z[here]! ** 2) / 14);
          const pz = z[here]!;
          const v = here * 6;
          position[v] = px - (dz / size) * wide;
          position[v + 2] = pz + (dx / size) * wide;
          position[v + 3] = px + (dz / size) * wide;
          position[v + 5] = pz - (dx / size) * wide;
          position[v + 1] = position[v + 4] = PLANE;
          const rim = Math.min(1, (FAR * 1.2 - Math.abs(pz)) / 3, (9 - Math.abs(px)) / 2);
          alpha[here * 2] = alpha[here * 2 + 1] = Math.max(0, part ** 1.4 * seen * rim);
        }
      }
      places.needsUpdate = fades.needsUpdate = true;
    },
    step,
  };
}
