/**
 * 🎭 DOOMTEN (J, 13 Dec 2026: "THIS IS NOT A LOOK ... i should be able to use it in the simulation already"; "this should be an
 * animation of the beams? in the sandbox, already usable in the sandbox"): the Iron Monarch's four powers in your own hands in
 * sandbox Play. Hold the left button: a beam pours out until you let go; the sphere and the burst gather while you hold
 * and go when you let go. What the light touches is hurt and thrown, and blocks break. R or T: the next power.
 * One unit is a block; the light is the one on the Skins page (crackle.ts, sized there in sixteenths of a block).
 */
import * as THREE from "three";
import type { World } from "@/features/world/world";
import { Ball, Beam, Sparks, type Look } from "./crackle";
import { Bolts, Runes } from "./runes";
import type { Power } from "./rig";

type V3 = [number, number, number];
type Touch = { at: V3; dist: number; kind: string };
type Being = { id: string; root: THREE.Object3D; hurt: (dir: [number, number]) => void };
/** The part of Play's blocks the powers use. */
type Blocks = { target(w: World, eye: THREE.Vector3, dir: THREE.Vector3, reach?: number): Touch | null; index(root: THREE.Object3D | null, near: THREE.Vector3): void; breakAt(w: World, at: V3, kind?: string): void; solid(w: World, x: number, y: number, z: number): boolean };
export type PowerCtx = { dt: number; camera: THREE.PerspectiveCamera; scene: THREE.Scene; world: World; worldRoot: THREE.Object3D | null; creatures: () => Being[]; /** your palms, right then left, in the world */ palms: [THREE.Vector3, THREE.Vector3]; blocks: Blocks };

const U = 1 / 16, FAR = 60;
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Any way at all, `up` of it tipped to the sky. */
const any = (up = 0) => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5 + up, Math.random() - 0.5);

export class DoomHands {
  power: Power = "gauntlet";
  shown = false;
  firing = false;
  fired = 0; struck = 0; broke = 0; shake = 0;
  /** How far into the cast you are (0 to 1), how full a held one is, and the push as it lets go. */
  k = 0; charge = 0; let = 0;
  private reach = 0; private time = 0; private slow = 0; private heat = 0; private still = 0;
  private hurtAt = new Map<string, number>();
  private last = { dist: 0, on: "" };
  private look: Look;
  private kit: { group: THREE.Group; beam: Beam; pair: [Beam, Beam]; palms: [Ball, Ball]; hit: Ball; sparks: Sparks; runes: [Runes, Runes]; bolts: Bolts } | null = null;
  private shots: { at: THREE.Vector3; dir: THREE.Vector3; size: number; gone: number; ball: Ball }[] = [];
  private bursts: { at: THREE.Vector3; size: number; t: number; ball: Ball; seed: number }[] = [];

  constructor(energy = "#1fd65a", core = "#f2ffd0") { this.look = { a: new THREE.Color(energy), b: new THREE.Color(core) }; }
  take(p: Power) { this.power = p; this.firing = false; this.charge = 0; this.reach = 0; }
  get held() { return this.power === "sphere" || this.power === "nova"; }
  use(down: boolean) {
    if (down === this.firing) return;
    this.firing = down;
    if (down) { this.fired++; this.reach = 0; this.charge = 0; } else if (this.held && this.charge > 0.08) this.let = 1;
  }
  hide() { this.shown = false; this.firing = false; this.charge = 0; }

