/**
 * 🎭 DOOMTEN (J, 13 Dec 2026: "THIS IS NOT A LOOK ... i should be able to use it in the simulation already"; "this should be an
 * animation of the beams? in the sandbox, already usable in the sandbox"): the Iron Monarch's four powers in your own hands in
 * sandbox Play. Hold the left button: a beam pours out until you let go; the sphere and the burst gather while you hold
 * and go when you let go. What the light touches is hurt and thrown, and blocks break. R or T: the next power.
 * One unit is a block; the light is the one on the Skins page (crackle.ts, sized there in sixteenths of a block).
 *
 * 🎭 DOOMBEAM (J, 15-16 Dec 2026: "give me dooms beams look hyper realistic … they look kind of like paper"; "the most
 * physically devastating beam … splits the ground … creates a ravine down into whatever caves"; "multiple feels … in
 * real time"): the light is now a volume with real lamps on the world (rend.ts), J's crackle riding on it as its skin;
 * the ground splits into a glowing ravine, loose blocks fall and break, smoke and embers fly. V: the next feel (feels.ts).
 */
import * as THREE from "three";
import type { World } from "@/features/world/world";
import { Ball, Beam, Sparks, type Look } from "./crackle";
import { Bolts, Runes } from "./runes";
import type { Power } from "./rig";
import { dialsNow, feelNow, feelPower, nextFeel, type Dials, type Feel } from "./feels";
import { powerDials } from "./powerDials";
import { postFeel } from "@/features/playtest/feel/bus";
import { postQuake } from "@/features/creatures/smart/quakes";
import { Embers, Glow, Lamps, Molten, Pieces, Rift, Rings, Smoke, BeamCut, cutHalf, isEarth, type RendBlocks } from "./rend";

type V3 = [number, number, number];
type Touch = { at: V3; dist: number; kind: string; face?: V3 };
/** ☄️ C131DOOMBEAM: the most blocks the beam bursts in one frame; what is over waits a frame. */
const BURST = 260;
type Being = { id: string; root: THREE.Object3D; hurt: (dir: [number, number]) => void };
/** The part of Play's blocks the powers use. */
type Blocks = RendBlocks & { target(w: World, eye: THREE.Vector3, dir: THREE.Vector3, reach?: number): Touch | null; breakAt(w: World, at: V3, kind?: string, quiet?: boolean): void };
export type PowerCtx = { dt: number; camera: THREE.PerspectiveCamera; scene: THREE.Scene; world: World; worldRoot: THREE.Object3D | null; creatures: () => Being[]; /** your palms, right then left, in the world */ palms: [THREE.Vector3, THREE.Vector3]; blocks: Blocks };

const U = 1 / 16, FAR = 60;
const damp = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt)), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Any way at all, `up` of it tipped to the sky. */
const any = (up = 0) => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5 + up, Math.random() - 0.5);

type Kit = {
  group: THREE.Group; beam: Beam; pair: [Beam, Beam]; palms: [Ball, Ball]; hit: Ball; sparks: Sparks; runes: [Runes, Runes]; bolts: Bolts;
  vol: Glow; pairVol: [Glow, Glow]; flare: [Glow, Glow]; impact: Glow; lamps: Lamps; molten: Molten; pieces: Pieces; smoke: Smoke; embers: Embers; rings: Rings; rift: Rift;
};

export class DoomHands {
  power: Power = "gauntlet";
  shown = false;
  firing = false;
  fired = 0; struck = 0; broke = 0; shake = 0;
  /** How far into the cast you are (0 to 1), how full a held one is, and the push as it lets go. */
  k = 0; charge = 0; let = 0;
  /** 🎭 DOOMBEAM: when the feel last changed (the panel shows its name for a moment). */
  feelAt = -9;
  private reach = 0; private time = 0; private slow = 0; private heat = 0; private still = 0; private flash = 0; private hotUntil = 0; private being = FAR * 3; private readonly blade = new BeamCut();
  private hurtAt = new Map<string, number>();
  private last = { dist: 0, on: "" };
  /** 🫨 FEELPACK: the beam reached something last frame; seconds to the next held-beam feel. */
  private wasThere = false; private holdFeel = 0;
  private look: Look;
  private base: { a: THREE.Color; b: THREE.Color };
  private kit: Kit | null = null;
  private shots: { at: THREE.Vector3; dir: THREE.Vector3; size: number; gone: number; ball: Ball; speed: number; blast: number }[] = [];
  private bursts: { at: THREE.Vector3; size: number; t: number; ball: Ball; seed: number }[] = [];
  private feelId = "";

