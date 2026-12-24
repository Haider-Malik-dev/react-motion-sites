/** The photograph: every light drawn as the exact disc this lens would make of it. */

import {
  AdditiveBlending,
  Color,
  EqualStencilFunc,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
} from "three";
import type { WebGLRenderer } from "three";
import { FARTHEST, FOCAL_MM } from "./exposure";
import { HORIZON, harbour, type Light, WATER, WHEEL } from "./harbour";
import { BLADES, evenRadius, INNER, shiftFor, turnFor } from "./iris";

export type Finder = {
  /** Middle of the picture, in pixels from the top left of the canvas. */
  x: number;
  y: number;
  /** Pixels for each millimetre of the sensor. */
  scale: number;
};

/** Where a light lands on the sensor, in millimetres from the middle, y up. */
export function project({ x, y, z }: Pick<Light, "x" | "y" | "z">): [x: number, y: number] {
  return [(FOCAL_MM * x) / z, (FOCAL_MM * y) / z + HORIZON];
}

const SHARED = /* glsl */ `
  uniform vec2 uSize, uMiddle;
  uniform float uScale, uFocus, uStop, uTime, uPixel;
  // Width on the sensor of a point at this distance, in millimetres.
  float blurOf(float z) {
    return abs(z - uFocus) / z * ${(FOCAL_MM * FOCAL_MM).toFixed(1)} / (uStop * (uFocus * 1000.0 - ${FOCAL_MM.toFixed(1)}));
  }`;

const HILL = /* glsl */ `
  float hillAt(float mm) {
    return 44.0 + 30.0 * sin(mm * 0.11 + 0.9) + 13.0 * sin(mm * 0.31 + 2.0) + 5.0 * sin(mm * 0.83);
  }`;

export class Photo {
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lights: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private sky: Mesh<PlaneGeometry, ShaderMaterial>;
  private uniforms = {
    uSize: { value: new Vector2(1, 1) },
    uMiddle: { value: new Vector2() },
    uScale: { value: 1 },
    uFocus: { value: 1.2 },
    uStop: { value: 2 },
    uTime: { value: 0 },
    uPixel: { value: 1 },
    uShift: { value: 0 },
    uInner: { value: 1 },
    uFacing: { value: 0 },
  };
  readonly points = harbour();

