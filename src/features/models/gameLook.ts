/**
 * 🌿 SHADELOOK (J, 3 Dec: "I want my game to look like my actual shaded in game which it doesnt yet … I need the
 * foliage to not looke like this either"; his reference: Minecraft + Complementary Unbound + Lantern Ring, first person):
 * the sandbox world drawn like his shaded game.
 *
 * - Block pictures: 16 × 16 pixel tiles made here (no files), Minecraft-like: speckled stone/sand/dirt, grass blocks
 *   with a ragged green fringe, bark and log rings; leaves are a cut-out picture (see-through holes, alpha test) that
 *   casts leafy shadows; grass and flowers are cut-out tufts.
 * - Wind: leaves and plants sway gently (one shared clock, moved in the vertex shader; shadows stay still).
 * - Sky: a gradient sky with the sun's glow and soft drifting clouds, and the pack's border haze in the horizon colour,
 *   so the world fades into the sky instead of ending at a chunk edge.
 * - The grade (Complementary's tonemap, BSL saturation, vignette) lives in `float/light.ts` (`TrueLight.game`).
 * - Lantern green motes round the eye (Lantern Ring's particles), off unless asked.
 * - The time each frame takes, and a quality step down (leaves stop casting) when frames run slow.
 */
import * as THREE from "three";
import { SHADE, loadShade } from "@/features/playtest/shaders";
import { SUN_DIR, SUN_NOON } from "./engine/sun";

/** The switches (kept per browser). `sky`: "play" = in Play/Fly/Held only (the board keeps the background J picks).
 *  🌍 SANDWORLD (J, 16 Dec: "do you see how ridiculous the simulator looks in comparison to my in game sky shader
 *  stars"): the game sky is up everywhere by default now (once, for a browser that had kept "play"). */
export type SkyWhen = "play" | "always" | "never";
/** `beamDark` (🌫 SANDREAL2, J: "simulate the black hole area light dimming effects that godzillas beam should have"):
 *  while a creature's beam is out, the light round it is pulled down. */
export const LOOK = { on: true, sky: "always" as SkyWhen, sway: true, glow: false, leafShadows: true, beamDark: true };
const KEEP = "polio.sandbox.look.v1";
export function loadLook() {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP) ?? "{}") ?? {};
    if (typeof k.on === "boolean") LOOK.on = k.on;
    if (k.sky === "play" || k.sky === "always" || k.sky === "never") LOOK.sky = k.sky === "play" && !k.skyV ? "always" : k.sky;
    if (typeof k.sway === "boolean") LOOK.sway = k.sway;
    if (typeof k.glow === "boolean") LOOK.glow = k.glow;
    if (typeof k.beamDark === "boolean") LOOK.beamDark = k.beamDark;
  } catch { /* private window */ }
}
export function keepLook() {
  try { localStorage.setItem(KEEP, JSON.stringify({ on: LOOK.on, sky: LOOK.sky, skyV: 2, sway: LOOK.sway, glow: LOOK.glow, beamDark: LOOK.beamDark })); } catch { /* private window */ }
}

/* ---------- pictures ---------- */

/** A little seeded random (same picture every load). */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const lin = (hex: string) => new THREE.Color(hex); // three's Color(hex) is linear already
type Px = (x: number, y: number, r: () => number) => [number, number, number, number];

/** Draws `tiles` 16 × 16 pictures one under the other (row 0 at the top) into one texture; values are linear 0..1. */
function makeTiles(tiles: Px[], seed: number): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const N = 16, cv = document.createElement("canvas");
  cv.width = N; cv.height = N * tiles.length;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(N, N * tiles.length);
  tiles.forEach((fn, t) => {
    const r = rng(seed + t * 977);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [R, G, B, A] = fn(x, y, r), o = ((t * N + y) * N + x) * 4;
      img.data[o] = Math.max(0, Math.min(255, Math.round(R * 255)));
      img.data[o + 1] = Math.max(0, Math.min(255, Math.round(G * 255)));
      img.data[o + 2] = Math.max(0, Math.min(255, Math.round(B * 255)));
      img.data[o + 3] = Math.round(A * 255);
    }
  });
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; // the numbers are linear already (and mostly a light multiplier)
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

