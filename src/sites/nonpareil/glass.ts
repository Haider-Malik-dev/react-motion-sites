/**
 * Shows the tray while something is moving. The outlines are the real ink, but there can be a hundred thousand
 * points in them, too many to fill again on every frame. So the last drawing is kept as a picture, and the
 * graphics chip works backwards: for each spot on the screen, where in that picture did this ink come from?
 */

import type { Comb, Rake } from "./ink";

export type Margin = { x: number; y: number };

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
`;

const FULL = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/** Reads the map between its squares. Not every chip can blend numbers this precise by itself. */
const MAP = `
uniform sampler2D map;
uniform vec2 tray;
vec2 moved(vec2 p) {
  vec2 size = vec2(textureSize(map, 0));
  vec2 q = clamp(p / tray * size - 0.5, vec2(0.0), size - 1.001);
  ivec2 i = ivec2(floor(q));
  vec2 f = fract(q);
  return mix(mix(texelFetch(map, i, 0).xy, texelFetch(map, i + ivec2(1, 0), 0).xy, f.x),
             mix(texelFetch(map, i + ivec2(0, 1), 0).xy, texelFetch(map, i + ivec2(1, 1), 0).xy, f.x), f.y);
}`;

const SHOW = `${HEAD}
${MAP}
uniform sampler2D before, after;
uniform vec2 screen, margin;
uniform int doing;
uniform float fade;
uniform vec4 drop;
uniform vec3 ink;
uniform vec4 teeth;
uniform vec3 wave;
uniform vec4 going;
out vec4 colour;

float swing(float at) { return wave.x * sin(at / wave.y * 6.283185307 + wave.z); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, screen.y - gl_FragCoord.y) / screen * tray;
  float edge = 0.0;
  if (doing == 1) {
    vec2 d = p - drop.xy;
    float r = length(d);
    edge = clamp((sqrt(drop.z) - r) * screen.x / tray.x + 0.5, 0.0, 1.0);
    p = drop.xy + d * sqrt(max(0.0, 1.0 - drop.z / max(r * r, 1e-4)));
  } else if (doing == 2) {
    bool across = going.x < 0.5;
    float along = across ? p.x : p.y;
    float aside = (across ? p.y : p.x) - swing(along);
    float t = (aside - teeth.y) / teeth.x;
    float pull = teeth.z * exp(-abs(t - floor(t + 0.5)) * teeth.x / teeth.w);
    float from = along;
    for (int i = 0; i < 9; i++) from = along - going.y * pull * smoothstep(0.0, 1.0, (going.z - from) * going.y / going.w);
    aside += swing(from);
    p = across ? vec2(from, aside) : vec2(aside, from);
  }
  if (doing != 2) p += moved(p);
  vec2 q = (p + margin) / (tray + 2.0 * margin);
  colour = vec4(mix(texture(before, q).rgb, ink, edge), 1.0);
  if (fade > 0.0) colour.rgb = mix(colour.rgb, texture(after, q).rgb, fade);
}`;

const MOST = 40;
const WARP = `${HEAD}
${MAP}
uniform vec2 from, move, face;
uniform vec3 rake;
uniform int steps;
out vec2 offset;

