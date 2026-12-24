/** Builds the lens as meshes, in centimetres. The axis is z, the front faces +z, and the iris is at z = 0. */

import {
  AdditiveBlending,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ReplaceStencilOp,
  RingGeometry,
  Shape,
  SRGBColorSpace,
  Vector3,
} from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { cutRing, merged, TAU, type Turn, turned } from "../../shared/lathe";
import { BLADES, INNER, OUTER, PIN, turnFor } from "./iris";
import { DOUBLE_GAUSS, OPEN, PIECES, places, reach, sag, sharpest, SINGLE, type Surface, trace, type Vec } from "./optics";

const CM = 0.1;
const X = places(DOUBLE_GAUSS);
const IRIS_X = X[DOUBLE_GAUSS.findIndex((s) => s.iris)]!;
/** Millimetres along the light's path, to the scene's z. */
export const toZ = (x: number) => (IRIS_X - x) * CM;

const FOCUS_X = sharpest(DOUBLE_GAUSS, OPEN).x;
export const SENSOR_Z = toZ(FOCUS_X);

const CUT = "#ee7d1e";

// ---- Glass

type Coat = { colour: string; shown: { value: number } };

/** Clear glass: hardly there face on, darker at a glancing angle, with a coating that tints what it reflects. */
function glass({ colour, shown }: Coat): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial({
    color: "#000000",
    roughness: 0.02,
    metalness: 0,
    ior: 1.7,
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCoat: { value: new Color(colour) }, uShown: shown });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uCoat; uniform float uShown;")
      .replace(
        "#include <opaque_fragment>",
        `float facing = clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
        float rim = pow(1.0 - facing, 2.6);
        vec3 shine = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * mix(uCoat * 1.9, vec3(1.0), smoothstep(0.05, 0.7, rim));
        float body = mix(0.02, 0.72, rim);
        vec3 lit = shine + vec3(0.2, 0.15, 0.3) * body;
        gl_FragColor = vec4(lit * uShown, clamp(body + 0.3 * max(shine.r, max(shine.g, shine.b)), 0.0, 1.0) * uShown);`,
      );
  };
  return material;
}

/** Real lenses carry a different coating on each surface, so each reflects its own colour. */
const COATS = ["#b45cff", "#ffb03a", "#5f7dff", "#ff6ab0", "#45d6b0", "#c76bff"];

function piece(front: Surface, back: Surface, thickness: number, coat: Coat): Group {
  const group = new Group();
  const wide = Math.max(front.half, back.half) + 0.5;
  /** One face from the axis to the rim, flat beyond its clear part. */
  const face = (surface: Surface, x: number): Turn => {
    const half = Math.min(wide, surface.half + (surface.half < wide - 1 ? 0 : 0.5));
    const curve: Turn = Array.from({ length: 41 }, (_, i) => {
      const r = (half * i) / 40;
      return [r * CM, -(x + sag(surface.radius, r)) * CM];
    });
    if (half < wide) curve.push([wide * CM, curve.at(-1)![1]]);
    return curve;
  };
  const near = face(front, 0);
  const far = face(back, thickness);
  const faces = new Mesh(turned([far, [...near].reverse()], 112), glass(coat));
  const rim = new Mesh(
    turned([[far.at(-1)!, near.at(-1)!]], 112),
    new MeshStandardMaterial({ color: "#efe9f7", roughness: 0.75, transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false }),
  );
  group.add(faces, rim);
  return group;
}

export type Glass = { root: Group; show: (solid: number, spread: number) => void };

const SPREAD = [3.1, 1.75, 0.95, -0.95, -1.7, -3.1];

