"use client";
/**
 * 💎 LIGHTLAB (J, 13 Dec 2026: "test proper shading techniques and provide me a workshop in the simulator sandbox … I want
 * lumen or whatever is the frontier technologies of light tracing"): the light of a sandbox world, traced.
 *
 * Each frame while the workshop is on:
 * 1. a first pass writes where every dot is (patch.ts);
 * 2. rays from each dot through the block world (glsl.ts, voxels.ts): light from all round with its bounces, lamps and
 *    lava (one of many picked by what it would give), reflections, the sun;
 * 3. each joined to the frames before it and smoothed along surfaces;
 * 4. the sandbox's own materials read the result while the picture is drawn, so nothing is swapped.
 * It steps down by itself when frames run slow (store.ts Governor), and every pass is timed on the card.
 *
 * Off, it still does one thing: what you hold and any metal is lit by the world round it (`dressHand`, `dressMetal`).
 * The gun in the hand had a studio of its own (three fixed lights and a white room), so it never changed with the sun.
 */
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import type { ModelStage } from "../viewer";
import { SKYSET, daylight } from "../engine/daylight";
import { useDay } from "../engine/day";
import { Voxels } from "./voxels";
import { LAB, LAB_LAYER, patchMaterial, takes } from "./patch";
import { COPY, DIFFUSE, GATHER, LAMPS, PROBE, PROBE_VERT, SHAFTS, SHAFTS_ON, SMOOTH, SPECULAR, SUNRAY, VERT } from "./glsl";
import { Governor, useLab, type Cost, type LabState, type Tech, type Tier } from "./store";
import { tileArray } from "./tiles";
import { freeGallery, galleryFor, galleryOf, useShow } from "./gallery";
import { SplitLine } from "./split";
import { room } from "../held/hands";

const SUN_GAIN = 2.6, SKY_GAIN = 0.95;
type Shared = Record<string, THREE.IUniform>;
const target = (type: THREE.TextureDataType = THREE.HalfFloatType, smooth = false) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false, minFilter: smooth ? THREE.LinearFilter : THREE.NearestFilter, magFilter: smooth ? THREE.LinearFilter : THREE.NearestFilter, generateMipmaps: false });