const grey = (v: number): [number, number, number, number] => [v, v, v, 1];
const tint = (c: THREE.Color, v: number): [number, number, number, number] => [c.r * v, c.g * v, c.b * v, 1];
/** Speckle: most pixels near 1, some clumps lighter or darker (stone, sand, dirt read as Minecraft's). */
const speckle: Px = (x, y, r) => { const v = 0.84 + r() * 0.22 + (((x * 3 + y * 5) % 7 === 0) ? -0.12 : 0); return grey(v); };
const grassTopPx: Px = (_x, _y, r) => grey(0.8 + r() * 0.32);
const GRASS_GREEN = lin("#79b545"), DIRT = lin("#8a6440");
/** Fringe depth per column: 2-4 pixels of green hanging over the dirt, ragged. */
const fringe = (() => { const r = rng(91); return Array.from({ length: 16 }, () => 2 + Math.floor(r() * 3)); })();
const grassSidePx: Px = (x, y, r) => (y < fringe[x]! ? tint(GRASS_GREEN, 0.78 + r() * 0.3) : tint(DIRT, 0.82 + r() * 0.26));
const dirtPx: Px = (_x, _y, r) => tint(DIRT, 0.8 + r() * 0.28);
/** Bark: vertical grooves. */
const barkPx: Px = (x, y, r) => grey(((x % 4 === 0 || (x + Math.floor(y / 5)) % 7 === 0) ? 0.68 : 0.95) + r() * 0.12);
/** A log's end: rings round the middle and a bark rim. */
const ringsPx: Px = (x, y, r) => {
  if (x === 0 || y === 0 || x === 15 || y === 15) return grey(0.62 + r() * 0.08);
  const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
  return grey((Math.floor(d) % 2 ? 1.18 : 1.36) + r() * 0.06); // the cut wood is lighter than the bark (oak log top is pale)
};

/** Tile order of the block atlas. */
export const TILE = { speckle: 0, grassTop: 1, grassSide: 2, dirt: 3, bark: 4, rings: 5 } as const;
const TILES = 6;
let atlas: THREE.Texture | null | undefined, leafTex: THREE.Texture | null | undefined, tuftTex: THREE.Texture | null | undefined, flowerTex: THREE.Texture | null | undefined;
export function blockAtlas() { if (atlas === undefined) atlas = makeTiles([speckle, grassTopPx, grassSidePx, dirtPx, barkPx, ringsPx], 7); return atlas; }
/** Binary gaps and stepped highlights. DataTexture rows start at the bottom. */
export function leafTexture() {
  if (leafTex) return leafTex;
  const pixels = new Uint8Array(16 * 16 * 4), random = rng(13);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    // Stagger the leaf clusters and light their upper left edges.
    const u = (x + 2 * Math.floor(y / 4)) % 4, v = y % 4;
    const edge = u === 3 || v === 0;
    if (random() < (edge ? .46 : .09)) continue;
    const shade = Math.min(255, (edge ? 108 : u === 0 || v === 3 ? 211 : 160)
      + y * 3 + Math.floor(random() * 22));
    pixels.set([shade, shade, shade, 255], (y * 16 + x) * 4);
  }
  const tex = new THREE.DataTexture(pixels, 16, 16);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return leafTex = tex;
}
/** A grass tuft: thin blades of different heights, lighter at the tips. */
export function tuftTexture() {
  if (tuftTex === undefined) {
    /* thin single-pixel blades from the middle, each leaning out a pixel every few rows (the game's short grass) */
    const r0 = rng(29), blades = Array.from({ length: 9 }, (_, i) => ({ x: 2 + i * 1.5 + r0(), h: 6 + Math.floor(r0() * 10), lean: (i - 4) / 9 + (r0() - 0.5) * 0.3 }));
    tuftTex = makeTiles([(x, y) => {
      const row = 15 - y; // row 0 = bottom
      for (const b of blades) {
        if (row >= b.h || Math.round(b.x + b.lean * row) !== x) continue;
        const v = 0.62 + 0.55 * (row / b.h);
        return [v, v, v, 1];
      }
      return [0, 0, 0, 0];
    }], 29);
  }
  return tuftTex;
}
/** A flower: a green stem and two leaves (alpha 0.6: keeps its own green) under a head (alpha 1: takes the flower's colour). */
export function flowerTexture() {
  if (flowerTex === undefined) flowerTex = makeTiles([(x, y, r) => {
    const row = 15 - y;
    const head = row >= 8 && row <= 12 && Math.abs(x - 7.5) + Math.abs(row - 10) <= 3.2;
    if (head) { const v = 0.85 + r() * 0.3; return [v, v, v, 1]; }
    const stem = (x === 7 || x === 8) && row < 9;
    const leaf = row >= 2 && row <= 4 && ((x >= 4 && x <= 6 && row - 2 >= 6 - x - 1) || (x >= 9 && x <= 11 && row - 2 >= x - 10));
    if (stem || leaf) return [0.75 + r() * 0.2, 0.75, 0.75, 0.6];
    return [0, 0, 0, 0];
  }], 37);
  return flowerTex;
}

