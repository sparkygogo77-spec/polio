/**
 * 🌈 SHADERS (J, 29 Nov 2026: "give me the option to choose settings and what to enable from the shaders based on what
 * you consider capable"). His pack is Complementary r5.8.1 + Lantern Ring; its GLSL is written for Minecraft's passes,
 * so each effect here is rebuilt in three.js with the pack's own option names, defaults, ranges and colour numbers
 * (`shared/shaderpacks/LR-2026-11-28/shaders/lib/common.glsl`, `program/composite5.glsl`, `program/final.glsl`,
 * `lib/colors/lightAndAmbientColors.glsl`; J's own changes from `.minecraft/shaderpacks/…Lantern Ring.zip.txt`).
 *
 * The settings live in `SHADE` (switches and values) and are kept per browser; `ShaderChain` turns them into an
 * EffectComposer each frame. With every switch off the stage draws straight, as before.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { SUN_DIR, makeSunDisc, placeSunDisc } from "@/features/models/engine/sun";

export type EffectId = "bloom" | "tonemap" | "light" | "fog" | "shadows" | "ao" | "vignette" | "dof" | "chroma" | "sharpen" | "outline" | "fxaa";
export type Slider = { key: ShadeKey; label: string; min: number; max: number; step: number; unit?: string };
export type Effect = { id: EffectId; name: string; pack: string; sliders: Slider[]; note: string };

/** One row per effect, named as in the pack's settings screens (Camera, Lighting, Atmosphere, Other, Performance). */
export const EFFECTS: Effect[] = [
  { id: "bloom", name: "Bloom", pack: "BLOOM_ENABLED", note: "glow round the web line, the anchor and bright blocks; takes the corps colour (LR)", sliders: [{ key: "BLOOM_STRENGTH", label: "strength", min: 0.027, max: 0.32, step: 0.009 }] },
  { id: "tonemap", name: "Tonemap", pack: "TONEMAP_SETTINGS", note: "Complementary's tone curve, path to white, dark desaturation, saturation and vibrance", sliders: [
    { key: "TM_EXPOSURE", label: "exposure", min: 0.4, max: 2.5, step: 0.05 }, { key: "TM_CONTRAST", label: "contrast", min: 0.5, max: 2, step: 0.05 },
    { key: "T_SATURATION", label: "saturation", min: 0, max: 2, step: 0.05 }, { key: "T_VIBRANCE", label: "vibrance", min: 0, max: 2, step: 0.05 },
    { key: "TM_WHITE_PATH", label: "white path", min: 0.1, max: 2, step: 0.05 }, { key: "TM_DARK_DESATURATION", label: "dark desat", min: 0, max: 1, step: 0.05 },
  ] },
  { id: "light", name: "Light Colors", pack: "LIGHT_COLOR_MULTS", note: "the pack's sun and ambient colours by time of day, times its R G B I multipliers", sliders: [
    { key: "TIME", label: "time (0 morning · 1 noon · 2 night)", min: 0, max: 2, step: 1 }, { key: "AMBIENT_MULT", label: "ambient", min: 50, max: 300, step: 5, unit: "%" },
    { key: "LIGHT_I", label: "light I", min: 0.5, max: 2, step: 0.05 }, { key: "LIGHT_R", label: "R", min: 0.5, max: 2, step: 0.05 }, { key: "LIGHT_G", label: "G", min: 0.5, max: 2, step: 0.05 }, { key: "LIGHT_B", label: "B", min: 0.5, max: 2, step: 0.05 },
  ] },
  { id: "fog", name: "Fog", pack: "BORDER_FOG", note: "distance fog in the atmosphere colour (LR: it takes a little of the corps colour)", sliders: [
    { key: "ATM_FOG_MULT", label: "amount", min: 0.5, max: 0.95, step: 0.15 }, { key: "ATM_FOG_DISTANCE", label: "distance", min: 10, max: 300, step: 5, unit: "%" },
  ] },
  { id: "shadows", name: "Shadows", pack: "SHADOW_QUALITY", note: "real-time soft shadows from the sun", sliders: [
    { key: "SHADOW_QUALITY", label: "quality", min: 0, max: 3, step: 1 }, { key: "shadowDistance", label: "distance", min: 32, max: 256, step: 16 },
    { key: "SHADOW_SMOOTHING", label: "smoothing", min: 1, max: 4, step: 1 },
  ] },
  { id: "ao", name: "Ambient Occlusion", pack: "SSAO_QUALI_DEFINE", note: "dark creases where blocks meet (GTAO)", sliders: [{ key: "SSAO_I", label: "strength", min: 0, max: 300, step: 5, unit: "%" }] },
  { id: "vignette", name: "Vignette", pack: "VIGNETTE_R", note: "the pack's round darkening, lighter over bright parts", sliders: [] },
  { id: "dof", name: "Depth of Field", pack: "WORLD_BLUR", note: "blur away from what the crosshair is on (WB_DOF_FOCUS 0: auto focus)", sliders: [{ key: "WB_DOF_I", label: "blur", min: 1, max: 512, step: 1 }] },
  { id: "chroma", name: "Chromatic Aberration", pack: "CHROMA_ABERRATION", note: "colour fringes towards the edges", sliders: [{ key: "CHROMA_ABERRATION", label: "amount", min: 1, max: 8, step: 1 }] },
  { id: "sharpen", name: "Image Sharpening", pack: "IMAGE_SHARPENING", note: "a light unsharp mask", sliders: [{ key: "IMAGE_SHARPENING", label: "amount", min: 1, max: 10, step: 1 }] },
  { id: "outline", name: "Selection Outline", pack: "SELECT_OUTLINE", note: "the block under the crosshair, outlined in the pack's violet", sliders: [{ key: "SELECT_OUTLINE_I", label: "brightness", min: 0, max: 2, step: 0.05 }] },
  { id: "fxaa", name: "FXAA", pack: "FXAA_DEFINE", note: "smooths jagged edges (the composer drops the canvas's own antialias)", sliders: [] },
];

