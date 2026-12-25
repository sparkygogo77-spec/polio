/**
 * 💡 LIGHTLOOP: a floating model lit the way its Blender render is (J, 26 Nov 2026: "Now make lighting animations
 * and loops true accurate"; Lantern Ring rule: "a compositor Bloom fed from a Render Layers node, with Standard view
 * transform for saturated greens. AgX washes bright green to white").
 *
 * - **Standard.** No tone curve: linear light, clipped at 1, written as sRGB, which is Blender's "Standard" view
 *   transform. The scene is drawn into a half-float target, so emission above 1 (KHR_materials_emissive_strength,
 *   which three's glTF loader honours) survives to the bloom instead of being clipped first.
 * - **Bloom like Blender's compositor Glare, Bloom type.** The highlights over a threshold (with a soft knee,
 *   Blender's Smoothness) are halved down a chain of smaller and smaller copies and added back up with a tent
 *   filter, the chain's length set by Size (a share of the picture's size, as Blender 5 takes it); Strength scales
 *   what is added. The defaults are the Lantern review scene's own node (`charge_g3b.blend`: threshold 1.2,
 *   smoothness 0.1, strength 0.35, size 0.6).
 * - **A clear canvas.** The model sits on the board's nebula, so the glow round it is written as light over
 *   whatever is behind: its alpha is its brightness, its colour premultiplied, never a dark box.
 * - **One sky for both.** `gradientSky` is the light that fills a floating model, and `rig` describes it (with the
 *   viewer's two sun lights) so a headless Blender can light the same file the same way for the comparison
 *   (`handovers/open/lightloop/bake/blender_view.py`).
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

export type Bloom = { threshold: number; smoothness: number; strength: number; size: number };
/** The Lantern review scene's Glare node (Bloom, `charge_g3b.blend`, read 26 Nov 2026). */
export const REVIEW_BLOOM: Bloom = { threshold: 1.2, smoothness: 0.1, strength: 0.35, size: 0.6 };
/** The sky that fills a floating model, linear: straight up and straight down, blended by height. */
export const SKY = { top: [0.6, 0.6, 0.6] as const, bottom: [0.06, 0.06, 0.06] as const };

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Reject NaN, Inf, and negative half-float values so a single bad pixel can never poison the bloom pyramid into a black box. */
const SAFE_GLSL = `float safe1(float x) { return x > 0.0 && x < 65000.0 ? x : 0.0; }
vec3 safe3(vec3 c) { return vec3(safe1(c.r), safe1(c.g), safe1(c.b)); }`;

/** The highlights over the threshold, with Blender's soft knee. */
const EXTRACT = /* glsl */ `
uniform sampler2D src; uniform float threshold; uniform float knee; varying vec2 vUv;
${SAFE_GLSL}
void main() {
  vec3 rgb = safe3(texture2D(src, vUv).rgb);
  float b = max(rgb.r, max(rgb.g, rgb.b));
  float soft = clamp(b - threshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-5);
  float k = max(soft, b - threshold) / max(b, 1e-5);
  gl_FragColor = vec4(rgb * max(k, 0.0), 1.0);
}`;

/** Halving: the thirteen-tap filter Blender's Bloom (after Jimenez, 2014) uses. */
const DOWN = /* glsl */ `
uniform sampler2D src; uniform vec2 texel; varying vec2 vUv;
${SAFE_GLSL}
vec3 s(vec2 o) { return safe3(texture2D(src, vUv + o * texel).rgb); }
void main() {
  vec3 a = s(vec2(-2.0, 2.0)), b = s(vec2(0.0, 2.0)), c = s(vec2(2.0, 2.0));
  vec3 d = s(vec2(-2.0, 0.0)), e = s(vec2(0.0, 0.0)), f = s(vec2(2.0, 0.0));
  vec3 g = s(vec2(-2.0, -2.0)), h = s(vec2(0.0, -2.0)), i = s(vec2(2.0, -2.0));
  vec3 j = s(vec2(-1.0, 1.0)), k = s(vec2(1.0, 1.0)), l = s(vec2(-1.0, -1.0)), m = s(vec2(1.0, -1.0));
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
  gl_FragColor = vec4(safe3(o), 1.0);
}`;