export function makeGlass(): Glass {
  const root = new Group();
  const shown = { value: 1 };
  const pieces = PIECES.map(([front, back], i) => {
    const made = piece(DOUBLE_GAUSS[front]!, DOUBLE_GAUSS[back]!, X[back]! - X[front]!, { colour: COATS[i]!, shown });
    root.add(made);
    return made;
  });
  return {
    root,
    show(solid, spread) {
      root.visible = solid > 0.002;
      shown.value = solid;
      pieces.forEach((made, i) => {
        made.position.z = toZ(X[PIECES[i]![0]]!) + SPREAD[i]! * spread;
        ((made.children[1] as Mesh).material as MeshStandardMaterial).opacity = 0.3 * solid;
      });
    },
  };
}

const ONE_SPOT = sharpest(SINGLE, OPEN);
/** Millimetres to move the single piece back, so that its sharpest spot also lands on the sensor. */
const ONE_BACK = FOCUS_X - ONE_SPOT.x;

export function makeSingle(): Glass {
  const root = new Group();
  const shown = { value: 1 };
  const made = piece(SINGLE[0]!, SINGLE[1]!, SINGLE[0]!.gap, { colour: COATS[2]!, shown });
  made.position.z = toZ(ONE_BACK);
  root.add(made);
  return {
    root,
    show(solid) {
      root.visible = solid > 0.002;
      shown.value = solid;
      ((made.children[1] as Mesh).material as MeshStandardMaterial).opacity = 0.3 * solid;
    },
  };
}

// ---- Light

export type Rays = { root: Group; show: (bright: number, seconds: number) => void };

/** Rays from one far-away point, drawn from `lead` millimetres in front of the glass: a flat fan facing the camera, and rings round the axis. */
export function makeRays(surfaces: Surface[], back: number, lead: number): Rays {
  const FROM = -lead;
  const starts: Vec[] = [];
  for (let i = -6; i <= 6; i++) starts.push([FROM, (OPEN * 0.985 * i) / 6, 0]);
  for (const [r, count] of [[0.55, 10], [0.985, 18]] as const) {
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) / count) * TAU;
      starts.push([FROM, OPEN * r * Math.sin(a), OPEN * r * Math.cos(a)]);
    }
  }
  const lines: number[] = [];
  const colours: number[] = [];
  const times: number[] = [];
  const put = ([x, y, z]: Vec) => lines.push(z * CM, y * CM, toZ(x + back));
  const segment = (a: Vec, b: Vec, ta: number, tb: number, fa: number, fb: number) => {
    put(a);
    put(b);
    colours.push(fa, fa, fa, fb, fb, fb);
    times.push(ta * CM, tb * CM);
  };
  for (const start of starts) {
    const ray = trace(surfaces, start, [1, 0, 0]);
    if (!ray) continue;
    const end = reach(ray, FOCUS_X - back);
    const points = [...ray.points, end.point];
    const light = [...ray.light, end.light];
    points.slice(1).forEach((point, i) => {
      if (i > 0) return segment(points[i]!, point, light[i]!, light[i + 1]!, 1, 1);
      // The light fades in on its way to the glass.
      const steps = 6;
      const at = (k: number): Vec => [FROM + ((point[0] - FROM) * k) / steps, point[1], point[2]];
      for (let k = 0; k < steps; k++) {
        segment(at(k), at(k + 1), (light[1]! * k) / steps, (light[1]! * (k + 1)) / steps, (k / steps) ** 1.4, ((k + 1) / steps) ** 1.4);
      }
    });
  }
  const make = (width: number, dashed: boolean) => {
    const geometry = new LineSegmentsGeometry().setPositions(lines).setColors(colours);
    if (dashed) {
      // Measured in time rather than distance, so dots that set out together show how light really travels.
      geometry.setAttribute("instanceDistanceStart", new InstancedBufferAttribute(new Float32Array(times.filter((_, i) => i % 2 === 0)), 1));
      geometry.setAttribute("instanceDistanceEnd", new InstancedBufferAttribute(new Float32Array(times.filter((_, i) => i % 2 === 1)), 1));
    }
    const material = new LineMaterial({
      color: dashed ? 0xfff0d2 : 0xffa53a,
      linewidth: width,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      dashed,
      dashSize: 0.1,
      gapSize: 1.15,
    });
    const mesh = new LineSegments2(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  };
  const steady = make(1.5, false);
  const dots = make(3, true);
  const root = new Group();
  root.add(steady, dots);
  return {
    root,
    show(bright, seconds) {
      root.visible = bright > 0.002;
      steady.material.opacity = bright * 0.42;
      dots.material.opacity = bright;
      dots.material.dashOffset = -((seconds * 1.5) % 1.25);
    },
  };
}