/** The pack's defaults (common.glsl), with J's own changes on top (shadowDistance 112 from his settings file). */
export const SHADE_DEFAULTS = {
  BLOOM_STRENGTH: 0.12, TM_EXPOSURE: 1, TM_CONTRAST: 1.05, T_SATURATION: 1, T_VIBRANCE: 1, TM_WHITE_PATH: 1, TM_DARK_DESATURATION: 0.25,
  TIME: 1, AMBIENT_MULT: 100, LIGHT_I: 1, LIGHT_R: 1, LIGHT_G: 1, LIGHT_B: 1,
  ATM_FOG_MULT: 0.95, ATM_FOG_DISTANCE: 100, SHADOW_QUALITY: 2, shadowDistance: 112, SHADOW_SMOOTHING: 4, SSAO_I: 100,
  WB_DOF_I: 64, CHROMA_ABERRATION: 1, IMAGE_SHARPENING: 5, SELECT_OUTLINE_I: 1,
};
export type ShadeKey = keyof typeof SHADE_DEFAULTS;
/** The pack's on/off defaults: BLOOM_ENABLED 1, VIGNETTE_R on, BORDER_FOG on, SSAO on, FXAA 1, SELECT_OUTLINE 1, WORLD_BLUR 0, CHROMA_ABERRATION 0. */
export const ON_DEFAULTS: Record<EffectId, boolean> = {
  bloom: true, tonemap: true, light: true, fog: true, shadows: true, ao: true, vignette: true, dof: false, chroma: false, sharpen: true, outline: true, fxaa: true,
};

