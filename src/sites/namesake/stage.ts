/** Draws the flowers in 3D. Each one is worked out on the processor while it opens, then left alone. */

import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";
import { mix, smooth } from "../../shared/story";
import { bunch, type Flower, heartOf, leavesFor, petalPoint, placeOnRow, reachOf, spread, startRow } from "./flower";

const UP = new Vector3(0, 1, 0);
const OPENS = 3.1;
const FALLS = 2.6;

type Grid = { nu: number; nv: number; each: number };

const gridFor = (petals: number): Grid => {
  const [nu, nv] = petals < 17 ? [21, 30] : petals < 60 ? [13, 21] : [9, 16];
  return { nu, nv, each: nu * nv };
};

/** Rows crowd towards the tip, where the edge turns fastest. */
const along = (b: number, nv: number) => 1 - (1 - b / (nv - 1)) ** 1.7;

/** The grid every petal is drawn on: which spot of the petal each corner is, and how the corners join up. */
function sheet(flower: Flower, { nu, nv, each }: Grid): BufferGeometry {
  const geometry = new BufferGeometry();
  const total = flower.petals.length * each;
  const leaf = new Float32Array(total * 4);
  const faces = new Uint32Array(flower.petals.length * (nu - 1) * (nv - 1) * 6);
  let f = 0;
  flower.petals.forEach((petal, i) => {
    for (let b = 0; b < nv; b++) {
      for (let a = 0; a < nu; a++) {
        const at = i * each + b * nu + a;
        leaf.set([(a / (nu - 1)) * 2 - 1, along(b, nv), petal.depth, petal.phase], at * 4);
        if (a < nu - 1 && b < nv - 1) {
          faces.set([at, at + nu, at + 1, at + 1, at + nu, at + nu + 1], f);
          f += 6;
        }
      }
    }
  });
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(total * 3), 3));
  geometry.setAttribute("leaf", new BufferAttribute(leaf, 4));
  geometry.setIndex(new BufferAttribute(faces, 1));
  return geometry;
}

/** Works out every corner of every petal for the current opening. */
function lay(geometry: BufferGeometry, flower: Flower, { nu, nv, each }: Grid, open: number) {
  const position = geometry.getAttribute("position") as BufferAttribute;
  const out = position.array as Float32Array;
  flower.petals.forEach((petal, i) => {
    for (let b = 0; b < nv; b++) {
      startRow(flower, petal, along(b, nv), open);
      for (let a = 0; a < nu; a++) placeOnRow(flower, petal, (a / (nu - 1)) * 2 - 1, out, (i * each + b * nu + a) * 3);
    }
  });
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Paints the petal: a run of colour from foot to tip, veins that fan out, and a mark at the foot. */
function petalPaint(flower: Flower) {
  const { palette } = flower;
  const paint = {
    tip: { value: new Color(palette.tip) },
    base: { value: new Color(palette.base) },
    mark: { value: new Color(palette.mark) },
    marked: { value: flower.mark },
    veins: { value: flower.veins },
  };
  const material = new MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 leaf;\nvarying vec4 vLeaf;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLeaf = leaf;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vLeaf;
        uniform vec3 tip; uniform vec3 base; uniform vec3 mark;
        uniform float marked; uniform float veins;
        float hash(float n) { return fract(sin(n) * 43758.5453); }
        float grain(float x) { float i = floor(x); return mix(hash(i), hash(i + 1.0), smoothstep(0.0, 1.0, fract(x))); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float across = vLeaf.x; float along = vLeaf.y;
        float line = grain(across * 15.0 + vLeaf.w * 17.0 + sin(along * 5.0) * 0.4) * 0.65 + grain(across * 34.0 + vLeaf.w * 5.0) * 0.35;
        vec3 skin = mix(base, tip, smoothstep(0.02, 0.86, along + (line - 0.5) * 0.3 * veins));
        skin *= 1.0 - veins * 0.24 * smoothstep(0.45, 0.95, line) * (1.0 - along * 0.55);
        float blot = marked * (1.0 + 0.55 * (line - 0.5) - 0.35 * across * across);
        skin = mix(skin, mark, marked > 0.0 ? 1.0 - smoothstep(blot * 0.72, blot * 1.06, along) : 0.0);
        skin = mix(skin, tip * 1.08 + 0.02, 0.45 * smoothstep(0.78, 1.0, max(abs(across), along)));
        // Light has further to go to reach the foot of a petal and the middle of the flower.
        skin *= mix(0.52, 1.0, smoothstep(0.0, 0.5, along)) * mix(1.0, 0.86, vLeaf.z);
        diffuseColor.rgb = skin;`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        // Petals are thin, so some light comes through from behind.
        totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * (0.16 + 0.12 * along);`,
      );
  };
  material.customProgramCacheKey = () => "petal";
  return material;
}