/** How long each pass takes on the card itself (the timer the browser gives; nothing where it has none). */
class Clock {
  ms: Record<string, number> = {}; readonly ok: boolean; private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private wait: { q: WebGLQuery; name: string }[] = []; private open = false;
  constructor(private gl: WebGL2RenderingContext) { this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2") as typeof this.ext; this.ok = !!this.ext; }
  time(name: string, f: () => void) {
    if (!this.ext || this.open || this.wait.length > 60) { f(); return; }
    const q = this.gl.createQuery()!; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = true;
    try { f(); } finally { this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.open = false; this.wait.push({ q, name }); }
  }
  read() {
    if (!this.ext) return; const bad = this.gl.getParameter(this.ext.GPU_DISJOINT_EXT) as boolean;
    while (this.wait.length && (this.gl.getQueryParameter(this.wait[0]!.q, this.gl.QUERY_RESULT_AVAILABLE) as boolean)) {
      const { q, name } = this.wait.shift()!; const v = (this.gl.getQueryParameter(q, this.gl.QUERY_RESULT) as number) / 1e6; this.gl.deleteQuery(q);
      if (!bad && v < 1000) this.ms[name] = this.ms[name] === undefined ? v : this.ms[name]! * 0.92 + v * 0.08;
    }
  }
  drop(name: string) { delete this.ms[name]; }
  free() { for (const w of this.wait) this.gl.deleteQuery(w.q); this.wait = []; }
}

/** One kind of traced light: this frame's dots, what has been gathered, and the smoothed picture of it. */
class Traced {
  raw = target(); keep = [target(), target()]; soft = [target(), target()]; out: THREE.Texture = this.soft[0]!.texture; fresh = true;
  size(w: number, h: number) { for (const t of [this.raw, ...this.keep, ...this.soft]) t.setSize(w, h); this.fresh = true; }
  free() { for (const t of [this.raw, ...this.keep, ...this.soft]) t.dispose(); }
}

export class LightLab {
  readonly voxels = new Voxels();
  readonly governor = new Governor();
  private r: THREE.WebGLRenderer; private quad = new FullScreenQuad(); private clock: Clock;
  private g = [target(THREE.FloatType), target(THREE.FloatType)]; private last = target(THREE.HalfFloatType, true);
  private round = new Traced(); private mirror = new Traced(); private sun = new Traced(); private lampT = new Traced(); private air = target(THREE.HalfFloatType, true);
  private lamps = new THREE.DataTexture(new Float32Array(64 * 2 * 4), 64, 2, THREE.RGBAFormat, THREE.FloatType); private lampN = 0;
  private w = 0; private h = 0; private sw = 0; private sh = 0; private frame = 0; private tierWas: Tier | null = null; private lastT = 0; private ms = 0; private hurry = 0;
  private prevView = new THREE.Matrix4(); private prevTan = new THREE.Vector2(1, 1);
  private u: Shared; private mats: Record<string, THREE.ShaderMaterial>;
  /* what is round the eye, for the hand and for metal */
  private pm: THREE.PMREMGenerator | null = null; private probeScene = new THREE.Scene(); private probeRT: THREE.WebGLRenderTarget | null = null; private probeAt = new THREE.Vector3(1e9, 0, 0); private probeT = 0; private probeKey = "";
  /* metal is held weakly, so a gun put away for good can go; `metalIn` says what is in the set */
  private metal = new Set<WeakRef<THREE.MeshStandardMaterial>>(); private metalIn = new WeakSet<THREE.Material>(); private seen = new WeakMap<THREE.Material, boolean>(); private scanT = 0; private patched = false;
  private keyLight = new THREE.DirectionalLight(0xffffff, 0); private keySun = 1;
  /* `dressHand` runs every frame: what it works with is made once. `handKey`: what the hand's shadow was last drawn from */
  private hq = new THREE.Quaternion(); private hqBack = new THREE.Quaternion(); private hDir = new THREE.Vector3(); private hEye = new THREE.Vector3(); private hL = new THREE.Vector4(); private hR = new THREE.Vector4();
  private outLights: THREE.Light[] = []; private outLevels: number[] = []; private handKey: number | null = null; private handMap: THREE.WebGLShadowMap | null = null; private handSum = 0;
  /** the workshop's light is on the picture now */ active = false; private line = new SplitLine(() => this.st.renderer.domElement.parentElement); private skyWas = "";