  constructor() {
    const { points, uniforms } = this;
    this.sky = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        stencilRef: 1,
        stencilFunc: EqualStencilFunc,
        vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
          ${SHARED}${HILL}
          void main() {
            vec2 mm = (gl_FragCoord.xy / uPixel - uMiddle) / uScale;
            float up = mm.y - (${HORIZON.toFixed(2)});
            float soft = max(blurOf(640.0) * 0.5, 0.12);
            vec3 sky = mix(vec3(0.27, 0.14, 0.24), vec3(0.055, 0.04, 0.13), smoothstep(0.0, 13.0, up));
            float land = 1.0 - smoothstep(-soft, soft, up - hillAt(mm.x) * ${(FOCAL_MM / 640).toFixed(4)});
            vec3 colour = mix(sky, vec3(0.05, 0.03, 0.085), land);
            vec3 sea = mix(vec3(0.1, 0.055, 0.12), vec3(0.03, 0.02, 0.06), smoothstep(0.0, -9.0, up));
            colour = mix(colour, sea, 1.0 - smoothstep(-soft, soft, up + 0.25));
            // A little grain keeps the dark parts from showing bands.
            float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
            gl_FragColor = vec4(colour + (grain - 0.5) * 0.012, 1.0);
          }`,
      }),
    );

    const geometry = new InstancedBufferGeometry();
    const quad = new PlaneGeometry(2, 2);
    geometry.index = quad.index;
    geometry.setAttribute("position", quad.getAttribute("position"));
    const colour = new Color();
    const fill = (size: number, from: (light: Light, i: number) => number[]) =>
      new InstancedBufferAttribute(new Float32Array(points.flatMap(from)), size);
    geometry.setAttribute("aAt", fill(3, ({ x, y, z }) => [x, y, z]));
    geometry.setAttribute("aColour", fill(3, (light) => {
      colour.setStyle(light.colour, "srgb-linear");
      return [colour.r, colour.g, colour.b];
    }));
    geometry.setAttribute("aKind", fill(3, ({ power, wheel, water }, i) => [power, (wheel ? 1 : 0) + (water ? 2 : 0), (i * 0.618) % 1]));
    geometry.instanceCount = points.length;
    this.lights = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        stencilRef: 1,
        stencilFunc: EqualStencilFunc,
        vertexShader: /* glsl */ `
          ${SHARED}
          attribute vec3 aAt, aColour, aKind;
          varying vec2 vAt, vOff;
          varying vec3 vColour;
          varying float vRadius, vSide, vHalo;
          void main() {
            vec3 p = aAt;
            bool wheel = mod(aKind.y, 2.0) > 0.5;
            bool water = aKind.y > 1.5;
            if (wheel) {
              vec2 hub = vec2(${WHEEL.x.toFixed(1)}, ${WHEEL.y.toFixed(1)});
              if (water) p.y = ${(2 * WATER).toFixed(1)} - p.y;
              float a = uTime * 0.05;
              p.xy = hub + mat2(cos(a), sin(a), -sin(a), cos(a)) * (p.xy - hub);
              if (water) p.y = ${(2 * WATER).toFixed(1)} - p.y;
            }
            vec2 mm = ${FOCAL_MM.toFixed(1)} * p.xy / p.z + vec2(0.0, ${HORIZON.toFixed(2)});
            float power = aKind.x;
            vec2 stretch = vec2(1.0);
            if (water) {
              mm.x += sin(uTime * 1.3 + aKind.z * 40.0) * 0.1 * min(1.0, 60.0 / p.z + 0.3);
              power *= 0.72 + 0.28 * sin(uTime * 2.1 + aKind.z * 90.0);
              stretch = vec2(1.6, 0.8);
            }
            float blurred = blurOf(p.z) * 0.5 * uScale;
            float point = max(1.5, 0.115 * uScale);
            float radius = sqrt(blurred * blurred + point * point);
            // The same light spread over more of the picture is dimmer. Lights are far too bright for a night
            // exposure, so a disc stays bright for a while before it fades.
            float spread = point / radius;
            float glow = min(1.0, power * 3.2 * pow(spread, 1.3));
            vColour = aColour * glow;
            vRadius = radius * uPixel;
            vSide = p.z < uFocus ? -1.0 : 1.0;
            // Towards the corners the barrel cuts into the beam, and discs turn into lemon shapes.
            vOff = mm / 21.6 * 0.62 * smoothstep(5.6, 2.0, uStop) * smoothstep(3.0, 14.0, radius);
            // A light in focus is a point with a little glare round it.
            vHalo = 1.0 - smoothstep(1.0, 5.0, blurred);
            vAt = position.xy * mix(1.16, 4.5, vHalo);
            vec2 corner = vAt * radius * mix(stretch, vec2(1.0), smoothstep(2.0, 8.0, blurred));
            vec2 px = uMiddle + mm * uScale + corner;
            gl_Position = vec4(px / uSize * 2.0 - 1.0, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uShift, uInner, uFacing;
          varying vec2 vAt, vOff;
          varying vec3 vColour;
          varying float vRadius, vSide, vHalo;
          void main() {
            // Inside the disc of every blade is inside the opening.
            float far = 0.0;
            for (int i = 0; i < ${BLADES}; i++) {
              float a = uFacing + float(i) * ${((Math.PI * 2) / BLADES).toFixed(6)};
              far = max(far, length(vAt * vSide - uShift * vec2(cos(a), sin(a))));
            }
            float soft = 1.0 / max(vRadius, 1.0);
            float inside = 1.0 - smoothstep(uInner - soft, uInner + soft, far);
            inside *= 1.0 - smoothstep(1.02 - soft, 1.02 + soft, length(vAt + vOff));
            float glare = vHalo * 0.6 * exp(-1.25 * length(vAt));
            if (inside + glare <= 0.004) discard;
            float edge = smoothstep(0.55, 1.0, far / uInner) * smoothstep(6.0, 20.0, vRadius);
            gl_FragColor = vec4(vColour * (inside * (0.86 + 0.34 * edge) + glare) + vHalo * inside * 0.25 * vColour.r, inside);
          }`,
      }),
    );
    // The disc shape test is per pixel, so nothing outside the picture is worth skipping by hand.
    this.lights.frustumCulled = false;
    this.scene.add(this.sky, this.lights);
  }

  /** `masked` keeps the picture inside the iris. */
  draw(renderer: WebGLRenderer, width: number, height: number, finder: Finder, stop: number, focus: number, seconds: number, masked: boolean) {
    const u = this.uniforms;
    u.uSize.value.set(width, height);
    u.uMiddle.value.set(finder.x, height - finder.y);
    u.uScale.value = finder.scale;
    u.uFocus.value = Math.min(focus, FARTHEST);
    u.uStop.value = stop;
    u.uTime.value = seconds;
    u.uPixel.value = renderer.getPixelRatio();
    const turn = turnFor(stop);
    const shift = shiftFor(turn);
    const even = evenRadius(shift);
    u.uShift.value = shift / even;
    u.uInner.value = INNER / even;
    u.uFacing.value = turn / 2 - Math.PI / 2;
    this.sky.material.stencilWrite = this.lights.material.stencilWrite = masked;
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = clear;
  }

  /** The distance of whatever light is closest to a place on the sensor, in metres. */
  distanceAt(mmX: number, mmY: number): number {
    let best = { score: Infinity, z: FARTHEST };
    for (const light of this.points) {
      if (light.water) continue;
      const [x, y] = project(light);
      // Things in front win when both are about as close to the finger.
      const score = Math.max(0.5, Math.hypot(x - mmX, y - mmY)) * (1 + 0.05 * Math.log(light.z));
      if (score < best.score) best = { score, z: light.z };
    }
    return best.z;
  }

  dispose() {
    this.lights.geometry.dispose();
    this.lights.material.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
  }
}

