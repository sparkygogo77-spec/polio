/**
 * 🎭 SKINFIT: the three views of one option, drawn side by side by one renderer: the thing alone, in your hands in first
 * person, and on you in third person, all playing the same move at the same time.
 *
 * A small yard of grass with a straw target ten blocks off stands in for the world; walking, the yard goes by.
 */
import * as THREE from "three";
import { onWorn } from "@/features/skins/worn";
import { HandMotion } from "@/features/play/hand";
import { Recoil } from "@/features/play/gunRules";
import { heard } from "@/features/sandrounds/rules";
import { playSound } from "@/features/sandrounds/shot";
import type { Feel } from "@/features/sandrounds/rules";
import { noisy, pixelBox } from "@/features/models/anvil/pixels";
import { movesOf, ringLight, secondsOf, tour, type Move, type Pane } from "./fit";
import { FpHands, HandPass, room } from "./hands";
import { HeldCopy, loadHeld, ringLevel, type HeldModel } from "./item";
import { HeldMan } from "./man";

const EYE = 1.62, WALK = 4.3, SKY = 0x9cc7f2;
/** 💍 RINGTEN2: the ring's light on your own fist is this much of its light on you (the fist is a hand's breadth from it). */
const FIST = 0.03;
export type Side = "behind" | "front";

/** The grass, from above: sixteen pixels a block, four blocks of it, then again. */
function grass(): THREE.Texture {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = 0.82 + r() * 0.34; g.fillStyle = `rgb(${96 * k | 0},${148 * k | 0},${62 * k | 0})`; g.fillRect(x, y, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); return t;
}