const plain = (colour: string, roughness = 0.7) => new MeshStandardMaterial({ color: colour, roughness });

/** One flower: its petals, its middle and its stem. */
class Bloom {
  readonly head = new Group();
  readonly stem = new Mesh(new BufferGeometry(), plain("#3f8f3c"));
  readonly direction = new Vector3(0, 1, 0);
  readonly at = new Vector3();
  open = 0;
  /** Whether this flower is one of several. */
  out = false;
  /** Seconds since the petals let go, or -1 while they hold. */
  falling = -1;
  goal = { at: new Vector3(), direction: new Vector3(0, 1, 0), scale: 1 };
  scale = 0.25;
  readonly leaves: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly reach: number;
  private readonly petals: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly heart: InstancedMesh;
  private readonly extras: Mesh<SphereGeometry, MeshStandardMaterial>[];
  private readonly stalks: InstancedMesh;
  private readonly seeds;
  private readonly grid: Grid;
  private readonly middles: Float32Array;
  private readonly rest: Float32Array;

  constructor(readonly key: string, readonly flower: Flower) {
    this.grid = gridFor(flower.petals.length);
    this.reach = reachOf(flower);
    const geometry = sheet(flower, this.grid);
    this.petals = new Mesh(geometry, petalPaint(flower));
    const pair = leavesFor(flower);
    this.leaves = new Mesh(sheet(pair, gridFor(2)), petalPaint(pair));
    lay(this.leaves.geometry, pair, gridFor(2), 1);
    this.leaves.castShadow = this.leaves.receiveShadow = true;
    this.leaves.frustumCulled = false;
    this.petals.castShadow = this.petals.receiveShadow = true;
    this.petals.frustumCulled = false;
    this.middles = new Float32Array(flower.petals.length * 3);
    this.rest = new Float32Array(geometry.getAttribute("position").array.length);

    this.seeds = heartOf(flower);
    this.heart = new InstancedMesh(new SphereGeometry(1, 10, 8), plain("#ffffff", 0.8), this.seeds.length);
    const stalked = this.seeds.filter((seed) => seed.stalk);
    this.stalks = new InstancedMesh(new SphereGeometry(1, 6, 8), plain(flower.heart === "long" ? flower.palette.tip : flower.palette.heart), Math.max(1, stalked.length));
    this.stalks.count = stalked.length;
    const colour = new Color();
    this.seeds.forEach((seed, i) => {
      colour.set(seed.pollen ? flower.palette.pollen : flower.palette.heart);
      this.heart.setColorAt(i, colour.offsetHSL(0, 0, (((i * 7) % 11) / 11 - 0.5) * 0.09));
    });
    this.heart.castShadow = this.stalks.castShadow = this.heart.receiveShadow = true;
    this.stem.castShadow = this.stem.receiveShadow = true;
    // Seen from below there is a green cup holding the petals.
    const cup = new Mesh(new SphereGeometry(Math.min(0.12, flower.eye * 0.8), 20, 14), plain("#3a8538"));
    cup.scale.set(1, 1.1, 1);
    cup.position.y = -0.25;
    cup.castShadow = true;
    // And from above, a floor under the middle, so that no green shows between the petals.
    const floor = new Mesh(new SphereGeometry(flower.eye * 1.25, 24, 10), plain(flower.mark ? flower.palette.mark : flower.palette.base));
    floor.scale.y = 0.3;
    floor.position.y = -0.075;
    this.extras = [cup, floor];
    this.head.add(this.petals, this.heart, this.stalks, cup, floor);
    this.shape();
  }