  constructor(readonly st: ModelStage) {
    this.r = st.renderer; this.clock = new Clock(this.r.getContext() as WebGL2RenderingContext);
    const v = (value: unknown) => ({ value });
    this.u = { G: v(null), prevG: v(null), prevCol: v(null), cam: v(new THREE.Matrix4()), tanHalf: v(new THREE.Vector2()), prevView: v(this.prevView), prevTan: v(this.prevTan), frame: v(0), gRes: v(new THREE.Vector2()),
      vox: v(this.voxels.vox), brick: v(this.voxels.brick), pal: v(this.voxels.pal), voxMin: v(this.voxels.min), voxDim: v(this.voxels.dim), tiles: v(tileArray()),
      skyTop: v(new THREE.Color()), skyLow: v(new THREE.Color()), sunDir: v(new THREE.Vector3(0, 1, 0)), sunCol: v(new THREE.Color()), sunRad: v(new THREE.Color()), skyGain: v(SKY_GAIN), lampsOn: v(1), lamps: v(this.lamps), lampN: v(0), eye: v(new THREE.Vector3()) };
    const m = (fragmentShader: string, own: Shared = {}, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader, uniforms: { ...this.u, ...own }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...more });
    const pass = () => ({ cur: v(null), res: v(new THREE.Vector2()) });
    this.mats = {
      diffuse: m(DIFFUSE, { rays: v(2), reach: v(56), nearOn: v(1) }), lamps: m(LAMPS), specular: m(SPECULAR, { reach: v(96) }), sun: m(SUNRAY, { reach: v(96), sunSize: v(0.012) }),
      gather: m(GATHER, { ...pass(), hist: v(null), longest: v(40), mirror: v(0) }), smooth: m(SMOOTH, { ...pass(), wide: v(1), mirror: v(0), calm: v(0.25) }),
      shafts: m(SHAFTS, { thick: v(0.0026) }), shaftsOn: m(SHAFTS_ON, { ...pass(), from: v(0), to: v(1e9) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true }),
      copy: m(COPY, { cur: v(null) }),
    };
    const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: PROBE_VERT, fragmentShader: PROBE, uniforms: this.u, side: THREE.BackSide, depthWrite: false, toneMapped: false }));
    this.probeScene.add(ball);
    this.keyLight.castShadow = true; this.keyLight.shadow.mapSize.set(1024, 1024); this.keyLight.shadow.bias = -0.002; this.keyLight.shadow.normalBias = 0.004; this.keyLight.shadow.radius = 2;
    const c = this.keyLight.shadow.camera; c.left = c.bottom = -1.6; c.right = c.top = 1.6; c.near = 0.1; c.far = 12; c.updateProjectionMatrix();
  }

  /** The sky, the sun and the lamps as they are now. */
  private weather() {
    const d = daylight(useDay.getState().hour), u = this.u, dim = (this.st.scene.userData as { dimNow?: number }).dimNow ?? 1, I = 1.5 * d.power * dim;
    (u.skyTop!.value as THREE.Color).setRGB(...d.top); (u.skyLow!.value as THREE.Color).setRGB(...d.horizon); u.skyGain!.value = SKY_GAIN * dim;
    (u.sunDir!.value as THREE.Vector3).set(...d.dir); (u.sunCol!.value as THREE.Color).setRGB(...d.colour).multiplyScalar(d.moon ? 0.1 : d.power); (u.sunRad!.value as THREE.Color).setRGB(...d.colour).multiplyScalar((I * SUN_GAIN) / Math.PI);
    const top = new THREE.Color().setRGB(...d.top), low = new THREE.Color().setRGB(...d.horizon), up = top.clone().lerp(low, 0.45).multiplyScalar(SKY_GAIN * dim);
    LAB.labUp.value.set(up.r, up.g, up.b); LAB.labDown.value.set(up.r * 0.35, up.g * 0.33, up.b * 0.28); LAB.labSunGain.value = SUN_GAIN;
    return d;
  }
  private lampList(focus: THREE.Vector3) {
    const l = this.voxels.lamps(focus), d = this.lamps.image.data as Float32Array;
    l.forEach((x, i) => { d.set([x.at.x, x.at.y, x.at.z, 0.5], i * 4); d.set([...x.glow, 1], (64 + i) * 4); });
    this.lampN = l.length; this.u.lampN!.value = l.length; this.lamps.needsUpdate = true;
  }
  /** Something about the light changed (a lamp moved, a block set): the old dots count for less for a moment. */
  stir(frames = 14) { this.hurry = Math.max(this.hurry, frames); this.lampKey = ""; this.probeKey = ""; this.st.isDirtyNow(); }
  private lampKey = "";

  /** Before the sandbox draws a frame: the block world follows, new materials learn to take the light. True: it goes on drawing. */
  before(): boolean {
    const st = this.st, s = useLab.getState(), world = !!st.world && st.shadersNow() && !!st.light;
    this.active = s.on && world; this.line.frame(this.active);
    if (world) front = this;
    SKYSET.turn = this.active ? s.turn : 0; SKYSET.sky = this.active ? s.sky : 1;
    const sky = `${SKYSET.turn}|${SKYSET.sky}|${useDay.getState().hour.toFixed(2)}`; if (sky !== this.skyWas) { this.skyWas = sky; this.stir(10); this.lampKey = "-"; }
    if (this.active || useShow.getState().block) { if (galleryFor(st).frame(performance.now())) st.isDirtyNow(); } else galleryOf(st)?.clear();
    if (!world) { LAB.labL.value.set(0, 0, 0, 0); LAB.labR.value.set(0, 0, 0, 0); return false; }
    const now = performance.now(), focus = st.flyer?.on ? st.camera.position : st.controls.target, need = this.active || !!st.flyer?.on || this.metal.size > 0;
    if (need && this.voxels.follow(st.oneWorld(), focus)) this.stir();
    if (now - this.scanT > 500) { this.scanT = now; this.scan(); }
    this.weather();
    if (need && this.voxels.built) this.probe(focus, now);
    if (!this.active) { LAB.labL.value.set(0, 0, 0, 0); LAB.labR.value.set(0, 0, 0, 0); this.lastT = 0; this.ms = 0; return false; }
    const d = this.lastT ? now - this.lastT : 0; this.lastT = now; if (d > 0 && d < 400) this.ms = this.ms ? this.ms * 0.92 + d * 0.08 : d;
    if (s.want === "auto") this.governor.step(d, this.clock.ok ? this.gpu() : -1, now); else this.governor.tier = s.want;
    const key = `${this.voxels.built}|${Math.round(focus.x / 8)}|${Math.round(focus.z / 8)}`; if (key !== this.lampKey) { this.lampKey = key; this.lampList(focus); }
    return true;
  }
  private gpu() { return Object.values(this.clock.ms).reduce((a, b) => a + b, 0); }

  /** New things in the scene: their materials take the light, and metal is found. */
  private scan() {
    const on = this.active || this.patched;
    this.st.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.Light).isLight) { o.layers.enable(LAB_LAYER); return; }
      if (!m.isMesh || !m.material) return;
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        const t = takes(x, m.name);
        if (t && on) { patchMaterial(x); m.layers.enable(LAB_LAYER); }
        if (t && isMetal(x, this.seen) && !this.metalIn.has(x)) { this.metalIn.add(x); this.metal.add(new WeakRef(x as THREE.MeshStandardMaterial)); this.wearProbe(x as THREE.MeshStandardMaterial); }
      }
    });
    this.patched = on;
  }
  private wearProbe(m: THREE.MeshStandardMaterial) { if (!this.probeRT) return; const first = !m.envMap; m.envMap = this.probeRT.texture; m.envMapIntensity = 1; if (first) m.needsUpdate = true; this.st.isDirtyNow(); }

  /** How many of the metals found are still in use somewhere. */
  private metalCount() { let n = 0; for (const ref of this.metal) if (ref.deref()) n++; return n; }

  /** What is round the eye, drawn again when it moved a block, the sun moved or a lamp did (at most three times a second). */
  private probe(p: THREE.Vector3, now: number) {
    const key = `${this.voxels.built}|${useDay.getState().hour.toFixed(1)}`;
    if (now - this.probeT < 330 || (key === this.probeKey && p.distanceTo(this.probeAt) < 1)) return;
    this.probeT = now; this.probeKey = key; this.probeAt.copy(p); (this.u.eye!.value as THREE.Vector3).copy(p); if (!this.st.flyer?.on) (this.u.eye!.value as THREE.Vector3).y += 1.2;
    this.pm ??= new THREE.PMREMGenerator(this.r);
    const lamps = this.u.lampsOn!.value; this.u.lampsOn!.value = 0; const old = this.probeRT, tone = this.r.toneMapping;
    this.probeRT = this.pm.fromScene(this.probeScene, 0, 0.1, 100, { size: 64 }); this.r.toneMapping = tone; this.u.lampsOn!.value = lamps;
    for (const ref of this.metal) { const m = ref.deref(); if (m) this.wearProbe(m); else this.metal.delete(ref); }
    old?.dispose();
  }

  /** One thing in the hand: it takes and throws shadow, and how it stands goes into `handSum`. */
  private handPart = (o: THREE.Object3D) => {
    const m = o as THREE.SkinnedMesh & THREE.InstancedMesh;
    if (m.isMesh) {
      if (!(m.material as unknown as THREE.Material)?.transparent) { if (!m.castShadow) m.castShadow = true; if (!m.receiveShadow) m.receiveShadow = true; }
      if (!m.castShadow) return;
      this.sum(m.id); this.sum(m.geometry.id); this.sum((m.geometry.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0); this.sum(m.instanceMatrix?.version ?? 0);
      const morph = m.morphTargetInfluences; if (morph) for (let i = 0; i < morph.length; i++) this.sum(morph[i]! * 1000);
    } else if (!(o as THREE.Bone).isBone) return;
    const e = o.matrixWorld.elements; for (let i = 0; i < 16; i++) this.sum(e[i]! * 1000);
  };
  private sum(n: number) { const h = Math.imul(this.handSum ^ Math.round(n), 0x9e3779b1); this.handSum = h ^ (h >>> 15); }

  /**
   * What you hold, lit by the world: its own studio lights go out while it is drawn, the sun (and the shadow of what
   * stands before it) and the world round you take their place. Its scene turns with your eye for the moment, so both
   * have their true directions.
   */
  dressHand(scene: THREE.Scene, camera: THREE.Camera, draw: () => void) {
    if (!this.st.world || !this.probeRT || !this.st.shadersNow()) { draw(); return; }
    const d = daylight(useDay.getState().hour), q = camera.getWorldQuaternion(this.hq), out = this.outLights, levels = this.outLevels, env = scene.environment, level = scene.environmentIntensity;
    for (const o of scene.children) { const l = o as THREE.Light; if (l.isLight && l !== this.keyLight && ((l as THREE.DirectionalLight).isDirectionalLight || (l as THREE.HemisphereLight).isHemisphereLight)) { out.push(l); levels.push(l.intensity); l.intensity = 0; } }
    const dir = this.hDir.set(d.dir[0], d.dir[1], d.dir[2]), clear = this.voxels.built ? this.voxels.clear(camera.getWorldPosition(this.hEye), dir) : 1; this.keySun += (clear - this.keySun) * 0.2;
    if (this.keyLight.parent !== scene) { scene.add(this.keyLight, this.keyLight.target); this.handKey = null; }
    this.keyLight.target.position.set(0, -0.3, -0.8); this.keyLight.position.copy(dir).applyQuaternion(this.hqBack.copy(q).invert()).multiplyScalar(6).add(this.keyLight.target.position);
    this.keyLight.color.setRGB(d.colour[0], d.colour[1], d.colour[2]); this.keyLight.intensity = 1.5 * (this.active ? SUN_GAIN : 1.7) * d.power * this.keySun;
    scene.environment = this.probeRT.texture; /* a touch more of what is round it at night: what he holds must still read */ scene.environmentIntensity = d.moon ? 2.2 : 1.1; scene.quaternion.copy(q); scene.updateMatrixWorld(true);
    /* its shadow is drawn again only when the sun, the eye or something in the hand moved (a reload or a sway with the
       eye still counts), to a thousandth: a third of a dot of the shadow picture */
    this.handSum = 0; this.sum(dir.x * 1000); this.sum(dir.y * 1000); this.sum(dir.z * 1000); this.sum(this.keySun * 100); this.sum(q.x * 1000); this.sum(q.y * 1000); this.sum(q.z * 1000); this.sum(q.w * 1000);
    scene.traverseVisible(this.handPart);
    const key = this.handSum, shadows = this.r.shadowMap, L = this.hL.copy(LAB.labL.value), R = this.hR.copy(LAB.labR.value); LAB.labL.value.set(0, 0, 0, 0); LAB.labR.value.set(0, 0, 0, 0);
    /* a graphics card that came back has a new shadowMap, and its pictures are empty */
    const again = key !== this.handKey || shadows !== this.handMap || !this.keyLight.shadow.map;
    if (again) { shadows.needsUpdate = true; this.handKey = null; }
    try { draw(); if (again && !shadows.needsUpdate) { this.handKey = key; this.handMap = shadows; } } finally {
      for (let i = 0; i < out.length; i++) out[i]!.intensity = levels[i]!;
      out.length = levels.length = 0;
      scene.environment = env; scene.environmentIntensity = level; scene.quaternion.identity(); scene.updateMatrixWorld(true); this.keyLight.intensity = 0; LAB.labL.value.copy(L); LAB.labR.value.copy(R);
    }
  }
  /** Is the hand's light the world's now? */
  get handReady() { return !!this.probeRT && !!this.st.world && this.st.shadersNow(); }

  private size(w: number, h: number, tier: Tier) {
    if (w === this.w && h === this.h && tier === this.tierWas) return;
    this.w = w; this.h = h; this.tierWas = tier;
    const k = tier === "best" ? Math.min(1, Math.sqrt(3.8e6 / (w * h))) : 0.5; this.sw = Math.max(1, Math.round(w * k)); this.sh = Math.max(1, Math.round(h * k));
    for (const t of this.g) t.setSize(w, h);
    this.last.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); this.air.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    for (const t of [this.round, this.mirror, this.sun, this.lampT]) t.size(this.sw, this.sh);
    (this.u.gRes!.value as THREE.Vector2).set(w, h); LAB.labRes.value.set(w, h); LAB.labSmall.value.set(this.sw, this.sh); this.frame = 0;
    for (const n of Object.keys(this.clock.ms)) this.clock.drop(n);
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { const a = this.r.autoClear; this.r.autoClear = false; this.quad.material = m; this.r.setRenderTarget(to); this.quad.render(this.r); this.r.autoClear = a; }
  /** Gathers a traced picture over the frames and smooths it. */
  private settle(t: Traced, o: { longest: number; mirror?: boolean; steps: number[]; calm: number }) {
    const g = this.mats.gather!.uniforms, s = this.mats.smooth!.uniforms, a = this.frame & 1, hist = t.keep[1 - a]!, keep = t.keep[a]!;
    g.cur!.value = t.raw.texture; g.hist!.value = hist.texture; (g.res!.value as THREE.Vector2).set(this.sw, this.sh); g.longest!.value = t.fresh ? 0 : this.hurry > 0 ? Math.min(6, o.longest) : o.longest; g.mirror!.value = o.mirror ? 1 : 0;
    this.run(this.mats.gather!, keep); t.fresh = false;
    (s.res!.value as THREE.Vector2).set(this.sw, this.sh); s.mirror!.value = o.mirror ? 1 : 0; s.calm!.value = o.calm;
    let from = keep.texture;
    o.steps.forEach((w, i) => { const to = t.soft[i & 1]!; s.cur!.value = from; s.wide!.value = w; this.run(this.mats.smooth!, to); from = to.texture; });
    t.out = from;
  }

  /** Everything traced for this frame, before the picture is drawn (`w` × `h`: the picture's dots). */
  trace(scene: THREE.Scene, camera: THREE.PerspectiveCamera, w: number, h: number) {
    if (!this.active) return;
    const s = useLab.getState(), tier = this.governor.tier, best = tier === "best", light = tier === "light", u = this.u, r = this.r;
    this.clock.read(); this.size(w, h, tier); this.frame++;
    const a = this.frame & 1, G = this.g[a]!, P = this.g[1 - a]!;
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.zoom; (u.tanHalf!.value as THREE.Vector2).set(tan * camera.aspect, tan); camera.updateMatrixWorld(); (u.cam!.value as THREE.Matrix4).copy(camera.matrixWorld);
    if (this.frame === 1) { this.prevView.copy(camera.matrixWorldInverse); this.prevTan.set(tan * camera.aspect, tan); for (const t of [this.round, this.mirror, this.sun, this.lampT]) t.fresh = true; }
    u.frame!.value = this.frame % 4096; u.G!.value = G.texture; u.prevG!.value = P.texture; u.prevCol!.value = this.last.texture; u.lampsOn!.value = s.tech.lamps ? 1 : 0;
    /* 1: where every dot is */
    const mask = camera.layers.mask, shadows = r.shadowMap.needsUpdate, bg = scene.background, fog = scene.fog, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
    camera.layers.set(LAB_LAYER); r.shadowMap.needsUpdate = false; scene.background = null; LAB.labPass.value = 1; LAB.labG.value = null; LAB.labGi.value = LAB.labSp.value = LAB.labSun.value = LAB.labLa.value = null; LAB.labBump.value.set(1, s.tech.bumps ? 1 : 0);
    G.depthBuffer = true; r.setRenderTarget(G); r.setClearColor(0x000000, 0); r.clear(true, true, false);
    this.clock.time("where", () => r.render(scene, camera));
    camera.layers.mask = mask; r.shadowMap.needsUpdate = shadows; scene.background = bg; scene.fog = fog; LAB.labPass.value = 0; r.setClearColor(cc, ca);
    /* 2, 3: the rays, gathered and smoothed */
    const did = (t: Tech) => s.tech[t];
    if (did("round")) {
      const d = this.mats.diffuse!.uniforms; d.rays!.value = best ? 2 : 1; d.reach!.value = light ? 22 : 56; d.nearOn!.value = light ? 0 : 1;
      this.clock.time("round", () => { this.run(this.mats.diffuse!, this.round.raw); this.settle(this.round, { longest: best ? 40 : 56, steps: light ? [1, 2, 4] : [1, 2, 4, 8], calm: 0.18 }); });
    } else { this.clock.drop("round"); this.round.fresh = true; }
    const lamps = did("lamps") && this.lampN > 0;
    if (lamps) this.clock.time("lamps", () => { this.run(this.mats.lamps!, this.lampT.raw); this.settle(this.lampT, { longest: 30, steps: light ? [1, 2] : [1, 2, 4], calm: 0.16 }); }); else { this.clock.drop("lamps"); this.lampT.fresh = true; }
    const mirror = did("mirror") && !light, sun = did("sun") && !light, air = did("air") && !light;
    if (mirror) this.clock.time("mirror", () => { this.run(this.mats.specular!, this.mirror.raw); this.settle(this.mirror, { longest: 28, mirror: true, steps: [1, 2], calm: 0.35 }); }); else { this.clock.drop("mirror"); this.mirror.fresh = true; }
    if (sun) this.clock.time("sun", () => { this.run(this.mats.sun!, this.sun.raw); this.settle(this.sun, { longest: 24, steps: [1, 2], calm: 0.5 }); }); else { this.clock.drop("sun"); this.sun.fresh = true; }
    if (air) this.clock.time("air", () => this.run(this.mats.shafts!, this.air)); else this.clock.drop("air");
    /* 4: what the materials read */
    LAB.labG.value = G.texture; LAB.labGi.value = this.round.out; LAB.labSp.value = this.mirror.out; LAB.labSun.value = this.sun.out; LAB.labLa.value = this.lampT.out;
    const lit = [did("round") ? 1 : 0, mirror ? 1 : 0, sun ? 1 : 0, 1] as const, left = [...lit] as number[], lamp: [number, number] = [lamps ? 1 : 0, lamps ? 1 : 0], bump: [number, number] = [did("bumps") ? 1 : 0, did("bumps") ? 1 : 0];
    if (s.split) { if (s.against === "all") { left.fill(0); bump[0] = 0; lamp[0] = 0; } else if (s.against === "lamps") lamp[0] = 0; else if (s.against === "bumps") bump[0] = 0; else if (s.against === "round") left[0] = 0; else if (s.against === "mirror") left[1] = 0; else if (s.against === "sun") left[2] = 0; }
    LAB.labSplit.value = s.split ? w * s.at : -1; LAB.labL.value.fromArray(left); LAB.labR.value.fromArray([...lit]); LAB.labBump.value.set(...bump); LAB.labLamp.value.set(...lamp);
    if (this.hurry > 0) this.hurry--;
  }
  /** After the world is drawn, before what is in the hand: beams in the air, and a copy for the next frame's bounces. */
  after(to: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera) {
    if (!this.active) return;
    const s = useLab.getState(), c = this.mats.copy!.uniforms, m = this.mats.shaftsOn!.uniforms;
    c.cur!.value = to.texture; this.run(this.mats.copy!, this.last);
    if (s.tech.air && this.governor.tier !== "light") {
      m.cur!.value = this.air.texture; (m.res!.value as THREE.Vector2).set(this.air.width, this.air.height); m.from!.value = s.split && (s.against === "all" || s.against === "air") ? this.w * s.at : 0; m.to!.value = 1e9;
      this.run(this.mats.shaftsOn!, to);
    }
    this.prevView.copy(camera.matrixWorldInverse); this.prevTan.copy(this.u.tanHalf!.value as THREE.Vector2);
    LAB.labG.value = LAB.labGi.value = LAB.labSp.value = LAB.labSun.value = LAB.labLa.value = null;
  }
  timed(name: string, f: () => void) { if (this.active) this.clock.time(name, f); else f(); }

  cost(): Cost { const parts: Record<string, number> = {}; for (const [k, v] of Object.entries(this.clock.ms)) parts[k] = Math.round(v * 100) / 100; return { frame: Math.round(this.ms * 10) / 10, fps: this.ms ? Math.round(1000 / this.ms) : 0, gpu: Math.round(this.gpu() * 10) / 10, parts, tier: this.governor.tier, w: this.w, h: this.h, timed: this.clock.ok }; }
  state() { return { on: useLab.getState().on, active: this.active, built: this.voxels.built, lamps: this.lampN, probe: !!this.probeRT, metal: this.metalCount(), traced: [this.sw, this.sh], cost: this.cost(), keySun: this.keySun }; }

  dispose() {
    this.metal.clear(); this.metalIn = new WeakSet(); this.line.free(); this.clock.free(); this.voxels.dispose(); for (const t of [...this.g, this.last, this.air]) t.dispose(); for (const t of [this.round, this.mirror, this.sun, this.lampT]) t.free();
    for (const m of Object.values(this.mats)) m.dispose(); this.lamps.dispose(); this.quad.dispose(); this.pm?.dispose(); this.probeRT?.dispose(); this.keyLight.shadow.map?.dispose(); this.keyLight.removeFromParent();
    const b = this.probeScene.children[0] as THREE.Mesh; b.geometry.dispose(); (b.material as THREE.Material).dispose(); LAB.labL.value.set(0, 0, 0, 0); LAB.labR.value.set(0, 0, 0, 0);
  }
}

