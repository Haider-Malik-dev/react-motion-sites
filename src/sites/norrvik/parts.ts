/** Builds the drive and the arm as meshes. The axis of the drive is z, and its front is at z = 0. */

import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { billet, COLUMN, ELBOW, FLOOR, links, type Moment, TOOL } from "./arm";
import { ballCircle, cupAngle, cupRoot, cupTeeth, gear, plugRadius, type Point, ringTeeth, wallInside } from "./gear";

const DYE = new Color("#1b3fb8");
const TAU = Math.PI * 2;

const steel = (colour: string, roughness: number, metalness = 1) =>
  new MeshStandardMaterial({ color: colour, roughness, metalness });

/** Metal finished on a lathe: the fine rings left by the tool stretch its highlights. */
const latheSteel = (colour: string, roughness: number) =>
  new MeshPhysicalMaterial({ color: colour, roughness, metalness: 1, anisotropy: 0.75 });

type Turn = [r: number, z: number][];

/** Turns a profile round the z axis, like a lathe. Each run is smooth; edges between runs stay sharp. */
function turned(runs: Turn[], segments = 128): BufferGeometry {
  const pieces = runs.map((run) => new LatheGeometry(run.map(([r, z]) => new Vector2(Math.max(r, 1e-4), z)), segments));
  const whole = mergeGeometries(pieces)!;
  pieces.forEach((piece) => piece.dispose());
  return whole.rotateX(Math.PI / 2);
}

/** Every straight line of a profile as its own run, so all its edges are crisp. */
const crisp = (profile: Turn): Turn[] => profile.slice(1).map((point, i) => [profile[i]!, point]);

/** A quarter circle for rounding an edge, from angle `a` to `b`. */
const fillet = (r: number, z: number, size: number, a: number, b: number): Turn =>
  Array.from({ length: 9 }, (_, i) => {
    const at = a + ((b - a) * i) / 8;
    return [r + size * Math.cos(at), z + size * Math.sin(at)];
  });

/** A closed cylinder with rounded ends, from z = a to z = b. */
const drum = (r: number, a: number, b: number, round = 0.12, segments = 64) =>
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

const path = <T extends Path>(into: T, points: Point[]): T => {
  into.setFromPoints(points.map(([x, y]) => new Vector2(x, y)));
  return into;
};

const circle = (r: number, count = 180, x = 0, y = 0): Point[] =>
  Array.from({ length: count }, (_, i) => [x + r * Math.cos((i / count) * TAU), y + r * Math.sin((i / count) * TAU)]);

type Bend = { bend: { value: number }; motor: { value: number }; dye: { value: number } };

type Flex = {
  uniforms: Bend;
  /** Pitch radius, for how far the rim slides along itself. */
  radius: number;
  /** z where the wall stops bending, and z where it bends in full. */
  from: number;
  to: number;
  /** Radii between which the dye may show. */
  teeth: [number, number];
};

/** Lets a material bend into the plug's oval, and take dye where the teeth touch. */
function flexing(material: MeshStandardMaterial, { uniforms, radius, from, to, teeth }: Flex) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uBend: uniforms.bend,
      uMotor: uniforms.motor,
      uDye: uniforms.dye,
      uDyeColour: { value: DYE },
      uShape: { value: [radius, from, to] },
      uTeeth: { value: teeth },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uBend, uMotor, uShape[3];
        varying float vNear, vRound;`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        `#include <beginnormal_vertex>
        float pr = length(position.xy);
        float pa = atan(position.y, position.x);
        float amount = uBend * clamp((position.z - uShape[1]) / (uShape[2] - uShape[1]), 0.0, 1.0);
        float off = 2.0 * (pa - uMotor);
        vNear = cos(off);
        vRound = pr;
        vec2 outward = vec2(cos(pa), sin(pa));
        objectNormal.xy += vec2(-outward.y, outward.x) * dot(objectNormal.xy, outward) * 2.0 * amount * sin(off) / max(pr, 0.1);`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
        float bentAngle = pa - amount * sin(off) / (2.0 * uShape[0]);
        transformed.xy = (pr + amount * cos(off)) * vec2(cos(bentAngle), sin(bentAngle));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uDye;
        uniform float uTeeth[2];
        uniform vec3 uDyeColour;
        varying float vNear, vRound;`,
      )
      .replace(
        "#include <metalnessmap_fragment>",
        `#include <metalnessmap_fragment>
        float dyed = uDye * smoothstep(0.5, 0.92, vNear) * step(uTeeth[0], vRound) * step(vRound, uTeeth[1]);
        diffuseColor.rgb = mix(diffuseColor.rgb, uDyeColour, dyed);
        metalnessFactor = mix(metalnessFactor, 0.0, dyed);
        roughnessFactor = mix(roughnessFactor, 0.42, dyed);`,
      );
  };
  return material;
}

