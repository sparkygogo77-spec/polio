/**
 * 🎭 DOOMPERFECT: the live stage. The Iron Monarch under your hands: he walks, runs, jumps and flies; his cape is cloth
 * that only his movement and the wind move; his powers are fired, hit things and push back on him and the camera.
 * One world unit is one skin pixel (16 to a block).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { BONES, CLIPS, PALM, cast, fly, leap, mixPose, place, quat, skirt, solve, stand, stride, type Placed, type Pose, type Power, type V3 } from "./rig";
import { lateSize, type LateSize } from "@/core/lib/lateSize";
import { COLS, Cape, N, PLEAT, ROWS, SHEET, normals, sheetPoints } from "./cape";
import { COWL } from "./cowl";
import { Ball, Beam, Sparks, type Look } from "./crackle";
import { Bolts, Runes } from "./runes";
import { Courtyard } from "./courtyard";
import { dye } from "../dye";

export interface Settings { wind: number; weight: number; stiff: number; air: number; energy: string; core: string; size: number; speed: number; cloth: string; steel: string; gold: string; cape: "red" | "green" }
export const SETTINGS: Settings = { wind: 18, weight: 100, stiff: 45, air: 100, energy: "#1fd65a", core: "#f2ffd0", size: 100, speed: 100, cloth: "#296037", steel: "#697885", gold: "#dba63a", cape: "red" };
const WAS = { cloth: "#296037", steel: "#697885", gold: "#dba63a" };
export interface Readout { speed: number; air: boolean; lift: number; power: number; hits: number; frame: number }

const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), V = (v: V3) => new THREE.Vector3(v[0], v[1], v[2]);
const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

/** A block's face, 16 by 16, drawn here. */
function blockTexture(tones: string[], joints: boolean) {
  const c = document.createElement("canvas"); c.width = c.height = 16; const g = c.getContext("2d")!;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const row = Math.floor(y / 8), j = joints && (y % 8 === 7 || (x + row * 8) % 16 === 15); g.fillStyle = j ? tones[0]! : tones[1 + Math.floor(rand() ** 1.6 * (tones.length - 1))]!; g.fillRect(x, y, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
interface Block { mesh: THREE.Mesh; at: THREE.Vector3; hp: number; back: number; below?: Block }
interface Shot { at: THREE.Vector3; dir: THREE.Vector3; size: number; ball: Ball; going: number }
interface Burst { at: THREE.Vector3; size: number; t: number; long: number; ball: Ball; floor: Ball | null; seed: number }

export class Stage {
  private court: Courtyard;
  private inspect = false;
  private pullback = 0;
  private nextCut = 0;
  private falling: { mesh: THREE.Mesh; velocity: THREE.Vector3; spin: number; age: number }[] = [];
  slow = false;
  get stats() {
    return { charge: this.firing ? this.charge : 0, depth: this.court.deepest, broken: this.hits + this.court.removed,
      airborne: this.falling.length + this.bits.filter(b => b.life > 0).length, flight: this.flying, mask: this.suited, bursts: this.bursts.length, shots: this.shots.length };
  }
  camera(face: boolean) {
    this.inspect = face;
    Object.assign(this.view, face ? {yaw: this.yaw, pitch: 0.06, dist: 38} : {yaw: 0.32, pitch: 0.32, dist: 98});
  }
  cancelCast() {
    this.court.stop();
    this.firing = false;
    this.charge = this.go = this.k = this.reach = 0;
  }
  settings: Settings = { ...SETTINGS }; power: Power = "gauntlet"; onRead: (r: Readout) => void = () => {}; onReady: () => void = () => {}; onBad: () => void = () => {};
  private r: THREE.WebGLRenderer; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(50, 1, 2, 3000); private comp: EffectComposer; private bloom: UnrealBloomPass; private sun: THREE.DirectionalLight; private size: ResizeObserver; private late: LateSize;
  private man: THREE.Group | null = null; private bones = new Map<string, THREE.Object3D>(); private cape = new Cape(); private sheet: THREE.BufferGeometry; private capeMat: THREE.MeshStandardMaterial; private body: { mat: THREE.MeshStandardMaterial; px: Uint8ClampedArray; tex: THREE.CanvasTexture }[] = []; private capePx: Uint8ClampedArray | null = null; private capes: { red: Uint8ClampedArray; green: Uint8ClampedArray } | null = null;
  private look: Look = { a: new THREE.Color(), b: new THREE.Color() }; private beam: Beam; private pair: [Beam, Beam]; private palms: [Ball, Ball]; private hit: Ball; private sparks: Sparks; private runes: [Runes, Runes]; private bolts: Bolts; private shots: Shot[] = []; private bursts: Burst[] = []; private glow = [new THREE.PointLight(), new THREE.PointLight()]; private blocks: Block[] = []; private bits: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; life: number }[] = []; private things: { dispose(): void }[] = [];
  private keys = new Set<string>(); private pos = new THREE.Vector3(0, 0, 0); private vel = new THREE.Vector3(); private yaw = 0; private flying = false; private sprint = false; private ground = true; private phase = 0; private pose: Pose = stand(0); private lean = 0;
  private view = { yaw: 0.32, pitch: 0.32, dist: 98, at: new THREE.Vector3(0, 22, 0), shake: 0, fov: 50 }; private mouse = new THREE.Vector2(0, 0.1); private firing = false; private k = 0; private charge = 0; private go = 0; private reach = 0; private aim = new THREE.Vector3(0, 20, -300); private suited = true; private act: { name: string; t: number } | null = null; private hood = 0;
  /** 🎭 DOOMBEAM (note 93): how far the suit reaches from the mask (pixels), where it is going, and the shader's handles. */
  private nano = { at: { value: new THREE.Vector3() }, r: { value: 200 }, col: { value: new THREE.Color() }, goal: 200 }; private attire: THREE.Mesh[] = []; private cloth: THREE.Mesh | null = null;
  private time = 0; private last = 0; private raf = 0; private dead = false; private frame = 0; private hits = 0; private tapW = -9; private tapS = -9; private drag: { x: number; y: number } | null = null; private off: (() => void)[] = []; private seen = true;

  constructor(private el: HTMLElement) {
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" })); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.5;
    const s = this.scene; s.background = new THREE.Color(0x232848); s.fog = new THREE.Fog(0x232848, 420, 1150);
    s.add(new THREE.HemisphereLight(0x9fb2e8, 0x6a6488, 3.1)); const sun = (this.sun = new THREE.DirectionalLight(0xfff0d8, 2.7)); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 1.1; Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 10, far: 420 }); s.add(sun, sun.target); const back = new THREE.DirectionalLight(0x8fa8ff, 0.8); back.position.set(80, 60, -120); s.add(back);
    for (const g of this.glow) { g.decay = 1.7; g.distance = 420; s.add(g); }
    // the courtyard
    const floorT = blockTexture(["#23222e", "#34333f", "#3b3a47", "#42414f", "#4a4958"], true); this.court = new Courtyard(floorT);
    s.add(this.court.mesh);
    const stone = new THREE.MeshStandardMaterial({ map: blockTexture(["#2b2933", "#4d4b58", "#565462", "#5f5d6c", "#6a6878"], true), roughness: 0.9 }), cube = new THREE.BoxGeometry(16, 16, 16); this.things.push(floorT, this.court, stone, stone.map!, cube);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.35, R = i % 3 === 0 ? 122 : 176 + (i % 3) * 46, x = Math.round((Math.sin(a) * R) / 16) * 16, z = Math.round((Math.cos(a) * R) / 16) * 16, tall = 3 + (i % 3); for (let y = 0; y < tall; y++) for (const [dx, dz] of y === tall - 1 ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) { const m = new THREE.Mesh(cube, stone), at = new THREE.Vector3(x + dx! * 16, y * 16 + 8, z + dz! * 16); m.position.copy(at); m.castShadow = m.receiveShadow = true; s.add(m); this.blocks.push({ mesh: m, at, hp: 1, back: 0, below: this.blocks.find(b => b.at.x === at.x && b.at.z === at.z && b.at.y === at.y - 16) }); } }
    const bit = new THREE.BoxGeometry(4, 4, 4); this.things.push(bit); for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(bit, stone); m.visible = false; m.castShadow = true; s.add(m); this.bits.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), life: 0 }); }
    // power
    this.beam = new Beam(this.look); this.pair = [new Beam(this.look), new Beam(this.look)]; this.palms = [new Ball(this.look), new Ball(this.look)]; this.hit = new Ball(this.look); this.sparks = new Sparks(this.look); this.runes = [new Runes(this.look), new Runes(this.look)]; this.bolts = new Bolts(this.look, 12); for (const x of this.runes) { s.add(x.group); this.things.push(x); } s.add(this.bolts.mesh); this.things.push(this.bolts);
    for (const b of [this.beam, ...this.pair, ...this.palms, this.hit]) { s.add(b.mesh); this.things.push(b); } s.add(this.sparks.mesh); this.things.push(this.sparks);
    // the cape
    const geo = (this.sheet = new THREE.BufferGeometry()), uv = new Float32Array(N * 4); for (let i = 0; i < N * 2; i++) { uv[i * 2] = SHEET.uv[i * 2]! * 0.496 + 0.002 + (i >= N ? 0.5 : 0); uv[i * 2 + 1] = SHEET.uv[i * 2 + 1]! * 0.99 + 0.005; }
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N * 6), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const press = new Float32Array(N * 6); for (let i = 0; i < N * 2; i++) { const r = Math.floor((i % N) / COLS), k = PLEAT[i % COLS]! * (1 - (0.8 * r) / (ROWS - 1)) * (i < N ? 1 : -1); press.fill(1 + k * 0.3, i * 3, i * 3 + 3); } geo.setAttribute("color", new THREE.BufferAttribute(press, 3)); // the pressed pleats: light on a ridge, shadow in a valley, fading toward the hem
    geo.setIndex([...SHEET.outer, ...SHEET.inner, ...SHEET.rim]);
    this.capeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }); this.dress(this.capeMat, true); const cloth = (this.cloth = new THREE.Mesh(geo, this.capeMat)); cloth.castShadow = cloth.receiveShadow = true; cloth.frustumCulled = false; s.add(cloth); this.things.push(geo, this.capeMat);
    // picture
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }); this.comp = new EffectComposer(r, target); this.comp.addPass(new RenderPass(s, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.5, 0.92); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.things.push(this.comp, this.bloom, target);
    el.appendChild(r.domElement); Object.assign(r.domElement.style, { display: "block", width: "100%", height: "100%", touchAction: "none", cursor: "crosshair" });
    this.late = lateSize(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const d = Math.min(1.5, devicePixelRatio); r.setPixelRatio(d); r.setSize(w, h, false); this.comp.setPixelRatio(d); this.comp.setSize(w, h); this.cam.aspect = w / h; }); this.size = new ResizeObserver(this.late.mark); this.size.observe(el);
    const eye = new IntersectionObserver((e) => { this.seen = e[e.length - 1]!.isIntersecting; this.wake(); }); eye.observe(el); this.off.push(() => eye.disconnect());
    this.listen(); this.tint(); this.load();
  }

  private load() {
    const pic = new Image(); pic.src = "/skins/monarch-cape-red.png"; const green = new Image(); green.src = "/skins/monarch-cape.png";
    const take = (im: CanvasImageSource & { width: number; height: number }) => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0); const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return { px: g.getImageData(0, 0, c.width, c.height).data.slice(), tex: t }; };
    Promise.all([new GLTFLoader().loadAsync("/skins/monarch-a.glb"), pic.decode(), green.decode()]).then(([g]) => {
      if (this.dead) return; const man = (this.man = g.scene); man.scale.setScalar(16); man.traverse((o) => { if (o.name === "cape" || o.name.startsWith("cape_")) { o.visible = false; return; } if (o.name in BONES) this.bones.set(o.name, o); if (!(o instanceof THREE.Mesh)) return; o.castShadow = true; o.receiveShadow = !/^mask/.test(o.name) && !/^mask/.test(o.parent?.name ?? ""); o.frustumCulled = false; const m = o.material as THREE.MeshStandardMaterial; if (this.body.some((b) => b.mat === m)) return; const t = take(m.map!.image as HTMLImageElement); m.map = t.tex; m.metalness = m.name === "steel" ? 0.35 : 0; m.roughness = m.name === "steel" ? 0.38 : 0.95; m.emissiveIntensity = 2.4; this.body.push({ mat: m, px: t.px, tex: t.tex }); this.things.push(m, t.tex); });
      // 🎭 DOOMBEAM: the hood, the mask and the skirts are suit only (gone when it is off); the body under it is a dark under-suit
      for (const m of this.body) this.dress(m.mat, false); man.traverse((o) => { if (!(o instanceof THREE.Mesh) || !/^(hood|mask|skirt)/.test(o.name.replace(/_blocks$/, "")) && !/^(hood|mask|skirt)/.test(o.parent?.name ?? "")) return; const c = (o.material as THREE.MeshStandardMaterial).clone(); this.dress(c, true); o.material = c; this.attire.push(o); this.things.push(c); });
      this.cowl();
      const t = take(this.settings.cape === "green" ? green : pic); this.capes = { red: take(pic).px, green: take(green).px }; this.capePx = t.px; this.capeMat.map = t.tex; this.capeMat.needsUpdate = true; this.things.push(t.tex); this.scene.add(man); this.recolour(); this.onReady(); this.wake();
    }).catch(() => { if (!this.dead) this.onBad(); });
  }
  /** 🎭 DOOMCOWL: the roomier hood in place of the one in the file, the band across his brow and the straps to the cape. All
   *  of it is suit (it goes with the mask), and all of it takes Dye. */
  private cowl() {
    for (const { bone, steel, make } of COWL) {
      const on = this.bones.get(bone); if (!on) continue; const b = make(), piv = BONES[bone]![1];
      const c = document.createElement("canvas"); c.width = c.height = b.size; c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(b.px), b.size, b.size), 0, 0);
      const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: tex, metalness: steel ? 0.35 : 0, roughness: steel ? 0.38 : 0.95 }); this.dress(mat, true);
      const geo = new THREE.BufferGeometry(), at = b.at.map((v, i) => (v - piv[i % 3]!) / 16); geo.setAttribute("position", new THREE.BufferAttribute(at, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(b.normal, 3)); geo.setAttribute("uv", new THREE.BufferAttribute(b.uv, 2)); geo.setIndex(new THREE.BufferAttribute(b.index, 1));
      if (bone === "hood") on.traverse((o) => { if (!(o instanceof THREE.Mesh)) return; this.attire = this.attire.filter((m) => m !== o); o.geometry.dispose(); o.geometry = new THREE.BufferGeometry(); o.castShadow = false; }); // the old hood
      const mesh = new THREE.Mesh(geo, mat); mesh.name = `cowl_${bone}`; mesh.castShadow = true; mesh.receiveShadow = !steel; mesh.frustumCulled = false; on.add(mesh);
      this.attire.push(mesh); this.body.push({ mat, px: b.px, tex }); this.things.push(mat, tex);
    }
  }
  /** New energy colours, at once. */
  tint() { this.look.a.set(this.settings.energy); this.look.b.set(this.settings.core); for (const g of this.glow) g.color.copy(this.look.a).lerp(this.look.b, 0.25); const f = this.cape.feel; f.gravity = 150 * (0.45 + (this.settings.weight / 100) * 0.55); f.air = (0.021 * (this.settings.air / 100)) / (0.5 + this.settings.weight / 200); f.stiff = this.settings.stiff / 100; }
  /** His cloth, steel and gold in your colours; the shading stays. */
  recolour() { const paint = (px: Uint8ClampedArray, t: THREE.Texture) => { const d = px.slice(); for (const k of ["cloth", "steel", "gold"] as const) if (this.settings[k] !== WAS[k]) { const only = px.slice(); const n = dye(only, WAS[k], this.settings[k]); if (n) for (let i = 0; i < d.length; i++) if (only[i] !== px[i]) d[i] = only[i]!; } const c = t.image as HTMLCanvasElement; c.getContext("2d")!.putImageData(new ImageData(d, c.width, c.height), 0, 0); t.needsUpdate = true; }; for (const b of this.body) paint(b.px, b.tex); if (this.capePx && this.capeMat.map) paint(this.capePx, this.capeMat.map); }
  /** 🎭 DOOMTEN: the red cape with its gold edge (his comic pictures), or the green one. */
  wear(cape: "red" | "green") { this.settings.cape = cape; if (this.capes) { this.capePx = this.capes[cape]; this.recolour(); } }
  /** 🎭 DOOMBEAM (J, note 93: "its either all or none, putting on the mask magically should nano particle extend and instantly
   *  engulf you in the attire and the armor on top"): one key. Off: he draws the mask off and the whole suit runs back into it
   *  in his hand. On: the mask forms on his face and the suit runs out over him from it. */
  toggleSuit() { if (this.act) return; this.suited = !this.suited; this.act = { name: this.suited ? "suit_on" : "mask_off", t: 0 }; if (this.suited) { this.nano.r.value = 0; this.nano.goal = 200; this.view.shake = Math.max(this.view.shake, 0.18); } }
  /** The old name (the hood no longer comes off on its own). */
  toggleHood() { this.toggleSuit(); }
  get dressed() { return { suited: this.suited, reach: Math.round(this.nano.r.value), busy: !!this.act }; }
  /** The suit's edge in a material: past it the suit is not there (the hood, the mask, the skirts and the cape are gone; the
   *  body is a dark under-suit), at it a line of green light breaks into motes. */
  private dress(m: THREE.MeshStandardMaterial, attire: boolean) {
    const n = this.nano; m.customProgramCacheKey = () => (attire ? "nano-attire" : "nano-body");
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uNanoAt: n.at, uNanoR: n.r, uNanoCol: n.col });
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNanoW;").replace("#include <project_vertex>", "#include <project_vertex>\nvNanoW=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vNanoW; uniform vec3 uNanoAt; uniform float uNanoR; uniform vec3 uNanoCol;`).replace("#include <map_fragment>", `#include <map_fragment>
        vec3 nanoC=floor(vNanoW*.999+.0005); float nanoN=fract(sin(dot(nanoC,vec3(12.9898,78.233,37.719)))*43758.5453); // one number a skin pixel
        float nanoF=uNanoR<.5 ? -10. : uNanoR-distance(vNanoW,uNanoAt)+(nanoN-.5)*6.;
        ${attire ? "if(nanoF<0.) discard;" : "if(nanoF<0.) diffuseColor.rgb=vec3(.035,.04,.045)*(.75+.5*nanoN)+uNanoCol*.02*step(.86,nanoN);"}
        float nanoE=(1.-smoothstep(0.,3.5,abs(nanoF)))*step(nanoN,.82+.18*step(0.,nanoF));`).replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=step(0.,nanoF);totalEmissiveRadiance+=uNanoCol*nanoE*(3.+4.*nanoN);");
    };
    m.needsUpdate = true;
  }
  toggleFly() { this.flying = !this.flying; if (this.flying) { this.vel.y = 70; this.ground = false; } }
  toggleRun() { this.sprint = !this.sprint; return this.sprint; }

  private listen() {
    const c = this.r.domElement, on = <K extends keyof HTMLElementEventMap>(t: HTMLElement | Window, k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)); }, host = this.el;
    on(host, "keydown", (e) => { if ((e.target as HTMLElement).matches("input,textarea") || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (!/^(Key[WASDHM]|Space|Shift(Left|Right)|Digit[1-4]|Arrow)/.test(k)) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; this.keys.add(k); const t = performance.now() / 1000; if (k === "KeyW") { if (t - this.tapW < 0.3) this.sprint = true; this.tapW = t; } if (k === "Space") { if (t - this.tapS < 0.3) { this.toggleFly(); this.tapS = -9; } else { this.tapS = t; if (this.ground) { this.vel.y = 136; this.ground = false; } } } if (k === "KeyH" || k === "KeyM") this.toggleSuit(); });
    on(host, "keyup", (e) => { this.keys.delete(e.code); if (e.code === "KeyW") this.sprint = false; }); on(host, "blur", () => { this.keys.clear(); this.sprint = false; this.drag = null; this.cancelCast(); }, { capture: true });
    on(c, "contextmenu", (e) => e.preventDefault());
    on(c, "pointerdown", (e) => { host.focus({ preventScroll: true }); c.setPointerCapture(e.pointerId); this.point(e); if (e.button === 0) this.fire(true); else this.drag = { x: e.clientX, y: e.clientY }; });
    on(c, "pointermove", (e) => { this.point(e); if (!this.drag) return; this.view.yaw -= (e.clientX - this.drag.x) * 0.0075; this.view.pitch = clamp(this.view.pitch + (e.clientY - this.drag.y) * 0.005, -0.28, 1.25); this.drag = { x: e.clientX, y: e.clientY }; });
    const up = (e: PointerEvent) => { if (e.type === "pointercancel") this.cancelCast(); else if (e.button === 0) this.fire(false); if (e.type === "pointercancel" || e.button !== 0) this.drag = null; }; on(c, "pointerup", up); on(c, "pointercancel", up);
    on(c, "wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); this.view.dist = clamp(this.view.dist * (e.deltaY > 0 ? 1.1 : 0.9), 40, 260); }, { passive: false });
    const vis = () => this.wake(); document.addEventListener("visibilitychange", vis); this.off.push(() => document.removeEventListener("visibilitychange", vis));
  }
  private point(e: PointerEvent) { const b = this.r.domElement.getBoundingClientRect(); this.mouse.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2); }
  fire(on: boolean) { if (on === this.firing) return; this.firing = on; this.court.stop(); if (on) { this.nextCut = 0; this.charge = 0; this.go = 0; this.reach = 0; } else if ((this.power === "sphere" || this.power === "nova") && this.charge > 0.12) this.let(); }
  wake() { if (!this.raf && !this.dead && this.seen && !document.hidden) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); } }
  private tick = (now: number) => { this.raf = 0; if (this.dead || !this.seen || document.hidden) return; const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000)); this.last = now; const delta = this.slow ? dt * 0.3 : dt; this.late.settle(); this.step(delta); this.comp.render(delta); this.raf = requestAnimationFrame(this.tick); };

  /* ---- what a sight line or a beam meets ---- */
  private meet(from: THREE.Vector3, dir: THREE.Vector3, far = 1152): { at: THREE.Vector3; block: Block | null; dist: number } {
    let best = this.court.trace(from, dir, far), block: Block | null = null;
    for (const b of this.blocks) { if (b.back > 0) continue; let lo = 0, hi = best; for (const a of ["x", "y", "z"] as const) { const i = 1 / (dir[a] || 1e-9), p = (b.at[a] - 8 - from[a]) * i, q = (b.at[a] + 8 - from[a]) * i; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); } if (lo < hi && lo < best && lo > 0) { best = lo; block = b; } }
    return { at: from.clone().addScaledVector(dir, best), block, dist: best };
  }
  private smash(b: Block, from: THREE.Vector3, hard: number) {
    if (b.back > 0) return; b.back = Infinity; b.mesh.visible = false; this.hits++;
    this.fragments(b.at, from, hard);
  }
  private fragments(at: THREE.Vector3, from: THREE.Vector3, hard: number) {
    let n = 0;
    for (const q of this.bits) { if (q.life > 0) continue; q.life = 1.6 + Math.random() * 0.8; q.m.visible = true; q.m.position.copy(at).add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(12)); q.v.copy(q.m.position).sub(from).normalize().multiplyScalar(hard * (0.5 + Math.random() * 0.8)); q.v.y += 40 + Math.random() * 70; q.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14); if (++n > 8) break; }
  }
  private burst(at: THREE.Vector3, size: number, floor: boolean, long = 0.75) { const radius = size * 1.5, before = this.court.removed;
    this.court.crater(at, radius);
    if (this.court.removed > before) {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, ring = radius * 0.55;
        this.fragments(new THREE.Vector3(at.x + Math.sin(a)*ring, 2, at.z + Math.cos(a)*ring), at, 110);
      }
    }
    const ball = new Ball(this.look), f = floor ? new Ball(this.look, true) : null; this.scene.add(ball.mesh); if (f) this.scene.add(f.mesh); this.bursts.push({ at: at.clone(), size, t: 0, long, ball, floor: f, seed: Math.random() * 40 }); for (let i = 0; i < 46; i++) this.sparks.throw(at, new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).normalize(), size * 3.6 * (0.4 + Math.random()), 0.2, size * 0.085, 0.95); this.view.shake = Math.min(1.6, this.view.shake + size / 60); for (const b of this.blocks) if (b.at.distanceTo(at) < size * 1.5 + 8) this.smash(b, at, 50 + 150 * (1 - b.at.distanceTo(at) / (radius + 8))); }
  /** Lets a held power go. */
  private let() { const s = (this.settings.size / 100) * (0.35 + 0.65 * this.charge); this.go = 0.0001; if (this.power === "nova") { const at = this.pos.clone().setY(this.pos.y + 14); this.burst(at, 96 * s, this.pos.y < 30, 1.05); return; } const ball = new Ball(this.look), at = this.palms[0].mesh.position.clone(), dir = this.aim.clone().sub(at).normalize(); this.scene.add(ball.mesh); this.shots.push({ at, dir, size: 17 * s, ball, going: 0 }); this.view.shake += 0.5; }

  /* ---- one frame ---- */
  step(dt: number) {
    this.time += dt; this.frame++; const { keys, vel, pos, view, settings: S } = this, t = this.time, cam = this.cam;
    // where he wants to go, from where you look
    const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0), r = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0), want = new THREE.Vector3(-Math.sin(view.yaw) * f + Math.cos(view.yaw) * r, 0, -Math.cos(view.yaw) * f - Math.sin(view.yaw) * r); if (want.lengthSq()) want.normalize();
    const top = (this.flying ? (this.sprint ? 340 : 175) : this.sprint ? 96 : 69) * (S.speed / 100), grip = this.flying ? 3.2 : this.ground ? 11 : 3; vel.x = damp(vel.x, want.x * top, grip, dt); vel.z = damp(vel.z, want.z * top, grip, dt);
    if (this.flying) vel.y = damp(vel.y, ((keys.has("Space") ? 1 : 0) - (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 1 : 0)) * 120, 5, dt); else vel.y -= 430 * dt;
    pos.addScaledVector(vel, dt); const R = Math.hypot(pos.x, pos.z); if (R > 640) { pos.x *= 640 / R; pos.z *= 640 / R; } if (pos.y > 260) { pos.y = 260; vel.y = Math.min(0, vel.y); }
    for (const b of this.blocks) { if (b.back > 0 || pos.y + 32 < b.at.y - 8 || pos.y > b.at.y + 7) continue; const dx = pos.x - b.at.x, dz = pos.z - b.at.z, ox = 13 - Math.abs(dx), oz = 13 - Math.abs(dz); if (ox > 0 && oz > 0) { if (pos.y > b.at.y + 2 && vel.y <= 0) { pos.y = b.at.y + 8; vel.y = 0; this.ground = true; } else if (ox < oz) { pos.x += Math.sign(dx) * ox; vel.x = 0; } else { pos.z += Math.sign(dz) * oz; vel.z = 0; } } }
    const support = this.court.height(pos.x, pos.z);
    if (support < -32 && pos.y <= 0 && !this.flying) this.toggleFly();
    if (pos.y <= Math.max(-32, support)) { if (!this.ground && vel.y < -120) view.shake += 0.25; pos.y = Math.max(-32, support); vel.y = 0; this.ground = true; if (this.flying && keys.has("ShiftLeft")) this.flying = false; } else if (vel.y < -12 || this.flying) this.ground = false;
    const speed = Math.hypot(vel.x, vel.z);

    // the camera, then what the pointer is on
    view.shake = damp(view.shake, 0, 5, dt); view.fov = damp(view.fov, 48 + clamp(speed / 340, 0, 1) * 15 + (this.sprint && speed > 60 ? 5 : 0) + this.k * 2.5, 6, dt); view.at.x = damp(view.at.x, pos.x + vel.x * 0.05, 9, dt); view.at.z = damp(view.at.z, pos.z + vel.z * 0.05, 9, dt); view.at.y = damp(view.at.y, pos.y + (this.inspect ? 27 : 23), 9, dt);
    const nova = this.power === "nova" && !this.inspect;
    const spread = nova && this.bursts.length ? 1 : nova && this.firing ? this.charge : 0;
    this.pullback = damp(this.pullback, spread, spread > 0 ? 6 : 3, dt);
    const distance = view.dist + 135 * this.pullback, pitch = view.pitch + 0.42 * this.pullback;
    const cp = Math.cos(pitch), off = new THREE.Vector3(Math.sin(view.yaw) * cp, Math.sin(pitch), Math.cos(view.yaw) * cp), side = new THREE.Vector3(Math.cos(view.yaw), 0, -Math.sin(view.yaw)), look = view.at.clone().addScaledVector(side, this.inspect ? 0 : 10); cam.fov = view.fov; const clear = this.meet(look, off, distance + 6); cam.position.copy(look).addScaledVector(off, clear.block ? Math.max(26, clear.dist - 6) : distance); cam.position.y = Math.max(3, cam.position.y); const q = view.shake; cam.position.add(new THREE.Vector3(Math.sin(t * 41) * q, Math.sin(t * 53 + 1) * q, Math.sin(t * 47 + 2) * q)); cam.lookAt(look); cam.rotation.z += Math.sin(t * 37) * q * 0.004; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const ray = new THREE.Vector3(this.mouse.x, this.mouse.y, 0.5).unproject(cam).sub(cam.position).normalize(), near = cam.position.distanceTo(look) * 0.9, see = this.meet(cam.position.clone().addScaledVector(ray, near), ray); this.aim.lerp(see.at, 1 - Math.exp(-22 * dt));

    // how he holds himself
    const holds = this.power === "sphere" || this.power === "nova"; if (this.firing) this.charge = Math.min(1, this.charge + dt / (this.power === "sphere" ? 1.2 : this.power === "nova" ? 1.8 : 0.7)); if (this.go > 0) { this.go += dt / 0.55; if (this.go > 1) this.go = 0; } const busy = this.firing || this.go > 0; this.k = damp(this.k, busy ? 1 : 0, busy ? 17 : 6, dt); const chest = pos.clone().setY(pos.y + 20), to = this.aim.clone().sub(chest), flat = Math.hypot(to.x, to.z), turnTo = this.k > 0.25 && this.power !== "nova" ? Math.atan2(to.x, to.z) : speed > 6 ? Math.atan2(vel.x, vel.z) : this.yaw; let d = ((turnTo - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; const was = this.yaw; this.yaw += d * (1 - Math.exp(-(this.k > 0.25 ? 13 : 9) * dt)); this.lean = damp(this.lean, clamp(((this.yaw - was) / dt) * speed * 0.035, -14, 14), 7, dt);
    const ahead = (vel.x * Math.sin(this.yaw) + vel.z * Math.cos(this.yaw)) / Math.max(1, speed); this.phase += ((speed * (ahead < -0.3 ? -1 : 1)) / (69 + clamp((speed - 69) / 27, 0, 1) * 22)) * dt; let P: Pose;
    if (this.flying) P = fly(t, clamp((speed - 60) / 170, 0, 1) * (ahead > 0.4 ? 1 : 0.25)); else if (!this.ground) P = leap(vel.y); else P = mixPose(stand(t), stride(this.phase, clamp((speed - 72) / 24, 0, 1)), clamp(speed / 46, 0, 1));
    if (this.act) { const c = CLIPS.find((x) => x.name === this.act!.name)!; this.act.t += dt / (this.act.name === "suit_on" ? 0.5 : 0.65); const a = Math.min(1, this.act.t), p = c.pose(a); this.hood = -(p.hood?.r?.[0] ?? 0); P = { ...P, rightArm: p.rightArm!, leftArm: p.leftArm!, head: p.head!, ...(p.mask ? { mask: p.mask } : {}) }; if (this.act.name === "mask_off" && a > 0.55) this.nano.goal = 0; if (a >= 1) this.act = null; }
    const tip = (-Math.atan2(to.y, Math.max(8, flat)) * 180) / Math.PI; P = cast(this.power, P, this.k, clamp(tip, -70, 55), t, holds ? (this.go > 0 ? clamp(this.go * 5, 0, 1) : 0) : 0); this.pose = mixPose(this.pose, skirt({ ...P, root: { p: P.root?.p, r: [P.root?.r?.[0] ?? 0, 0, -this.lean] } }), 1 - Math.exp(-21 * dt)); const u = this.pose.root!, lift = this.power === "nova" ? this.k * 5 * (this.ground ? 1 : 0) : 0;
    const full: Pose = { ...this.pose, root: { p: [pos.x + (u.p?.[0] ?? 0), pos.y + (u.p?.[1] ?? 0) + lift, pos.z + (u.p?.[2] ?? 0)], r: [u.r?.[0] ?? 0, (this.yaw * 180) / Math.PI, u.r?.[2] ?? 0] }, hood: { r: [-this.hood, 0, 0], p: [0, -this.hood / 98, -this.hood / 163] } }, M = solve(full);
    for (const [n, o] of this.bones) { const [parent, piv] = BONES[n]!, base: V3 = parent ? BONES[parent]![1] : [0, 0, 0], m = full[n], g = quat(m?.r); o.position.set((piv[0] - base[0] + (m?.p?.[0] ?? 0)) / 16, (piv[1] - base[1] + (m?.p?.[1] ?? 0)) / 16, (piv[2] - base[2] + (m?.p?.[2] ?? 0)) / 16); o.quaternion.set(g[0], g[1], g[2], g[3]); }

    this.suit(dt);
    // the cape meets only real air: a wandering breeze, and whatever his powers throw back at him
    const w = S.wind * 0.55, blow: V3 = [Math.sin(t * 0.31) * w + Math.sin(t * 1.7) * w * 0.35, Math.sin(t * 0.9) * w * 0.12, Math.cos(t * 0.23) * w + Math.sin(t * 2.3 + 1) * w * 0.3]; if (this.k > 0.02) { const push = this.k * (this.power === "nova" ? 0 : this.power === "sphere" ? (this.go > 0 ? 120 : 24) : 74 + Math.sin(t * 19) * 16); blow[0] -= Math.sin(this.yaw) * push; blow[2] -= Math.cos(this.yaw) * push; if (this.power === "nova") blow[1] += this.k * (this.go > 0 ? 190 : 60); }
    if (this.flying) { const still = 1 - clamp(speed / 120, 0, 1); blow[1] += still * (44 + Math.sin(t * 1.9) * 14 + Math.sin(t * 5.3) * 5); const out = still * (26 + Math.sin(t * 1.3 + 1) * 12); blow[0] -= Math.sin(this.yaw) * out; blow[2] -= Math.cos(this.yaw) * out; } // hanging in the air, his own jets wash up under the cape and fill it
    this.cape.step(dt, M, blow, 0.3); const at = this.sheet.attributes.position as THREE.BufferAttribute, no = this.sheet.attributes.normal as THREE.BufferAttribute, nn = normals(this.cape.x); sheetPoints(this.cape.x, at.array as Float32Array, nn); (no.array as Float32Array).set(nn); for (let i = 0; i < N * 3; i++) no.array[N * 3 + i] = -nn[i]!; at.needsUpdate = no.needsUpdate = true;
    if (this.flying) {
      for (const leg of ["rightLeg", "leftLeg"]) {
        const boot = V(place(M[leg]!, [leg === "rightLeg" ? -2 : 2, 0, 0]));
        this.sparks.throw(boot, new THREE.Vector3(0, -1, 0), 85, 0.16, 2.4, 0.26);
      }
    }
    this.powers(dt, M); this.sparks.step(dt, t);
    // Towers are stored from the footing up. Remove unsupported sections in that same order.
    for (const b of this.blocks) {
      if (b.back > 0) continue;
      if (b.at.y === 8 ? this.court.height(b.at.x, b.at.z) < 0 : b.below && b.below.back > 0)
        {
          b.back = Infinity;
          this.hits++;
          this.falling.push({ mesh: b.mesh, velocity: new THREE.Vector3(rand()*38-19, 0, rand()*38-19), spin: rand()*4-2, age: 0 });
        }
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const b = this.falling[i]!, at = b.mesh.position;
      b.velocity.y -= 430 * dt;
      at.addScaledVector(b.velocity, dt);
      b.mesh.rotation.x += b.spin * dt;
      b.mesh.rotation.z += b.spin * dt * 0.7;
      b.age += dt;
      if (at.y <= this.court.height(at.x, at.z) + 8 || b.age > 2.1) {
        b.mesh.visible = false;
        this.fragments(at, at.clone().setY(at.y - 5), 68);
        this.falling.splice(i, 1);
      }
    }
    for (const b of this.bits) if (b.life > 0) { b.life -= dt; b.v.y -= 430 * dt; b.m.position.addScaledVector(b.v, dt); const y = this.court.height(b.m.position.x,b.m.position.z) + 2; if (b.m.position.y < y) { b.m.position.y = y; b.v.set(b.v.x * 0.6, Math.abs(b.v.y) * 0.3, b.v.z * 0.6); b.w.multiplyScalar(0.6); } b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.scale.setScalar(clamp(b.life * 2.5, 0, 1)); if (b.life <= 0) b.m.visible = false; }
    { const a = view.yaw + 0.75; this.sun.position.set(pos.x + Math.sin(a) * 150, pos.y + 170, pos.z + Math.cos(a) * 150); } // always over your shoulder, so he is lit from where you look
     this.sun.target.position.copy(pos);
    if (this.frame % 6 === 0) { const a = (N - 8) * 3, top0 = 7 * 3, x = this.cape.x; this.onRead({ speed: speed / 16, air: !this.ground, lift: Math.round((Math.atan2(Math.hypot(x[a]! - x[top0]!, x[a + 2]! - x[top0 + 2]!), Math.max(0.01, x[top0 + 1]! - x[a + 1]!)) * 180) / Math.PI), power: Math.round(this.k * 100) / 100, hits: this.hits, frame: this.frame }); }
  }

  /** The suit's edge: it follows the mask (on his face, or in his hand as it comes off), runs out fast and eases in, and
   *  throws motes off its front. */
  private suit(dt: number) {
    const n = this.nano, mask = this.bones.get("mask"); if (!mask || !this.man) return; this.man.updateMatrixWorld(true); mask.getWorldPosition(n.at.value); n.col.value.copy(this.look.a).lerp(this.look.b, 0.2);
    const r = n.r.value, going = Math.abs(n.goal - r) > 0.5; if (!going) return;
    n.r.value = n.goal > r ? Math.min(n.goal, r + 104 * dt) : Math.max(0, Math.min(r, 54) - 190 * dt);
    if (n.r.value > 54 && n.goal > 54) n.r.value = n.goal;
    const R = n.r.value, out = n.goal > r ? 1 : -1; for (const o of this.attire) o.castShadow = R > 20; if (this.cloth) this.cloth.castShadow = R > 30;
    if (R > 0.5 && R < 70) { for (let i = 0, m = Math.ceil(dt * 260); i < m; i++) { const u = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), p = n.at.value.clone().addScaledVector(u, R * (0.85 + Math.random() * 0.2)); if (p.y < this.pos.y + 1 || p.distanceTo(this.pos.clone().setY(this.pos.y + 16)) > 30) continue; this.sparks.throw(p, u.multiplyScalar(out), 22, 0.6, 0.85, 0.32); } this.glow[1]!.position.copy(n.at.value); this.glow[1]!.intensity = Math.max(this.glow[1]!.intensity, 1700 * Math.sin(Math.PI * Math.min(1, R / 70))); }
  }

  private powers(dt: number, M: Record<string, Placed>) {
    const t = this.time, z = this.settings.size / 100, R = V(place(M.rightArm!, PALM.rightArm)), L = V(place(M.leftArm!, PALM.leftArm)), k = this.k, on = this.firing, glow = this.glow; let shine = 0, end: THREE.Vector3 | null = null;
    const hide = () => { this.beam.mesh.visible = false; for (const b of this.pair) b.mesh.visible = false; this.hit.mesh.visible = false; for (const b of this.palms) b.mesh.visible = false; };
    const kind = this.power, beams = kind === "gauntlet" || kind === "twin"; hide();
    if (beams) {
      const p = on ? clamp((k - 0.55) * 3.2, 0, 1) : clamp(k * 1.6 - 0.35, 0, 1), from = kind === "gauntlet" ? R : R.clone().add(L).multiplyScalar(0.5), dir = this.aim.clone().sub(from).normalize(), hit = this.meet(from, dir), breathe = 1 + Math.sin(t * 23) * 0.035 + Math.sin(t * 9.1) * 0.05;
      if (p > 0.01) {
        this.reach = on ? Math.min(hit.dist, this.reach + dt * 1500) : Math.min(hit.dist, this.reach); const tip = from.clone().addScaledVector(dir, this.reach), there = this.reach >= hit.dist - 1; end = tip; shine = p;
        if (kind === "gauntlet") { const start = from.clone().addScaledVector(dir, 2.2); this.beam.set(start, tip, (7 + 6 * this.charge) * z * breathe * (0.35 + 0.65 * p), p, t); this.palms[0].set(start, 8 * z * breathe * p, p, t, 0, 0, 3); }
        else {
          const spread = R.clone().sub(L).normalize().multiplyScalar(11);
          for (const i of [0, 1] as const) {
            const hand = i ? L : R;
            this.pair[i].set(hand, tip.clone().addScaledVector(spread, i ? -1 : 1), (4.4 + 2.4*this.charge)*z*p, p, t + 9*i, 3*i);
            this.palms[i].set(hand, 5*z*p, p, t, 0, 0, 1 + i*7);
          }
        }
        if (there && hit.dist < 1152) {
          const twin = kind === "twin", big = (twin ? 25 : 16) * z;
          this.hit.set(tip, big * breathe * p, p, t * 1.2, 0, 0, 12);
          if (on && !hit.block && tip.y <= 1 && t >= this.nextCut) {
            this.nextCut = t + 0.065;
            const before = this.court.removed;
            this.court.split(tip, dir, twin);
            if (this.court.removed > before) this.fragments(tip, tip.clone().setY(tip.y - 6), 80);
          }
          if (Math.random() < dt * 70) this.sparks.throw(tip, dir.clone().multiplyScalar(-0.5).setY(0.4), 70, 0.9, 1.5 * z, 0.7); if (hit.block) { hit.block.hp -= dt * (kind === "twin" ? 4 : 2.2); hit.block.mesh.scale.setScalar(1 + Math.sin(t * 70) * 0.018); if (hit.block.hp <= 0) this.smash(hit.block, from, 120); } }
        for (let i = 0; i < 2; i++) if (Math.random() < dt * 60) this.sparks.throw(from.clone().addScaledVector(dir, Math.random() * Math.min(this.reach, 180)), dir, 60, 0.75, 1.9 * z, 0.7); if (on) this.view.shake = Math.max(this.view.shake, (kind === "twin" ? 0.34 : 0.17) * p);
      } else this.reach = 0;
    } else if (on) {
      const c = this.charge, mid = kind === "sphere" ? R.clone().add(L).multiplyScalar(0.5).add(new THREE.Vector3(Math.sin(this.yaw) * (6 + c * 6), 2, Math.cos(this.yaw) * (6 + c * 6))) : this.pos.clone().setY(this.pos.y + 17), size = (kind === "sphere" ? 6 + 22 * c : 5 + 12 * c) * z * (1 + Math.sin(t * 17) * 0.03 * (1 + c)); shine = 0.25 + c * 0.6; end = mid;
      if (kind === "sphere") this.palms[0].set(mid, size, clamp(c * 5, 0, 1) * k, t, 0, 1, 2); else { this.palms[0].set(R, size * 0.62, k, t, 0, 1, 2); this.palms[1].set(L, size * 0.62, k, t, 0, 1, 9); this.hit.set(this.pos.clone().setY(this.pos.y + 18), (26 + c * 22) * z, k * 0.9 * c, t, 1, 1, 4); }
      if (Math.random() < dt * 60) { const a = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize(), o = mid.clone().addScaledVector(a, size * 2.6 + 12); this.sparks.throw(o, a.negate(), size * 3.4 + 40, 0.1, 1.2 * z, 0.5); } this.view.shake = Math.max(this.view.shake, c * 0.22);
    }
    for (const s of [...this.shots]) { const far = 512 * dt, m = this.meet(s.at, s.dir, 900); s.going += far; if (m.dist <= far + s.size * 0.3 || s.going > 900) { this.burst(m.dist <= far + s.size * 0.3 ? m.at : s.at, s.size * 2.82, s.at.y < 60, 0.85); s.ball.dispose(); this.scene.remove(s.ball.mesh); this.shots.splice(this.shots.indexOf(s), 1); continue; } s.at.addScaledVector(s.dir, far); s.ball.set(s.at, s.size * 1.35, 1, t, 0, 0, 6); if (Math.random() < dt * 80) this.sparks.throw(s.at, s.dir.clone().negate(), 40, 0.8, s.size * 0.09, 0.7); shine = 1; end = s.at; }
    for (const b of [...this.bursts]) { b.t += dt / b.long; if (b.t >= 1) { b.ball.dispose(); this.scene.remove(b.ball.mesh); if (b.floor) { b.floor.dispose(); this.scene.remove(b.floor.mesh); } this.bursts.splice(this.bursts.indexOf(b), 1); continue; } const out = 1 - (1 - b.t) ** 3, p = b.t < 0.1 ? b.t * 10 : 1 - Math.max(0, (b.t - 0.45) / 0.55) ** 1.6; b.ball.set(b.at, b.size * (0.25 + 1.05 * out), p, t, clamp(0.25 + out * 0.75, 0, 0.94), 0, b.seed); b.floor?.set(b.at.clone().setY(0.6), b.size * (0.3 + 1.75 * out), p * 0.95, t, clamp(0.3 + out * 0.7, 0, 0.95), 0, b.seed + 5); shine = Math.max(shine, p * 1.6); end = b.at; }
    // circles of runes round the hands that cast, and lightning off them while he holds
    { const way = this.aim.clone().sub(R.clone().add(L).multiplyScalar(0.5)).normalize(), power = on || this.go > 0 ? k : 0; this.runes[0].set(R, way, 7.5 * z, power, t, dt); this.runes[1].set(L, way, 7.5 * z, kind === "gauntlet" ? 0 : power, t + 3, dt);
      if (on && k > 0.5) for (const h of kind === "gauntlet" ? [R] : [R, L]) if (Math.random() < dt * (kind === "nova" || kind === "sphere" ? 5 + this.charge * 14 : 6)) { const a = Math.random() * Math.PI * 2, to = kind === "nova" && this.ground ? new THREE.Vector3(h.x + Math.sin(a) * 26, this.pos.y, h.z + Math.cos(a) * 26) : h.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(30)); this.bolts.strike(h, to, 0.8 * z, 0.15); }
      if (end && beams && on && Math.random() < dt * 8) this.bolts.strike(end, end.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(70)), 1.1 * z, 0.16); this.bolts.step(dt, t, this.cam); }
    glow[0]!.position.copy(kind === "nova" ? this.pos.clone().setY(this.pos.y + 30) : R).y += 5; glow[0]!.intensity = damp(glow[0]!.intensity, Math.min(1, shine) * (beams || on ? 2600 : 0) * z, 18, dt); if (end) glow[1]!.position.copy(end).y += 6; glow[1]!.intensity = damp(glow[1]!.intensity, shine * 5200 * z * (1 + Math.sin(t * 31) * 0.1), 16, dt);
  }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.size.disconnect(); for (const s of [...this.shots, ...this.bursts]) s.ball.dispose(); for (const b of this.bursts) b.floor?.dispose(); this.man?.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const t of this.things) t.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