/** Doubling back up: a 3×3 tent over the smaller copy, added to this size's own. */
const UP = /* glsl */ `
uniform sampler2D small; uniform sampler2D here; uniform vec2 texel; varying vec2 vUv;
${SAFE_GLSL}
vec3 s(vec2 o) { return safe3(texture2D(small, vUv + o * texel).rgb); }
void main() {
  vec3 t = (s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0)) + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0))) * 0.0625
         + (s(vec2(0.0, 1.0)) + s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, -1.0))) * 0.125
         + s(vec2(0.0)) * 0.25;
  gl_FragColor = vec4(safe3(t + safe3(texture2D(here, vUv).rgb)), 1.0);
}`;

/** The picture: scene plus bloom, Standard (clip, sRGB), premultiplied over a clear canvas. */
const COMPOSE = /* glsl */ `
uniform sampler2D scene; uniform sampler2D bloom; uniform float strength; uniform float on; varying vec2 vUv;
uniform float game; uniform float exposure; uniform float contrast; uniform float whitePath; uniform float darkDesat; uniform float saturation; uniform float vibrance;
${SAFE_GLSL}
vec3 srgb(vec3 c) { c = clamp(safe3(c), 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float lum(vec3 c) { return dot(c, vec3(0.2125, 0.7154, 0.0721)); }
/* 🌿 SHADELOOK: Complementary's tonemap (composite5 DoCompTonemap) + BSL saturation/vibrance, line for line as Play's
   Shaders page (playtest/shaders.ts GradeShader), J's pack defaults. */
vec3 grade(vec3 color) {
  color = safe3(color) * exposure;
  float initialLuminance = lum(color);
  vec3 a = vec3(contrast), d = vec3(1.0), hdrMax = vec3(8.0), midIn = vec3(0.25), midOut = vec3(0.25);
  vec3 a_d = a * d, hdrMaxA = pow(hdrMax, a), hdrMaxAD = pow(hdrMax, a_d), midInA = pow(midIn, a), midInAD = pow(midIn, a_d);
  vec3 HM1 = hdrMaxA * midOut, HM2 = hdrMaxAD - midInAD;
  vec3 b = (-midInA + HM1) / (HM2 * midOut);
  vec3 c = (hdrMaxAD * midInA - HM1 * midInAD) / (HM2 * midOut);
  vec3 posColor = max(color, vec3(1e-6));
  vec3 colorOut = mix(vec3(0.0), pow(posColor, a) / (pow(posColor, a_d) * b + c), step(vec3(1e-6), color));
  float darkLift = 1.0 - smoothstep(0.0, 0.1, initialLuminance);
  colorOut = mix(colorOut, color, darkLift * 0.75 * max(0.0, 0.55 - abs(1.05 - contrast)) / 0.55);
  float modifiedLuminance = initialLuminance > 1e-6 ? pow(initialLuminance / 16.0, 2.0 - whitePath) * 16.0 : 0.0;
  colorOut = mix(colorOut, vec3(1.0), smoothstep(0.0, 16.0, modifiedLuminance));
  colorOut = mix(colorOut, vec3(lum(colorOut)), darkLift * darkDesat);
  color = clamp(safe3(colorOut), 0.0, 1.0);
  float sf = saturation + 0.07;
  float grayV = (color.r + color.g + color.b) / 3.0, grayS = grayV;
  if (sf < 1.0) grayS = dot(color, vec3(0.299, 0.587, 0.114));
  float mn = min(color.r, min(color.g, color.b)), mx = max(color.r, max(color.g, color.b));
  float sat = (1.0 - (mx - mn)) * (1.0 - mx) * grayV * 5.0;
  vec3 lightness = vec3((mn + mx) * 0.5);
  color = mix(color, mix(color, lightness, 1.0 - vibrance), sat);
  color = mix(color, lightness, (1.0 - lightness) * (2.0 - vibrance) / 2.0 * abs(vibrance - 1.0));
  color = color * sf - grayS * (sf - 1.0);
  /* the pack's vignette (final.glsl): round darkening, lighter over bright parts */
  vec2 m = vUv - 0.5;
  return max(safe3(color), vec3(0.0)) * (1.0 - dot(m, m) * (1.0 - lum(clamp(safe3(color), 0.0, 1.0))));
}
void main() {
  vec4 raw = texture2D(scene, vUv);
  vec3 baseRgb = safe3(raw.rgb);
  float baseA = clamp(safe1(raw.a), 0.0, 1.0);
  vec3 add = on > 0.5 ? safe3(texture2D(bloom, vUv).rgb) * strength : vec3(0.0);
  vec3 rgb = baseRgb + add;
  float a = clamp(baseA + max(add.r, max(add.g, add.b)), 0.0, 1.0);
  vec3 straight = a > 1e-4 ? rgb / a : vec3(0.0);
  if (game > 0.5) straight = grade(straight);
  gl_FragColor = vec4(srgb(straight) * a, a);
}`;