/** Is this mostly metal: its number, and the average of its metal picture (read once, small). */
function isMetal(m: THREE.Material, seen: WeakMap<THREE.Material, boolean>): boolean {
  const was = seen.get(m); if (was !== undefined) return was;
  const s = m as THREE.MeshStandardMaterial; let k = s.isMeshStandardMaterial ? s.metalness : 0;
  const im = s.metalnessMap?.image as CanvasImageSource | undefined;
  if (k > 0.2 && s.metalnessMap) {
    if (!im) return false; /* its picture is not in yet: asked again */
    try { const c = document.createElement("canvas"); c.width = c.height = 16; const x = c.getContext("2d")!; x.drawImage(im, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let t = 0; for (let i = 2; i < d.length; i += 4) t += d[i]!; k *= t / 256 / 255; } catch { k = 0; }
  }
  seen.set(m, k > 0.2); return k > 0.2;
}

const aloneAt = new WeakMap<ModelStage, number>(), aloneSeen = new WeakMap<THREE.Material, boolean>();
/** A metal model opened by itself, no world round it: it mirrored a dim grey nothing (the 1911 drew nearly black). It mirrors a plain lit room. */
export function dressAlone(st: ModelStage) {
  const now = performance.now(); if (!st.root || now - (aloneAt.get(st) ?? -1e9) < 500) return; aloneAt.set(st, now);
  const bare: THREE.MeshStandardMaterial[] = [];
  st.root.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) if (!(x as THREE.MeshStandardMaterial).envMap && isMetal(x, aloneSeen)) bare.push(x as THREE.MeshStandardMaterial); });
  if (bare.length) void room(st.renderer).then((t) => { if (st.disposed || st.world) return; for (const m of bare) { m.envMap = t; m.envMapIntensity = 0.9; m.needsUpdate = true; } st.isDirtyNow(); }).catch(() => {});
}
/** The workshop of the world that was drawn last (its panel speaks to this one). */
let front: LightLab | null = null;
export const frontLab = () => front;
const labs = new WeakMap<ModelStage, LightLab>();
export function labOf(st: ModelStage): LightLab | null { return labs.get(st) ?? null; }
export function labFor(st: ModelStage): LightLab { let l = labs.get(st); if (!l) { l = new LightLab(st); labs.set(st, l); } return l; }
export function freeLab(st: ModelStage) { freeGallery(st); const l = labs.get(st); if (l && front === l) front = null; l?.dispose(); labs.delete(st); }
export type { LabState };