/**
 * J's in-game settings (coordinator 39, 29 Nov: "how can you get my settings that i use in game to match the
 * interfeace"). Active pack (config/iris.properties): ComplementaryUnbound_r5.8.1 + Lantern Ring.zip, whose
 * common.glsl, shaders.properties, composite5, final, light colours and fog files are byte-identical to the shared copy.
 * His changed values, COPIED from that pack's .zip.txt on 28 Nov 2026 (the Helper has no route to read it live):
 * everything else is the pack default. Only shadowDistance and LIGHT_COLOR_MULTS have a place in the sandbox.
 */
export const MY_GAME = {
  read: "2026-11-28 16:02",
  values: { COLORED_LIGHTING: "128", LIGHT_COLOR_MULTS: "true", RAIN_PUDDLES: "1", REFLECTION_RES: "1.0", WATER_STYLE_DEFINE: "3", WORLD_SPACE_REFLECTIONS: "1", shadowDistance: "112.0" },
  used: ["shadowDistance", "LIGHT_COLOR_MULTS"],
};

/** The pack's profiles (shaders.properties lines 2-8), as far as the sandbox has the switch, plus Off and J's. */
type Profile = { id: string; label: string; on?: Partial<Record<EffectId, boolean>>; val?: Partial<Record<ShadeKey, number>> };
export const PROFILES: Profile[] = [
  { id: "OFF", label: "Off", on: Object.fromEntries(EFFECTS.map((e) => [e.id, false])) },
  { id: "POTATO", label: "Potato", on: { shadows: false, fxaa: false, ao: true }, val: { shadowDistance: 64 } },
  { id: "VERYLOW", label: "Very Low", on: { shadows: true, fxaa: false, ao: true }, val: { SHADOW_QUALITY: 0, shadowDistance: 64 } },
  { id: "LOW", label: "Low", on: { shadows: true, fxaa: false, ao: true }, val: { SHADOW_QUALITY: 0, shadowDistance: 96 } },
  { id: "MEDIUM", label: "Medium", on: { shadows: true, fxaa: true, ao: true }, val: { SHADOW_QUALITY: 1, shadowDistance: 128 } },
  { id: "HIGH", label: "High", on: { shadows: true, fxaa: true, ao: true }, val: { SHADOW_QUALITY: 2, shadowDistance: 192 } },
  { id: "VERYHIGH", label: "Very High", on: { shadows: true, fxaa: true, ao: true }, val: { SHADOW_QUALITY: 2, shadowDistance: 224 } },
  { id: "ULTRA", label: "Ultra", on: { shadows: true, fxaa: true, ao: true }, val: { SHADOW_QUALITY: 3, shadowDistance: 256 } },
  { id: "GAME", label: "My game", on: { ...ON_DEFAULTS }, val: { ...SHADE_DEFAULTS } },
];

/** Live settings: the stage reads these every frame. */
export const SHADE = { on: { ...ON_DEFAULTS } as Record<EffectId, boolean>, val: { ...SHADE_DEFAULTS } as Record<ShadeKey, number>, profile: "GAME" };
const KEEP = "polio.playtest.shaders.v1";