/** Cap screws in a circle: a dark recess, a head, and a hex socket. */
function screws(count: number, circleRadius: number, size: number, z: number, phase = 0): Group {
  const group = new Group();
  const place = (geometry: BufferGeometry, material: MeshStandardMaterial, dz: number) => {
    const mesh = new InstancedMesh(geometry.rotateX(Math.PI / 2), material, count);
    for (let i = 0; i < count; i++) {
      const a = ((i + phase) / count) * TAU;
      mesh.setMatrixAt(i, new Matrix4().makeTranslation(circleRadius * Math.cos(a), circleRadius * Math.sin(a), z + dz));
    }
    group.add(mesh);
  };
  place(new CylinderGeometry(size * 1.32, size * 1.32, 0.004, 28), steel("#22282d", 0.8, 0.4), 0.002);
  place(new CylinderGeometry(size * 0.94, size, size * 0.5, 28), steel("#5b646b", 0.34), size * 0.12);
  place(new CylinderGeometry(size * 0.48, size * 0.48, 0.004, 6), steel("#15191d", 0.9, 0.2), size * 0.37 + 0.003);
  return group;
}

export const CUP_LENGTH = 1.25;
const TOOTH_FRONT = -0.03;
const TOOTH_BACK = -0.37;
const BALLS = 25;

export type Drive = {
  root: Group;
  plug: Group;
  cup: Group;
  ring: Group;
  update: (motor: number, apart: number, dye: number) => void;
};