const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

/** A side of the picture in whole pixels, at least 1; a broken number keeps the side it had. */
const side = (v: number, had: number) => (Number.isFinite(v) ? Math.max(1, Math.round(v)) : had);

export class TrueLight {
  readonly bloom: Bloom;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.WebGLRenderTarget;
  private down: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();
  private extract = mat(EXTRACT, { src: { value: null }, threshold: { value: 1 }, knee: { value: 0.1 } });
  private sizeNow = new THREE.Vector2();
  private clearNow = new THREE.Color();
  private halve = mat(DOWN, { src: { value: null }, texel: { value: new THREE.Vector2() } });
  private double = mat(UP, { small: { value: null }, here: { value: null }, texel: { value: new THREE.Vector2() } });
  private compose = mat(COMPOSE, { scene: { value: null }, bloom: { value: null }, strength: { value: 0.35 }, on: { value: 1 }, game: { value: 0 }, exposure: { value: 1 }, contrast: { value: 1.05 }, whitePath: { value: 1 }, darkDesat: { value: 0.25 }, saturation: { value: 1 }, vibrance: { value: 1 } });
  /** 🌿 SHADELOOK: J's game grade on the picture (Complementary's tonemap, saturation, vignette); off: Blender's Standard. */
  set game(on: boolean) { this.compose.uniforms.game!.value = on ? 1 : 0; }
  get game(): boolean { return this.compose.uniforms.game!.value > 0.5; }
  /** 💎 LIGHTLAB: what traces the light before the picture, what comes after it, and what is in the hand (drawn into the same light). */
  lab: { before: (w: number, h: number) => void; after: (to: THREE.WebGLRenderTarget) => void; timed: (name: string, f: () => void) => void } | null = null;
  hand: (() => void) | null = null;
  private w = 1;
  private h = 1;
  /** How many halvings the last frame used (for the checks). */
  levels = 0;

  constructor(renderer: THREE.WebGLRenderer, bloom: Bloom = REVIEW_BLOOM) {
    this.renderer = renderer;
    this.bloom = { ...bloom };
    this.scene = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
  }

  private target() {
    return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  }

