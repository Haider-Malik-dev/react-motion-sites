import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearSRGBColorSpace,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import type { Flock } from "./flock";
import { height as sunHeight, type Sky, skyAt } from "./sky";
import { AWAY, EYE, type Frame, type Painter, type Reed, type View } from "./view";

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float layers(vec2 p) {
    float sum = 0.0, size = 0.5;
    for (int i = 0; i < 5; i++) { sum += size * noise(p); p = p * 2.03 + 17.1; size *= 0.5; }
    return sum;
  }
`;

/** One large triangle that covers the screen. */
const cover = () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return geometry;
};

const colours = () => ({
  high: { value: new Color() },
  upper: { value: new Color() },
  middle: { value: new Color() },
  low: { value: new Color() },
  edge: { value: new Color() },
  cloud: { value: new Color() },
  sun: { value: new Color() },
  hills: { value: new Color() },
  bird: { value: new Color() },
  bank: { value: new Color() },
  stars: { value: 0 },
});

/** A starling from above: a slim body, a short tail and two pointed wings. The last number is how far out on a wing. */
function starling() {
  const points = [
    // Body: beak, shoulders, tail.
    [0.2, 0, 0, 0], [0.02, 0.028, 0.05, 0], [0.02, 0.028, -0.05, 0],
    [0.02, 0.028, 0.05, 0], [-0.24, 0, 0, 0], [0.02, 0.028, -0.05, 0],
    [-0.14, 0, 0, 0], [-0.27, 0, 0.055, 0], [-0.27, 0, -0.055, 0],
  ];
  for (const side of [1, -1]) {
    points.push(
      [0.11, 0.02, 0.03 * side, 0.05 * side], [-0.07, 0.02, 0.03 * side, 0.05 * side], [0.06, 0.02, 0.17 * side, 0.55 * side],
      [-0.07, 0.02, 0.03 * side, 0.05 * side], [-0.05, 0.02, 0.15 * side, 0.5 * side], [0.06, 0.02, 0.17 * side, 0.55 * side],
      [0.06, 0.02, 0.17 * side, 0.55 * side], [-0.05, 0.02, 0.15 * side, 0.5 * side], [-0.1, 0.02, 0.33 * side, side],
    );
  }
  return new Float32Array(points.flat());
}

const BIRD = /* glsl */ `
  attribute vec4 shape;
  attribute vec4 spot;
  attribute vec4 going;
  uniform float time, lag, size, mirror;
  varying float shade, far;
  void main() {
    float quirk = going.w;
    bool down = spot.w < 0.0;
    vec3 ahead = normalize(going.xyz + vec3(1e-4, 0.0, 0.0));
    if (down) ahead = normalize(vec3(quirk - 0.5, 0.9, 0.35));
    vec3 side = normalize(cross(ahead, down ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(side, ahead);
    // Birds that turn together show the whole of their wings at once, which is what makes a flock flash dark.
    float roll = down ? 0.0 : clamp(spot.w, 0.0, 1.0) * 1.1 + 0.35 * sin(time * 0.8 + quirk * 6.3);
    vec3 s = side * cos(roll) + up * sin(roll);
    vec3 u = up * cos(roll) - side * sin(roll);
    float beat = sin(time * (52.0 + quirk * 16.0) + quirk * 60.0);
    float glide = smoothstep(0.55, 0.8, sin(time * (0.9 + quirk) + quirk * 40.0));
    float wing = down ? 1.25 : mix(beat * 0.95 + 0.1, 0.12, glide);
    float outward = shape.w == 0.0 ? shape.z : abs(shape.z) * cos(wing) * sign(shape.z);
    float lift = shape.y + abs(shape.w) * 0.33 * sin(wing) * (down ? -0.4 : 1.0);
    float along = shape.x - (down ? abs(shape.w) * 0.2 : 0.0);
    vec3 at = spot.xyz + (down ? vec3(0.0) : going.xyz * lag) + (ahead * along + s * outward + u * lift) * size * (down ? 0.72 : 1.0);
    at.y *= mirror;
    if (mirror < 0.0) at.x += 0.35 * sin(at.y * 2.4 + time * 1.6 + at.z);
    far = clamp((30.0 - spot.z) / 90.0, 0.0, 1.0);
    shade = down ? 1.0 : 0.9 + 0.1 * clamp(spot.w * 2.0, 0.0, 1.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }
`;

export function createGL(canvas: HTMLCanvasElement, flock: Flock): Painter {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  const camera = new PerspectiveCamera(40, 1, 1, 400);
  camera.position.set(0, EYE, AWAY);
  const paint = colours();
  const shared = { ...paint, time: { value: 0 }, screen: { value: new Vector2(1, 1) }, horizon: { value: 0 }, focal: { value: 1 } };

  // The sky is only drawn again when the sun has moved. Every frame then copies it, upright and in the water.
  const kept = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  const skyScene = new Scene();
  const sky = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { ...shared, sunAt: { value: 0 }, sunX: { value: 0 } },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform vec3 high, upper, middle, low, edge, cloud, sun, hills;
      uniform float stars, horizon, sunAt, sunX;
      uniform vec2 screen;
      ${NOISE}
      vec3 air(float v) {
        vec3 c = mix(edge, low, smoothstep(0.0, 0.12, v));
        c = mix(c, middle, smoothstep(0.08, 0.36, v));
        c = mix(c, upper, smoothstep(0.28, 0.68, v));
        return mix(c, high, smoothstep(0.55, 1.05, v));
      }
      void main() {
        float tall = screen.y - horizon;
        vec2 p = vec2((gl_FragCoord.x - screen.x * 0.5) / tall, (gl_FragCoord.y - horizon) / tall);
        float v = max(p.y, 0.0);
        vec2 toSun = p - vec2(sunX, sunAt);
        float d = length(toSun);
        float glow = smoothstep(-0.5, 0.05, sunAt);
        // The colour gathers round the place where the sun is or went down.
        float aside = smoothstep(0.1, 1.9, abs(toSun.x));
        vec3 c = mix(air(v), air(min(1.0, v * 1.25 + 0.16)), aside * 0.75);
        c = mix(c, sun, glow * (0.5 * exp(-d * 4.2) + 0.28 * exp(-length(toSun * vec2(0.5, 1.5)) * 3.6)));
        // Long thin cloud, lit from underneath.
        vec2 q = vec2(p.x * 1.15 + 3.7, v * 6.4);
        q.x += 0.55 * layers(q * 0.8);
        float wisps = layers(q * vec2(1.0, 1.7));
        float body = smoothstep(0.5, 0.78, wisps) * smoothstep(0.05, 0.2, v) * (1.0 - smoothstep(0.6, 1.0, v));
        float under = smoothstep(0.0, 0.16, wisps - layers((q - vec2(0.0, 0.3)) * vec2(1.0, 1.7)) + 0.06);
        vec3 lit = mix(mix(c, middle, 0.45) * 0.93, cloud, under * (0.55 + 0.45 * exp(-d * 1.4)));
        c = mix(c, lit, body * 0.72);
        c += sun * glow * 0.16 * exp(-d * 11.0);
        c = mix(c, mix(sun, vec3(1.0), 0.35), smoothstep(0.047, 0.0435, d));
        // Stars.
        vec2 cell = floor(gl_FragCoord.xy / 3.0);
        float star = step(0.9984, hash(cell)) * smoothstep(1.5, 0.3, length(mod(gl_FragCoord.xy, 3.0) - 1.5));
        c += star * stars * smoothstep(0.12, 0.5, v) * (0.35 + 0.65 * hash(cell + 7.0)) * (1.0 - body);
        // Two lines of hills.
        float back = 0.042 + 0.038 * layers(vec2(p.x * 1.7 + 9.0, 1.0));
        float front = 0.004 + 0.045 * layers(vec2(p.x * 2.9 + 31.0, 4.0)) + 0.004 * noise(vec2(p.x * 90.0, 2.0));
        float soft = 1.3 / tall;
        c = mix(c, mix(hills, c, 0.42), smoothstep(back + soft, back - soft, p.y));
        c = mix(c, hills, smoothstep(front + soft, front - soft, p.y));
        gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 200.0, 1.0);
      }
    `,
  });
  skyScene.add(new Mesh(cover(), sky));

  const scene = new Scene();
  const add = (mesh: Mesh, order: number) => {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  };
  const backdrop = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { ...shared, kept: { value: kept.texture } },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform sampler2D kept;
      uniform vec2 screen;
      uniform float horizon, focal, time;
      uniform vec3 high, bank;
      ${NOISE}
      void main() {
        vec2 px = gl_FragCoord.xy;
        float below = horizon - px.y;
        if (below <= 0.0) { gl_FragColor = texture2D(kept, px / screen); return; }
        // Where this spot of water is, in metres.
        float z = ${EYE.toFixed(1)} * focal / below;
        vec2 water = vec2((px.x - screen.x * 0.5) / focal * z, z);
        vec2 drift = vec2(time * 0.25, time * 0.5);
        float ripple = noise(water * vec2(0.7, 1.7) + drift) + 0.6 * noise(water * vec2(2.1, 3.9) - drift * 1.4) - 0.8;
        float reach = min(below * 1.6, 70.0);
        vec2 from = vec2(px.x + ripple * reach * 0.16, horizon + below * 1.5 + 2.0 + ripple * reach);
        vec3 c = texture2D(kept, vec2(clamp(from.x, 1.0, screen.x - 1.0), clamp(from.y, horizon + 1.0, screen.y - 1.0)) / screen).rgb;
        c = mix(c, high, 0.1 + 0.42 * smoothstep(0.0, horizon * 0.8, below));
        c *= 1.0 - 0.12 * smoothstep(3.0, 0.0, below);
        gl_FragColor = vec4(c + (hash(px) - 0.5) / 200.0, 1.0);
      }
    `,
  });
  add(new Mesh(cover(), backdrop), 0);

  const birds = new InstancedBufferGeometry();
  const shape = starling();
  birds.setAttribute("shape", new BufferAttribute(shape, 4));
  birds.setIndex(Array.from({ length: shape.length / 4 }, (_, i) => i));
  const spot = new InstancedBufferAttribute(new Float32Array(flock.count * 4), 4).setUsage(DynamicDrawUsage);
  const going = new InstancedBufferAttribute(new Float32Array(flock.count * 4), 4).setUsage(DynamicDrawUsage);
  birds.setAttribute("spot", spot);
  birds.setAttribute("going", going);
  birds.instanceCount = flock.count;
  const lag = { value: 0 };
  const size = { value: 1.6 };
  const feathers = (mirror: number, share: number) =>
    new ShaderMaterial({
      side: 2,
      transparent: mirror < 0,
      depthTest: mirror > 0,
      depthWrite: mirror > 0,
      uniforms: { ...shared, lag, size, mirror: { value: mirror }, share: { value: share } },
      vertexShader: BIRD,
      fragmentShader: /* glsl */ `
        uniform vec3 bird, low, middle;
        uniform float share;
        varying float shade, far;
        void main() { gl_FragColor = vec4(mix(mix(low, middle, 0.6), bird, shade * mix(1.0, 0.72, far)), share); }
      `,
    });
  add(new Mesh(birds, feathers(-1, 0.32)), 1);
  add(new Mesh(birds, feathers(1, 1)), 3);

  // The falcon is the same bird, larger, with its wings held out.
  const falcon = new InstancedBufferGeometry();
  falcon.setAttribute("shape", birds.getAttribute("shape"));
  falcon.setIndex(birds.getIndex());
  const falconSpot = new InstancedBufferAttribute(new Float32Array(4), 4);
  const falconGoing = new InstancedBufferAttribute(new Float32Array(4), 4);
  falcon.setAttribute("spot", falconSpot);
  falcon.setAttribute("going", falconGoing);
  falcon.instanceCount = 1;
  const hunter = feathers(1, 1);
  hunter.uniforms.size = { value: 5 };
  hunter.vertexShader = BIRD.replace(/float beat = [^;]+;/, "float beat = sin(time * 17.0) * 0.55;").replace(/float glide = [^;]+;/, "float glide = 0.0;");
  const falconMesh = add(new Mesh(falcon, hunter), 4);

  const blade = new BufferAttribute(new Float32Array([-1, 0, 1, 0, -0.8, 0.5, 0.8, 0.5, -0.5, 0.82, 0.5, 0.82, -2.6, 0.86, 2.6, 0.88, 0, 1.06]), 2);
  const reedStalks = new ShaderMaterial({
    side: 2,
    uniforms: { ...shared, load: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec2 blade;
      attribute vec4 root;
      attribute float lean;
      uniform float time, load;
      varying float far;
      void main() {
        float up = blade.y;
        float sway = 0.09 * sin(time * 1.1 + root.x * 0.35 + root.w * 2.0) + 0.04 * sin(time * 2.7 + root.w * 40.0);
        vec3 at = vec3(root.x + (lean + sway) * up * up * root.z * 0.5 + blade.x * 0.026, up * root.z * (1.0 - 0.06 * load), root.y);
        far = clamp((44.0 - root.y) / 60.0, 0.0, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 bank, hills;
      varying float far;
      void main() { gl_FragColor = vec4(mix(bank, hills, far * 0.7), 1.0); }
    `,
  });
  const reedGeometry = new InstancedBufferGeometry();
  reedGeometry.setAttribute("blade", blade);
  reedGeometry.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6, 6, 5, 7, 6, 7, 8]);
  add(new Mesh(reedGeometry, reedStalks), 2);

  // Grass along the top of the bank, measured in pixels.
  const grass = new InstancedBufferGeometry();
  grass.setAttribute("blade", new BufferAttribute(new Float32Array([-1, 0, 1, 0, -0.7, 0.5, 0.7, 0.5, 0, 1]), 2));
  grass.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  add(
    new Mesh(
      grass,
      new ShaderMaterial({
        side: 2,
        depthTest: false,
        uniforms: { ...shared, ratio: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute vec2 blade;
          attribute vec4 root;
          uniform vec2 screen;
          uniform float time;
          void main() {
            float sway = 5.0 * sin(time * 1.3 + root.x * 0.012) + 2.0 * sin(time * 3.1 + root.w * 30.0);
            vec2 at = vec2(root.x + blade.x * 2.4 + (root.w * 46.0 - 23.0 + sway) * blade.y * blade.y, root.y + blade.y * root.z);
            gl_Position = vec4(at / screen * 2.0 - 1.0, 0.0, 1.0);
          }
        `,
        fragmentShader: "uniform vec3 bank; void main() { gl_FragColor = vec4(bank, 1.0); }",
      }),
    ),
    5,
  );

  let ratio = 1;
  let painted = Number.NaN;
  let view: View | undefined;
  const tint = (now: Sky) => {
    for (const [name, value] of Object.entries(now)) {
      if (name === "stars") paint.stars.value = value as number;
      else (paint[name as "high"].value as Color).setRGB(...(value as [number, number, number]));
    }
  };

  const moved = () => {
    const { p, v, alarm, asleep, quirk, count } = flock;
    const a = spot.array as Float32Array;
    const b = going.array as Float32Array;
    for (let i = 0; i < count; i++) {
      a[i * 4] = p[i * 3]!;
      a[i * 4 + 1] = p[i * 3 + 1]!;
      a[i * 4 + 2] = p[i * 3 + 2]!;
      a[i * 4 + 3] = asleep[i]! > 0 ? -1 : alarm[i]!;
      b[i * 4] = v[i * 3]!;
      b[i * 4 + 1] = v[i * 3 + 1]!;
      b[i * 4 + 2] = v[i * 3 + 2]!;
      b[i * 4 + 3] = quirk[i]!;
    }
    spot.needsUpdate = going.needsUpdate = true;
  };
  moved();

  return {
    size(next: View, reeds: Reed[]) {
      view = next;
      ratio = Math.min(window.devicePixelRatio || 1, 1.5, 1900 / next.width);
      renderer.setPixelRatio(ratio);
      renderer.setSize(next.width, next.height, false);
      const [w, h] = [Math.floor(next.width * ratio), Math.floor(next.height * ratio)];
      kept.setSize(w, h);
      shared.screen.value.set(w, h);
      shared.horizon.value = next.horizon * ratio;
      shared.focal.value = next.scale * AWAY * ratio;
      camera.aspect = next.width / next.height;
      camera.fov = (Math.atan(next.height / 2 / (next.scale * AWAY)) * 360) / Math.PI;
      camera.setViewOffset(next.width, next.height, 0, next.horizon - next.height / 2, next.width, next.height);
      camera.updateProjectionMatrix();
      // Never let a bird shrink below a few pixels.
      size.value = Math.max(1.2, 10 / next.scale);
      sky.uniforms.sunX!.value = Math.min(0.62, (next.width / (next.height - next.horizon)) * 0.27);
      reedGeometry.setAttribute("root", new InstancedBufferAttribute(new Float32Array(reeds.flatMap((r) => [r.x, r.z, r.tall, r.seed])), 4));
      reedGeometry.setAttribute("lean", new InstancedBufferAttribute(new Float32Array(reeds.map((r) => r.lean)), 1));
      reedGeometry.instanceCount = reeds.length;
      const blades = Math.round(next.width / 3.2);
      const roots = new Float32Array(blades * 4);
      for (let i = 0; i < blades; i++) {
        const x = Math.random();
        const edge = Math.abs(x * 2 - 1) ** 2.4;
        roots.set([x * w, (next.bank - 3) * ratio, (7 + Math.random() * 15 + edge * Math.random() * 74) * ratio, Math.random()], i * 4);
      }
      grass.setAttribute("root", new InstancedBufferAttribute(roots, 4));
      grass.instanceCount = blades;
      painted = Number.NaN;
    },
    moved,
    draw(frame: Frame) {
      if (!view) return;
      shared.time.value = frame.time;
      lag.value = frame.lag;
      reedStalks.uniforms.load!.value = frame.load;
      if (!(Math.abs(frame.minutes - painted) < 0.12)) {
        painted = frame.minutes;
        tint(skyAt(frame.minutes));
        sky.uniforms.sunAt!.value = sunHeight(frame.minutes) / 30;
        renderer.setRenderTarget(kept);
        renderer.render(skyScene, camera);
        renderer.setRenderTarget(null);
      }
      falconMesh.visible = frame.falcon !== null && frame.falcon.seen > 0;
      if (frame.falcon) {
        const { x, y, z, vx, vy, seen } = frame.falcon;
        (falconSpot.array as Float32Array).set([x, y, z + 6, 0.35]);
        (falconGoing.array as Float32Array).set([vx || 0.01, vy, 0, 0.3]);
        hunter.uniforms.size!.value = 5 * seen;
        falconSpot.needsUpdate = falconGoing.needsUpdate = true;
      }
      renderer.clearDepth();
      renderer.render(scene, camera);
    },
    destroy() {
      const drop = (thing: Object3D) => {
        if (thing instanceof Mesh) {
          thing.geometry.dispose();
          thing.material.dispose();
        }
      };
      scene.traverse(drop);
      skyScene.traverse(drop);
      kept.dispose();
      renderer.dispose();
    },
  };
}