  private ball() { return new Ball(this.look).floor(-1e5, 1); }
  private make(scene: THREE.Scene) {
    if (this.kit) { if (this.kit.group.parent !== scene) scene.add(this.kit.group); return this.kit; }
    const l = this.look, group = new THREE.Group();
    const k = (this.kit = { group, beam: new Beam(l, true), pair: [new Beam(l, true), new Beam(l, true)], palms: [this.ball(), this.ball()], hit: this.ball(), sparks: new Sparks(l, 160), runes: [new Runes(l, true), new Runes(l, true)], bolts: new Bolts(l, 8) });
    group.name = "doom_powers";
    group.add(k.beam.mesh, k.pair[0].mesh, k.pair[1].mesh, k.palms[0].mesh, k.palms[1].mesh, k.hit.mesh, k.sparks.mesh, k.runes[0].group, k.runes[1].group, k.bolts.mesh); scene.add(group);
    return k;
  }

  /** The first thing a ray of light this wide meets. */
  private meet(c: PowerCtx, from: THREE.Vector3, dir: THREE.Vector3, far: number, wide: number) {
    const ray = new THREE.Ray(from, dir), box = new THREE.Box3(), at = new THREE.Vector3();
    let dist = far, being: Being | null = null;
    for (const b of c.creatures()) {
      box.setFromObject(b.root).expandByScalar(wide); if (box.isEmpty()) continue;
      const h = ray.intersectBox(box, at); if (!h) continue;
      const d = box.containsPoint(from) ? 0 : h.distanceTo(from); if (d < dist) { dist = d; being = b; }
    }
    /* grass and flowers never stop it: it burns through them */
    let block = c.blocks.target(c.world, from, dir, dist);
    for (let i = 0; i < 24 && block?.kind === "plant"; i++) { c.blocks.breakAt(c.world, block.at, "plant"); block = c.blocks.target(c.world, from, dir, dist); }
    if (block?.kind === "plant") block = null;
    if (block) { dist = block.dist; being = null; }
    return { dist, being, block };
  }
  private hurt(b: Being, dir: THREE.Vector3, wait: number) {
    if (this.time - (this.hurtAt.get(b.id) ?? -9) < wait) return;
    this.hurtAt.set(b.id, this.time); const n = Math.hypot(dir.x, dir.z) || 1; b.hurt([dir.x / n, dir.z / n]); this.struck++;
  }
  /** Breaks what is solid within `r` blocks, nearest first, but never the ground you stand on. */
  private smash(c: PowerCtx, at: THREE.Vector3, r: number, most: number) {
    c.blocks.index(c.worldRoot, at);
    const R = Math.ceil(r), o = [at.x, at.y, at.z].map(Math.floor) as V3, cam = new THREE.Vector3().setFromMatrixPosition(c.camera.matrixWorld), feet = cam.y - 1.5, spots: { p: V3; d: number }[] = [];
    for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) for (let z = -R; z <= R; z++) {
      const p: V3 = [o[0] + x, o[1] + y, o[2] + z], d = Math.hypot(p[0] + 0.5 - at.x, p[1] + 0.5 - at.y, p[2] + 0.5 - at.z);
      if (d > r || (p[1] + 1 <= feet && Math.hypot(p[0] + 0.5 - cam.x, p[2] + 0.5 - cam.z) < 1.7)) continue;
      spots.push({ p, d });
    }
    let n = 0;
    for (const { p } of spots.sort((a, b) => a.d - b.d)) { if (n >= most) break; if (!c.blocks.solid(c.world, ...p)) continue; c.blocks.breakAt(c.world, p); n++; }
    this.broke += n;
  }
  private burst(c: PowerCtx, at: THREE.Vector3, size: number, dig: number) {
    const k = this.make(c.scene), ball = this.ball(), box = new THREE.Box3(), p = new THREE.Vector3();
    k.group.add(ball.mesh); this.bursts.push({ at: at.clone(), size, t: 0, ball, seed: Math.random() * 40 }); this.shake = Math.min(2.4, this.shake + size * 0.5);
    for (let i = 0; i < 40; i++) k.sparks.throw(at, any(0.2).normalize(), size * 3.4 * (0.4 + Math.random()), 0.2, size * 0.07, 0.9);
    for (let i = 0; i < 4; i++) k.bolts.strike(at, at.clone().addScaledVector(any(0.3).normalize(), size * 1.3), size * 0.07, 0.35);
    for (const b of c.creatures()) { box.setFromObject(b.root); if (box.isEmpty() || box.distanceToPoint(at) > size * 1.35) continue; box.getCenter(p).sub(at); this.hurt(b, p, 0.1); }
    this.smash(c, at, dig, 26);
  }

  /** One drawn frame, after the view is where it will be. True while anything of it shows. */
  frame(c: PowerCtx): boolean {
    const dt = c.dt, on = this.firing && this.shown, t = (this.time += dt);
    this.let = Math.max(0, this.let - dt / 0.5); this.shake = damp(this.shake, 0, 5, dt);
    this.k = damp(this.k, on || this.let > 0.3 ? 1 : 0, on ? 16 : 7, dt); if (this.k < 0.004) this.k = 0;
    if (!this.kit && !on && !this.let) return false;
    const K = this.make(c.scene), [R, L] = c.palms, dir = new THREE.Vector3(), eye = new THREE.Vector3().setFromMatrixPosition(c.camera.matrixWorld);
    c.camera.getWorldDirection(dir);
    for (const b of [K.beam, ...K.pair, ...K.palms, K.hit]) b.mesh.visible = false;
    if (this.shown) { if (this.held) { if (on) this.gather(c, K, eye, dir); } else this.pour(c, K, eye, dir, on); }
    if (this.held && !on && this.charge > 0.08 && this.let > 0) this.release(c, K, eye, dir);
    this.fly(c, K);
    const open = on ? this.k : 0;
    K.runes[0].set(R, dir, 4.6 * U, open, t, dt); K.runes[1].set(L, dir, 4.6 * U, this.power === "gauntlet" ? 0 : open, t + 3, dt);
    K.sparks.step(dt, t); K.bolts.step(dt, t, c.camera);
    if (on || this.k > 0 || this.shots.length || this.bursts.length) this.still = t;
    return t - this.still < 1.2; // long enough for the last loose dots to go out
  }

  /** The two beams. */
  private pour(c: PowerCtx, K: NonNullable<DoomHands["kit"]>, eye: THREE.Vector3, dir: THREE.Vector3, on: boolean) {
    const t = this.time, dt = c.dt, twin = this.power === "twin", [R, L] = c.palms, p = on ? clamp((this.k - 0.5) * 2.4, 0, 1) : clamp(this.k * 1.6 - 0.35, 0, 1);
    if (p <= 0.01) { this.reach = 0; this.heat = 0; return; }
    this.slow -= dt;
    if (on && this.slow <= 0) { // twenty looks a second is plenty, and cheap
      this.slow = 0.05; const m = this.meet(c, eye, dir, FAR, twin ? 0.35 : 0.2); this.last = { dist: m.dist, on: m.being?.id ?? m.block?.kind ?? "" };
      if (this.reach >= m.dist - 1.5) {
        if (m.being) this.hurt(m.being, dir, twin ? 0.25 : 0.4);
        this.heat = m.block ? this.heat + Math.max(0.05, dt) * (twin ? 2 : 1) : 0;
        if (m.block && this.heat > 0.3) { this.heat = 0; this.smash(c, new THREE.Vector3(...m.block.at).addScalar(0.5), twin ? 1.2 : 0.6, twin ? 7 : 1); }
      }
    }
    this.reach = Math.min(this.last.dist, on ? this.reach + dt * 95 : this.reach);
    const far = eye.clone().addScaledVector(dir, Math.max(1.6, this.reach)), breathe = 1 + Math.sin(t * 23) * 0.035 + Math.sin(t * 9.1) * 0.05, there = this.reach >= this.last.dist - 0.2 && this.last.dist < FAR - 1;
    if (twin) {
      const mid = R.clone().lerp(L, 0.5), join = mid.clone().lerp(far, Math.min(0.5, 2.2 / Math.max(2.2, far.distanceTo(mid))));
      K.pair[0].set(R, join, 4.6 * U * p, p, t, 0); K.pair[1].set(L, join, 4.6 * U * p, p, t + 9, 3); K.beam.set(join, far, 15 * U * breathe * (0.35 + 0.65 * p), p, t); K.palms[0].set(join, 8 * U * breathe * p, p, t, 0, 0, 5);
    } else { K.beam.set(R, far, 7.5 * U * breathe * (0.35 + 0.65 * p), p, t); K.palms[0].set(R, 3.4 * U * breathe * p, p, t, 0, 0, 3); }
    if (there) {
      K.hit.set(far, (twin ? 22 : 15) * U * breathe * p, p, t * 1.2, 0, 0, 12);
      if (Math.random() < dt * 60) K.sparks.throw(far, dir.clone().multiplyScalar(-0.5).setY(0.4), 4.5, 0.9, 1.5 * U, 0.7);
      if (Math.random() < dt * 9) K.bolts.strike(far, far.clone().addScaledVector(any(0.2), 4), 0.06);
    }
    if (Math.random() < dt * 60) K.sparks.throw(R.clone().lerp(far, Math.random() ** 2 * 0.6), dir, 3.5, 0.75, 1.4 * U, 0.6);
    if (on) this.shake = Math.max(this.shake, (twin ? 0.42 : 0.2) * p);
  }
  private core(eye: THREE.Vector3, dir: THREE.Vector3) { return eye.clone().addScaledVector(dir, 1.7).add(new THREE.Vector3(0, 0.34, 0)); }
  /** The sphere and the burst while you hold. */
  private gather(c: PowerCtx, K: NonNullable<DoomHands["kit"]>, eye: THREE.Vector3, dir: THREE.Vector3) {
    const t = this.time, dt = c.dt, [R, L] = c.palms, q = (this.charge = Math.min(1, this.charge + dt / 1.4)), beat = 1 + Math.sin(t * 17) * 0.03 * (1 + q), core = this.core(eye, dir), ball = this.power === "sphere";
    this.shake = Math.max(this.shake, q * 0.25);
    if (ball) K.hit.set(core, (3 + 8 * q) * U * beat, clamp(q * 5, 0, 1), t, 0, 1, 2);
    else { K.palms[0].set(R, (2.2 + 3.4 * q) * U * beat, this.k, t, 0, 1, 2); K.palms[1].set(L, (2.2 + 3.4 * q) * U * beat, this.k, t, 0, 1, 9); }
    for (const h of [R, L]) if (Math.random() < dt * (5 + q * 12)) K.bolts.strike(h, ball ? core : h.clone().addScaledVector(dir, 0.8).add(any(-0.2)), 0.028, 0.12);
    if (Math.random() < dt * 50) { const a = any(0.1).normalize(), o = (ball ? core : R.clone().lerp(L, 0.5)).addScaledVector(a, 1.1 + q); K.sparks.throw(o, a.negate(), 3 + q * 3, 0.1, U, 0.45); }
  }
  private release(c: PowerCtx, K: NonNullable<DoomHands["kit"]>, eye: THREE.Vector3, dir: THREE.Vector3) {
    const s = 0.4 + 0.6 * this.charge; this.charge = 0;
    if (this.power === "nova") { this.burst(c, eye.clone().setY(eye.y - 0.7), 5.4 * s, 4.2 * s); return; }
    const at = this.core(eye, dir), m = this.meet(c, eye, dir, FAR, 0.4), to = eye.clone().addScaledVector(dir, Math.max(3, m.dist)), ball = this.ball();
    K.group.add(ball.mesh); this.shots.push({ at, dir: to.sub(at).normalize(), size: 11 * U * s, gone: 0, ball }); this.shake += 0.6;
  }
  /** Thrown spheres and opening bursts. */
  private fly(c: PowerCtx, K: NonNullable<DoomHands["kit"]>) {
    const t = this.time, dt = c.dt;
    for (const s of [...this.shots]) {
      const go = 30 * dt, m = this.meet(c, s.at, s.dir, go + s.size, s.size * 0.5); s.gone += go;
      if (m.being || m.block || s.gone > FAR) { s.at.addScaledVector(s.dir, Math.max(0, m.dist - 0.2)); this.burst(c, s.at, s.size * 4.6, 0.9 + s.size * 2.4); s.ball.dispose(); s.ball.mesh.removeFromParent(); this.shots.splice(this.shots.indexOf(s), 1); continue; }
      s.at.addScaledVector(s.dir, go); s.ball.set(s.at, s.size * 1.35, 1, t, 0, 0, 6);
      if (Math.random() < dt * 80) K.sparks.throw(s.at, s.dir.clone().negate(), 2.5, 0.8, s.size * 0.09, 0.7);
      if (Math.random() < dt * 20) K.bolts.strike(s.at, s.at.clone().addScaledVector(any(), s.size * 5), 0.05, 0.14);
    }
    for (const b of [...this.bursts]) {
      b.t += dt / 0.85;
      if (b.t >= 1) { b.ball.dispose(); b.ball.mesh.removeFromParent(); this.bursts.splice(this.bursts.indexOf(b), 1); continue; }
      const out = 1 - (1 - b.t) ** 3; b.ball.set(b.at, b.size * (0.25 + 1.05 * out), b.t < 0.1 ? b.t * 10 : 1 - Math.max(0, (b.t - 0.45) / 0.55) ** 1.6, t, clamp(0.25 + out * 0.75, 0, 0.94), 0, b.seed);
    }
  }
  info() {
    const r = (n: number) => Math.round(n * 100) / 100, K = this.kit;
    return { power: this.power, firing: this.firing, k: r(this.k), charge: r(this.charge), reach: r(this.reach), on: this.last.on, fired: this.fired, struck: this.struck, broke: this.broke, shots: this.shots.length, bursts: this.bursts.length, beam: !!K?.beam.mesh.visible, runes: !!K?.runes[0].group.visible };
  }
  dispose() {
    for (const s of [...this.shots, ...this.bursts]) s.ball.dispose();
    const k = this.kit; if (!k) return;
    for (const x of [k.beam, ...k.pair, ...k.palms, k.hit, k.sparks, ...k.runes, k.bolts]) x.dispose();
    k.group.removeFromParent(); this.kit = null;
  }
}

