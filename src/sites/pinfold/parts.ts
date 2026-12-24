/** The parts of the lock, in centimetres. The key goes in along x and the pins stand along y. The lock is cut at z = 0. */

import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Curve,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { crisp, fillet, merged, path, type Point, TAU, turned } from "../../shared/lathe";
import {
  BALL, BOTTOM, camEdge, CEILING, type Cuts, DEPTHS, DRIVER, FREE, GAP, HELD, HOLES, HOLLOW, LEG, pinLength, PINS, pointAt,
  RADIUS, REST, TIP,
} from "./lock";
import { COLOURS, keyOutline } from "./shape";

const LONG = 4.5;
const WIDE = 2.15;
const THICK = 1.1;
const BORE = 0.64;
const PLUG = 0.632;
const BACK = -3.2;
const CAM_END = -4.1;
const BALLS = -3.75;
const TOE = -3.45;
const HEEL = -2.3;
const HEEL_HOLE = -1.2;
const BEND = -6;
/** How far the shackle jumps. */
export const JUMP = 1.25;

const metal = (color: string, roughness = 0.3, more = {}) => new MeshStandardMaterial({ color, metalness: 1, roughness, ...more });
const paint = (color: string) => new MeshStandardMaterial({ color, metalness: 0, roughness: 0.62, envMapIntensity: 0.75, side: DoubleSide });

/** Turns something drawn flat, with y across and z up, to stand at right angles to x. */
const ACROSS = new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0));