export function makeSensor(): { root: Group; show: (solid: number) => void } {
  const root = new Group();
  const plate = new Mesh(
    new BoxGeometry(3.6, 2.4, 0.12),
    new MeshStandardMaterial({ color: "#3a2358", roughness: 0.3, metalness: 0.5, transparent: true }),
  );
  plate.position.z = SENSOR_Z - 0.07;
  const frame = new Mesh(new BoxGeometry(4.2, 3, 0.18), new MeshStandardMaterial({ color: "#20132f", roughness: 0.6, metalness: 0.4, transparent: true }));
  frame.position.z = SENSOR_Z - 0.15;
  root.add(plate, frame);
  return {
    root,
    show(solid) {
      root.visible = solid > 0.002;
      plate.material.opacity = frame.material.opacity = solid;
    },
  };
}

// ---- Barrel

type Band = { inner: number; outer: number; from: number; to: number; skin: MeshStandardMaterial; bevel?: number };

const metal = (colour: string, roughness: number, metalness = 1) => new MeshStandardMaterial({ color: colour, roughness, metalness });

/** Text painted on a clear strip, in the lettering of the page. */
function strip(width: number, height: number, paint: (ink: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ink = canvas.getContext("2d")!;
  ink.textAlign = "center";
  ink.textBaseline = "middle";
  paint(ink, width, height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return new MeshStandardMaterial({ map, transparent: true, roughness: 0.5, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

const LETTERS = "'National Park Variable', sans-serif";

/** Half of a cylinder's wall carrying a strip of text, reading from the front of the lens. */
function wrapped(radius: number, from: number, to: number, start: number, sweep: number, material: MeshStandardMaterial): Mesh {
  const geometry = new CylinderGeometry(radius * CM, radius * CM, (to - from) * CM, 96, 1, true, 0, sweep);
  // Along z, front end up, then turned so that the strip begins at `start` degrees round.
  geometry.rotateX(Math.PI / 2).rotateZ(start + Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.position.z = toZ((from + to) / 2);
  return mesh;
}

export type Barrel = { root: Group; show: (open: number) => void };

export function makeBarrel(): Barrel {
  const root = new Group();
  const black = metal("#1b1822", 0.42, 0.75);
  const inside = metal("#121017", 0.85, 0.3);
  const silver = metal("#c9c7d0", 0.3);
  const steel = metal("#e3e2e8", 0.2);
  const cut = new MeshStandardMaterial({ color: CUT, roughness: 0.6, side: DoubleSide });

  const bands: Band[] = [
    { inner: 13.4, outer: 17.6, from: 0.4, to: 5.2, skin: inside },
    { inner: 12.2, outer: 17.6, from: 5.2, to: 12.6, skin: inside },
    { inner: 9.4, outer: 21, from: 13, to: 15.4, skin: inside },
    { inner: 9.4, outer: 21, from: 18.4, to: 20.4, skin: inside },
    { inner: 10.8, outer: 16, from: 20.8, to: 33.4, skin: inside },
    { inner: 18, outer: 21, from: 3.4, to: 39, skin: black },
    { inner: 21.4, outer: 27.6, from: 3.6, to: 11.4, skin: silver, bevel: 0.7 },
    { inner: 21.4, outer: 28.6, from: 12.2, to: 28.8, skin: black, bevel: 0.8 },
    { inner: 21.4, outer: 26.6, from: 29.4, to: 38.6, skin: black, bevel: 0.6 },
    { inner: 17, outer: 26, from: 39, to: 46.6, skin: silver, bevel: 0.6 },
    { inner: 15, outer: 22.4, from: 46.6, to: 50, skin: steel, bevel: 0.4 },
  ];
  const outlineOf = ({ inner, outer, from, to, bevel = 0.05 }: Band): Turn => {
    const back = toZ(to);
    const front = toZ(from);
    const b = bevel * CM;
    const [i, o] = [inner * CM, outer * CM];
    return [[i, back], [o - b, back], [o, back + b], [o, front - b], [o - b, front], [i, front]];
  };
  const hood: Turn = ([[13.4, 3.2], [26.4, 3.2], [26.4, -6.4], [25.8, -7], [21.6, -7], [21.1, -6.2], [14.6, -0.4], [13.4, -0.4]] as const).map(
    ([r, x]) => [r * CM, toZ(x)],
  );

  const halves = [0, Math.PI].map((start) => {
    const half = new Group();
    const faces: BufferGeometry[] = [];
    const add = (outline: Turn, skin: MeshStandardMaterial) => {
      const made = cutRing(outline, start, Math.PI, 72);
      half.add(new Mesh(made.skin, skin));
      faces.push(made.faces);
    };
    bands.forEach((band) => add(outlineOf(band), band.skin));
    add(hood, black);
    half.add(new Mesh(merged(faces), cut));

    // Grip ribs on the focus ring.
    const count = 46;
    const ribs = new InstancedMesh(new BoxGeometry(0.075, 0.1, 1.28), black, count);
    for (let i = 0; i < count; i++) {
      const a = start + ((i + 0.5) / count) * Math.PI;
      ribs.setMatrixAt(i, new Matrix4().makeRotationZ(a).multiply(new Matrix4().makeTranslation(2.865, 0, toZ(20.5))));
    }
    half.add(ribs);
    root.add(half);
    return half;
  });

  // Engraving, on the top half.
  const top = halves[0]!;
  const px = 4096;
  const spaced = (items: readonly string[], from: number, step: number, paint: (text: string, x: number) => void) =>
    items.forEach((text, i) => paint(text, px * (from + i * step)));
  top.add(
    wrapped(27.62, 3.6, 11.4, 0, Math.PI, strip(px, 256, (ink, _w, h) => {
      ink.fillStyle = "#17131f";
      ink.font = `700 128px ${LETTERS}`;
      spaced(["16", "11", "8", "5.6", "4", "2.8", "2"], 0.14, 0.085, (text, x) => {
        ink.fillText(text, x, h * 0.42);
        ink.fillRect(x - 5, h * 0.76, 10, h * 0.16);
      });
    })),
    wrapped(26.62, 29.4, 38.6, 0, Math.PI, strip(px, 300, (ink, _w, h) => {
      ink.font = `600 104px ${LETTERS}`;
      ink.fillStyle = "#ffffff";
      spaced(["∞", "10", "5", "3", "2", "1.5", "1", "0.8", "0.6"], 0.12, 0.078, (text, x) => ink.fillText(text, x, h * 0.72));
      ink.fillStyle = "#ff9a3d";
      spaced(["∞", "30", "15", "10", "7", "5", "3", "2.6", "2"], 0.12, 0.078, (text, x) => ink.fillText(text, x, h * 0.3));
    })),
  );
  const ring = new Mesh(
    new RingGeometry(2.16, 2.58, 160, 1),
    strip(2048, 2048, (ink, w) => {
      ink.fillStyle = "#ffffff";
      ink.font = `600 76px ${LETTERS}`;
      ink.translate(w / 2, w / 2);
      // Letters sit upright along the top of the ring.
      const write = (text: string, middle: number) => {
        const r = (w / 2) * (2.37 / 2.58);
        const widths = [...text].map((c) => ink.measureText(c).width + 5);
        let a = middle - widths.reduce((sum, v) => sum + v, 0) / r / 2;
        [...text].forEach((c, i) => {
          a += widths[i]! / r / 2;
          ink.save();
          ink.rotate(a);
          ink.fillText(c, 0, -r);
          ink.restore();
          a += widths[i]! / r / 2;
        });
      };
      write("PELLAM", -0.62);
      write("50 mm 1:2", 0.62);
    }),
  );
  ring.position.z = toZ(-7) + 0.004;
  top.add(ring);

  return {
    root,
    show(open) {
      root.visible = open < 1.97;
      const lift = open <= 1 ? open * 3.3 : 3.3 + (open - 1) * 12;
      halves[0]!.position.y = lift;
      halves[1]!.position.y = -lift * 0.94;
    },
  };
}

// ---- Iris

export type Iris = { root: Group; portal: Mesh; set: (stop: number, solid: number) => void };

export function makeIris(): Iris {
  const root = new Group();
  const inner = INNER * CM;
  const outer = OUTER * CM;
  const pin = PIN * CM;
  // A curved blade, drawn as if its pin were on the x axis, then moved so that the pin is at the origin.
  const shape = new Shape();
  const [from, to] = [-0.1, 2.5];
  shape.absarc(0, 0, outer, from, to, false);
  shape.absarc(0, 0, inner, to, from, true);
  const blade = new ExtrudeGeometry(shape, { depth: 0.008, bevelThickness: 0.006, bevelSize: 0.007, bevelOffset: -0.007, bevelSegments: 2, curveSegments: 64 }).translate(-pin, 0, 0);
  const solid = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.34, metalness: 0.85, transparent: true });
  const blades = new InstancedMesh(blade, solid, BLADES);
  // Each blade leans its own way, so each catches a different amount of light.
  const tone = new Color("#857b9f");
  for (let i = 0; i < BLADES; i++) blades.setColorAt(i, tone.clone().multiplyScalar(0.62 + 0.42 * Math.cos((i / BLADES) * TAU - 0.9)));
  const knob = new InstancedMesh(new CylinderGeometry(0.055, 0.055, 0.05, 20).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: "#f3f0fa", roughness: 0.18, metalness: 1, transparent: true }), BLADES);

  const plate = new Mesh(
    turned([[[1.5, 0.12], [1.42, 0.1]], [[1.78, 0.12], [1.5, 0.12]], [[1.86, 0.02], [1.84, 0.09], [1.78, 0.12]]], 128),
    new MeshStandardMaterial({ color: "#241c33", roughness: 0.5, metalness: 0.7, side: DoubleSide, transparent: true }),
  );
  // The photograph shows wherever this disc does.
  const portal = new Mesh(
    new CylinderGeometry(inner * 1.08, inner * 1.08, 0.004, 96).rotateX(Math.PI / 2),
    new MeshBasicMaterial({ color: "#160d22", transparent: true, stencilWrite: true, stencilRef: 1, stencilZPass: ReplaceStencilOp }),
  );
  portal.position.z = -0.1;
  root.add(plate, portal, blades, knob);

  const spot = new Matrix4();
  const step = new Matrix4();
  const lean = new Vector3(1, 0.45, 0).normalize();
  return {
    root,
    portal,
    set(stop, opacity) {
      root.visible = opacity > 0.002;
      const turn = turnFor(stop);
      for (let i = 0; i < BLADES; i++) {
        // Around the ring, out to the pin, turn on it, and lean so that each blade lies over the next.
        spot.makeRotationZ((i / BLADES) * TAU).multiply(step.makeTranslation(pin, 0, 0)).multiply(step.makeRotationZ(turn));
        knob.setMatrixAt(i, spot.clone().multiply(step.makeTranslation(0, 0, 0.085)));
        blades.setMatrixAt(i, spot.multiply(step.makeRotationAxis(lean, 0.028)));
      }
      blades.instanceMatrix.needsUpdate = knob.instanceMatrix.needsUpdate = true;
      for (const mesh of [blades, knob, plate, portal]) (mesh.material as MeshStandardMaterial).opacity = opacity;
    },
  };
}