/** His gauntlet over the end of your arm: the steel hand, then the flared cuff, drawn over the world as your arm is. */
export function gauntlet(): THREE.Group {
  const g = new THREE.Group(), tones = ["#252e38", "#4f5d6a", "#697885", "#8794a0", "#a8b4be", "#cbd5db"];
  const sheet = (w: number, h: number, tone: (y: number, x: number) => number) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; const p = c.getContext("2d")!;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { p.fillStyle = tones[tone(y, x)]!; p.fillRect(x, y, 1, 1); }
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const box = (w: number, h: number, y: number, order: number, map: THREE.Texture) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w * U, h * U, w * U), [0.84, 0.7, 1, 0.6, 0.92, 0.76].map((k) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), depthTest: false, depthWrite: false, fog: false, transparent: true })));
    m.position.set(-U, y * U, 0); m.renderOrder = order; m.frustumCulled = false; g.add(m);
  };
  box(4.5, 3.2, 8.7, 1000, sheet(9, 6, (y, x) => (y === 0 ? 4 : x % 2 === 0 ? 2 : y === 3 ? 1 : 3)));
  box(5.3, 3.4, 5.4, 1001, sheet(11, 7, (y, x) => (y === 0 || y === 6 ? 5 : y === 1 ? 1 : x === 5 ? 4 : x === 0 || x === 10 ? 2 : 3)));
  return g;
}