export function makeDrive(ratio: number): Drive {
  const g = gear(ratio);
  const root = new Group();
  const plug = new Group();
  const cup = new Group();
  const ring = new Group();
  root.add(plug, cup, ring);

  const uniforms = (): Bend => ({ bend: { value: g.bend }, motor: { value: 0 }, dye: { value: 0 } });
  const cupBend = uniforms();
  const raceBend = uniforms();
  const cageBend = uniforms();

  // The ring.
  const inner = path(new Shape(), circle(1.125));
  inner.holes.push(path(new Path(), ringTeeth(g)));
  const ringInner = new Mesh(
    new ExtrudeGeometry(inner, { depth: 0.4, bevelEnabled: false }).translate(0, 0, -0.4),
    steel("#ccd3d7", 0.32),
  );
  const ringBody = new Mesh(
    turned(
      crisp([
        [1.12, -0.42], [1.4, -0.42], [1.43, -0.39], [1.43, -0.2], [1.5, -0.2], [1.52, -0.18],
        [1.52, -0.03], [1.49, 0], [1.2, 0], [1.18, -0.02], [1.12, -0.02],
      ]),
      180,
    ),
    latheSteel("#c4ccd1", 0.38),
  );
  ring.add(ringInner, ringBody, screws(12, 1.345, 0.052, 0, 0.5));

  // The cup.
  const wallIn = wallInside(g);
  const wallOut = cupRoot(g) - 0.004;
  const back = -CUP_LENGTH;
  const cupShape = { uniforms: cupBend, radius: g.cupRadius, from: back + 0.1, to: TOOTH_BACK, teeth: [cupRoot(g) - 0.002, 9] as [number, number] };
  const toothed = path(new Shape(), cupTeeth(g));
  toothed.holes.push(path(new Path(), circle(wallIn)));
  cup.add(
    new Mesh(
      new ExtrudeGeometry(toothed, { depth: TOOTH_FRONT - TOOTH_BACK, bevelEnabled: false }).translate(0, 0, TOOTH_BACK),
      flexing(steel("#e3e7e8", 0.26), cupShape),
    ),
  );
  const wall = flexing(latheSteel("#c9d0d4", 0.36), { ...cupShape, teeth: [8, 9] });
  wall.side = DoubleSide;
  const wallProfile: Turn[] = [
    [[0.46, back], [wallOut - 0.14, back]],
    fillet(wallOut - 0.14, back + 0.14, 0.14, -Math.PI / 2, 0),
    [[wallOut, back + 0.14], [wallOut, back + 0.4], [wallOut, back + 0.6], [wallOut, TOOTH_BACK + 0.01]],
    [[wallIn, TOOTH_BACK], [wallIn, back + 0.14]],
    fillet(wallIn - 0.12, back + 0.145, 0.12, 0, -Math.PI / 2),
    [[wallIn - 0.12, back + 0.025], [0.46, back + 0.025]],
  ];
  cup.add(new Mesh(turned(wallProfile, 200), wall));
  cup.add(
    new Mesh(
      turned(
        crisp([
          [0.2, back - 0.1], [0.44, back - 0.1], [0.47, back - 0.07], [0.47, back + 0.09], [0.44, back + 0.12],
          [0.2, back + 0.12], [0.2, back - 0.1],
        ]),
        96,
      ),
      latheSteel("#c6ced2", 0.34),
    ),
    screws(8, 0.33, 0.045, back + 0.12),
  );

  // The plug: an oval cam in a ball bearing thin enough to take its shape.
  const raceOut = wallIn - 0.004;
  const ballsAt = ballCircle(g);
  const raceShape = { uniforms: raceBend, radius: g.cupRadius, from: -9, to: -8, teeth: [8, 9] as [number, number] };
  const race = new Mesh(
    turned(crisp([
      [raceOut - 0.045, -0.33], [raceOut - 0.01, -0.33], [raceOut, -0.32], [raceOut, -0.08],
      [raceOut - 0.01, -0.07], [raceOut - 0.045, -0.07], [raceOut - 0.045, -0.33],
    ]), 180),
    flexing(steel("#e4e8ea", 0.16), raceShape),
  );
  const cageRing = path(new Shape(), circle(ballsAt + 0.036));
  cageRing.holes.push(path(new Path(), circle(ballsAt - 0.036)));
  const cage = new Mesh(
    new ExtrudeGeometry(cageRing, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.27),
    flexing(steel("#d3a350", 0.36), { ...raceShape, uniforms: cageBend }),
  );
  const balls = new InstancedMesh(new SphereGeometry(0.064, 24, 16), steel("#f2f4f5", 0.08), BALLS);

  const cam = new Group();
  const oval = path(
    new Shape(),
    Array.from({ length: 220 }, (_, i) => {
      const a = (i / 220) * TAU;
      const r = plugRadius(g) + g.bend * Math.cos(2 * a);
      return [r * Math.cos(a), r * Math.sin(a)] as Point;
    }),
  );
  const key = 0.05;
  const bore = circle(0.17, 60).filter(([x, y]) => !(y > 0 && Math.abs(x) < key));
  const top = bore.findIndex(([x, y]) => y > 0 && x < 0);
  bore.splice(top, 0, [key, 0.16], [key, 0.225], [-key, 0.225], [-key, 0.16]);
  oval.holes.push(path(new Path(), bore));
  for (const side of [0, 1, 2, 3]) {
    const a = Math.PI / 4 + (side * Math.PI) / 2;
    oval.holes.push(path(new Path(), circle(0.115, 40, 0.47 * Math.cos(a), 0.47 * Math.sin(a))));
  }
  const dark = steel("#5a6772", 0.36);
  cam.add(
    new Mesh(
      new ExtrudeGeometry(oval, { depth: 0.24, bevelThickness: 0.018, bevelSize: 0.014, bevelOffset: -0.014, bevelSegments: 2 })
        .translate(0, 0, -0.32),
      dark,
    ),
    new Mesh(turned(crisp([[0.17, -0.1], [0.3, -0.1], [0.3, 0.02], [0.28, 0.04], [0.19, 0.04], [0.17, 0.02], [0.17, -0.1]]), 72), dark),
  );
  // Two dots of dye mark the long axis of the oval.
  for (const side of [1, -1]) {
    const dot = new Mesh(new CylinderGeometry(0.036, 0.036, 0.004, 28).rotateX(Math.PI / 2), steel("#2a50cf", 0.5, 0));
    dot.position.set(side * (plugRadius(g) - 0.09), 0, -0.06);
    cam.add(dot);
  }
  plug.add(race, cage, balls, cam);

  const at = new Matrix4();
  const update = (motor: number, apart: number, dye: number) => {
    const turnedBack = cupAngle(g, motor);
    cam.rotation.z = motor;
    cup.rotation.z = turnedBack;
    cupBend.motor.value = motor - turnedBack;
    raceBend.motor.value = motor;
    cageBend.motor.value = motor;
    cupBend.dye.value = dye;
    // The rim springs back to round once the plug is out of it.
    cupBend.bend.value = g.bend * (1 - Math.min(1, Math.max(0, (apart - 0.1) / 0.25)));
    const carried = (motor * plugRadius(g)) / (plugRadius(g) + raceOut);
    for (let i = 0; i < BALLS; i++) {
      const a = carried + (i / BALLS) * TAU;
      const r = ballsAt + g.bend * Math.cos(2 * (a - motor));
      balls.setMatrixAt(i, at.makeTranslation(r * Math.cos(a), r * Math.sin(a), -0.2));
    }
    balls.instanceMatrix.needsUpdate = true;
    plug.position.z = apart * 1.55;
    cup.position.z = apart * -0.85;
    ring.position.z = apart * 0.35;
  };
  update(0, 0, 0);
  return { root, plug, cup, ring, update };
}