  constructor(energy = "#1fd65a", core = "#f2ffd0") { this.base = { a: new THREE.Color(energy), b: new THREE.Color(core) }; this.look = { a: this.base.a.clone(), b: this.base.b.clone() }; }
  take(p: Power) { this.power = p; feelPower(p); this.firing = false; this.charge = 0; this.reach = 0; }
  get held() { return this.power === "sphere" || this.power === "nova"; }
  use(down: boolean) {
    if (down === this.firing) return;
    this.firing = down;
    if (down) { this.fired++; this.reach = 0; this.charge = 0; this.blade.rest(); this.wasThere = false; this.holdFeel = 0.35; if (!this.held && this.shown) postFeel("doom_beam_start", 1); } else if (this.held && this.charge > 0.08) this.let = 1;
  }
  hide() { this.shown = false; this.firing = false; this.charge = 0; }
  /** V: the next feel. */
  nextFeel() { const f = nextFeel(); this.feelAt = this.time; return f; }

  private ball() { return new Ball(this.look).floor(-1e5, 1); }
  private make(scene: THREE.Scene): Kit {
    if (this.kit) { if (this.kit.group.parent !== scene) scene.add(this.kit.group); return this.kit; }
    const l = this.look, group = new THREE.Group();
    const molten = new Molten(), pieces = new Pieces(), smoke = new Smoke(), embers = new Embers(), rings = new Rings(), lamps = new Lamps();
    const k: Kit = (this.kit = { group, beam: new Beam(l, true), pair: [new Beam(l, true), new Beam(l, true)], palms: [this.ball(), this.ball()], hit: this.ball(), sparks: new Sparks(l, 160), runes: [new Runes(l, true), new Runes(l, true)], bolts: new Bolts(l, 14),
      vol: new Glow(true), pairVol: [new Glow(true), new Glow(true)], flare: [new Glow(false), new Glow(false)], impact: new Glow(false), lamps, molten, pieces, smoke, embers, rings, rift: new Rift({ pieces, smoke, embers, molten }) });
    group.name = "doom_powers";
    group.add(k.molten.mesh, k.pieces.mesh, k.smoke.mesh, k.rings.group, k.lamps.group, k.vol.mesh, k.pairVol[0].mesh, k.pairVol[1].mesh, k.flare[0].mesh, k.flare[1].mesh, k.impact.mesh,
      k.beam.mesh, k.pair[0].mesh, k.pair[1].mesh, k.palms[0].mesh, k.palms[1].mesh, k.hit.mesh, k.sparks.mesh, k.embers.mesh, k.runes[0].group, k.runes[1].group, k.bolts.mesh);
    scene.add(group);
    return k;
  }
  /** The feel's colours onto every part (J's light keeps its own green unless a feel names another). */
  private dress(K: Kit, f: Feel) {
    if (this.feelId === f.id) return; this.feelId = f.id;
    this.look.a.set(f.body); this.look.b.set(f.hot);
    for (const g of [K.vol, ...K.pairVol, ...K.flare, K.impact]) g.colours(this.look.a, this.look.b);
    K.molten.colours(f.molten, f.warm, f.hot); K.embers.colours(this.look.a, f.molten, f.hot); K.rings.colours(this.look.a, this.look.b);
    for (const lamp of [K.lamps.palm, K.lamps.mid, K.lamps.hit]) lamp.color.set(f.body).lerp(new THREE.Color(f.hot), 0.08);
    K.lamps.cut.color.set(f.molten);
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
    for (let i = 0; i < 8 && block?.kind === "plant"; i++) { c.blocks.breakAt(c.world, block.at, "plant"); block = c.blocks.target(c.world, from, dir, dist); }
    if (block?.kind === "plant") block = null;
    if (block) { dist = block.dist; being = null; }
    return { dist, being, block };
  }
  private hurt(b: Being, dir: THREE.Vector3, wait: number) {
    if (this.time - (this.hurtAt.get(b.id) ?? -9) < wait) return;
    this.hurtAt.set(b.id, this.time); const n = Math.hypot(dir.x, dir.z) || 1; b.hurt([dir.x / n, dir.z / n]); this.struck++;
  }
  private feet(c: PowerCtx) { const cam = new THREE.Vector3().setFromMatrixPosition(c.camera.matrixWorld); return cam.setY(cam.y - 1.62); }
  /** Breaks what is solid within `r` blocks, nearest first, but never the ground you stand on (the Classic feel). */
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
    const k = this.make(c.scene), ball = this.ball(), box = new THREE.Box3(), p = new THREE.Vector3(), f = feelNow(), d = dialsNow();
    k.group.add(ball.mesh); this.bursts.push({ at: at.clone(), size, t: 0, ball, seed: Math.random() * 40 }); postFeel("doom_beam_impact", Math.min(1, 0.35 + size * 0.12)); this.shake = Math.min(2.4 + (f.id === "classic" ? 0 : 1.6), this.shake + size * 0.5 * f.shake * d.shake * (f.id === "classic" ? 1 : 1.7));
    for (let i = 0; i < 40; i++) k.sparks.throw(at, any(0.2).normalize(), size * 3.4 * (0.4 + Math.random()), 0.2, size * 0.07, 0.9);
    for (let i = 0; i < 4 + Math.round(f.bolts * 3); i++) k.bolts.strike(at, at.clone().addScaledVector(any(0.3).normalize(), size * 1.3), size * 0.07, 0.35);
    for (const b of c.creatures()) { box.setFromObject(b.root); if (box.isEmpty() || box.distanceToPoint(at) > size * 1.35) continue; box.getCenter(p).sub(at); this.hurt(b, p, 0.1); }
    if (f.id === "classic" || d.ruin <= 0.01) { this.smash(c, at, dig, 26); return; }
    /* 🎭 DOOMBEAM: a real crater, a ring along the ground, a flash on the world, and the air full of stone */
    c.blocks.index(c.worldRoot, at);
    const before = k.rift.cut; k.rift.crater(at, dig * (1 + 0.5 * d.ruin), this.feet(c), c.blocks, c.world, f); this.broke += k.rift.cut - before;
    postQuake(at.x, at.z, 10 + dig * 3);
    k.rings.ring(new THREE.Vector3(at.x, Math.floor(at.y) + 0.06, at.z), size * 2.2); k.rings.ring(new THREE.Vector3(at.x, Math.floor(at.y) + 0.1, at.z), size * 1.3);
    for (let i = 0; i < f.embers * 6; i++) k.embers.throw(at, any(0.6).normalize().multiplyScalar(8 + Math.random() * 16), 0.07, 1.2);
    for (let i = 0; i < f.smoke * 5; i++) k.smoke.puff(at.clone().add(any().multiplyScalar(size)), any(0.4).multiplyScalar(4), 0.9 + Math.random(), new THREE.Color(f.soot), 3.2);
    this.flash = Math.max(this.flash, 1); k.lamps.hit.position.copy(at); this.hotUntil = Math.max(this.hotUntil, this.time + f.cool * 1.4 + 1);
  }

  /** One drawn frame, after the view is where it will be. True while anything of it shows. */
  frame(c: PowerCtx): boolean {
    const dt = c.dt, on = this.firing && this.shown, t = (this.time += dt);
    this.let = Math.max(0, this.let - dt / 0.5); this.shake = damp(this.shake, 0, 5, dt); this.flash = damp(this.flash, 0, 6, dt);
    this.k = damp(this.k, on || this.let > 0.3 ? 1 : 0, on ? 16 : 7, dt); if (this.k < 0.004) this.k = 0;
    /* made as soon as a power is in your hand, so its lamps join the scene then (not at the first shot, with a stutter) */
    if (!this.kit && !this.shown && !on && !this.let) return false;
    const K = this.make(c.scene), [R, L] = c.palms, dir = new THREE.Vector3(), eye = new THREE.Vector3().setFromMatrixPosition(c.camera.matrixWorld), f = feelNow(), d = dialsNow();
    this.dress(K, f);
    c.camera.getWorldDirection(dir);
    for (const b of [K.beam, ...K.pair, ...K.palms, K.hit]) b.mesh.visible = false;
    for (const g of [K.vol, ...K.pairVol, ...K.flare, K.impact]) g.mesh.visible = false;
    K.lamps.palm.intensity = K.lamps.mid.intensity = 0; K.lamps.hit.intensity = 14 * this.flash * f.light * d.light;
    if (this.shown) { if (this.held) { if (on) this.gather(c, K, eye, dir, f, d); } else this.pour(c, K, eye, dir, on, f, d); }
    if (!on && this.blade.lines.length) this.carve(c, K, f, d);
    if (this.held && !on && this.charge > 0.08 && this.let > 0) this.release(c, K, eye, dir);
    this.fly(c, K);
    const open = on ? this.k : 0;
    K.runes[0].set(R, dir, 4.6 * U, open, t, dt); K.runes[1].set(L, dir, 4.6 * U, this.power === "gauntlet" ? 0 : open, t + 3, dt);
    K.sparks.step(dt, t); K.bolts.step(dt, t, c.camera);
    /* 🎭 DOOMBEAM: the ground giving way, and everything thrown off it */
    const solid = (x: number, y: number, z: number) => c.blocks.solid(c.world, x, y, z), feet = this.feet(c);
    const working = K.rift.step(dt, c.blocks, c.world, f, d, feet, c.worldRoot);
    K.pieces.step(dt, solid, (p) => { K.rift.landed(p); this.shake = Math.max(this.shake, 0.25 * f.shake * d.shake * Math.max(0, 1 - p.p.distanceTo(eye) / 18)); });
    K.smoke.step(dt, t); K.embers.step(dt, solid); K.rings.step(dt);
    K.molten.mesh.material.uniforms.uTime!.value = K.rift.time;
    K.molten.sync(K.rift.time);
    const cutGlow = K.rift.glowUntil > K.rift.time ? 1 : Math.max(0, 1 - (K.rift.time - K.rift.glowUntil) / 1.2);
    K.lamps.cut.position.copy(K.rift.glowAt); K.lamps.cut.intensity = 6 * cutGlow * f.light * d.light * (0.85 + 0.15 * Math.sin(t * 17));
    if (on || this.k > 0 || this.shots.length || this.bursts.length || working || K.pieces.list.length || K.smoke.live || K.embers.live || K.rings.count || t < this.hotUntil || this.flash > 0.02) this.still = t;
    return t - this.still < 1.2; // long enough for the last loose dots to go out
  }

  /** ☄️ C131DOOMBEAM: what the beam's lines touch bursts now, as wide as the ravine. The land is the ravine's. Returns the land it met. */
  private carve(c: PowerCtx, K: Kit, f: Feel, d: Dials) {
    const twin = this.power === "twin", soft = f.id === "classic" || d.ruin <= 0.01, half = (soft ? (d.ruin <= 0.01 ? 0 : 1) : cutHalf(f, d)) + (twin ? 1 : 0), feet = this.feet(c), before = K.rift.cut;
    let land: Touch | null = null;
    this.blade.run(c.blocks, c.world, half, BURST, (at) => K.rift.burst(at, c.blocks, c.world, f, feet), (t, dir, last) => {
      if (!(isEarth(t.kind, t.at[1], c.world.heightAt(t.at[0] + 0.5, t.at[2] + 0.5)) && (soft || (t.face?.[1] ?? 0) === 1 || dir.y < -0.3))) return "go";
      if (last) land = t; return "leave";
    });
    this.broke += K.rift.cut - before; if (K.rift.cut > before) this.hotUntil = Math.max(this.hotUntil, this.time + f.cool * 1.4 + 1);
    return land as Touch | null;
  }

  /** The two beams. */
  private pour(c: PowerCtx, K: Kit, eye: THREE.Vector3, dir: THREE.Vector3, on: boolean, f: Feel, d: Dials) {
    const t = this.time, dt = c.dt, twin = this.power === "twin", pd = powerDials(this.power), [R, L] = c.palms, p = on ? clamp((this.k - 0.5) * 2.4, 0, 1) : clamp(this.k * 1.6 - 0.35, 0, 1), classic = f.id === "classic";
    if (p <= 0.01) { this.reach = 0; this.heat = 0; return; }
    this.slow -= dt;
    const top = pd.reach ?? FAR, wide = twin ? 0.35 : 0.2;
    if (on) {
      const look = this.slow <= 0; if (look) this.slow = 0.05;
      this.blade.look(c.blocks, c.worldRoot, eye, dir, top);
      /* who stands in it: twenty looks a second is plenty, and cheap */
      if (look) { const m = this.meet(c, eye, dir, top, wide); this.being = m.being ? m.dist : top; this.last = { dist: m.dist, on: m.being?.id ?? m.block?.kind ?? "" }; if (m.being && this.reach >= m.dist - 1.5) this.hurt(m.being, dir, twin ? 0.25 : 0.4); }
      /* every frame: all it touches, from where it was to where it is, bursts */
      const front = Math.min(this.being, this.reach + dt * (pd.run ?? 95) + 1.5);
      this.blade.aim(eye, dir, front);
      const land = this.carve(c, K, f, d);
      K.pieces.hitBy(eye, dir, front, twin ? 1.2 : 0.7, (p) => K.rift.landed(p));
      if (!look) { const b = c.blocks.target(c.world, eye, dir, this.being); if (b && b.kind !== "plant") this.last = { dist: b.dist, on: b.kind }; else if (!b) this.last.dist = this.being; }
      if (land && look) {
        if (classic || d.ruin <= 0.01) { this.heat += 0.05 * (twin ? 2 : 1); if (this.heat > 0.3) { this.heat = 0; this.smash(c, new THREE.Vector3(...land.at).addScalar(0.5), twin ? 1.2 : 0.6, twin ? 7 : 1); } }
        else {
          /* 🎭 DOOMBEAM: into the ground, a ravine */
          c.blocks.index(c.worldRoot, new THREE.Vector3(...land.at));
          const ff = twin ? { ...f, width: f.width + 1, depth: f.depth * 1.2 } : f; K.rift.hit(land.at, dir, ff, d, this.feet(c)); postQuake(land.at[0] + 0.5, land.at[2] + 0.5, 12 + 4 * ff.width); this.hotUntil = Math.max(this.hotUntil, this.time + f.cool * 1.4 + 1);
        }
      }
    } else this.blade.rest();
    this.reach = Math.min(this.last.dist, on ? this.reach + dt * (pd.run ?? 95) : this.reach);
    const far = eye.clone().addScaledVector(dir, Math.max(1.6, this.reach)), breathe = 1 + Math.sin(t * 23) * 0.035 + Math.sin(t * 9.1) * 0.05, there = this.reach >= this.last.dist - 0.2 && this.last.dist < (pd.reach ?? FAR) - 1;
    const wd = d.width, flow = f.flow * d.speed, skin = classic ? 1 : f.skin, glowK = d.glow, vis = classic ? 0 : 1;
    const flick = 1 + f.flicker * (Math.sin(t * 47) * 0.3 + Math.sin(t * 113.7) * 0.2 + (Math.random() - 0.5) * 0.5);
    if (twin) {
      const offset = R.clone().sub(L).normalize().multiplyScalar(0.45);
      for (const i of [0, 1] as const) {
        const hand = i ? L : R, tip = far.clone().addScaledVector(offset, i ? -1 : 1);
        K.pair[i].set(hand, tip, 7 * U * breathe * p * wd, p * skin, t + 9 * i, 3 * i);
        K.palms[i].set(hand, 4 * U * breathe * p, p, t, 0, 0, 5 + i);
        if (vis) {
          K.pairVol[i].set(hand, tip, f.core * wd * breathe, f.glow * wd, f.coreI, f.glowI * glowK, p, t + 4 * i, flow, f.pulse);
          K.flare[i].set(hand, null, f.core * wd, f.glow * wd, f.coreI, f.glowI * glowK, p, t, flow, 0);
        }
      }
    } else {
      K.beam.set(R, far, 7.5 * U * breathe * (0.35 + 0.65 * p) * wd, p * skin, t); K.palms[0].set(R, 3.4 * U * breathe * p, p, t, 0, 0, 3);
      if (vis) {
        K.vol.set(R, far, f.core * wd * breathe, f.glow * wd, f.coreI, f.glowI * glowK, p, t, flow, f.pulse);
        K.flare[0].set(R, null, f.core * 0.9 * wd, f.glow * 0.55 * wd, f.coreI * 1.2, f.glowI * glowK * 1.1, p, t, flow, 0);
      }
    }
    /* the light the beam throws on the world: your hand, the ground along it and where it lands */
    if (vis) {
      const lk = f.light * d.light * p;
      K.lamps.palm.position.copy(twin ? R.clone().lerp(L, 0.5) : R).addScaledVector(dir, 0.5); K.lamps.palm.intensity = 1.2 * lk * flick;
      K.lamps.mid.position.copy(R).lerp(far, 0.5); K.lamps.mid.intensity = Math.min(5, 0.45 * far.distanceTo(R)) * lk * flick * (twin ? 1.5 : 1);
      if (there) { K.lamps.hit.position.copy(far).addScaledVector(dir, -0.7); K.lamps.hit.intensity = Math.max(K.lamps.hit.intensity, 7 * lk * flick * (twin ? 1.6 : 1)); }
    }
    if (there) {
      K.hit.set(far, (twin ? 22 : 15) * U * breathe * p * wd, p * skin, t * 1.2, 0, 0, 12);
      if (vis) K.impact.set(far.clone().addScaledVector(dir, -0.25), null, f.core * 3 * wd, f.glow * 2.4 * wd * (twin ? 1.4 : 1), f.coreI * 1.2, f.glowI * glowK * 1.2, p * (0.85 + 0.15 * flick), t, flow, 0);
      if (Math.random() < dt * 60) K.sparks.throw(far, dir.clone().multiplyScalar(-0.5).setY(0.4), 4.5, 0.9, 1.5 * U, 0.7);
      if (Math.random() < dt * (9 + f.bolts * 14)) K.bolts.strike(far, far.clone().addScaledVector(any(0.2), 2 + 3 * Math.random()), 0.06 * wd);
      if (vis) {
        /* 🎭 DOOMBEAM: the hit sprays: embers off the molten face, smoke rolling up out of the cut, chips spat back */
        const back = dir.clone().negate();
        for (let i = 0; i < Math.floor(f.embers * 60 * dt * p) + (Math.random() < (f.embers * 60 * dt * p) % 1 ? 1 : 0); i++) K.embers.throw(far, back.clone().multiplyScalar(4 + Math.random() * 7).add(any(0.8).multiplyScalar(9)), 0.045 + Math.random() * 0.04, 0.9);
        if (Math.random() < dt * f.smoke * 7 * p) K.smoke.puff(far.clone().addScaledVector(back, 0.6), any(1.5).multiplyScalar(2.5), 0.5 + Math.random() * 0.5, new THREE.Color(f.soot).lerp(this.look.a, 0.08), 2.6);
        /* lightning feels: arcs from where it lands into the ground round it */
        if (f.bolts > 1 && Math.random() < dt * f.bolts * 5) { const a = far.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, -1 - Math.random() * 2, (Math.random() - 0.5) * 7)); K.bolts.strike(far, a, 0.08, 0.2); }
      }
    }
    /* lightning crawling along the beam itself */
    if (vis && f.bolts > 0 && Math.random() < dt * f.bolts * 6) { const a = R.clone().lerp(far, Math.random() * 0.7), b = a.clone().addScaledVector(dir, 1.5 + Math.random() * 3).add(any().multiplyScalar(0.5)); K.bolts.strike(a, b, 0.035, 0.12); }
    if (Math.random() < dt * 60) K.sparks.throw(R.clone().lerp(far, Math.random() ** 2 * 0.6), dir, 3.5, 0.75, 1.4 * U, 0.6);
    if (on) this.shake = Math.max(this.shake, (twin ? 0.42 : 0.2) * p * f.shake * d.shake * (classic ? 1 : there ? 2.6 : 1.4));
    /* 🫨 FEELPACK: the view leans into the beam while it pours (one push about every 0.6 s, overlapping) and punches the
       moment it lands on something; a twin beam pushes harder. */
    if (on) {
      if ((this.holdFeel -= dt) <= 0) { this.holdFeel = 0.6; postFeel("doom_beam_hold", (twin ? 1 : 0.75) * p); }
      if (there && !this.wasThere) postFeel("doom_beam_impact", (twin ? 1 : 0.8) * Math.max(0.4, f.shake));
    }
    this.wasThere = on && there;
  }
  private core(eye: THREE.Vector3, dir: THREE.Vector3) { return eye.clone().addScaledVector(dir, 1.7).add(new THREE.Vector3(0, 0.34, 0)); }
  /** The sphere and the burst while you hold. */
  private gather(c: PowerCtx, K: Kit, eye: THREE.Vector3, dir: THREE.Vector3, f: Feel, d: Dials) {
    const t = this.time, dt = c.dt, [R, L] = c.palms, q = (this.charge = Math.min(1, this.charge + dt / (powerDials(this.power).gather ?? 1.4))), beat = 1 + Math.sin(t * 17) * 0.03 * (1 + q), core = this.core(eye, dir), ball = this.power === "sphere", vis = f.id !== "classic";
    this.shake = Math.max(this.shake, q * 0.25 * f.shake * d.shake);
    if (ball) K.hit.set(core, (3 + 8 * q) * U * beat, clamp(q * 5, 0, 1), t, 0, 1, 2);
    else { K.palms[0].set(R, (2.2 + 3.4 * q) * U * beat, this.k, t, 0, 1, 2); K.palms[1].set(L, (2.2 + 3.4 * q) * U * beat, this.k, t, 0, 1, 9); }
    if (vis) {
      /* 🎭 DOOMBEAM: the gathered light is a volume too, and lights the world as it grows */
      const at = ball ? core : R.clone().lerp(L, 0.5), size = (ball ? 0.5 : 0.35) * (0.4 + q) * d.width;
      K.flare[0].set(at, null, f.core * (1 + 2 * q) * d.width, size, f.coreI, f.glowI * d.glow * (0.6 + q), clamp(q * 4, 0, 1), t, f.flow * d.speed, f.pulse);
      if (!ball) K.flare[1].set(L, null, f.core * (0.6 + q) * d.width, size * 0.6, f.coreI, f.glowI * d.glow, clamp(q * 4, 0, 1), t + 2, f.flow, f.pulse);
      K.lamps.palm.position.copy(at); K.lamps.palm.intensity = (1 + 6 * q) * f.light * d.light * (1 + f.flicker * 0.3 * Math.sin(t * 41));
    }
    for (const h of [R, L]) if (Math.random() < dt * (5 + q * 12 + f.bolts * 6)) K.bolts.strike(h, ball ? core : h.clone().addScaledVector(dir, 0.8).add(any(-0.2)), 0.028, 0.12);
    if (Math.random() < dt * 50) { const a = any(0.1).normalize(), o = (ball ? core : R.clone().lerp(L, 0.5)).addScaledVector(a, 1.1 + q); K.sparks.throw(o, a.negate(), 3 + q * 3, 0.1, U, 0.45); }
  }
  private release(c: PowerCtx, K: Kit, eye: THREE.Vector3, dir: THREE.Vector3) {
    const s = 0.4 + 0.6 * this.charge, pd = powerDials(this.power); this.charge = 0;
    postFeel("doom_cast", s);
    if (this.power === "nova") { this.burst(c, eye.clone().setY(eye.y - 0.7), 5.4 * s * (pd.radius ?? 1), 4.2 * s * (pd.push ?? 1)); return; }
    const at = this.core(eye, dir), m = this.meet(c, eye, dir, FAR, 0.4), to = eye.clone().addScaledVector(dir, Math.max(3, m.dist)), ball = this.ball();
    K.group.add(ball.mesh); this.shots.push({ at, dir: to.sub(at).normalize(), size: 11 * U * s * (pd.size ?? 1), gone: 0, ball, speed: pd.speed ?? 30, blast: pd.blast ?? 1 }); this.shake += 0.6;
  }
  /** Thrown spheres and opening bursts. */
  private fly(c: PowerCtx, K: Kit) {
    const t = this.time, dt = c.dt, f = feelNow(), d = dialsNow(), vis = f.id !== "classic";
    for (const s of [...this.shots]) {
      const go = s.speed * dt, m = this.meet(c, s.at, s.dir, go + s.size, s.size * 0.5); s.gone += go;
      if (m.being || m.block || s.gone > FAR) { s.at.addScaledVector(s.dir, Math.max(0, m.dist - 0.2)); this.burst(c, s.at, s.size * 4.6 * s.blast, (0.9 + s.size * 2.4) * s.blast); s.ball.dispose(); s.ball.mesh.removeFromParent(); this.shots.splice(this.shots.indexOf(s), 1); continue; }
      s.at.addScaledVector(s.dir, go); s.ball.set(s.at, s.size * 1.35, 1, t, 0, 0, 6);
      if (vis) { K.flare[1].set(s.at, null, f.core * 2 * d.width, s.size * 2.6 * d.width, f.coreI, f.glowI * d.glow, 1, t, f.flow, f.pulse); K.lamps.mid.position.copy(s.at); K.lamps.mid.intensity = 6 * f.light * d.light; }
      if (Math.random() < dt * 80) K.sparks.throw(s.at, s.dir.clone().negate(), 2.5, 0.8, s.size * 0.09, 0.7);
      if (vis && Math.random() < dt * f.embers * 20) K.embers.throw(s.at, s.dir.clone().negate().multiplyScalar(3).add(any().multiplyScalar(4)), 0.05, 0.6);
      if (Math.random() < dt * 20) K.bolts.strike(s.at, s.at.clone().addScaledVector(any(), s.size * 5), 0.05, 0.14);
    }
    for (const b of [...this.bursts]) {
      b.t += dt / 0.85;
      if (b.t >= 1) { b.ball.dispose(); b.ball.mesh.removeFromParent(); this.bursts.splice(this.bursts.indexOf(b), 1); continue; }
      const out = 1 - (1 - b.t) ** 3; b.ball.set(b.at, b.size * (0.25 + 1.05 * out), b.t < 0.1 ? b.t * 10 : 1 - Math.max(0, (b.t - 0.45) / 0.55) ** 1.6, t, clamp(0.25 + out * 0.75, 0, 0.94), 0, b.seed);
      if (vis) K.impact.set(b.at, null, f.core * 4 * d.width, b.size * (0.3 + 0.5 * out) * d.width, f.coreI, f.glowI * d.glow * 1.4, (1 - b.t) ** 1.5, t, f.flow, 0);
    }
  }
  info() {
    const r = (n: number) => Math.round(n * 100) / 100, K = this.kit, f = feelNow();
    return { power: this.power, firing: this.firing, k: r(this.k), charge: r(this.charge), reach: r(this.reach), on: this.last.on, fired: this.fired, struck: this.struck, broke: this.broke, shots: this.shots.length, bursts: this.bursts.length, beam: !!K?.beam.mesh.visible || !!K?.pair[0].mesh.visible, runes: !!K?.runes[0].group.visible,
      feel: f.id, volume: !!K?.vol.mesh.visible, lamps: K ? K.lamps.all().map((l) => r(l.intensity)) : [], at: K ? K.rift.glowAt.toArray().map(r) : null, cut: K?.rift.cut ?? 0, deep: K?.rift.deep ?? 0, fell: K?.rift.fell ?? 0, landed: K?.pieces.landed ?? 0, pieces: K?.pieces.list.length ?? 0, falling: K?.pieces.falling ?? 0, molten: K?.molten.count ?? 0, smoke: K?.smoke.live ?? 0, embers: K?.embers.live ?? 0, rifting: K?.rift.busy ?? 0, shake: r(this.shake) };
  }
  dispose() {
    this.blade.lines.length = 0;
    for (const s of [...this.shots, ...this.bursts]) s.ball.dispose();
    const k = this.kit; if (!k) return;
    for (const x of [k.beam, ...k.pair, ...k.palms, k.hit, k.sparks, ...k.runes, k.bolts, k.vol, ...k.pairVol, ...k.flare, k.impact, k.molten, k.pieces, k.smoke, k.embers, k.rings, k.lamps]) x.dispose();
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