  setSize(w: number, h: number) {
    this.w = side(w, this.w);
    this.h = side(h, this.h);
    this.scene.setSize(this.w, this.h);
    /* Blender 5's Size is a share of the picture: 1 spreads the glow over the whole of it, 0.5 over about half. */
    const bloomSize = Number.isFinite(this.bloom.size) ? Math.max(0, this.bloom.size) : REVIEW_BLOOM.size;
    const n = Math.max(1, Math.min(9, Math.round(bloomSize * Math.log2(Math.max(2, Math.min(this.w, this.h))))));
    while (this.down.length < n) { this.down.push(this.target()); this.up.push(this.target()); }
    while (this.down.length > n) { this.down.pop()!.dispose(); this.up.pop()!.dispose(); }
    let cw = this.w, ch = this.h;
    for (let i = 0; i < n; i++) {
      cw = Math.max(1, cw >> 1); ch = Math.max(1, ch >> 1);
      this.down[i]!.setSize(cw, ch);
      this.up[i]!.setSize(cw, ch);
    }
    this.levels = n;
  }

  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.renderer;
    const size = r.getDrawingBufferSize(this.sizeNow); /* 🪟 SANDFACE2 (NEONMODELS): kept, not made each frame */
    /* Compared as setSize keeps them, so a hidden (0) or broken size does not set the size again every frame. */
    const w = side(size.x, this.w), h = side(size.y, this.h);
    if (w !== this.w || h !== this.h || !this.levels) this.setSize(w, h);
    const clear = r.getClearAlpha(), col = r.getClearColor(this.clearNow);
    this.lab?.before(this.w, this.h);
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.scene);
    r.clear();
    const picture = () => r.render(scene, camera);
    if (this.lab) this.lab.timed("picture", picture); else picture();
    this.lab?.after(this.scene);
    if (this.hand) { r.setRenderTarget(this.scene); this.hand(); }
    const b = this.bloom, n = this.down.length;
    const glow = Number.isFinite(b.strength) && b.strength > 0 && this.up.length > 0 && n > 0;
    this.compose.uniforms.on!.value = glow ? 1 : 0;
    if (!glow) this.compose.uniforms.strength!.value = 0;
    else {
      /* Highlights at full size into the first halving's input: extract straight into level 0's "up" as scratch. */
      this.extract.uniforms.src!.value = this.scene.texture;
      this.extract.uniforms.threshold!.value = b.threshold;
      this.extract.uniforms.knee!.value = Math.max(1e-4, b.threshold * b.smoothness);
      this.pass(this.extract, this.up[0]!);
      let src = this.up[0]!.texture, sw = this.up[0]!.width, sh = this.up[0]!.height;
      for (let i = 0; i < n; i++) {
        this.halve.uniforms.src!.value = src;
        (this.halve.uniforms.texel!.value as THREE.Vector2).set(1 / sw, 1 / sh);
        this.pass(this.halve, this.down[i]!);
        src = this.down[i]!.texture; sw = this.down[i]!.width; sh = this.down[i]!.height;
      }
      /* Back up: the smallest is its own sum; each larger adds the tent of the one below. */
      let small = this.down[n - 1]!;
      for (let i = n - 2; i >= 0; i--) {
        this.double.uniforms.small!.value = small.texture;
        this.double.uniforms.here!.value = this.down[i]!.texture;
        (this.double.uniforms.texel!.value as THREE.Vector2).set(1 / small.width, 1 / small.height);
        this.pass(this.double, this.up[i]!);
        small = this.up[i]!;
      }
      this.compose.uniforms.bloom!.value = small.texture;
      /* The chain sums every level: shared out so Strength means what it does in Blender. */
      this.compose.uniforms.strength!.value = b.strength / Math.max(1, n);
    }
    this.compose.uniforms.scene!.value = this.scene.texture;
    this.pass(this.compose, null);
    r.setClearColor(col, clear);
  }

  dispose() {
    this.scene.dispose();
    for (const t of [...this.down, ...this.up]) t.dispose();
    for (const m of [this.extract, this.halve, this.double, this.compose]) m.dispose();
    this.quad.dispose();
  }
}

/** The floating model's sky as an environment (diffuse and reflections): straight up `SKY.top`, straight down `SKY.bottom`. */
export function gradientSky(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Vector3(...SKY.top) }, bottom: { value: new THREE.Vector3(...SKY.bottom) } },
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vDir; void main() { gl_FragColor = vec4(mix(bottom, top, 0.5 + 0.5 * normalize(vDir).y), 1.0); }`,
  });
  const ball = new THREE.SphereGeometry(10, 32, 16);
  s.add(new THREE.Mesh(ball, m));
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0).texture;
  pm.dispose();
  m.dispose();
  /* ♊ NEONFIX: guards the sky ball's vertex buffers: they were left on the GPU after every floating view's sky was baked. */
  ball.dispose();
  return tex;
}