/** Moves a box's UVs (0..1 per face) into one tile of the atlas, face by face (BoxGeometry order +x −x +y −y +z −z). */
export function atlasUv(g: THREE.BufferGeometry, faceTiles: readonly number[]) {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let v = 0; v < uv.count; v++) {
    const t = faceTiles[Math.floor(v / 4)] ?? 0;
    uv.setY(v, 1 - (t + 1 - uv.getY(v)) / TILES);
  }
  uv.needsUpdate = true;
  return g;
}

/* ---------- wind ---------- */

/** The one wind clock (seconds) every swaying material reads. */
export const WIND = { value: 0 };
/** Sways a material's vertices: `byHeight` (plants: the base stays, the top moves) or whole (leaves: a small drift). */
export function sway<M extends THREE.Material>(mat: M, kind: "plant" | "leaf", stemMask = false): M {
  const amt = kind === "plant" ? "0.09" : "0.035";
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = WIND;
    sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      {
      #ifdef USE_INSTANCING
        vec3 wp = instanceMatrix[3].xyz;
      #else
        vec3 wp = vec3(0.0);
      #endif
        vec3 lp = ${kind === "plant" ? "position" : "position + 0.5"};
        float ph = uWind * 1.6 + wp.x * 0.37 + wp.z * 0.29 + wp.y * 0.21 + lp.y * 0.6;
        float gust = 0.65 + 0.35 * sin(uWind * 0.37 + wp.x * 0.05);
        float k = ${amt} * gust * ${kind === "plant" ? "max(position.y, 0.0)" : "1.0"};
        transformed.x += sin(ph) * k;
        transformed.z += cos(ph * 0.83 + 1.3) * k * 0.7;
      }`);
    if (stemMask) sh.fragmentShader = sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      #ifdef USE_MAP
        diffuseColor.rgb = mix(vec3(0.17, 0.42, 0.1) * sampledDiffuseColor.r, diffuseColor.rgb, step(0.8, sampledDiffuseColor.a));
        diffuseColor.a = sampledDiffuseColor.a > 0.5 ? 1.0 : 0.0;
      #endif`);
  };
  mat.customProgramCacheKey = () => `shadelook-${kind}${stemMask ? "-stem" : ""}`;
  return mat;
}

/* ---------- sky ---------- */

/** J's reference sky: soft blue above, pale near the ground (his 3 Dec screenshot). */
export const SKY_TOP = new THREE.Color("#5b8ed8"), SKY_HORIZON = new THREE.Color("#c9dcef");
const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
/* 🌍 SANDWORLD (J's night in game, Complementary Unbound: a deep blue-black sky full of small stars, the moon across
   from the sun, clouds gone dark): `night` 0..1 fades in the stars, a faint band of the galaxy and the moon, and
   takes the light off the clouds. The stars are fixed to the sky (they turn with the moon, not with the camera). */