vec2 haul(vec2 d, float s) {
  float turn = (move.x * d.y - move.y * d.x) * s;
  return exp(-dot(d, d) * s * 0.5) * vec2(move.x - turn * d.y, move.y + turn * d.x);
}
vec2 pull(vec2 d) {
  float s = 1.0 / (rake.x * rake.x);
  if (rake.y < 1.5) return haul(d, s);
  vec2 side = vec2(-face.y, face.x);
  float centre = (rake.y - 1.0) * 0.5;
  float k = clamp(floor(dot(d, side) / rake.z + centre), 0.0, rake.y - 2.0) - centre;
  return haul(d - side * k * rake.z, s) + haul(d - side * (k + 1.0) * rake.z, s);
}
void main() {
  vec2 start = gl_FragCoord.xy / vec2(textureSize(map, 0)) * tray;
  vec2 p = start;
  float near = rake.x * 3.6 + (rake.y - 1.0) * 0.5 * rake.z;
  // The last move first: each undoes itself, by asking where the ink that is here now set out from.
  for (int i = steps - 1; i >= 0; i--) {
    vec2 c = from + move * (float(i) + 0.5);
    if (distance(p, c) > near) continue;
    vec2 q = p - pull(p - c);
    q = p - pull(q - c);
    p = p - pull(q - c);
  }
  offset = p - start + moved(p);
}`;

export type Glass = ReturnType<typeof createGlass>;

export function createGlass(canvas: HTMLCanvasElement) {
  const found = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!found || !found.getExtension("EXT_color_buffer_float")) throw new Error("This needs WebGL 2 with float textures.");
  const gl = found;

  const program = (code: string) => {
    const made = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, FULL], [gl.FRAGMENT_SHADER, code]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, "at");
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made) ?? "The shader did not link.");
    const places = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
      return places.get(name)!;
    };
    return { made, at };
  };
  const show = program(SHOW);
  const warp = program(WARP);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (filter: number) => {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const)
      gl.texParameteri(gl.TEXTURE_2D, key, value);
    return made;
  };
  const before = texture(gl.LINEAR);
  const after = texture(gl.LINEAR);
  let maps = [0, 1].map(() => ({ image: texture(gl.NEAREST), frame: gl.createFramebuffer() }));
  let tray: [number, number] = [1, 1];
  let fine: [number, number] = [1, 1];
  let margin: Margin = { x: 0, y: 0 };

  const bind = (unit: number, image: WebGLTexture, place: WebGLUniformLocation | null) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.uniform1i(place, unit);
  };
  const upload = (image: WebGLTexture, picture: HTMLCanvasElement) => {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
  };
  /** Forgets every drag, because they are part of the picture now. */
  const settle = () => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, maps[0]!.frame);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
  };

  type Doing =
    | { drop: { x: number; y: number; area: number; colour: string } }
    | { comb: Comb; front: number; soft: number }
    | { fade: number }
    | null;

  return {
    size(width: number, height: number, ratio: number) {
      tray = [width, height];
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      fine = [Math.ceil(width / 2), Math.ceil(height / 2)];
      gl.activeTexture(gl.TEXTURE0);
      for (const { image, frame } of maps) {
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, fine[0], fine[1], 0, gl.RG, gl.FLOAT, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      }
      settle();
    },
    /** Takes a new drawing of the ink, which may reach past the edges of the tray by `around`. */
    take(picture: HTMLCanvasElement, around: Margin) {
      margin = around;
      upload(before, picture);
      settle();
    },
    /** A second drawing to fade to. */
    next(picture: HTMLCanvasElement) {
      upload(after, picture);
    },
    drag(fromX: number, fromY: number, mx: number, my: number, count: number, fx: number, fy: number, rake: Rake) {
      gl.useProgram(warp.made);
      gl.viewport(0, 0, fine[0], fine[1]);
      gl.uniform2f(warp.at("tray"), ...tray);
      gl.uniform2f(warp.at("move"), mx, my);
      gl.uniform2f(warp.at("face"), fx, fy);
      gl.uniform3f(warp.at("rake"), rake.size, rake.teeth, rake.gap);
      for (let done = 0; done < count; done += MOST) {
        const [old, fresh] = maps as [(typeof maps)[0], (typeof maps)[0]];
        gl.bindFramebuffer(gl.FRAMEBUFFER, fresh.frame);
        bind(0, old.image, warp.at("map"));
        gl.uniform2f(warp.at("from"), fromX + mx * done, fromY + my * done);
        gl.uniform1i(warp.at("steps"), Math.min(MOST, count - done));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        maps = [fresh, old];
      }
    },
    show(doing: Doing) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(show.made);
      bind(0, before, show.at("before"));
      bind(1, after, show.at("after"));
      bind(2, maps[0]!.image, show.at("map"));
      gl.uniform2f(show.at("tray"), ...tray);
      gl.uniform2f(show.at("screen"), canvas.width, canvas.height);
      gl.uniform2f(show.at("margin"), margin.x, margin.y);
      gl.uniform1f(show.at("fade"), doing && "fade" in doing ? doing.fade : 0);
      gl.uniform1i(show.at("doing"), doing && "drop" in doing ? 1 : doing && "comb" in doing ? 2 : 0);
      if (doing && "drop" in doing) {
        const { x, y, area, colour } = doing.drop;
        const n = Number.parseInt(colour.slice(1), 16);
        gl.uniform4f(show.at("drop"), x, y, area, 0);
        gl.uniform3f(show.at("ink"), (n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
      } else if (doing && "comb" in doing) {
        const { way, gap, start, pull, fade, wave } = doing.comb;
        gl.uniform4f(show.at("teeth"), gap, start, pull, fade);
        gl.uniform3f(show.at("wave"), wave?.size ?? 0, wave?.length ?? 1, wave?.shift ?? 0);
        gl.uniform4f(show.at("going"), way === "right" || way === "left" ? 0 : 1, way === "right" || way === "down" ? 1 : -1, doing.front, doing.soft);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