export function loadShade() {
  try {
    const k = JSON.parse(localStorage.getItem(KEEP) ?? "{}") ?? {};
    for (const e of EFFECTS) if (typeof k.on?.[e.id] === "boolean") SHADE.on[e.id] = k.on[e.id];
    for (const key of Object.keys(SHADE_DEFAULTS) as ShadeKey[]) if (typeof k.val?.[key] === "number") SHADE.val[key] = k.val[key];
    if (typeof k.profile === "string") SHADE.profile = k.profile === "LR" ? "GAME" : k.profile;
    /* ⚙ ENGINE (J, 29 Nov 2026: "always render shaders"): once, a kept "everything off" goes back to his game's look
       (it is fast enough to stay on now). After that the switches are his again. */
    if (!k.alwaysOn) {
      if (!Object.values(SHADE.on).some(Boolean) || SHADE.profile === "OFF") { SHADE.on = { ...ON_DEFAULTS }; SHADE.val = { ...SHADE_DEFAULTS }; SHADE.profile = "GAME"; }
      localStorage.setItem(KEEP, JSON.stringify({ ...SHADE, alwaysOn: true }));
    }
  } catch { /* private window */ }
}
export function keepShade() {
  try { localStorage.setItem(KEEP, JSON.stringify({ ...SHADE, alwaysOn: true })); } catch { /* private window */ }
}
/** A profile sets its switches and values; the other effects keep theirs (the pack's profiles only touch performance). */
export function applyProfile(id: string) {
  const p = PROFILES.find((x) => x.id === id);
  if (!p) return;
  if (id === "GAME") { SHADE.on = { ...ON_DEFAULTS }; SHADE.val = { ...SHADE_DEFAULTS }; }
  else if (id !== "OFF") for (const e of EFFECTS) if (!(e.id in (p.on ?? {})) && !SHADE.on[e.id] && ON_DEFAULTS[e.id]) SHADE.on[e.id] = true;
  Object.assign(SHADE.on, p.on ?? {});
  Object.assign(SHADE.val, p.val ?? {});
  SHADE.profile = id;
  keepShade();
}

/* The pack's colours (lightAndAmbientColors.glsl, the "ground" lines), in linear light. */
const SUN_BY_TIME = [
  new THREE.Color(Math.pow(0.64, 2) * 5, Math.pow(0.45, 2) * 5, Math.pow(0.3, 2) * 5), // sunset/morning: pow(c, 1.5 + invNoon≈0.5) × 5
  new THREE.Color(0.65 * 2.05, 0.55 * 2.05, 0.375 * 2.05), // noon
  new THREE.Color(0.9 * 0.15 * 0.6, 0.9 * 0.14 * 0.6, 0.9 * 0.2 * 0.6), // night (vsBrightness 0.5)
];
/** Ambient: noon = pow(sky, 0.75) × 0.85 (sky taken as the Builder's pale blue, BELIEVED), sunset × (1.21, 0.92, 0.76) × 0.95, night fixed. */
const SKY = new THREE.Color(0.42, 0.55, 0.85);
const NOON_AMB = new THREE.Color(Math.pow(SKY.r, 0.75) * 0.85, Math.pow(SKY.g, 0.75) * 0.85, Math.pow(SKY.b, 0.75) * 0.85);
const AMB_BY_TIME = [NOON_AMB.clone().multiply(new THREE.Color(1.21 * 0.95, 0.92 * 0.95, 0.76 * 0.95)), NOON_AMB, new THREE.Color(0.9 * 0.09 * 1.94, 0.9 * 0.12 * 1.94, 0.9 * 0.17 * 1.94)];
/** Fog colour: the atmosphere by time, with 0.12 of the Lantern corps green (mainFog.glsl: LanternTint(fog, 0.12)). */
const CORPS = new THREE.Color(0.5, 1.6, 0.55).multiplyScalar(1 / 1.75);
const FOG_BY_TIME = [new THREE.Color(0.78, 0.55, 0.45), new THREE.Color(0.55, 0.65, 0.85), new THREE.Color(0.06, 0.08, 0.14)];

/** ⚙ ENGINE: the share of the picture's size the ambient occlusion is worked out at. */
const AO_SCALE = 0.5;