export type Arm = {
  root: Group;
  setReach: (reach: number) => void;
  setLoad: (kg: number) => void;
  pose: (now: Moment, straight: number) => void;
  /** Where the middle of the load is, in the arm's own space. */
  load: Group;
};

/** The base's vertical axis runs behind the drive. */
const BASE_Z = -3.55;

export function makeArm(): Arm {
  const paint = new MeshPhysicalMaterial({ color: "#e2e7ea", roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const trim = steel("#2b343c", 0.42, 0.7);
  const bright = steel("#b9c1c6", 0.3);

  const root = new Group();
  const add = (to: Group, geometry: BufferGeometry, material: MeshStandardMaterial) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  };
  const upright = (geometry: BufferGeometry) => geometry.rotateX(-Math.PI / 2);
  const along = (geometry: BufferGeometry) => geometry.rotateY(Math.PI / 2);

  // Foot and column. These do not turn.
  const foot = new Group();
  foot.position.z = BASE_Z;
  root.add(foot);
  add(foot, upright(drum(2.7, FLOOR, FLOOR + 0.5, 0.1)), trim);
  add(foot, upright(drum(COLUMN, FLOOR + 0.5, -2.45, 0.1)), paint);
  add(foot, upright(drum(1.6, -2.46, -2.3, 0.02)), trim);

  // Everything above turns with the base joint.
  const turret = new Group();
  turret.position.z = BASE_Z;
  root.add(turret);
  const body = new Group();
  body.position.z = -BASE_Z;
  turret.add(body);
  add(turret, upright(drum(COLUMN, -2.3, 0.2, 0.2)), paint);
  add(turret, upright(drum(1.45, 0.1, 0.62, 0.16)), trim);
  add(body, drum(COLUMN, BASE_Z - 1.9, -1.95, 0.16), paint);
  add(body, drum(1.4, BASE_Z - 2.25, BASE_Z - 1.8, 0.14), trim);

  // Upper arm. Its shoulder housing is open at the front, so the drive shows.
  const upper = new Group();
  body.add(upper);
  add(upper, drum(1.62, -1.96, -1.84, 0.02), trim);
  add(
    upper,
    turned(
      [
        [[0, -1.84], [1.6, -1.84]],
        fillet(1.6, -1.7, 0.14, -Math.PI / 2, 0),
        [[1.74, -1.7], [1.74, 0.12]],
        fillet(1.68, 0.12, 0.06, 0, Math.PI / 2),
        [[1.68, 0.18], [1.6, 0.18]],
        [[1.6, 0.18], [1.55, 0.1]],
        [[1.55, 0.1], [1.55, -1.5]],
        [[1.55, -1.5], [0, -1.5]],
      ],
      96,
    ),
    paint,
  );
  const upperTube = add(upper, along(drum(1.12, 0, 1, 0.001)), paint);
  const upperBand = add(upper, along(drum(1.15, 0, 0.16, 0.02)), trim);

  // Forearm, bolted behind the elbow.
  const elbow = new Group();
  upper.add(elbow);
  add(elbow, drum(ELBOW, -1.84, 0.02, 0.16), paint);
  add(elbow, drum(1.16, 0, 0.3, 0.12), trim);
  const fore = new Group();
  elbow.add(fore);
  add(fore, drum(1.32, -1.98, -1.82, 0.02), trim);
  add(fore, drum(1.4, -4.1, -1.97, 0.16), paint);
  add(fore, drum(1.14, -4.4, -4.05, 0.12), trim);
  const foreTube = add(fore, along(drum(0.86, 0, 1, 0.001)), paint);
  const foreBand = add(fore, along(drum(0.89, 0, 0.14, 0.02)), trim);

  // Wrist, tool and gripper. The tool points along x.
  const wrist = new Group();
  fore.add(wrist);
  add(wrist, drum(1.0, -3.95, -2.1, 0.14), paint);
  add(wrist, drum(0.8, -4.2, -3.9, 0.1), trim);
  add(wrist, drum(0.94, -2.12, -1.98, 0.02), trim);
  add(wrist, drum(1.0, -1.98, -0.35, 0.14), paint);
  add(wrist, drum(0.8, -0.4, -0.12, 0.1), trim);
  const tool = new Group();
  tool.position.z = -1.15;
  wrist.add(tool);
  add(tool, along(drum(0.62, 0.8, 1.2, 0.05)), bright);
  add(tool, new BoxGeometry(0.42, 1.9, 0.8).translate(1.4, 0, 0), trim);
  const fingers = [1, -1].map((side) => {
    const finger = new Group();
    add(finger, new BoxGeometry(1.5, 0.16, 0.56).translate(2.25, side * 0.08, 0), bright);
    tool.add(finger);
    return finger;
  });

  const load = new Group();
  const block = add(load, new CylinderGeometry(0.5, 0.5, 1, 72), steel("#9aa4ab", 0.28));
  root.add(load);

  let reachNow = 0.85;
  let width = 1;
  const setReach = (reach: number) => {
    reachNow = reach;
    const l = links(reach);
    elbow.position.x = l.upper;
    upperTube.position.set(1.4, 0, -1.02);
    upperTube.scale.set(l.upper - 2.4, 1, 1);
    upperBand.position.set(l.upper - 1.5, 0, -1.02);
    foreTube.position.set(1, 0, -3);
    foreTube.scale.set(l.fore - 1.6, 1, 1);
    foreBand.position.set(l.fore - 1.05, 0, -3);
    wrist.position.x = l.fore;
  };
  const setLoad = (kg: number) => {
    width = billet(kg);
    block.scale.setScalar(width);
  };

  const pose = (now: Moment, straight: number) => {
    const bent = 1 - straight;
    turret.rotation.y = now.yaw * bent;
    upper.rotation.z = now.shoulder * bent;
    elbow.rotation.z = now.elbow * bent;
    wrist.rotation.z = now.wrist * bent;
    const open = now.grip * bent;
    fingers.forEach((finger, i) => {
      finger.position.y = (i === 0 ? 1 : -1) * (width / 2 + open * 0.3);
    });
    // The load is either in the gripper or standing on the floor.
    const l = links(reachNow);
    const grab = -1.15 - BASE_Z;
    const yaw = now.load.yaw * bent;
    const x = now.load.x + (l.upper + l.fore + TOOL - now.load.x) * straight;
    const y = now.load.y * bent;
    load.position.set(x * Math.cos(yaw) + grab * Math.sin(yaw), y, BASE_Z - x * Math.sin(yaw) + grab * Math.cos(yaw));
    load.rotation.set(0, yaw, (straight * Math.PI) / 2);
  };
  setReach(reachNow);
  setLoad(5);
  return { root, setReach, setLoad, pose, load };
}

/** Frees the graphics memory of everything under a group. */
export function discard(group: Group) {
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    object.geometry.dispose();
    (object.material as MeshStandardMaterial).dispose();
    if (object instanceof InstancedMesh) object.dispose();
  });
}