const SKY_FRAG = /* glsl */ `
uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; uniform float time; uniform float clouds; uniform float night;
varying vec3 vDir;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
/* one layer of stars: a cell of the sky holds at most one, small and sharp, some brighter, each twinkling slowly */
float stars(vec3 d, float scale, float keep) {
  vec3 p = d * scale, c = floor(p), f = fract(p) - 0.5;
  float r = h3(c);
  if (r < keep) return 0.0;
  vec3 o = (vec3(h3(c + 1.3), h3(c + 2.7), h3(c + 4.1)) - 0.5) * 0.6;
  float dist = length(f - o);
  /* about a pixel and a half across on a 1080p screen at 70°: a cell is ~0.6° of sky, a star a quarter of it */
  float b = smoothstep(0.26, 0.04, dist) * (0.35 + 0.65 * pow((r - keep) / (1.0 - keep), 2.0));
  return b * (0.75 + 0.25 * sin(time * (0.6 + r * 2.0) + r * 60.0));
}
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, -1.0, 1.0);
  vec3 col = mix(horizon, top, pow(max(up, 0.0), 0.55));
  col = mix(col, horizon * 0.92, smoothstep(0.0, -0.3, up)); /* below the horizon: the haze colour, a touch darker */
  float s = max(dot(d, sunDir), 0.0);
  col += sunCol * (pow(s, 8.0) * 0.18 + pow(s, 64.0) * 0.45) * (1.0 - night * 0.8);
  if (night > 0.001 && up > -0.05) {
    /* the sky turns slowly with the night; the stars ride with it */
    float a = time * 0.004; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
    vec3 q = d; q.xy = R * q.xy;
    float fade = smoothstep(-0.02, 0.25, up) * night;
    float band = pow(max(0.0, 1.0 - abs(dot(q, normalize(vec3(0.35, 0.25, 0.9))))), 6.0);
    float milky = band * (0.35 + 0.65 * fbm(q.xz * 6.0 + q.y * 3.0));
    float st = stars(q, 95.0, 0.955) + stars(q, 160.0, 0.975) * 0.6 + stars(q, 160.0, 0.9) * band * 0.7;
    col += vec3(0.85, 0.9, 1.0) * st * 2.2 * fade + vec3(0.05, 0.06, 0.1) * milky * fade;
    /* the moon: across from the sun, a pale disc with a soft glow */
    vec3 md = -sunDir; md.y = max(md.y, 0.08); md = normalize(md);
    float m = dot(d, md);
    col += vec3(0.75, 0.8, 0.9) * (smoothstep(0.99955, 0.9997, m) * 1.6 + pow(max(m, 0.0), 300.0) * 0.12) * night;
  }
  if (clouds > 0.5 && up > 0.01) {
    vec2 p = d.xz / (up + 0.08) * 1.4 + vec2(time * 0.012, time * 0.004);
    float c = fbm(p);
    float cover = smoothstep(0.5, 0.78, c) * smoothstep(0.01, 0.22, up);
    float lit = 0.82 + 0.3 * smoothstep(0.5, 0.9, fbm(p + sunDir.xz * 0.08)) + pow(s, 6.0) * 0.25;
    /* by night a cloud is the sky a little lighter (it hides the stars), not a white sheet */
    vec3 cc = mix(vec3(1.04, 1.05, 1.08) * lit, horizon * 1.6 + vec3(0.01, 0.012, 0.02), night);
    col = mix(col, cc, cover * mix(0.88, 0.75, night));
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/** The sky: a dome round the eye drawn behind everything (its depth is the far plane). */
export function makeSky(): THREE.Mesh {
  const max = Math.max(SUN_NOON.r, SUN_NOON.g, SUN_NOON.b);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    uniforms: { top: { value: SKY_TOP }, horizon: { value: SKY_HORIZON }, sunDir: { value: SUN_DIR.clone() }, sunCol: { value: new THREE.Color(SUN_NOON.r / max, SUN_NOON.g / max, SUN_NOON.b / max) }, time: { value: 0 }, clouds: { value: 1 }, night: { value: 0 } },
  }));
  m.name = "__shadeSky";
  m.frustumCulled = false;
  m.renderOrder = -2;
  m.raycast = () => {};
  return m;
}

/* ---------- Lantern motes ---------- */

const MOTE_N = 160, MOTE_BOX = 36;
const MOTE_VERT = /* glsl */ `
uniform float time; uniform vec3 eye; uniform float px; attribute float seed; varying float vA;
void main() {
  vec3 p = position + vec3(sin(time * 0.3 + seed * 6.3) * 1.5, time * (0.25 + seed * 0.3), cos(time * 0.27 + seed * 4.1) * 1.5);
  p = mod(p - eye + ${(MOTE_BOX / 2).toFixed(1)}, ${MOTE_BOX.toFixed(1)}) - ${(MOTE_BOX / 2).toFixed(1)} + eye;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = -mv.z;
  vA = smoothstep(${(MOTE_BOX / 2).toFixed(1)}, ${(MOTE_BOX / 3).toFixed(1)}, dist) * (0.55 + 0.45 * sin(time * 1.7 + seed * 20.0));
  gl_PointSize = px * (0.18 + seed * 0.12) / max(dist, 0.5);
}`;
const MOTE_FRAG = /* glsl */ `
uniform vec3 col; varying float vA;
void main() { vec2 q = gl_PointCoord - 0.5; float sq = max(abs(q.x), abs(q.y)); float a = smoothstep(0.5, 0.2, sq) * vA; if (a < 0.01) discard; gl_FragColor = vec4(col * a, a); }`;
function makeMotes(): THREE.Points {
  const g = new THREE.BufferGeometry(), r = rng(53), pos = new Float32Array(MOTE_N * 3), seed = new Float32Array(MOTE_N);
  for (let i = 0; i < MOTE_N; i++) { pos[i * 3] = r() * MOTE_BOX; pos[i * 3 + 1] = r() * MOTE_BOX; pos[i * 3 + 2] = r() * MOTE_BOX; seed[i] = r(); }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    /* Lantern corps green, over 1 so the bloom takes it (the motes in J's screenshot glow). */
    uniforms: { time: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 600 }, col: { value: new THREE.Color(0.55, 1.6, 0.6) } },
  }));
  p.name = "__lanternMotes";
  p.frustumCulled = false;
  p.raycast = () => {};
  return p;
}

/** J's shader fog as the World pane shows it (the shader's advanced settings hold the same values). */
export function fogState() { return { on: SHADE.on.fog, amount: SHADE.val.ATM_FOG_MULT, distance: SHADE.val.ATM_FOG_DISTANCE }; }

/* ---------- the look, per stage ---------- */

export type LookState = { on: boolean; sky: SkyWhen; skyShown: boolean; sway: boolean; glow: boolean; leafShadows: boolean; quality: "full" | "lower"; ms: number; fps: number; haze: [number, number] | null; beamDark: boolean; fog: { on: boolean; amount: number; distance: number } };

export class GameLook {
  readonly sky = makeSky();
  readonly motes = makeMotes();
  /** The pack's border haze (`BORDER_FOG`): clear near, the sky's horizon colour at the world's edge. */
  readonly haze = new THREE.Fog(SKY_HORIZON.getHex(), 60, 160);
  private t0 = performance.now();
  private last = 0;
  /** ms per drawn frame, smoothed (the time between draws while drawing continuously). */
  ms = 0;
  private slowFor = 0;
  quality: "full" | "lower" = "full";
  private shown = false;
  private sunWas: THREE.Color | null = null;

  constructor(scene: THREE.Scene) {
    loadLook();
    loadShade();
    this.sky.visible = false;
    this.motes.visible = false;
    scene.add(this.sky, this.motes);
  }

  /** Is the game sky (and its haze) up in this view? First person = Play, Fly or Held; or always / never as set. */
  plain(sun: THREE.DirectionalLight) {
    this.shown = this.sky.visible = this.motes.visible = false;
    if (this.sunWas) { sun.color.copy(this.sunWas); this.sunWas = null; }
    this.last = this.slowFor = 0;
  }

  skyOn(firstPerson: boolean): boolean { return LOOK.on && (LOOK.sky === "always" || (LOOK.sky === "play" && firstPerson)); }

  /**
   * Haze from the world's reach and J's own shader values (🌫 SANDREAL2, J: "way too foggy when i turned sky on always,
   * its not realistic, get the real fog values from my shaders advanced settings"): the pack's border fog, ATM_FOG_DISTANCE
   * (% of the reach) puts its far edge, ATM_FOG_MULT how far in it starts (0.95: the outer 30 %). `eyeOff`: how far the
   * camera is from what it looks at; the game measures from the player, so zoomed out the land round the creature stays
   * as clear as standing there (it was measured from the camera: zoomed out, everything was past the haze's start).
   */
  setReach(reach: number, eyeOff = 0) {
    const v = SHADE.val, far = Math.max(40, reach * 0.95 * (v.ATM_FOG_DISTANCE / 100)), near = far * (1 - 0.3 * v.ATM_FOG_MULT);
    this.haze.far = far + eyeOff; this.haze.near = near + eyeOff;
  }
  /** J's shader fog switch (the same one as the shader's advanced settings). */
  fogOn(): boolean { return SHADE.on.fog; }

  /**
   * Each drawn frame. `sky`: the sky is up (rideWorld decided). `sun`: the sun light (warm pack colour while on). Returns
   * true while something on screen moves by itself (wind, clouds, motes), so the stage keeps drawing.
   */
  frame(camera: THREE.PerspectiveCamera, sky: boolean, sun: THREE.DirectionalLight | null, slowRatio: boolean): boolean {
    const now = performance.now(), t = (now - this.t0) / 1000;
    if (this.last) { const d = now - this.last; if (d < 400) this.ms = this.ms ? this.ms * 0.9 + d * 0.1 : d; }
    this.last = now;
    /* Quality step down: frames over ~20 ms for about three seconds with the pixel ratio already at its floor. */
    if (slowRatio && this.ms > 20) { if (++this.slowFor > 180 && this.quality === "full") this.quality = "lower"; } else this.slowFor = 0;
    LOOK.leafShadows = this.quality === "full";
    WIND.value = LOOK.sway ? t : 0;
    this.sky.visible = sky;
    this.shown = sky;
    if (sky) {
      this.sky.position.copy(camera.position);
      this.sky.scale.setScalar(Math.max(1, camera.far * 0.5));
      this.sky.updateMatrixWorld();
      (this.sky.material as THREE.ShaderMaterial).uniforms.time!.value = t;
    }
    this.motes.visible = LOOK.on && LOOK.glow;
    if (this.motes.visible) {
      const u = (this.motes.material as THREE.ShaderMaterial).uniforms;
      u.time!.value = t; (u.eye!.value as THREE.Vector3).copy(camera.position);
      u.px!.value = 600 * (camera.fov ? 70 / camera.fov : 1);
    }
    if (sun) {
      /* The pack's noon sun colour (warm) while the look is on; white again when off. */
      if (LOOK.on) { if (!this.sunWas) this.sunWas = sun.color.clone(); const m = Math.max(SUN_NOON.r, SUN_NOON.g, SUN_NOON.b); sun.color.setRGB(SUN_NOON.r / m, SUN_NOON.g / m, SUN_NOON.b / m); }
      else if (this.sunWas) { sun.color.copy(this.sunWas); this.sunWas = null; }
    }
    return (LOOK.sway || sky || this.motes.visible) && LOOK.on;
  }

  state(): LookState {
    return { on: LOOK.on, sky: LOOK.sky, skyShown: this.shown, sway: LOOK.sway, glow: LOOK.glow, leafShadows: LOOK.leafShadows, quality: this.quality, ms: Math.round(this.ms * 10) / 10, fps: this.ms ? Math.round(1000 / this.ms) : 0, haze: this.shown && SHADE.on.fog ? [Math.round(this.haze.near), Math.round(this.haze.far)] : null, beamDark: LOOK.beamDark, fog: fogState() };
  }

  dispose(sun?: THREE.DirectionalLight) {
    if (sun && this.sunWas) { sun.color.copy(this.sunWas); this.sunWas = null; }
    for (const o of [this.sky, this.motes]) { o.removeFromParent(); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
  }
}