/** Complementary's tonemap (DoCompTonemap) + BSL saturation + the vignette (final.glsl) + aberration + sharpening, one pass. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, resolution: { value: new THREE.Vector2(1, 1) },
    tm: { value: 1 }, exposure: { value: 1 }, contrast: { value: 1.05 }, whitePath: { value: 1 }, darkDesat: { value: 0.25 }, saturation: { value: 1 }, vibrance: { value: 1 },
    vignette: { value: 1 }, chroma: { value: 0 }, sharpen: { value: 0 },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 resolution;
    uniform float tm, exposure, contrast, whitePath, darkDesat, saturation, vibrance, vignette, chroma, sharpen;
    varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2125, 0.7154, 0.0721)); }
    vec4 fetch(vec2 uv){
      if (chroma <= 0.0) return texture2D(tDiffuse, uv);
      vec2 d = (uv - 0.5) * chroma * 0.0015;
      vec4 g = texture2D(tDiffuse, uv);
      return vec4(texture2D(tDiffuse, uv + d).r, g.g, texture2D(tDiffuse, uv - d).b, g.a);
    }
    void main(){
      vec4 t = fetch(vUv);
      vec3 color = t.rgb;
      if (sharpen > 0.0) {
        vec2 px = 1.0 / resolution;
        vec3 blur = (texture2D(tDiffuse, vUv + vec2(px.x, 0.)).rgb + texture2D(tDiffuse, vUv - vec2(px.x, 0.)).rgb + texture2D(tDiffuse, vUv + vec2(0., px.y)).rgb + texture2D(tDiffuse, vUv - vec2(0., px.y)).rgb) * 0.25;
        color = max(vec3(0.0), color + (color - blur) * sharpen * 0.1);
      }
      if (tm > 0.5) {
        color *= exposure;
        float initialLuminance = lum(color);
        vec3 a = vec3(contrast), d = vec3(1.0), hdrMax = vec3(8.0), midIn = vec3(0.25), midOut = vec3(0.25);
        vec3 a_d = a * d, hdrMaxA = pow(hdrMax, a), hdrMaxAD = pow(hdrMax, a_d), midInA = pow(midIn, a), midInAD = pow(midIn, a_d);
        vec3 HM1 = hdrMaxA * midOut, HM2 = hdrMaxAD - midInAD;
        vec3 b = (-midInA + HM1) / (HM2 * midOut);
        vec3 c = (hdrMaxAD * midInA - HM1 * midInAD) / (HM2 * midOut);
        vec3 colorOut = pow(max(color, vec3(0.0)), a) / (pow(max(color, vec3(0.0)), a_d) * b + c);
        float darkLift = smoothstep(0.1, 0.0, initialLuminance);
        colorOut = mix(colorOut, color, darkLift * 0.75 * max(0.0, 0.55 - abs(1.05 - contrast)) / 0.55);
        float modifiedLuminance = pow(initialLuminance / 16.0, 2.0 - whitePath) * 16.0;
        colorOut = mix(colorOut, vec3(1.0), smoothstep(0.0, 16.0, modifiedLuminance));
        colorOut = mix(colorOut, vec3(lum(colorOut)), smoothstep(0.1, 0.0, initialLuminance) * darkDesat);
        color = clamp(colorOut, 0.0, 1.0);
        float sf = saturation + 0.07;
        float grayV = (color.r + color.g + color.b) / 3.0, grayS = grayV;
        if (sf < 1.0) grayS = dot(color, vec3(0.299, 0.587, 0.114));
        float mn = min(color.r, min(color.g, color.b)), mx = max(color.r, max(color.g, color.b));
        float sat = (1.0 - (mx - mn)) * (1.0 - mx) * grayV * 5.0;
        vec3 lightness = vec3((mn + mx) * 0.5);
        color = mix(color, mix(color, lightness, 1.0 - vibrance), sat);
        color = mix(color, lightness, (1.0 - lightness) * (2.0 - vibrance) / 2.0 * abs(vibrance - 1.0));
        color = color * sf - grayS * (sf - 1.0);
      }
      if (vignette > 0.5) { vec2 m = vUv - 0.5; color *= 1.0 - dot(m, m) * (1.0 - lum(clamp(color, 0.0, 1.0))); }
      gl_FragColor = vec4(color, t.a);
    }`,
};

export type PassState = Record<string, boolean>;

/** Builds the composer once and switches its passes from `SHADE` each frame. */
export class ShaderChain {
  readonly composer: EffectComposer;
  private render: RenderPass;
  private ao: GTAOPass;
  private bloom: UnrealBloomPass;
  private dof: BokehPass;
  private grade: ShaderPass;
  private output: OutputPass;
  private fxaa: ShaderPass;
  private outlineBox: THREE.LineSegments;
  private fog = new THREE.Fog(0x8899cc, 30, 240);
  private shadowSize = 0;
  /**
   * ⚙ ENGINE: the shadow map is drawn again only when a block changed, something that casts moved (`stale`), or you
   * walked a few blocks (the light's box follows you in steps). It was drawn every frame.
   */
  stale = true;
  shadowDraws = 0;
  private boxAt = new THREE.Vector3(1e9, 0, 0);
  private boxHalf = 0;
  private tint = new THREE.Color();
  /** The sun in the sky (the same disc as the model views'): it rides with the eyes, out far. */
  readonly disc = makeSunDisc();
  /** ms: the frame interval and the draw call, both smoothed. */
  frameMs = 0;
  drawMs = 0;
  focus = 10;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private sun: THREE.DirectionalLight, private hemi: THREE.HemisphereLight) {
    const size = renderer.getSize(new THREE.Vector2());
    /* A half-float target with alpha, so the Builder's background still shows through the clear parts. */
    const rt = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: THREE.HalfFloatType, samples: 0 });
    this.composer = new EffectComposer(renderer, rt);
    this.render = new RenderPass(scene, camera);
    this.render.clearAlpha = 0;
    this.ao = new GTAOPass(scene, camera, size.x, size.y);
    this.ao.output = GTAOPass.OUTPUT.Default;
    /* ⚙ ENGINE: the creases are soft, so they are worked out at half size with half the samples (a quarter of the
       pixels of the dearest pass) and blurred up; the picture reads the same. */
    this.ao.updateGtaoMaterial({ samples: 8 });
    const aoSize = this.ao.setSize.bind(this.ao);
    this.ao.setSize = (w: number, h: number) => aoSize(Math.max(1, Math.ceil(w * AO_SCALE)), Math.max(1, Math.ceil(h * AO_SCALE)));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.6, 0.4, 0.82);
    this.dof = new BokehPass(scene, camera, { focus: 10, aperture: 0.002, maxblur: 0.012 });
    this.grade = new ShaderPass(GradeShader);
    this.output = new OutputPass();
    this.fxaa = new ShaderPass(FXAAShader);
    for (const p of [this.render, this.ao, this.bloom, this.dof, this.grade, this.output, this.fxaa]) this.composer.addPass(p);
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    /* SELECT_OUTLINE_R/G/B 1.35, 0.35, 1.75 (the pack's violet), scaled into 0..1. */
    this.outlineBox = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: new THREE.Color(1.35 / 1.75, 0.35 / 1.75, 1), transparent: true, depthTest: true, fog: false }));
    this.outlineBox.visible = false;
    scene.add(this.outlineBox, this.disc);
    this.resize(size.x, size.y);
  }

  /** Is any effect on? With none the stage draws straight. */
  any() { return Object.values(SHADE.on).some(Boolean); }
  /** Which composer passes are on (for tests and the page): render, ao, bloom, dof, grade, output, fxaa; plus scene effects. */
  /** ⚙ ENGINE (tests/engine.mjs): how the chain is working. */
  stats() { return { shadowDraws: this.shadowDraws, aoScale: AO_SCALE, shadowType: this.renderer.shadowMap.type, sunDir: SUN_DIR.toArray() }; }
  state(): PassState {
    return { ao: this.ao.enabled, bloom: this.bloom.enabled, dof: this.dof.enabled, grade: this.grade.enabled, fxaa: this.fxaa.enabled, composer: this.any(), fog: !!this.scene.fog, shadows: this.renderer.shadowMap.enabled, outline: this.outlineBox.visible || SHADE.on.outline, light: SHADE.on.light };
  }

  resize(w: number, h: number) {
    const pr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    (this.grade.uniforms.resolution!.value as THREE.Vector2).set(w * pr, h * pr);
    (this.fxaa.material.uniforms.resolution!.value as THREE.Vector2).set(1 / (w * pr), 1 / (h * pr));
  }

  /**
   * Puts `SHADE` on the scene and the passes. `blocks` are the meshes shadows fall on; `hit` is the block under the
   * crosshair (the stage's own voxel walk: no ray through every block mesh each frame), for the outline and the focus.
   */
  apply(blocks: THREE.Object3D[], centre: THREE.Vector3, hit: { block: readonly [number, number, number]; distance: number } | null = null) {
    const on = SHADE.on, v = SHADE.val, r = this.renderer;
    const t = Math.max(0, Math.min(2, Math.round(v.TIME)));
    /* Light colours: the pack's sun and ambient colours by time × its multipliers (LIGHT_*_R/G/B/I, AMBIENT_MULT). */
    if (on.light) {
      const sun = this.tint.copy(SUN_BY_TIME[t]!);
      sun.r *= v.LIGHT_R * v.LIGHT_I; sun.g *= v.LIGHT_G * v.LIGHT_I; sun.b *= v.LIGHT_B * v.LIGHT_I;
      const m = Math.max(sun.r, sun.g, sun.b, 1e-4);
      this.sun.color.setRGB(sun.r / m, sun.g / m, sun.b / m); this.sun.intensity = 1.5 * m;
      const amb = AMB_BY_TIME[t]!;
      const a = Math.max(amb.r, amb.g, amb.b, 1e-4);
      this.hemi.color.setRGB(amb.r / a, amb.g / a, amb.b / a); this.hemi.intensity = 1.7 * a * (v.AMBIENT_MULT / 100) * 1.4;
    } else { this.sun.color.set(0xffffff); this.sun.intensity = 1.5; this.hemi.color.set(0xcfd8ff); this.hemi.intensity = 1.7; }
    /* Fog: the far edge at the render distance (240) × ATM_FOG_DISTANCE %; ATM_FOG_MULT brings the near edge in. */
    if (on.fog) {
      const far = 240 * (v.ATM_FOG_DISTANCE / 100);
      this.fog.far = far; this.fog.near = far * (1 - v.ATM_FOG_MULT) * 0.9;
      this.fog.color.copy(FOG_BY_TIME[on.light ? t : 1]!).lerp(CORPS, 0.12);
      this.scene.fog = this.fog;
    } else this.scene.fog = null;
    /* Shadows: quality 0..3 = 512..4096 map; distance = the light's box round you; smoothing = PCF soft radius. */
    if (r.shadowMap.enabled !== on.shadows) { r.shadowMap.enabled = on.shadows; this.stale = true; this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.needsUpdate = true; }); }
    this.sun.castShadow = on.shadows;
    r.shadowMap.autoUpdate = false;
    if (on.shadows) {
      /* three 0.186 has one soft kind (PCF with a radius); asking for the old "soft" one warned on every frame. */
      r.shadowMap.type = THREE.PCFShadowMap;
      const size = 512 * 2 ** Math.max(0, Math.min(3, Math.round(v.SHADOW_QUALITY)));
      if (size !== this.shadowSize) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null as unknown as THREE.WebGLRenderTarget; this.shadowSize = size; this.stale = true; }
      /* The box is a quarter wider than asked and follows you in steps of an eighth of it: between steps the map stands. */
      const half = (v.shadowDistance / 2) * 1.25, cam = this.sun.shadow.camera, stepSize = half / 4;
      if (this.boxHalf !== half) { cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.near = 1; cam.far = 500; cam.updateProjectionMatrix(); this.boxHalf = half; this.stale = true; }
      this.sun.shadow.radius = v.SHADOW_SMOOTHING;
      this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.02;
      const sx = Math.round(centre.x / stepSize) * stepSize, sy = Math.round(centre.y / stepSize) * stepSize, sz = Math.round(centre.z / stepSize) * stepSize;
      if (sx !== this.boxAt.x || sy !== this.boxAt.y || sz !== this.boxAt.z) {
        this.boxAt.set(sx, sy, sz);
        this.sun.target.position.copy(this.boxAt);
        this.sun.position.copy(this.boxAt).addScaledVector(SUN_DIR, 200);
        this.sun.target.updateMatrixWorld();
        this.stale = true;
      }
      for (const b of blocks) { b.castShadow = true; b.receiveShadow = true; }
      if (this.stale) { r.shadowMap.needsUpdate = true; this.shadowDraws++; }
      this.stale = false;
    }
    placeSunDisc(this.disc, this.camera);
    this.disc.visible = !on.light || t !== 2;
    /* What the crosshair is on: the outline's block and the depth of field's focus. */
    this.outlineBox.visible = on.outline && !!hit;
    if (this.outlineBox.visible && hit) {
      this.outlineBox.position.set(hit.block[0] + 0.5, hit.block[1] + 0.5, hit.block[2] + 0.5);
      const mat = this.outlineBox.material as THREE.LineBasicMaterial;
      mat.opacity = Math.min(1, v.SELECT_OUTLINE_I);
    }
    if (hit) this.focus += (hit.distance - this.focus) * 0.2; else this.focus += (40 - this.focus) * 0.05;
    /* The passes. */
    this.ao.enabled = on.ao;
    this.ao.blendIntensity = v.SSAO_I / 100;
    this.bloom.enabled = on.bloom;
    /* BLOOM_STRENGTH 0.12 is the pack's mix of its blur; UnrealBloom's strength is about 5× that for the same look. */
    this.bloom.strength = v.BLOOM_STRENGTH * 5;
    this.dof.enabled = on.dof;
    const u = this.dof.uniforms as unknown as Record<"focus" | "aperture" | "maxblur", { value: number }>;
    u.focus.value = this.focus; u.aperture.value = (v.WB_DOF_I / 64) * 0.0008; u.maxblur.value = 0.012;
    const gradeOn = on.tonemap || on.vignette || on.chroma || on.sharpen;
    this.grade.enabled = gradeOn;
    const g = this.grade.uniforms as unknown as Record<"tm" | "exposure" | "contrast" | "whitePath" | "darkDesat" | "saturation" | "vibrance" | "vignette" | "chroma" | "sharpen", { value: number }>;
    g.tm.value = on.tonemap ? 1 : 0; g.exposure.value = v.TM_EXPOSURE; g.contrast.value = v.TM_CONTRAST; g.whitePath.value = v.TM_WHITE_PATH;
    g.darkDesat.value = v.TM_DARK_DESATURATION; g.saturation.value = v.T_SATURATION; g.vibrance.value = v.T_VIBRANCE;
    g.vignette.value = on.vignette ? 1 : 0; g.chroma.value = on.chroma ? v.CHROMA_ABERRATION : 0; g.sharpen.value = on.sharpen ? v.IMAGE_SHARPENING : 0;
    this.fxaa.enabled = on.fxaa;
  }

  draw(now: number, interval: number) {
    const t0 = performance.now();
    if (this.any()) this.composer.render(); else this.renderer.render(this.scene, this.camera);
    const d = performance.now() - t0;
    this.drawMs += (d - this.drawMs) * 0.1;
    if (interval > 0 && interval < 500) this.frameMs += (interval - this.frameMs) * 0.1;
    void now;
  }

  dispose() {
    this.composer.dispose();
    this.ao.dispose(); this.bloom.dispose(); this.dof.dispose(); this.output.dispose();
    this.outlineBox.geometry.dispose(); (this.outlineBox.material as THREE.Material).dispose();
    this.disc.geometry.dispose(); (this.disc.material as THREE.Material).dispose();
    this.scene.fog = null;
  }
}