  shape() {
    const { flower, open } = this;
    lay(this.petals.geometry, flower, this.grid, open);
    const show = smooth(0.25, 0.85, open);
    const place = new Matrix4();
    const turn = new Quaternion();
    const size = new Vector3();
    const where = new Vector3();
    let s = 0;
    this.seeds.forEach((seed, i) => {
      const grown = seed.stalk ? mix(0.35, 1, show) : 1;
      const swell = seed.size * mix(0.5, 1, show);
      where.set(seed.x * grown, seed.y * grown, seed.z * grown);
      this.heart.setMatrixAt(i, place.compose(where, turn.identity(), size.set(swell, swell * (seed.pollen && seed.stalk ? 1.5 : 1), swell)));
      if (!seed.stalk) return;
      const foot = new Vector3(seed.x * 0.18, 0, seed.z * 0.18);
      const along = where.clone().sub(foot);
      const thin = flower.heart === "long" ? 0.011 : 0.0048;
      this.stalks.setMatrixAt(
        s++,
        place.compose(foot.clone().add(where).multiplyScalar(0.5), turn.setFromUnitVectors(UP, along.clone().normalize()), size.set(thin, along.length() / 2, thin)),
      );
    });
    this.heart.instanceMatrix.needsUpdate = this.stalks.instanceMatrix.needsUpdate = true;
  }

  letGo() {
    if (this.falling >= 0) return;
    this.falling = 0;
    const position = this.petals.geometry.getAttribute("position") as BufferAttribute;
    this.rest.set(position.array as Float32Array);
    this.flower.petals.forEach((petal, i) => petalPoint(this.flower, petal, 0, 0.5, this.open, this.middles, i * 3));
  }

  /** Petals drop one after another, rocking from side to side as they go. */
  fall(dt: number) {
    this.falling += dt;
    const position = this.petals.geometry.getAttribute("position") as BufferAttribute;
    const out = position.array as Float32Array;
    const down = new Vector3(0, -1, 0).applyQuaternion(this.head.quaternion.clone().invert());
    const side = new Vector3(1, 0, 0).applyQuaternion(this.head.quaternion.clone().invert());
    const turn = new Quaternion();
    const axis = new Vector3();
    const spot = new Vector3();
    this.flower.petals.forEach((petal, i) => {
      const late = 0.65 * (((i * 0.618) % 1) * 0.8 + petal.depth * 0.2);
      const t = Math.max(0, this.falling - late);
      const rock = Math.sin(t * 5.2 + petal.phase);
      const drop = 4.2 * t * t * (1 / (1 + 0.35 * t));
      const drift = (0.35 * rock + 0.5 * Math.cos(petal.round)) * Math.min(1, t) * 0.9;
      axis.set(Math.sin(petal.phase), 0.4, Math.cos(petal.phase)).normalize();
      turn.setFromAxisAngle(axis, t * 1.7 * (i % 2 ? 1 : -1) + rock * 0.4 * Math.min(1, t));
      const [mx, my, mz] = [this.middles[i * 3]!, this.middles[i * 3 + 1]!, this.middles[i * 3 + 2]!];
      for (let k = i * this.grid.each * 3; k < (i + 1) * this.grid.each * 3; k += 3) {
        spot.set(this.rest[k]! - mx, this.rest[k + 1]! - my, this.rest[k + 2]! - mz).applyQuaternion(turn);
        out[k] = spot.x + mx + down.x * drop + side.x * drift;
        out[k + 1] = spot.y + my + down.y * drop + side.y * drift;
        out[k + 2] = spot.z + mz + down.z * drop + side.z * drift;
      }
    });
    position.needsUpdate = true;
    this.petals.geometry.computeVertexNormals();
    const left = 1 - smooth(0.1, 0.7, this.falling);
    this.heart.scale.setScalar(Math.max(1e-3, left));
    this.stalks.scale.setScalar(Math.max(1e-3, left));
    for (const extra of this.extras) extra.visible = left > 0.3;
  }

  /** The stem runs from the back of the flower down to where the bunch is held, and on out of sight. */
  grow(held: Vector3) {
    const back = this.direction.clone().multiplyScalar(-0.2 * this.scale).add(this.at);
    const out = new Vector3(this.at.x, 0, this.at.z);
    const curve = new CatmullRomCurve3([
      back,
      new Vector3().lerpVectors(back, held, 0.3).addScaledVector(out, 0.12),
      new Vector3().lerpVectors(back, held, 0.68).addScaledVector(out, 0.1),
      held.clone().addScaledVector(out, 0.05),
      held.clone().addScaledVector(out, -0.5).setY(held.y - 9),
    ]);
    this.stem.geometry.dispose();
    this.stem.geometry = new TubeGeometry(curve, 48, 0.05, 9);
    curve.getPoint(this.out ? 0.07 : 0.115, this.leaves.position);
    this.leaves.scale.setScalar(this.scale);
  }