export class HeldStage {
  readonly r: THREE.WebGLRenderer;
  private yard = new THREE.Scene();
  private table = new THREE.Scene();
  private hand = new HandPass();
  private hands = new FpHands();
  private man = new HeldMan();
  private eye = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
  private cam = new THREE.PerspectiveCamera(38, 1, 0.05, 90);
  private lens = new THREE.PerspectiveCamera(30, 1, 0.01, 60);
  private spin = new THREE.Group();
  private alone: HeldCopy | null = null;
  private named = "";
  private part: THREE.Object3D | null = null;
  private ground: THREE.Texture;
  private props: { o: THREE.Object3D; z: number }[] = [];
  private flash = new THREE.PointLight(0xffc070, 0, 8, 2);
  private glow = new THREE.PointLight(0xffc070, 0, 7, 1.8);
  private fistLight = new THREE.PointLight(0x3cff6e, 0, 0.6, 2);
  private motion = new HandMotion();
  private recoil = new Recoil();
  private raf = 0;
  private last = 0;
  private clock = 0;
  private gone = 0;
  private aim = 0;
  private walk = 0;
  private gate = 0;
  private queue: Move[] = [];
  private at = 0;
  private t = 0;
  private swing = -1;
  private turn = 0;
  private dead = false;
  private dirty = true;
  model: HeldModel | null = null;
  moves: Move[] = [];
  now: Move | null = null;
  /** Going through every move by itself. */
  touring = true;
  paused = false;
  side: Side = "front";
  panes: Pane[] = [];
  /** How each view was turned: round him, and the thing alone. */
  private orbit = { yaw: 0, tilt: 0, far: 1 };
  private look = { yaw: 0, tilt: 0.16, far: 1, own: false };
  feel: Feel | null = null;
  onChange: (() => void) | null = null;
  frames = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.r.setScissorTest(true); this.r.autoClear = false; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    const y = this.yard; y.background = new THREE.Color(SKY); y.fog = new THREE.Fog(SKY, 18, 46);
    const sun = new THREE.DirectionalLight(0xfff2da, 2.1); sun.position.set(-5, 9, -4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 }); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.02;
    y.add(new THREE.HemisphereLight(0xdcebff, 0x6d7a52, 1.7), sun, this.man.root, this.flash, this.glow);
    this.ground = grass();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ map: this.ground })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; y.add(floor);
    this.scenery();
    const t = this.table; t.background = new THREE.Color(0x15152a); t.add(new THREE.HemisphereLight(0xeaf0ff, 0x40405c, 1.5)); const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(1.2, 2, 2.4); t.add(key, this.spin);
    this.hand.scene.add(this.hands.group, this.fistLight);
    this.glow.shadow.mapSize.set(256, 256); this.glow.shadow.camera.near = 0.02; this.glow.shadow.bias = -0.002;
    void room(this.r).then((e) => { if (this.dead) return; this.table.environment = e; this.yard.environment = e; this.yard.environmentIntensity = 0.35; this.dirty = true; });
    /* A skin put on while it is held still is drawn too (it waited for the next move). */
    this.offWorn = onWorn(() => { this.dirty = true; this.wake(); });
    this.wake();
  }
  private offWorn: () => void = () => {};
  /** A target ahead, a few trees and stones that go by. */
  private scenery() {
    const put = (o: THREE.Object3D, x: number, z: number) => { o.position.x = x; o.traverse((m) => { m.castShadow = false; }); this.yard.add(o); this.props.push({ o, z }); };
    const bale = new THREE.Group(); bale.add(pixelBox(2, 12, 2, [0, 0, 0], noisy("#6b5233", 0.1, 82)), pixelBox(16, 16, 4, [0, 12, 0], (c, w, h, f) => { noisy("#d8b45a", 0.12, 81)(c, w, h, f); if (f === "front" || f === "back") for (const [r, col] of [[7, "#f1efe6"], [5, "#c8322c"], [3, "#f1efe6"], [1, "#c8322c"]] as const) { c.fillStyle = col; c.fillRect(8 - r, 8 - r, r * 2, r * 2); } }));
    put(bale, 0, 10);
    for (const [x, z, n] of [[-6, 15, 4], [7, 21, 5], [-10, 27, 5], [11, 11, 4], [-8, 4, 5], [8, 33, 4]] as const) {
      const tree = new THREE.Group();
      for (let i = 0; i < n; i++) tree.add(pixelBox(16, 16, 16, [0, i * 16, 0], noisy("#5d4426", 0.16, 90 + i)));
      tree.add(pixelBox(48, 32, 48, [0, (n - 1) * 16, 0], noisy("#3f7a2c", 0.3, 60 + n)), pixelBox(32, 14, 32, [0, (n + 1) * 16, 0], noisy("#468733", 0.3, 64 + n)));
      put(tree, x, z);
    }
    for (const [x, z] of [[3.5, 7], [-4, 19], [5, 29]] as const) put(pixelBox(16, 12, 16, [0, 0, 0], noisy("#858585", 0.16, 31)), x, z);
    this.scroll();
  }
  private scroll() {
    /* the bale keeps its ten blocks; the rest wraps round a 40 block lane */
    this.ground.offset.set(0, (this.gone / 4) % 1);
    this.props.forEach((p, i) => { p.o.position.z = i === 0 ? p.z : ((((p.z - this.gone + 6) % 40) + 40) % 40) - 6; });
  }

  /** Puts an option in the three views. `part`: a file shown alone in the first view (an attachment, on its gun in the others). */
  async show(url: string, name: string, o: { clip?: string; part?: string } = {}): Promise<string> {
    const me = `${url}|${o.part ?? ""}`; this.asked = me;
    let m: HeldModel, part: HeldModel | null = null;
    try { m = await loadHeld(url, name); if (o.part) part = await loadHeld(o.part, "part").catch(() => null); } catch (e) { return (e as Error).message; }
    if (this.dead || this.asked !== me) return "";
    const same = this.now?.id;
    this.model = m;
    this.hands.hold(new HeldCopy(m)); this.man.hold(new HeldCopy(m));
    this.alone?.dispose(); this.spin.clear(); this.part = null;
    this.alone = new HeldCopy(m); this.named = `${name} ${url}`;
    const shown = part ? part.scene.clone(true) : this.alone.root, box = part ? part.all : m.all, mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const inner = new THREE.Group(); inner.add(shown); inner.position.copy(mid).negate(); const fit = new THREE.Group(); fit.add(inner); fit.scale.setScalar(1 / Math.max(1e-4, size.length()));
    this.part = part ? shown : null; this.turn = size.z > size.x ? Math.PI / 2 : 0;
    if (m.kind === "glove") this.turn = Math.PI;
    if (m.kind === "lantern") this.turn = Math.PI;
    this.spin.add(fit);
    this.moves = movesOf(m.kind, m.clips.map((c) => c.name));
    /* a ring that carries its own light casts your shadow in it (note 56: "light traced shadow") */
    this.glow.castShadow = m.kind === "ring" && ringLevel(m.scene) !== null;
    const clip = o.clip ? this.moves.find((x) => x.clip === o.clip && (x.own || x.id === "use" || x.id === "reload" || x.id === "idle")) : undefined;
    if (clip) this.go(clip.id); else if (!this.touring && same && this.moves.some((x) => x.id === same)) this.go(same); else this.all();
    this.dirty = true; this.onChange?.(); this.wake();
    return "";
  }
  private asked = "";
  private copies() { return [this.hands.item, this.man.item, this.alone].filter((x): x is HeldCopy => !!x); }
  /** One move, again and again, until another is pressed. */
  go(id: string, loud = false) { const m = this.moves.find((x) => x.id === id); if (!m) return; this.touring = false; this.queue = [m]; this.at = 0; this.paused = false; this.begin(m, loud); }
  /** Every move, one after the other. */
  all() { this.touring = true; this.queue = tour(this.moves); this.at = 0; this.paused = false; if (this.queue[0]) this.begin(this.queue[0], false); }
  pause(on: boolean) { this.paused = on; this.dirty = true; this.onChange?.(); this.wake(); }
  private begin(m: Move, loud: boolean) {
    this.now = m; this.t = 0; this.swing = -1;
    /* 🔊 SOUNDEAR: a move he pressed is heard (one of the three copies speaks); the tour is quiet */
    const own = !this.feel || this.feel.set === this.alone?.shot.own.set;
    if (this.alone) { this.alone.shot.ear?.hush(); this.alone.shot.ear = null; if (loud && own) this.alone.shot.speak(this.named); }
    for (const c of this.copies()) {
      if (this.feel) c.shot.want = this.feel;
      if (m.clip) c.shot.play(m.clip, !!m.loop); else c.shot.rest();
    }
    if (m.id === "use" && !m.clip) this.swing = 0;
    if (/(^|_)(fire|burst)/i.test(m.clip ?? "") && this.model?.kind !== "lantern") {
      for (let i = 0, n = /burst/i.test(m.clip!) ? 2 : 1; i < n; i++) this.recoil.kick(m.aim ? 1 : 0, () => 0.5);
      if (loud && !own && this.model?.kind === "gun") { const f = this.feel ?? this.alone!.shot.want; playSound(f.set, "shot", heard(f, 1) * 0.6); }
    }
    this.onChange?.(); this.wake();
  }
  /** The thing in the hand has a fire clip with this option's own numbers (the round's mix). */
  setFeel(f: Feel | null) { this.feel = f; for (const c of this.copies()) if (f) c.shot.want = f; }

  setSide(s: Side) { this.side = s; this.orbit.yaw = this.orbit.tilt = 0; this.dirty = true; this.onChange?.(); this.wake(); }
  drag(p: Pane["id"], dx: number, dy: number) {
    if (p === "third") { this.orbit.yaw -= dx * 0.01; this.orbit.tilt = Math.max(-0.5, Math.min(0.9, this.orbit.tilt + dy * 0.006)); }
    else if (p === "alone") { this.look.own = true; this.look.yaw += dx * 0.01; this.look.tilt = Math.max(-1.5, Math.min(1.5, this.look.tilt + dy * 0.01)); }
    this.dirty = true; this.wake();
  }
  zoom(p: Pane["id"], k: number) { const o = p === "third" ? this.orbit : p === "alone" ? this.look : null; if (!o) return false; o.far = Math.max(0.35, Math.min(2.2, o.far * k)); this.dirty = true; this.wake(); return true; }
  size(w: number, h: number, panes: Pane[]) { this.panes = panes; this.r.setPixelRatio(Math.min(1.5, devicePixelRatio || 1)); this.r.setSize(w, h, false); this.dirty = true; this.wake(); }

  wake() { if (!this.raf && !this.dead) { this.raf = requestAnimationFrame(this.frame); } }
  private frame = (ms: number) => {
    this.raf = 0;
    if (this.dead) return;
    const dt = this.last ? Math.min(0.1, (ms - this.last) / 1000) : 0; this.last = ms;
    if (!this.paused) this.step(dt);
    if (!this.paused || this.dirty) { this.dirty = false; this.draw(); }
    if (!this.paused) this.wake(); else this.last = 0;
  };
  private step(dt: number) {
    const m = this.now, kind = this.model?.kind;
    this.clock += dt; this.t += dt;
    if (!m || !this.model) return;
    const clip = m.clip ? this.model.clips.find((c) => c.name === m.clip)?.duration ?? 0 : 0;
    if (this.t > secondsOf(m, clip) && (this.queue.length > 1 || !m.loop)) { this.at = (this.at + 1) % this.queue.length; this.begin(this.queue[this.at]!, false); }
    const ease = (from: number, to: number, k: number) => to + (from - to) * Math.exp(-dt * k), now = this.now!;
    this.aim = ease(this.aim, now.aim ? 1 : 0, 9); this.walk = ease(this.walk, now.walk ? 1 : 0, 7);
    const v = WALK * this.walk * 0.75; this.gone += v * dt; this.gate += v * dt; this.scroll();
    for (const c of this.copies()) c.shot.step(dt);
    this.recoil.step(dt);
    if (this.swing >= 0) { this.swing += dt / 0.45; if (this.swing >= 1) this.swing = kind === "lantern" ? 1 : -1; }
    const look = { yaw: Math.sin(this.clock * 0.5) * 0.05 * (1 - this.aim), pitch: Math.sin(this.clock * 0.37) * 0.03 * (1 - this.aim) };
    const p = this.motion.step(dt, look, { dx: 0, dz: -v * dt }, true), swing = this.swing >= 0 && this.swing < 1 ? this.swing : 0;
    const lit = kind === "lantern" && (/charge|release/i.test(now.clip ?? "") || (now.id === "use" && !now.clip));
    this.hands.pose({ dt, aim: this.aim, swing, sway: p.sway, bob: p.bob, hang: p.lantern, kick: this.recoil, lit });
    this.man.pose({ dt, speed: v, aim: this.aim, pitch: 0, swing, lit });
    this.alone?.glow(lit);
    /* the shot's flash on you and the grass; a charging lantern's light */
    const firing = kind === "gun" && /fire|burst/i.test(now.clip ?? "") && this.t < 0.09, muzzle = this.man.root.position;
    this.flash.intensity = firing ? 14 : 0; this.flash.position.set(muzzle.x, 1.4, muzzle.z + 0.9);
    if (kind === "ring") this.ringLights(now.clip ?? "", dt);
    else { this.glow.intensity = ease(this.glow.intensity, lit ? 10 : 0, 6); this.glow.position.set(0.25, 1.35, 0.65); this.fistLight.intensity = 0; }
    this.glow.color.set(kind === "ring" ? 0x58ff86 : /blue/i.test(this.model.url) ? 0x6fb7ff : /red/i.test(this.model.url) ? 0xff6a55 : 0x9dffb0);
    if (!this.look.own) this.look.yaw += dt * 0.35;
  }
  /** 💍 RINGTEN2: a ring's own light, as its clip sets it, on you and the grass (third person) and on your fist (first). */
  private ringLights(clip: string, dt: number) {
    const man = this.man.item?.root, fp = this.hands.item?.root, at = man?.getObjectByName("fx_light"), f = fp?.getObjectByName("fx_light");
    this.glow.intensity += (ringLight(ringLevel(man), clip) - this.glow.intensity) * (1 - Math.exp(-dt * 14));
    if (at) at.getWorldPosition(this.glow.position); else this.glow.position.set(-0.25, 1.35, 0.65);
    this.fistLight.intensity = f ? ringLight(ringLevel(fp), clip) * FIST : 0;
    if (f) f.getWorldPosition(this.fistLight.position);
  }
  private draw() {
    const r = this.r, H = r.domElement.height / r.getPixelRatio();
    this.frames++;
    for (const p of this.panes) {
      if (p.w < 4 || p.h < 4) continue;
      const y = H - p.y - p.h, a = p.w / p.h;
      r.setViewport(p.x, y, p.w, p.h); r.setScissor(p.x, y, p.w, p.h);
      r.clear();
      if (p.id === "alone") {
        const far = (a < 1 ? 1.18 / a : 1.18) * 1.62 * this.look.far;
        this.spin.rotation.set(0, this.turn + this.look.yaw, 0);
        this.lens.aspect = a; this.lens.position.set(0, Math.sin(this.look.tilt) * far, Math.cos(this.look.tilt) * far); this.lens.lookAt(0, 0, 0); this.lens.updateProjectionMatrix();
        r.render(this.table, this.lens);
      } else if (p.id === "first") {
        const b = this.motion, bob = { x: Math.sin(b.walk * Math.PI) * b.bob * 0.5, y: -Math.abs(Math.cos(b.walk * Math.PI) * b.bob) }, zoom = 1 - 0.22 * this.aim * (this.model?.kind === "gun" ? 1 : 0);
        this.eye.position.set(-bob.x, EYE + bob.y, 0); this.eye.lookAt(0, EYE + bob.y - 0.37 * this.aim + this.recoil.pitch * 0.02, 10);
        this.eye.fov = 70 * zoom; this.eye.aspect = a; this.eye.updateProjectionMatrix();
        this.man.root.visible = false; r.render(this.yard, this.eye); this.man.root.visible = true;
        /* a narrow view shows less to the sides than a screen does: the hands keep their place by widening */
        this.hand.render(r, a, a < 1.25 ? (2 * Math.atan(Math.tan((35 * Math.PI) / 180) * Math.min(1.5, 1.25 / a)) * 180) / Math.PI : 70, () => { this.dirty = true; this.wake(); });
      } else {
        const yaw = (this.side === "behind" ? Math.PI + 1.05 : -0.62) + this.orbit.yaw, tilt = (this.side === "behind" ? 0.24 : 0.1) + this.orbit.tilt, far = (a < 0.75 ? 3.1 / Math.max(0.5, a / 0.75) : 3.1) * this.orbit.far, at = new THREE.Vector3(0, 1.04, 0.18);
        this.cam.position.set(at.x + Math.sin(yaw) * Math.cos(tilt) * far, Math.max(0.1, at.y + Math.sin(tilt) * far), at.z + Math.cos(yaw) * Math.cos(tilt) * far); this.cam.lookAt(at); this.cam.aspect = a; this.cam.updateProjectionMatrix();
        r.render(this.yard, this.cam);
      }
    }
  }
  /** What tests and the page read. */
  state() {
    const n = (v: number) => Math.round(v * 1000) / 1000;
    return {
      url: this.model?.url ?? null, kind: this.model?.kind ?? null, light: { you: n(this.glow.intensity), fist: n(this.fistLight.intensity), shadow: this.glow.castShadow }, move: this.now?.id ?? null, clip: this.hands.item?.shot.now ?? "", touring: this.touring, paused: this.paused, moves: this.moves.map((m) => m.id), aim: n(this.aim), walk: n(this.walk), gone: n(this.gone), skin: this.man.body.worn,
      miss: { right: n(this.man.miss.right), left: n(this.man.miss.left) }, frames: this.frames, side: this.side, panes: this.panes.map((p) => p.id), gun: this.model?.gun ?? null, part: !!this.part, kick: n(this.recoil.pitch), ok: [this.hands.group, this.man.root].every((g) => { let ok = true; g.traverse((o) => { if (![...o.position.toArray(), ...o.quaternion.toArray()].every((x) => Number.isFinite(x))) ok = false; }); return ok; }),
    };
  }
  dispose() {
    this.dead = true; this.offWorn(); cancelAnimationFrame(this.raf); this.hands.dispose(); this.man.dispose(); this.alone?.dispose();
    this.yard.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat() as THREE.MeshLambertMaterial[]) { x?.map?.dispose(); x?.dispose(); } });
    this.r.dispose();
    /* The context goes with its canvas. While the canvas is still on the page the next stage draws on it (React mounts a
       view twice in development): a context lost here left that one black and "Opening…" for ever (⚡ GROUNDWORK). */
    const r = this.r; window.setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss(); }, 0);
  }
}