/** A flat face made of rectangles: everything between the lines that is `solid`. */
function sheet(xs: number[], ys: number[], solid: (x: number, y: number) => boolean, z = 0): BufferGeometry {
  const across = [...new Set(xs)].sort((a, b) => a - b);
  const up = [...new Set(ys)].sort((a, b) => a - b);
  const position: number[] = [];
  for (let i = 1; i < across.length; i++) {
    for (let k = 1; k < up.length; k++) {
      const [a, b, c, d] = [across[i - 1]!, across[i]!, up[k - 1]!, up[k]!];
      if (!solid((a + b) / 2, (c + d) / 2)) continue;
      position.push(a, c, z, b, c, z, b, d, z, a, c, z, b, d, z, a, d, z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Drops what only some of the pieces have, so they can be joined. */
const joined = (pieces: BufferGeometry[]) =>
  merged(
    pieces.map((piece) => {
      const flat = piece.index ? piece.toNonIndexed() : piece;
      flat.deleteAttribute("uv");
      return flat;
    }),
  );

/** The far half of a round hole along y, from a to b, closed at `end` if given. */
function hole(r: number, a: number, b: number, end?: number): BufferGeometry[] {
  const wall = new CylinderGeometry(r, r, b - a, 28, 1, true, Math.PI / 2, Math.PI).translate(0, (a + b) / 2, 0);
  return end === undefined ? [wall] : [wall, new CircleGeometry(r, 28, Math.PI, Math.PI).rotateX(Math.PI / 2).translate(0, end, 0)];
}
/** The same along x. */
const holeAlong = (r: number, a: number, b: number, end?: number) =>
  hole(r, -b, -a, end === undefined ? undefined : -end).map((piece) => piece.rotateZ(Math.PI / 2));

const near = (v: number, at: number, r: number) => Math.abs(v - at) < r;
const pinHole = RADIUS + 0.01;
const inPinHole = (x: number) => HOLES.some((at) => near(x, at, pinHole));
const holeEdges = HOLES.flatMap((at) => [at - pinHole, at + pinHole]);

// ---- Body

const EDGE = 0.14;
/** The rounded edge at each end of the body. */
const STATIONS: [x: number, inset: number][] = [
  [0, EDGE], [-0.018, 0.075], [-0.065, 0.02], [-EDGE, 0], [-LONG + EDGE, 0], [-LONG + 0.065, 0.02], [-LONG + 0.018, 0.075], [-LONG, EDGE],
];

/** Fills in the four rounded corners of the cut face, which is otherwise made of rectangles. */
function corners(): BufferGeometry {
  const position: number[] = [];
  for (const side of [1, -1]) {
    for (const first of [0, 4]) {
      const centre = first ? -LONG + EDGE : -EDGE;
      for (let i = first; i < first + 3; i++) {
        const [a, b] = [STATIONS[i]!, STATIONS[i + 1]!];
        const [p, q] = side > 0 ? [b, a] : [a, b];
        position.push(centre, side * (WIDE - EDGE), 0, q[0], side * (WIDE - q[1]), 0, p[0], side * (WIDE - p[1]), 0);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The far half of the edge of the body seen from the end, `inset` from its full size. */
function rim(inset: number): Point[] {
  const [w, t] = [WIDE - inset, THICK - inset];
  const round = 0.5 - inset * 0.6;
  return [
    [w, 0],
    ...fillet(w - round, -(t - round), round, 0, -Math.PI / 2),
    ...fillet(-(w - round), -(t - round), round, -Math.PI / 2, -Math.PI),
    [-w, 0],
  ];
}

function shell(): BufferGeometry[] {
  const rings = STATIONS.map(([x, inset]) => rim(inset).map(([y, z]) => [x, y, z] as const));
  const count = rings[0]!.length;
  const position = rings.flat(2);
  const index: number[] = [];
  for (let i = 1; i < rings.length; i++) {
    for (let k = 1; k < count; k++) {
      const [a, b, c, d] = [(i - 1) * count + k - 1, (i - 1) * count + k, i * count + k - 1, i * count + k];
      index.push(a, c, b, b, c, d);
    }
  }
  const side = new BufferGeometry();
  side.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  side.setIndex(index);
  side.computeVertexNormals();
  /** The end of the body, with bites out of its straight side where the holes are. */
  const end = (x: number, bites: { at: number; r: number }[]) => {
    const points = rim(EDGE);
    for (const { at, r } of bites) {
      for (let k = 0; k <= 32; k++) {
        const a = Math.PI + (k / 32) * Math.PI;
        points.push([at + r * Math.cos(a), r * Math.sin(a)]);
      }
    }
    return new ShapeGeometry(path(new Shape(), points)).applyMatrix4(ACROSS).translate(x, 0, 0);
  };
  return [side, end(0, [{ at: 0, r: BORE }]), end(-LONG, [{ at: -LEG.at, r: LEG.r + 0.02 }, { at: LEG.at, r: LEG.r + 0.02 }])];
}

/** The far half of the body. The near half is the same thing in a mirror. */
function half(brass: Material, cut: Material, inner: Material) {
  const group = new Group();
  const leg = LEG.r + 0.02;
  const solid = (x: number, y: number) => {
    if (x > -EDGE || x < -LONG + EDGE) if (Math.abs(y) > WIDE - EDGE) return false;
    if (x > BACK && Math.abs(y) < BORE) return false;
    if (x < BACK && x > CAM_END && Math.abs(y) < BORE + 0.02) return false;
    if (inPinHole(x) && y > 0 && y < CEILING) return false;
    if (near(Math.abs(y), LEG.at, leg) && x < (y > 0 ? TOE + 0.12 : HEEL_HOLE)) return false;
    return !(near(x, BALLS, HOLLOW) && Math.abs(y) < LEG.at);
  };
  const face = sheet(
    [0, -EDGE, -LONG + EDGE, -LONG, BACK, CAM_END, TOE + 0.12, HEEL_HOLE, BALLS - HOLLOW, BALLS + HOLLOW, ...holeEdges],
    [-WIDE, -WIDE + EDGE, WIDE - EDGE, WIDE, BORE, -BORE, BORE + 0.02, -BORE - 0.02, CEILING, 0, ...[-1, 1].flatMap((s) => [s * LEG.at - leg, s * LEG.at + leg])],
    solid,
  );
  const ballWay = (s: number) => hole(HOLLOW, 0, LEG.at - 0.2).map((piece) => piece.translate(0, s > 0 ? 0 : -(LEG.at - 0.2), 0).translate(BALLS, 0, 0));
  const walls = joined([
    ...holeAlong(BORE, BACK, 0),
    ...holeAlong(BORE + 0.02, CAM_END, BACK, CAM_END),
    ...HOLES.flatMap((x) => hole(pinHole, BORE - 0.02, CEILING, CEILING).map((piece) => piece.translate(x, 0, 0))),
    ...holeAlong(leg, -LONG, TOE + 0.12, TOE + 0.12).map((piece) => piece.translate(0, LEG.at, 0)),
    ...holeAlong(leg, -LONG, HEEL_HOLE, HEEL_HOLE).map((piece) => piece.translate(0, -LEG.at, 0)),
    ...ballWay(1),
    ...ballWay(-1),
  ]);
  group.add(new Mesh(joined(shell()), brass), new Mesh(joined([face, corners()]), cut), new Mesh(walls, inner));
  return group;
}

// ---- The part that turns

const SLOT = { half: 0.115, low: BOTTOM - 0.02, high: 0.345, end: TIP - 0.02 };

function plugHalf(brass: Material, cut: Material, inner: Material) {
  const group = new Group();
  const inSlot = (x: number, y: number) => x > SLOT.end && y > SLOT.low && y < SLOT.high;
  const xs = [BACK + 0.01, SLOT.end, 0, ...holeEdges];
  const face = sheet(xs, [-PLUG, SLOT.low, SLOT.high, PLUG], (x, y) => !inSlot(x, y) && !(inPinHole(x) && y > SLOT.high));
  const outside = new CylinderGeometry(PLUG, PLUG, -BACK - 0.01, 72, 1, true, Math.PI / 2, Math.PI)
    .rotateZ(Math.PI / 2)
    .translate((BACK + 0.01) / 2, 0, 0);
  const front: Point[] = [
    ...Array.from({ length: 49 }, (_, k): Point => [PLUG * Math.cos(-(k / 48) * Math.PI), PLUG * Math.sin(-(k / 48) * Math.PI)]),
    [SLOT.low, 0], [SLOT.low, -SLOT.half], [SLOT.high, -SLOT.half], [SLOT.high, 0],
  ];
  const disc = new ShapeGeometry(path(new Shape(), front)).applyMatrix4(ACROSS);
  // The far wall of the slot has a groove for every pin.
  const reach = Math.sqrt(pinHole ** 2 - SLOT.half ** 2);
  const grooves = HOLES.flatMap((at) => [at - reach, at + reach]);
  const wall = sheet([SLOT.end, 0, ...grooves], [SLOT.low, REST, SLOT.high], (x, y) => y < REST || !HOLES.some((at) => near(x, at, reach)), -SLOT.half);
  const shelf = (y: number) =>
    new PlaneGeometry(-SLOT.end, SLOT.half).rotateX(-Math.PI / 2).translate(SLOT.end / 2, y, -SLOT.half / 2);
  const walls = joined([
    wall,
    shelf(SLOT.low),
    ...HOLES.flatMap((x) => hole(pinHole, REST - 0.03, PLUG - 0.004, REST - 0.03).map((piece) => piece.translate(x, 0, 0))),
  ]);
  group.add(new Mesh(joined([outside, disc]), brass), new Mesh(face, cut), new Mesh(walls, inner));
  return group;
}

function camShape(): BufferGeometry {
  const points = Array.from({ length: 180 }, (_, i): Point => {
    const a = (i / 180) * TAU;
    // The hollows face the viewer and the back until the key turns.
    const r = camEdge(a - Math.PI / 2) - 0.012;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  return new ExtrudeGeometry(path(new Shape(), points), { depth: 0.8, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelOffset: -0.012, bevelSegments: 2 })
    .applyMatrix4(ACROSS)
    .translate(CAM_END + 0.05, 0, 0);
}

// ---- Key

const BLADE = 0.2;

function keyGeometry(cuts: Cuts): BufferGeometry {
  const { edge, bow } = keyOutline(cuts);
  const shape = path(new Shape(), edge);
  shape.holes.push(
    path(new Shape(), Array.from({ length: 48 }, (_, i): Point => [bow.x + bow.r * Math.cos(-(i / 48) * TAU), -0.08 + bow.r * Math.sin(-(i / 48) * TAU)])),
  );
  return new ExtrudeGeometry(shape, {
    depth: BLADE - 0.04, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.02, bevelOffset: -0.018, bevelSegments: 2, curveSegments: 1,
  }).translate(0, 0, -(BLADE - 0.04) / 2);
}

// ---- Pins and springs

/** A coloured pin, with its point at y = 0. */
function pinGeometry(depth: number): BufferGeometry {
  const long = pinLength(depth);
  const high = pointAt(RADIUS);
  return turned(
    [
      ...crisp([[0, 0], [0.05, 0], [RADIUS, high]]),
      [[RADIUS, high], [RADIUS, long - 0.015]],
      ...crisp([[RADIUS, long - 0.015], [RADIUS - 0.015, long], [0, long]]),
    ],
    48,
  ).rotateX(-Math.PI / 2);
}

function driverGeometry(): BufferGeometry {
  const c = 0.015;
  return turned(
    [
      ...crisp([[0, 0], [RADIUS - c, 0], [RADIUS, c]]),
      [[RADIUS, c], [RADIUS, DRIVER - c]],
      ...crisp([[RADIUS, DRIVER - c], [RADIUS - c, DRIVER], [0, DRIVER]]),
    ],
    48,
  ).rotateX(-Math.PI / 2);
}

class Coil extends Curve<Vector3> {
  constructor(private r: number, private rounds: number) {
    super();
  }
  override getPoint(t: number, into = new Vector3()) {
    const a = t * this.rounds * TAU;
    return into.set(this.r * Math.cos(a), t, this.r * Math.sin(a));
  }
}

/** A spring one centimetre long, to be squeezed to size. */
const coil = (r: number, rounds: number, wire: number) => new TubeGeometry(new Coil(r, rounds), rounds * 28, wire, 7);

// ---- Shackle

function shackle(): BufferGeometry {
  const { at, r } = LEG;
  const leg = (end: number) => {
    const profile: Point[] = [[0, end], [r - 0.06, end], [r, end - 0.06]];
    // A notch all the way round, where the ball sits.
    for (let k = 0; k <= 24; k++) {
      const u = Math.cos((k / 24) * Math.PI) * HOLLOW;
      const deep = at - HELD - Math.sqrt(Math.max(0, HOLLOW ** 2 - u * u));
      if (deep < r) profile.push([deep, BALLS + u]);
    }
    profile.push([r, BEND]);
    return turned(crisp(profile.reverse()), 48).rotateY(Math.PI / 2);
  };
  const bow = new TorusGeometry(at, r, 32, 96, Math.PI).rotateZ(Math.PI / 2).translate(BEND, 0, 0);
  return joined([leg(TOE).translate(0, at, 0), leg(HEEL).translate(0, -at, 0), bow]);
}

/** The maker's name, stamped on the front. */
function stamp(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  pen.fillStyle = "#4a0d1b";
  pen.font = "800 176px 'Besley Variable', serif";
  pen.fillText("Pinfold", 512, 138);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export type Pose = {
  /** 0 shut, 1 with the front half gone. */
  open: number;
  /** How far out the key is. */
  out: number;
  /** Turn of the key in degrees. */
  angle: number;
  /** 0 to 1. */
  jump: number;
  lock: Cuts;
  key: Cuts;
  /** Height of the point of each coloured pin. */
  pins: number[];
};

export function makeLock() {
  const root = new Group();
  const brass = metal("#e2a83c", 0.27, { side: DoubleSide });
  const plugBrass = metal("#f0c15e", 0.24, { side: DoubleSide });
  const steel = metal("#c9ced6", 0.22);
  const dark = metal("#7f8793", 0.32);
  const nickel = metal("#efece6", 0.36, { metalness: 0.72 });
  const bodyCut = paint("#7a1830");
  const bodyInner = paint("#a8455c");
  const plugCut = paint("#f4b92f");
  const plugInner = paint("#c98c14");

  const back = half(brass, bodyCut, bodyInner);
  const lid = new Group();
  const front = half(brass, bodyCut, bodyInner);
  front.scale.z = -1;
  const name = new Mesh(
    new PlaneGeometry(3.1, 0.775).rotateZ(Math.PI / 2).translate(-2.3, 0, THICK + 0.004),
    new MeshBasicMaterial({ map: stamp(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  const frontPlug = plugHalf(plugBrass, plugCut, plugInner);
  frontPlug.scale.z = -1;
  lid.add(front, frontPlug, name);

  const plug = new Group();
  const cam = new Mesh(camShape(), dark);
  const keyMesh = new Mesh(new BufferGeometry(), nickel);
  const pins = Array.from({ length: DEPTHS }, (_, depth) => ({
    geometry: pinGeometry(depth),
    material: new MeshStandardMaterial({ color: COLOURS[depth]!.paint, metalness: 0.05, roughness: 0.34 }),
  }));
  const keyPins = HOLES.map(() => new Mesh(pins[0]!.geometry, pins[0]!.material));
  plug.add(plugHalf(plugBrass, plugCut, plugInner), cam, keyMesh, ...keyPins);

  const driver = driverGeometry();
  const drivers = HOLES.map(() => new Mesh(driver, steel));
  const wire = coil(0.105, 6, 0.017);
  const springs = HOLES.map((x) => {
    const spring = new Mesh(wire, dark);
    spring.position.set(x, 0, 0);
    return spring;
  });
  const ballShape = new SphereGeometry(BALL, 40, 28);
  const balls = [1, -1].map((side) => {
    const ball = new Mesh(ballShape, steel);
    ball.position.set(BALLS, side * HELD, 0);
    return ball;
  });
  const bow = new Mesh(shackle(), steel);
  const push = new Mesh(coil(0.24, 7, 0.032).rotateZ(Math.PI / 2), dark);
  push.position.set(HEEL_HOLE, -LEG.at, 0);

  root.add(back, lid, plug, ...drivers, ...springs, ...balls, bow, push);
  root.traverse((object) => {
    if (object instanceof Mesh && object !== name) object.castShadow = object.receiveShadow = true;
  });

  let cutTo = "";
  return {
    root,
    show({ open, out, angle, jump, lock, key, pins: heights }: Pose) {
      lid.visible = open < 0.995;
      lid.position.set(open * 0.6, -9 * open * open, 1.6 * Math.min(1, open * 3));
      lid.rotation.set(open * 0.9, 0, -open * 0.35);
      const name = key.map((d) => d.toFixed(2)).join();
      if (name !== cutTo) {
        cutTo = name;
        keyMesh.geometry.dispose();
        keyMesh.geometry = keyGeometry(key);
      }
      keyMesh.position.x = out;
      plug.rotation.x = (angle * Math.PI) / 180;
      const free = Math.min(1, Math.max(0, (angle - 62) / 26));
      balls.forEach((ball, i) => void (ball.position.y = (i ? -1 : 1) * (HELD + (FREE - HELD) * free * free * (3 - 2 * free))));
      bow.position.x = -jump * JUMP;
      push.scale.x = HEEL_HOLE - HEEL + jump * JUMP;
      for (let i = 0; i < PINS; i++) {
        const { geometry, material } = pins[lock[i]!]!;
        const pin = keyPins[i]!;
        pin.geometry = geometry;
        pin.material = material;
        pin.position.set(HOLES[i]!, heights[i]!, 0);
        // Once the lock has turned, the steel pins ride on the outside of the part that turns.
        const top = angle > 3 ? GAP : heights[i]! + pinLength(lock[i]!);
        drivers[i]!.position.set(HOLES[i]!, top, 0);
        springs[i]!.position.y = top + DRIVER;
        springs[i]!.scale.y = CEILING - top - DRIVER;
      }
    },
    dispose() {
      pins.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
      (name.material as MeshBasicMaterial).map?.dispose();
    },
  };
}