  discard() {
    for (const mesh of [this.petals, this.leaves, this.heart, this.stalks, this.stem, ...this.extras]) {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
    }
    this.heart.dispose();
    this.stalks.dispose();
  }
}

export type Wanted = { key: string; flower: Flower };

export type StageOptions = { canvas: HTMLCanvasElement; still: boolean };

export function createStage({ canvas, still }: StageOptions) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 100);
  scene.add(new HemisphereLight("#ffffff", "#c9b9a8", 1.75));
  const sun = new DirectionalLight("#fff4e2", 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.018;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const fill = new DirectionalLight("#dfe9ff", 0.7);
  fill.position.set(-4, 1, 5);
  scene.add(fill);

  /** Everything sits in one group that leans towards the viewer and turns a little to follow the pointer. */
  const plant = new Group();
  scene.add(plant);

  let blooms: Bloom[] = [];
  const dropping: Bloom[] = [];
  let width = 1;
  let height = 1;
  let ratio = 1;
  let reach = 1.2;
  let reachNow = 1.2;
  let frame = 0;
  let last = 0;
  let slow = 0;
  let turn = 0;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  const wide = () => width / height > 1;

  function aimCamera() {
    const single = blooms.length <= 1;
    // The bunch sits above the name. On a phone the whole width is used.
    const roomW = wide() ? 0.62 : 1.02;
    const roomH = wide() ? (single ? 0.74 : 0.7) : 0.52;
    const need = Math.max((2 * reachNow) / (roomW * width), (2 * reachNow) / (roomH * height)) * height;
    const distance = need / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.position.set(0, 0, distance);
    camera.near = Math.max(0.1, distance - 12);
    camera.far = distance + 14;
    camera.aspect = width / height;
    const down = wide() ? (single ? 0.135 : 0.15) : 0.13;
    camera.setViewOffset(width, height, 0, down * height, width, height);
    camera.updateProjectionMatrix();
    const size = reachNow * 1.5;
    sun.position.set(size * 1.5, size * 2.3, size * 2.1);
    const shade = sun.shadow.camera;
    shade.left = shade.bottom = -size * 1.35;
    shade.right = shade.top = size * 1.35;
    shade.far = size * 8;
    shade.updateProjectionMatrix();
  }

  function arrange() {
    const places = bunch(Math.max(1, blooms.length));
    const out = spread(blooms.length);
    blooms.forEach((bloom, i) => {
      const { x, y, z } = places[i]!;
      // Flowers at the edge look partly outwards and partly at the viewer.
      bloom.goal.direction.set(x * 0.86, y, z * 0.86).normalize();
      bloom.out = blooms.length > 1;
      bloom.goal.at.set(x * out, (y - 1) * out, z * out);
      bloom.goal.scale = blooms.length > 1 ? 0.84 : 1;
    });
    const edge = Math.max(0, ...places.map((p) => Math.hypot(p.x, p.z))) * out;
    reach = blooms.length <= 1 ? (blooms[0]?.reach ?? 1.1) + 0.04 : edge + 0.85;
  }

  /** Moves everything on by `dt` seconds and says whether there is more to come. */
  function step(dt: number): boolean {
    let busy = false;
    turn++;
    // With many flowers opening at once, each takes its turn to be redrawn.
    const opening = blooms.filter((bloom) => bloom.open < 1);
    const share = Math.ceil(opening.length / 2);
    const pull = 1 - Math.exp(-dt * 4.2);
    const lead = still ? 1 : pull;
    const held = new Vector3(0, -spread(blooms.length) * 0.8 - 2.4, 0);
    for (const bloom of blooms) {
      const before = bloom.at.distanceTo(bloom.goal.at) + Math.abs(bloom.scale - bloom.goal.scale) + bloom.direction.distanceTo(bloom.goal.direction);
      if (before > 0.002) {
        bloom.at.lerp(bloom.goal.at, lead);
        bloom.direction.lerp(bloom.goal.direction, lead).normalize();
        bloom.scale = mix(bloom.scale, bloom.goal.scale, still ? 1 : 1 - Math.exp(-dt * 2.6));
        busy = true;
      }
      if (bloom.open < 1) {
        bloom.open = still ? 1 : Math.min(1, bloom.open + dt / OPENS);
        if (bloom.open === 1 || (opening.indexOf(bloom) + turn) % share === 0) bloom.shape();
        busy = true;
      }
      if (before > 0.002 || bloom.stem.geometry.getAttribute("position") === undefined) bloom.grow(held);
      bloom.head.position.copy(bloom.at);
      bloom.head.quaternion.setFromUnitVectors(UP, bloom.direction);
      bloom.head.scale.setScalar(bloom.scale);
    }
    for (let i = dropping.length - 1; i >= 0; i--) {
      const bloom = dropping[i]!;
      bloom.fall(dt);
      busy = true;
      if (bloom.falling < FALLS && !still) continue;
      plant.remove(bloom.head, bloom.stem, bloom.leaves);
      bloom.discard();
      dropping.splice(i, 1);
    }
    if (Math.abs(reach - reachNow) > 0.002) {
      reachNow = still ? reach : mix(reachNow, reach, 1 - Math.exp(-dt * 3));
      busy = true;
    }
    if (!still && Math.hypot(look.tx - look.x, look.ty - look.y) > 0.0015) {
      look.x = mix(look.x, look.tx, 1 - Math.exp(-dt * 3.4));
      look.y = mix(look.y, look.ty, 1 - Math.exp(-dt * 3.4));
      busy = true;
    }
    plant.rotation.set(0.98 + look.y * 0.3, 0, -look.x * 0.34, "ZXY");
    return busy;
  }

  function render() {
    aimCamera();
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    const gone = (now - last) / 1000;
    const dt = Math.min(0.12, last ? gone : 0.016);
    // Drop the resolution on a computer that cannot keep up.
    if (last && gone > 0.034 && gone < 0.5) slow++;
    if (slow > 24 && ratio > 0.8) {
      ratio = Math.max(0.75, ratio * 0.8);
      renderer.setPixelRatio(ratio);
      slow = 0;
    }
    last = now;
    const busy = step(dt);
    render();
    if (busy) frame = requestAnimationFrame(tick);
    else {
      frame = 0;
      last = 0;
    }
  }

  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick);
  };

  return {
    show(wanted: Wanted[]) {
      const old = new Map(blooms.map((bloom) => [bloom.key, bloom]));
      blooms = wanted.map(({ key, flower }, i) => {
        const kept = old.get(key);
        if (kept && kept.flower.seed === flower.seed) {
          old.delete(key);
          return kept;
        }
        const bloom = new Bloom(key, flower);
        const places = bunch(Math.max(1, wanted.length))[i]!;
        const out = spread(wanted.length);
        if (kept) bloom.at.copy(kept.at);
        else bloom.at.set(places.x * out, (places.y - 1) * out - (wanted.length > 1 ? 0.8 : 0), places.z * out);
        bloom.direction.copy(kept ? kept.direction : new Vector3(places.x * 0.86, places.y, places.z * 0.86).normalize());
        bloom.scale = 0.4;
        plant.add(bloom.head, bloom.stem, bloom.leaves);
        return bloom;
      });
      for (const bloom of old.values()) {
        plant.remove(bloom.stem, bloom.leaves);
        bloom.letGo();
        dropping.push(bloom);
      }
      arrange();
      wake();
    },
    /** Pointer position, from -1 to 1 each way. */
    lookAt(x: number, y: number) {
      look.tx = x;
      look.ty = y;
      wake();
    },
    size(w: number, h: number) {
      width = w;
      height = h;
      ratio = Math.min(window.devicePixelRatio, w * h > 1_400_000 ? 1.25 : 1.75);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      wake();
    },
    /** A picture of the flowers on a clear background, `scale` times the size on screen. */
    picture(scale: number): HTMLCanvasElement {
      const copy = document.createElement("canvas");
      renderer.setPixelRatio(scale);
      render();
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext("2d")!.drawImage(canvas, 0, 0);
      renderer.setPixelRatio(ratio);
      render();
      return copy;
    },
    /** For captures and tests: open everything now. */
    finish() {
      for (let i = 0; i < 240; i++) step(0.05);
      render();
    },
    destroy() {
      cancelAnimationFrame(frame);
      for (const bloom of [...blooms, ...dropping]) bloom.discard();
      renderer.dispose();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
