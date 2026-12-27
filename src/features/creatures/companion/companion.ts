import { Ragdoll } from "../villagerFall";
/**
 * 🧱 SANDROUNDS: the person who lives in the sandbox (J, 12 Dec 2026: "i can give it to another player simulation that will
 * use ANY item i drop to him, he should be a guy that stays in the sandbox at all times and does what any starter player
 * might do, look for food or start getting wood to build").
 *
 * He is the villager 🔨 ANVIL stands by the anvil (one person, his name kept). He walks the world's own ground, fells the
 * world's own trees, makes planks, builds a house block by block, eats what he finds. A thing dropped to him he walks to,
 * picks up and uses: a gun he fires at a target he sets up, a lantern he holds high, a gauntlet he wears, food he eats, a
 * block he builds with, anything else he turns over in both hands. What he wants is brain.ts; his body is body.ts.
 */
import * as THREE from "three";
import { ImpactPose } from "../impactPose";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ModelStage } from "@/features/models/viewer";
import { labOf } from "@/features/models/light/lab";
import { noisy, pixelBox } from "@/features/models/anvil/pixels";
import { Shot } from "@/features/sandrounds/shot";
import { feelOf, isEffect, partName, type Feel } from "@/features/sandrounds/rules";
import { START, SAYS, SHOT_EVERY, USES, USE_FOR, craft, gripsOf, house, hungrier, kindOf, nextDoing, type Doing, type Grips, type Kind, type Needs } from "./brain";
import { PersonBody } from "./body";

export type Gift = { name: string; url?: string; colour?: string; top?: string; feel?: { own: Feel; want: Feel } | null };
type Held = { gift: Gift; kind: Kind; root: THREE.Object3D; pivot: THREE.Group; grips: Grips; shot: Shot | null; t: number; shots: number; next: number };
type Dropped = { gift: Gift; root: THREE.Object3D; shot: Shot | null; box: THREE.Group; v: THREE.Vector3; t: number; down: boolean };
type Tree = { x: number; z: number; y: number; logs: { mesh: THREE.InstancedMesh; i: number; y: number; k: string }[] };
type Go = { x: number; z: number; near: number };
/** 🌍 SANDWORLD: how long he lies after he is killed before he gets up (s). */
export const DOWN_FOR = 60;
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0), SPEED = 2.6, M = new THREE.Matrix4(), P = new THREE.Vector3();
const blockKey = (x: number, y: number, z: number) => `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;

export class Companion {
  readonly body: PersonBody;
  needs: Needs = { ...START };
  doing: Doing = "rest";
  held: Held | null = null;
  /** What he was given and keeps. */
  kept: string[] = [];
  drops: Dropped[] = [];
  private go: Go | null = null;
  private stuck = 0;
  private heading = 0;
  private speed = 0;
  private work = 0;
  /** 🧠 SMARTMOBS: something dangerous is near: he drops what he is at and runs (or hides) there; null: his own day. */
  scare: { x: number; z: number; still: boolean } | null = null;
  private scared = false;
  /** How fast he goes now. */
  get going() { return this.speed; }
  private think = 0;
  private tree: Tree | null = null;
  private trees: Tree[] = [];
  // The ground sampler excludes trunks. Keep rendered columns separate from chop targets
  // (a short trunk or one the villager gave up chopping still occupies space).
  private trunks = new Map<string, Tree>();
  private inTrunk(x: number, y: number, z: number) {
    for (let i = Math.floor(x - .6); i <= Math.floor(x + .6); i++)
      for (let j = Math.floor(z - .6); j <= Math.floor(z + .6); j++) {
        const tree = this.trunks.get(i + "," + j);
        if (tree?.logs.some(l => l.y + .5 > y && l.y - .5 < y + 2 &&
            l.mesh.visible && l.mesh.instanceMatrix.array[l.i * 16 + 5] !== 0)) return true;
      }
    return false;
  }

  /** Where he is easing to, out of a trunk he stands in. */
  private out: { x: number; z: number } | null = null;
  /** Inside a trunk he walks out of it, never in one jump (at once only when no time is given). True while he does. */
  private clearTrunk(dt = Infinity): boolean {
    const p = this.person.position;
    if (!this.inTrunk(p.x, p.y, p.z)) { this.out = null; return false; }
    this.out ??= this.wayOut();
    if (!this.out) return false;
    const dx = this.out.x - p.x, dz = this.out.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, (SPEED * dt) / Math.max(d, 1e-6));
    p.x += dx * k; p.z += dz * k;
    if (k === 1) this.out = null;
    this.speed = SPEED;
    this.face(Math.atan2(dx, dz), dt);
    return true;
  }
  private wayOut() {
    const p = this.person.position;
    for (const radius of [.5, 1, 1.5, 2, 2.5, 3]) for (let i = 0; i < 8; i++) {
      const x = p.x + radius * Math.cos(i * Math.PI / 4), z = p.z + radius * Math.sin(i * Math.PI / 4);
      const y = this.st.groundAt(x, z);
      if (y == null || Math.abs(y - p.y) > 1.25 || (this.st.gen?.waterAt(x, z) ?? -Infinity) > y ||
          this.inTrunk(x, y, z) || this.wallAt(x, y + .5, z)) continue;
      return { x, z };
    }
    return null;
  }
  private plant: { x: number; z: number; mesh: THREE.InstancedMesh; i: number } | null = null;
  private seen = 0;
  private cut = new Set<string>();
  /** Trees he could not get to. */
  private bad = new Set<string>();
  private land: unknown = null;
  private site: { x: number; y: number; z: number } | null = null;
  private plan = house();
  /** 🎪 SANDSTAGE: his house is the world's own blocks (one piece each, under the world's group, named as its blocks are): the player's hand breaks them, the sun lights them. */
  private blocks: THREE.InstancedMesh[] = [];
  private one: THREE.Mesh | null = null;
  private laid = new Map<string, THREE.InstancedMesh>();
  /** 🎪 SANDSTAGE: shots left for one who acts out a gun round (he stops empty and waits for a press); null: he loads by himself. */
  mag: number | null = null;
  full = 8;
  /** Where he stays, when it is not the anvil. */
  home: { x: number; z: number; r: number } | null = null;
  private built = 0;
  private target: THREE.Group | null = null;
  private aim = new THREE.Vector3();
  /** His lantern's light: in the scene only while it shines (a lamp at 0 still costs every lit surface). */
  private glow = new THREE.PointLight(0x7dffa0, 0, 12, 1.6);
  private apple = pixelBox(4, 4, 4, [0, -2, 0], (c, w, h, f) => { noisy("#c8322c", 0.12, 61)(c, w, h, f); if (f === "top") { c.fillStyle = "#5b3a1c"; c.fillRect(1, 1, 2, 2); } });
  private loads = new Map<string, Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }>>();
  private clock = 0;
  private shade = 0;
  /** The camera rides with him: his own eyes, behind him, or in front. */
  view: "1st" | "back" | "front" | null = null;
  private rode = new THREE.Vector3();
  onChange: (() => void) | null = null;
  /** 🌍 SANDWORLD (J, note 63: "i should be able to blow his brains out too, and kill him"): his health (the game's 20),
   *  seconds since he fell (null: up), the shove and the jolt a hit gives him. He gets up again after `DOWN_FOR`. */
  hp = 20;
  downT: number | null = null;
  private knock = new THREE.Vector3();
  private jolt = 0;
  private readonly recoil = new ImpactPose();
  private joltAxis = new THREE.Vector3(1, 0, 0);
  private ragdoll?: Ragdoll;
  /** 🌍 SANDWORLD (note 92: "these dudes are still looking at me"): where his eyes wander when nothing holds them. */
  private gazeYaw = 0;
  private gazeNext = 0;
  get alive() { return this.downT === null; }

  constructor(readonly st: ModelStage, readonly person: THREE.Group) {
    this.body = person.userData.body as PersonBody;
    this.needs.left = this.plan.length;
    this.apple.visible = false; this.body.right.fist.add(this.apple);
    this.glow.position.set(-0.4, 1.4, 0.5);
    this.heading = person.rotation.y;
  }
  private shine(to: number, k: number) {
    const g = this.glow, on = to > 0 || g.intensity > 0.02;
    g.intensity = on ? g.intensity + (to - g.intensity) * k : 0;
    if (on && !g.parent) this.body.upper.add(g); else if (!on && g.parent) g.removeFromParent();
  }
  get hasHouse() { return this.laid.size > 0; }

  /** 🌍 SANDWORLD: a hit (a round from your gun, a power): `by` 1 body, 2 head, huge a head blown off; `damage` the round's. */
  hurt(dir: [number, number], by = 1, hit?: { damage: number; zone?: string; burst?: boolean }) {
    if (this.downT !== null) return;
    const dmg = hit?.burst || by >= 1e5 ? 1e9 : hit ? Math.max(1, hit.damage / (hit.zone === "head" ? 3 : 6)) : by * 4;
    this.hp = Math.max(0, this.hp - dmg);
    const heavy = Math.min(1.5, dmg / 6);
    this.recoil.strike(hit?.zone, heavy, dir, this.heading);
    this.knock.add(new THREE.Vector3(dir[0], 0, dir[1]).multiplyScalar(1.6 * heavy));
    this.joltAxis.set(dir[1], 0, -dir[0]).normalize(); if (this.joltAxis.lengthSq() < 0.5) this.joltAxis.set(1, 0, 0);
    this.jolt = Math.min(1.1, this.jolt + 0.3 + 0.4 * heavy);
    /* a hit scares him off: he runs from where it came */
    const p = this.person.position; if (this.hp > 0) this.scare = { x: p.x + dir[0] * 9, z: p.z + dir[1] * 9, still: false };
    if (this.hp <= 0) { this.downT = 0; this.letGo();
      this.person.rotation.set(0,this.heading,0);
      this.body.walk(0,1); this.body.rest(1);
      this.body.head.rotation.z = this.body.head.position.x = this.body.upper.rotation.z = 0;
      this.body.head.visible = true;
      this.ragdoll = new Ragdoll(this.person, dir, hit?.zone, heavy);
      this.go = null; this.speed = 0; this.view = null; this.body.head.visible = true; }
    this.st.wakeFights(); this.st.dirty = true; this.onChange?.();
  }
  /** Up again where he fell, whole (the wounds take their own marks back once he is alive). */
  private getUp() { this.ragdoll = undefined; this.downT = null; this.hp = 20; this.jolt = 0; this.knock.set(0, 0, 0); this.scare = null; this.think = 0; this.onChange?.(); }
  get name() { return String(this.person.userData.name ?? "He"); }
  /** What he is at, in words. */
  says() { const h = this.held; return this.doing === "use" && h ? `${USES[h.kind]} (${h.gift.name})` : SAYS[this.doing]; }

  /* ---- given things ---- */

  private load(url: string) {
    let p = this.loads.get(url);
    if (!p) { p = new GLTFLoader().loadAsync(url).then((g) => ({ scene: g.scene as THREE.Object3D, animations: g.animations })); p.catch(() => this.loads.delete(url)); this.loads.set(url, p); }
    return p;
  }
  /** Thrown to him from `from`: it lands in front of him, turns over the ground as a dropped item does, and he fetches it. */
  async give(gift: Gift, from: THREE.Vector3): Promise<boolean> {
    let root: THREE.Object3D, clips: THREE.AnimationClip[] = [];
    if (gift.url) {
      const g = await this.load(gift.url).catch(() => null);
      if (!g || this.st.disposed) return false;
      /* one copy of each file: given again, it leaves his hands (or the ground) and falls anew */
      if (this.held?.root === g.scene) this.letGo();
      this.drops = this.drops.filter((d) => { if (d.root !== g.scene) return true; d.box.removeFromParent(); return false; });
      root = g.scene; clips = g.animations;
    } else {
      const side = gift.colour ?? "#8b5a2b", top = gift.top ?? side;
      root = pixelBox(16, 16, 16, [0, 0, 0], (c, w, h, f) => noisy(f === "top" ? top : side, 0.14, 51)(c, w, h, f)); root.name = "block";
    }
    root.removeFromParent(); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1);
    const shot = clips.length ? new Shot(root, clips) : null;
    /* 🔊 SOUNDEAR: what he fires is heard from where he stands */
    if (shot) { shot.speak(`${gift.name} ${gift.url ?? ""}`); shot.where = () => root.getWorldPosition(new THREE.Vector3()); }
    const box = new THREE.Group(), b = this.boxOf(root), s = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
    const inner = new THREE.Group(); inner.add(root); inner.position.copy(mid).negate();
    box.add(inner); box.scale.setScalar(Math.min(1.8, 0.42 / Math.max(s.x, s.y, s.z, 1e-3)));
    box.name = "dropped item"; box.position.copy(from);
    this.st.scene.add(box); this.st.sun.dress(box);
    /* a throw that lands a step in front of him */
    const me = this.person.position, dx = from.x - me.x, dz = from.z - me.z, d = Math.hypot(dx, dz) || 1, T = 0.75;
    const tx = me.x + (dx / d) * Math.min(d, 1.6), tz = me.z + (dz / d) * Math.min(d, 1.6), ty = (this.st.groundAt(tx, tz) ?? me.y) + 0.25;
    this.drops.push({ gift, root, shot, box, v: new THREE.Vector3((tx - from.x) / T, (ty - from.y) / T + 0.5 * 18 * T, (tz - from.z) / T), t: 0, down: false });
    this.think = 0; this.st.wakeFights(); this.onChange?.();
    return true;
  }
  private boxOf(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    const b = new THREE.Box3(), inv = root.matrixWorld.clone().invert();
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || isEffect(m.name)) return; const x = new THREE.Box3().setFromObject(m, true); if (!x.isEmpty() && x.getSize(P).length() > 1e-3) b.union(x); });
    if (b.isEmpty()) b.setFromObject(root);
    return b.applyMatrix4(inv);
  }
  private take(d: Dropped) {
    this.letGo();
    d.box.removeFromParent();
    const root = d.root, kind = kindOf(d.gift.name, d.gift.url), pivot = new THREE.Group();
    root.removeFromParent(); root.position.set(0, 0, 0);
    const shot = d.shot;
    if (shot) { shot.own = d.gift.feel?.own ?? feelOf({}, shot.measured); shot.want = d.gift.feel?.want ?? shot.own; shot.rest(); }
    const b = this.boxOf(root), trig = shot?.part("trigger");
    let t: [number, number, number] | null = null;
    if (trig) { const tb = new THREE.Box3().setFromObject(trig, true); if (!tb.isEmpty()) t = tb.getCenter(new THREE.Vector3()).toArray() as [number, number, number]; }
    const grips = gripsOf(kind, { min: b.min.toArray() as [number, number, number], max: b.max.toArray() as [number, number, number] }, t);
    pivot.name = "held"; pivot.add(root);
    if (kind === "glove") {
      /* worn: its cuff at the arm's end, its fingers the way the fist points */
      pivot.rotation.z = Math.PI; pivot.position.y = -2 / 16; this.body.right.fist.add(pivot);
    } else if (kind === "ring") {
      /* 🌍 SANDWORLD (note 92): worn round the arm just above the fist, a little wider than the arm (a quarter block), its
         hole along the arm: the box's thinnest side is the ring's thickness, turned to lie along the arm */
      const s = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3()), big = Math.max(s.x, s.y, s.z, 1e-3);
      root.position.copy(mid).negate();
      if (s.x <= s.y && s.x <= s.z) pivot.rotation.z = Math.PI / 2; else if (s.z <= s.x && s.z <= s.y) pivot.rotation.x = Math.PI / 2;
      pivot.scale.setScalar(0.34 / big); pivot.position.y = 1.5 / 16; this.body.right.fist.add(pivot);
    } else { pivot.scale.setScalar(grips.scale); this.body.hold.add(pivot); }
    this.st.sun.dress(pivot);
    this.held = { gift: d.gift, kind, root, pivot, grips, shot, t: 0, shots: 0, next: 1.2 };
    this.kept = [d.gift.name, ...this.kept.filter((x) => x !== d.gift.name)].slice(0, 9);
    this.onChange?.();
  }
  private letGo() { const h = this.held; if (!h) return; h.shot?.dispose(); h.root.removeFromParent(); h.pivot.removeFromParent(); this.held = null; this.shine(0, 1); this.putTarget(null); }

  /* ---- the world he reads ---- */

  /** The trees and plants near him, as they are drawn (read again every few seconds: the world is built as you go). */
  private look() {
    const gen = this.st.gen, me = this.person.position;
    this.trunks.clear(); this.trees = []; this.plant = null;
    if (!gen) return;
    const cols = this.trunks;
    let best = 30 * 30;
    gen.group.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (!im.isInstancedMesh || !im.visible) return;
      const logs = im.name === "gen_logs", plants = im.name === "gen_plants";
      if (!logs && !plants) return;
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, M); P.setFromMatrixPosition(M);
        if (M.elements[0] === 0 && M.elements[5] === 0) continue;
        const d = (P.x - me.x) ** 2 + (P.z - me.z) ** 2;
        if (d > 45 * 45) continue;
        const k = `${logs ? "l" : "p"}${blockKey(P.x, P.y, P.z)}`;
        /* a piece of the world drawn again: what he cut stays cut */
        if (this.cut.has(k)) { im.setMatrixAt(i, HIDE); im.instanceMatrix.needsUpdate = true; continue; }
        if (logs) { const c = `${Math.floor(P.x)},${Math.floor(P.z)}`; let t = cols.get(c); if (!t) { t = { x: P.x, z: P.z, y: P.y, logs: [] }; cols.set(c, t); } t.y = Math.min(t.y, P.y); t.logs.push({ mesh: im, i, y: P.y, k }); }
        else if (d < best && d > 2) { best = d; this.plant = { x: P.x, z: P.z, mesh: im, i }; }
      }
    });
    this.trees = [...cols.values()].filter((t) => t.logs.length > 2 && !this.bad.has(`${Math.floor(t.x)},${Math.floor(t.z)}`) && Math.abs((this.st.groundAt(t.x, t.z) ?? t.y) - t.y) < 2.5).sort((a, b) => this.far(a) - this.far(b));
    for (const t of this.trees) t.logs.sort((a, b) => a.y - b.y);
  }
  private far(p: { x: number; z: number }) { return Math.hypot(p.x - this.person.position.x, p.z - this.person.position.z); }
  private hide(mesh: THREE.InstancedMesh, i: number, kind: "l" | "p") { mesh.getMatrixAt(i, M); P.setFromMatrixPosition(M); this.cut.add(`${kind}${blockKey(P.x, P.y, P.z)}`); mesh.setMatrixAt(i, HIDE); mesh.instanceMatrix.needsUpdate = true; this.st.sun.stale = true; }
  /** A felled tree's leaves fall with it. */
  private leaves(t: Tree) {
    const top = Math.max(...t.logs.map((l) => l.y));
    this.st.gen?.group.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (!im.isInstancedMesh || im.name !== "gen_leaves") return;
      let n = 0;
      for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); P.setFromMatrixPosition(M); if (Math.abs(P.x - t.x) < 3.2 && Math.abs(P.z - t.z) < 3.2 && P.y > t.y + 1 && P.y < top + 3.5) { im.setMatrixAt(i, HIDE); n++; } }
      if (n) im.instanceMatrix.needsUpdate = true;
    });
  }
  /** Flat dry ground for the house, ten steps or so from the anvil. */
  private findSite() {
    const a = this.st.anvil?.group.position ?? this.person.position, g = (x: number, z: number) => this.st.groundAt(x, z) ?? 0;
    let best: { x: number; y: number; z: number; s: number } | null = null;
    for (let i = 0; i < 40; i++) {
      const an = i * 2.4, r = 9 + (i % 8) * 1.5, x = Math.floor(a.x + Math.cos(an) * r) + 0.5, z = Math.floor(a.z + Math.sin(an) * r) + 0.5;
      const hs = [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0], [0, 3]].map(([dx, dz]) => g(x + dx!, z + dz!)), hi = Math.max(...hs);
      const wet = this.st.gen?.waterAt(x, z); if (wet != null && wet > hi) continue;
      const s = hi - Math.min(...hs) + (z < a.z ? 0 : 0.2);
      if (!best || s < best.s) best = { x, y: hi, z, s };
    }
    this.site = best;
  }
  private lay() {
    const s = this.site!, at = this.plan[this.built]!;
    if (!this.one) this.one = pixelBox(16, 16, 16, [0, 0, 0], (c, w, h, f) => { noisy("#b8945f", 0.09, 71)(c, w, h, f); c.fillStyle = "#86673e"; for (let y = 3; y < h; y += 4) c.fillRect(0, y, w, 1); for (let y = 0; y < h; y += 4) c.fillRect((y * 5) % 13, y, 1, 4); }) as THREE.Mesh;
    const b = new THREE.InstancedMesh(this.one.geometry, this.one.material, 1), x = s.x + at[0], y = s.y + at[1] + 0.5, z = s.z + at[2];
    b.name = "gen_blocks"; b.userData.house = true; b.castShadow = b.receiveShadow = true;
    b.setMatrixAt(0, M.makeTranslation(x, y, z)); b.setColorAt(0, new THREE.Color("#f0e6d2")); b.computeBoundingSphere();
    (this.st.gen?.group ?? this.st.scene).add(b); this.blocks.push(b); this.laid.set(blockKey(x, y, z), b);
    this.built++;
    this.needs.left = this.plan.length - this.built;
    this.st.sun.stale = true; labOf(this.st)?.voxels.invalidate();
  }
  /** A block of his house stands there (one J broke does not). */
  wallAt(x: number, y: number, z: number): boolean { const b = this.laid.get(blockKey(x, y, z)); return !!b && b.instanceMatrix.array[0] !== 0; }
  /** The top of his house over a spot, or null. */
  roofAt(x: number, z: number): number | null { const s = this.site; if (!s || !this.laid.size || Math.abs(x - s.x) > 3 || Math.abs(z - s.z) > 3) return null; for (let y = 3; y >= 0; y--) if (this.wallAt(x, s.y + y + 0.5, z)) return Math.floor(s.y + y + 0.5) + 1; return null; }
  private raze() { for (const b of this.blocks) { b.removeFromParent(); b.dispose(); } this.blocks = []; this.laid.clear(); this.built = 0; labOf(this.st)?.voxels.invalidate(); }
  /** 🎪 SANDSTAGE: a press on him: an empty gun is loaded, then he goes on shooting. True when he did something. */
  pressed(): boolean {
    const h = this.held; if (!h?.shot || this.mag === null || this.mag >= this.full) return false;
    const c = h.shot.clips.find((x) => /(^|_)reload_empty$/i.test(x.name) && this.mag === 0) ?? h.shot.clips.find((x) => /(^|_)reload$/i.test(x.name));
    h.t = 0; h.next = (c ? h.shot.play(c.name) : 0.6) + 0.4; this.mag = this.full; this.think = 0; this.go = null; this.st.wakeFights(); this.onChange?.();
    return true;
  }
  /** The slide stays back on an empty gun. */
  private showEmpty() { const s = this.held?.shot, c = s?.clips.find((x) => /(^|_)empty$/i.test(x.name) && !/reload/i.test(x.name)); if (s && c && s.now !== c.name) s.play(c.name, true); }
  /** A straw target on a post, ten blocks off, for a gun. */
  private putTarget(at: THREE.Vector3 | null) {
    this.target?.removeFromParent();
    if (!at) { this.target = null; return; }
    const g = new THREE.Group(); g.name = "his target";
    const rings = (c: CanvasRenderingContext2D, w: number, h: number, f: string) => { noisy("#d8b45a", 0.12, 81)(c, w, h, f as "top"); if (f === "front" || f === "back") for (const [r, col] of [[7, "#f1efe6"], [5, "#c8322c"], [3, "#f1efe6"], [1, "#c8322c"]] as const) { c.fillStyle = col; c.fillRect(8 - r, 8 - r, r * 2, r * 2); } };
    g.add(pixelBox(2, 12, 2, [0, 0, 0], noisy("#6b5233", 0.1, 82)), pixelBox(16, 16, 4, [0, 12, 0], rings));
    g.position.copy(at); g.lookAt(this.person.position.x, at.y, this.person.position.z);
    this.st.scene.add(g); this.st.sun.dress(g); this.target = g;
  }

  /* ---- his day ---- */

  private decide() {
    const h = this.held;
    const next = nextDoing(this.needs, { dropped: this.drops.some((d) => d.down), using: !!h && (this.mag === null ? h.t < USE_FOR[h.kind] : this.mag > 0 || !!h.shot?.busy), tree: this.trees.length > 0, plant: !!this.plant });
    if (next !== this.doing) { this.doing = next; this.work = 0; this.go = null; this.stuck = 0; if (next !== "use") this.putTarget(null); this.onChange?.(); }
    if (next === "fetch") { const d = this.drops.find((x) => x.down)!; this.go = { x: d.box.position.x, z: d.box.position.z, near: 0.6 }; }
    if (next === "chop" && (!this.tree || !this.trees.includes(this.tree))) { this.tree = this.trees[0] ?? null; if (this.tree) this.go = { x: this.tree.x, z: this.tree.z, near: 1.25 }; }
    if (next === "forage" && this.plant && !this.go) this.go = { x: this.plant.x, z: this.plant.z, near: 0.9 };
    if (next === "rest" && !this.go && this.work <= 0) {
      const a = this.home ?? this.st.anvil?.group.position ?? this.person.position, t = Math.random() * Math.PI * 2, r = this.home ? Math.random() * this.home.r : 2.4 + Math.random() * 3;
      this.go = { x: a.x + Math.cos(t) * r, z: a.z + Math.sin(t) * r, near: 0.5 }; this.work = 6 + Math.random() * 6;
    }
  }
  /** A step towards where he is going; true when he is there. */
  private walk(dt: number): boolean {
    const g = this.go, me = this.person.position;
    if (!g) { this.speed += (0 - this.speed) * Math.min(1, dt * 10); return true; }
    let dx = g.x - me.x, dz = g.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d <= g.near) { this.go = null; return true; }
    dx /= d; dz /= d;
    /* round the anvil and a cliff or water ahead: try turning a little more each way */
    const ok = (x: number, z: number) => {
      const y = this.st.groundAt(x, z); if (y === null || y - me.y > 1.25 || me.y - y > 3.2) return false;
      if (this.inTrunk(x, y, z)) return false;
      const w = this.st.gen?.waterAt(x, z); if (w != null && w > y + 0.9) return false;
      const a = this.st.anvil?.group.position; if (a && Math.max(Math.abs(x - a.x), Math.abs(z - a.z)) < 0.8) return false;
      /* round his house; caught inside its walls, any step outward will do */
      const s = this.site; if (!s || !this.built) return true;
      const far = (u: number, v: number) => Math.max(Math.abs(u - s.x), Math.abs(v - s.z)), r = far(x, z);
      return r >= 2.85 || r > far(me.x, me.z) + 0.05;
    };
    const v = this.scared ? SPEED * 2 : this.doing === "fetch" ? SPEED * 1.4 : SPEED;
    const speed = this.speed + (Math.min(v, d * 3 + 0.6) - this.speed) * Math.min(1, dt * 8), inside = this.inTrunk(me.x, me.y, me.z);
    /* the step itself too: a look ahead can pass the corner of a trunk the step ends in */
    const clear = (x: number, z: number) => inside || !this.inTrunk(x, me.y, z);
    let a = 0;
    for (const t of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const c = Math.cos(t), s = Math.sin(t), x = dx * c - dz * s, z = dx * s + dz * c; if (ok(me.x + x * 0.6, me.z + z * 0.6) && clear(me.x + x * speed * dt, me.z + z * speed * dt)) { a = t; break; } if (t === -2.3) a = 9; }
    if (a === 9) { this.stuck += dt; this.speed = 0; if (this.stuck > 2.5) { this.go = null; this.stuck = 0; if (this.doing === "chop" && this.tree) { this.bad.add(`${Math.floor(this.tree.x)},${Math.floor(this.tree.z)}`); this.trees = this.trees.filter((t) => t !== this.tree); this.tree = null; } } return false; }
    const c = Math.cos(a), s = Math.sin(a), vx = dx * c - dz * s, vz = dx * s + dz * c;
    this.speed = speed;
    me.x += vx * this.speed * dt; me.z += vz * this.speed * dt;
    this.face(Math.atan2(vx, vz), dt);
    return false;
  }
  private face(yaw: number, dt: number) { const d = Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading)); this.heading += d * Math.min(1, dt * 9); }
  private faceAt(x: number, z: number, dt: number) { this.face(Math.atan2(x - this.person.position.x, z - this.person.position.z), dt); }

  step(dt: number) {
    const st = this.st, p = this.person;
    if (!st.world || st.world.water || dt <= 0) return;
    dt = Math.min(dt, 0.1);
    this.recoil.step(dt);
    /* 🌍 SANDWORLD: down: he falls over the way the last hit threw him, lies there, then gets up */
    if (this.downT !== null) {
      this.downT += dt;
      const up = THREE.MathUtils.clamp((this.downT - DOWN_FOR) / 0.8, 0, 1);
      this.ragdoll?.pose(dt, st.groundAt(p.position.x, p.position.z) ?? p.position.y, up, (x,z) => st.groundAt(x,z), (x,z) => st.gen?.waterAt(x,z) ?? null);
      if (up >= 1) { p.rotation.set(0, this.heading, 0); this.getUp(); }
      st.dirty = true;
      return;
    }
    this.body.head.rotation.z = this.recoil.neck;
    this.body.upper.rotation.z = this.recoil.bend;
    this.body.head.position.x = -Math.sin(this.recoil.bend) * 1.5;
    /* a hit's shove, dying away (never up a step or two) */
    if (this.knock.lengthSq() > 1e-4) {
      const nx = p.position.x + this.knock.x * dt, nz = p.position.z + this.knock.z * dt, gy = st.groundAt(nx, nz);
      if (gy !== null && gy - p.position.y <= 0.6 && (!this.inTrunk(nx, gy, nz) || this.inTrunk(p.position.x, p.position.y, p.position.z))) { p.position.x = nx; p.position.z = nz; } else this.knock.set(0, 0, 0);
      this.knock.multiplyScalar(Math.exp(-7 * dt));
    }
    /* another place: his house and what he cut stayed in the last one */
    if (this.land !== st.gen) { this.land = st.gen; this.cut.clear(); this.bad.clear(); this.trees = []; this.tree = null; this.plant = null; this.site = null; this.go = null; this.raze(); this.needs.left = this.mag === null ? this.plan.length : 0; this.seen = 0; this.putTarget(null); }
    this.clock += dt;
    this.fall(dt);
    this.needs.food = hungrier(this.needs.food, dt, this.doing !== "rest");
    this.seen -= dt; this.think -= dt;
    if (this.seen <= 0) { this.seen = 5; this.look(); }
    if (this.think <= 0) { this.think = 0.4; this.decide(); }
    const scare = this.view === null ? this.scare : null;
    if (scare) { this.scared = true; this.go = scare.still ? null : { x: scare.x, z: scare.z, near: 0.5 }; }
    else if (this.scared) { this.scared = false; this.go = null; this.think = 0; }
    const there = !this.clearTrunk(dt) && this.walk(dt);
    let reach: THREE.Vector3 | null = null, swing = 0;
    const ray = new THREE.Vector3();
    if (!scare) switch (this.doing) {
      case "fetch": { const d = this.drops.find((x) => x.down); if (d && this.far(d.box.position) < 0.9) { this.drops = this.drops.filter((x) => x !== d); this.take(d); this.go = null; this.think = 0; } break; }
      case "chop": {
        const t = this.tree; if (!t) break;
        if (this.far(t) > 1.9) { if (there && !this.go) this.go = { x: t.x, z: t.z, near: 1.25 }; break; }
        this.faceAt(t.x, t.z, dt); this.work += dt;
        const l = t.logs[0]!;
        swing = Math.sin(this.clock * 11); reach = ray.set(t.x, Math.min(l.y, p.position.y + 2.2), t.z);
        /* bare hands: three seconds a log, as in the game */
        if (this.work > 3) { this.work = 0; this.hide(l.mesh, l.i, "l"); t.logs.shift(); this.needs.logs++; if (!t.logs.length) { this.leaves({ ...t, logs: [l] }); if (Math.random() < 0.6) this.needs.apples++; this.trees = this.trees.filter((x) => x !== t); this.tree = null; this.think = 0; } this.onChange?.(); }
        break;
      }
      case "forage": {
        const f = this.plant; if (!f) break;
        if (this.far(f) > 1.5) { if (there && !this.go) this.go = { x: f.x, z: f.z, near: 0.9 }; break; }
        this.faceAt(f.x, f.z, dt); this.work += dt; reach = ray.set(f.x, p.position.y + 0.35, f.z);
        if (this.work > 0.9) { this.work = 0; this.hide(f.mesh, f.i, "p"); this.plant = null; this.seen = 0; if (Math.random() < 0.35) this.needs.apples++; else this.needs.food = Math.min(20, this.needs.food + 2); this.onChange?.(); }
        break;
      }
      case "eat": this.work += dt; if (this.work > 1.7) { this.work = 0; this.needs.apples--; this.needs.food = Math.min(20, this.needs.food + 4); this.think = 0; this.onChange?.(); } break;
      case "craft": this.work += dt; reach = ray.set(p.position.x + Math.sin(this.heading) * 0.45, p.position.y + 1.05 + Math.sin(this.clock * 8) * 0.06, p.position.z + Math.cos(this.heading) * 0.45); if (this.work > 2.2) { this.work = 0; this.needs = craft(this.needs); this.think = 0; this.onChange?.(); } break;
      case "build": {
        if (!this.site) this.findSite();
        const s = this.site; if (!s || this.built >= this.plan.length) break;
        const at = this.plan[this.built]!, bx = s.x + at[0], bz = s.z + at[2];
        if (Math.hypot(bx - p.position.x, bz - p.position.z) > 4.2) {
          if (!this.go) { const l = Math.hypot(at[0], at[2]) || 1; this.go = { x: s.x + (at[0] / l) * 4.1, z: s.z + (at[2] / l) * 4.1, near: 0.5 }; }
          break;
        }
        this.go = null; this.faceAt(bx, bz, dt); this.work += dt; reach = ray.set(bx, s.y + at[1] + 0.5, bz); swing = Math.sin(this.clock * 9) * 0.5;
        if (this.work > 0.55) { this.work = 0; this.needs.planks--; this.lay(); this.onChange?.(); }
        break;
      }
      case "use": this.use(dt); break;
      /* 🌍 SANDWORLD (note 92): at rest he looks about now and then, as a villager does, instead of turning to the camera */
      case "rest": if (there) { this.work -= dt; if (!this.target && this.clock > this.gazeNext) { this.gazeNext = this.clock + 3 + Math.random() * 5; this.gazeYaw = this.heading + (Math.random() - 0.5) * 2.4; } if (!this.target) this.face(this.gazeYaw, dt * 0.25); } break;
    }
    /* on the ground, a step up at a time */
    const g = st.groundAt(p.position.x, p.position.z);
    if (g !== null) p.position.y += (g - p.position.y) * Math.min(1, dt * 14);
    p.rotation.set(0, this.heading, 0);
    /* 🌍 SANDWORLD: thrown back about the axis across the hit, springing up again */
    if (this.jolt > 0) { p.rotateOnWorldAxis(this.joltAxis, this.jolt * 0.45); this.jolt = Math.max(0, this.jolt - dt * 2.4); st.dirty = true; }
    this.pose(dt, reach, swing);
    this.body.stagger(this.recoil.stagger);
    this.ride();
    const c = st.camera.position;
    if (c.distanceTo(p.position) < 90) st.dirty = true;
    /* his shadow follows four times a second, and only near you: a whole shadow map each frame would cost the view its smoothness */
    this.shade -= dt; if (this.shade <= 0 && this.speed > 0.2 && c.distanceTo(p.position) < 40) { this.shade = 0.25; st.sun.stale = true; }
  }
  private use(dt: number) {
    const h = this.held, p = this.person.position; if (!h) return;
    h.t += dt;
    if (h.kind === "gun") {
      if (!this.target) {
        /* the clearest way out of eight: level ground ten blocks off */
        let best = { s: 1e9, x: p.x, y: p.y, z: p.z + 10 };
        for (let i = 0; i < 16; i++) { const a = this.heading + (i * Math.PI) / 8, x = p.x + Math.sin(a) * 9, z = p.z + Math.cos(a) * 9, y = this.st.groundAt(x, z) ?? p.y, mid = this.st.groundAt(p.x + Math.sin(a) * 5, p.z + Math.cos(a) * 5) ?? p.y; const an = this.st.anvil?.group.position; const s = Math.abs(y - p.y) + Math.max(0, mid - p.y) * 2 + i * 0.05 + (an && Math.hypot(an.x - x, an.z - z) < 4 ? 5 : 0) + (this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.5) ? 5 : 0); if (s < best.s) best = { s, x, y, z }; }
        this.putTarget(new THREE.Vector3(best.x, best.y, best.z));
      }
      this.aim.copy(this.target!.position).setY(this.target!.position.y + 1.25);
      this.faceAt(this.aim.x, this.aim.z, dt);
      if (h.t > h.next && h.shot) {
        const can = !h.shot.busy;
        if (can) {
          h.shots++;
          if (this.mag !== null) {
            if (this.mag <= 0) { this.showEmpty(); this.think = 0; return; }
            this.mag--; h.shot.fire(this.st.camera.position.distanceTo(p)); h.next = h.t + Math.max(SHOT_EVERY, (h.shot.fireClip()?.duration ?? 0) + 0.2); this.onChange?.(); return;
          }
          const dry = h.shots % 8 === 0, reload = h.shot.clips.find((c) => /(^|_)reload$/i.test(c.name));
          if (dry && reload) { h.next = h.t + h.shot.play(reload.name) + 0.4; }
          else { h.shot.fire(this.st.camera.position.distanceTo(p)); h.next = h.t + Math.max(SHOT_EVERY, (h.shot.fireClip()?.duration ?? 0) + 0.2); }
        }
      }
    } else if (h.kind === "glove" && h.shot) {
      if (h.t > h.next) { const seq = ["h_fist", "h_unfist", "h_snap"], n = seq[h.shots % 3]!, has = h.shot.clips.some((c) => c.name === n); h.shots++; h.next = h.t + (has ? h.shot.play(n) : 1) + 0.3; }
    } else if (h.kind === "food" && h.t > USE_FOR.food - 0.1) { this.needs.food = Math.min(20, this.needs.food + 5); this.letGo(); this.think = 0; this.onChange?.(); }
    else if (h.kind === "block" && h.t > USE_FOR.block - 0.1) { this.needs.planks++; this.letGo(); this.think = 0; this.onChange?.(); }
  }

  /** The arms: on what he holds, on what he works at, or swinging. */
  private pose(dt: number, reach: THREE.Vector3 | null, swing: number) {
    const b = this.body, h = this.held, k = 1 - Math.exp(-dt * 12);
    b.walk(this.speed, dt);
    const using = this.doing === "use" && !!h;
    this.apple.visible = this.doing === "eat";
    /* he puts a thing away to work with his hands; on a walk or at rest it stays in them */
    if (h) h.pivot.visible = h.kind === "glove" || h.kind === "ring" || !(reach || this.apple.visible);
    let yaw = 0, look: THREE.Vector3 | null = null;
    h?.shot?.step(dt);
    if (this.mag === 0 && h?.shot && !h.shot.busy) this.showEmpty();
    this.person.updateMatrixWorld(true);
    if (h && h.kind !== "glove" && h.kind !== "ring" && h.pivot.visible) {
      const { grips: gr } = h, long = h.kind === "gun" && gr.scale < 1.1, s = gr.scale / 0.9375;
      yaw = h.kind === "gun" && using && long ? -0.7 : 0;
      b.upper.rotation.y += (yaw - b.upper.rotation.y) * k;
      const main = new THREE.Vector3(), q = new THREE.Quaternion();
      if (h.kind === "gun") {
        /* aimed: the barrel at the target; carried: low, pointing down and ahead */
        const y = b.upper.rotation.y, want = new THREE.Vector3(Math.sin(-y), 0, Math.cos(-y));
        if (using) { look = this.aim; const a = b.local(this.aim); want.copy(a).sub(new THREE.Vector3(-0.1, 1.42, 0.3)).normalize(); main.set(long ? -0.2 : -0.1, long ? 1.3 : 1.36, long ? 0.2 : 0.46); }
        else { want.set(0.35, -0.75, 0.6).normalize(); main.set(-0.22, 1.02, 0.36); }
        /* the model's +x along `want`, its +y as near up as can be */
        const up = new THREE.Vector3(0, 1, 0).addScaledVector(want, -want.y).normalize(), side = new THREE.Vector3().crossVectors(want, up);
        q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(want, up, side));
      } else if (h.kind === "lantern") { const up = using ? 0.35 + Math.sin(this.clock * 1.6) * 0.03 : 0; main.set(-0.42, 1.12 + up, 0.42); }
      else if (h.kind === "food") { const t = Math.max(0, Math.min(1, h.t * 1.5)); main.set(-0.2 + 0.18 * t, 1.1 + 0.42 * t + Math.sin(this.clock * 20) * 0.02 * t, 0.42); }
      else if (h.kind === "block") main.set(-0.3, 1.05, 0.45);
      else { main.set(-0.2, 1.12 + Math.sin(this.clock * 1.5) * 0.02, 0.42); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), using ? Math.sin(this.clock * 0.9) * 0.35 : 0); }
      /* the thing first, then both fists onto it */
      h.pivot.scale.setScalar(s);
      h.pivot.quaternion.slerp(q, k);
      const off = new THREE.Vector3(...gr.main).multiplyScalar(s).applyQuaternion(h.pivot.quaternion);
      h.pivot.position.lerp(main.sub(off), h.t < 0.05 ? 1 : k);
      const at = (v: readonly [number, number, number]) => new THREE.Vector3(...v).multiplyScalar(s).applyQuaternion(h.pivot.quaternion).add(h.pivot.position);
      b.right.reach(at(gr.main), 1);
      if (gr.off && (h.kind !== "gun" || using)) {
        const L = at(gr.off), sh = b.left.root.position, R = at(gr.main);
        /* a hand that cannot reach that far slides back along the gun */
        for (let i = 0; i < 12 && L.distanceTo(sh) > 0.65; i++) L.lerp(R, 0.12);
        b.left.reach(L, 1);
      } else b.rest(k, "left");
      this.shine(h.kind === "lantern" ? (using ? 9 : 4) : 0, k);
    } else {
      b.upper.rotation.y *= 1 - k;
      if (reach) {
        const r = b.local(reach), dir = r.sub(new THREE.Vector3(-0.3, 1.3, 0)), far = Math.min(0.62, dir.length());
        dir.normalize().multiplyScalar(far * (0.82 + 0.18 * Math.max(0, swing))); dir.y += 0.16 * -swing;
        b.right.reach(dir.add(new THREE.Vector3(-0.3, 1.3, 0)), 1);
        if (this.doing === "craft") b.left.reach(new THREE.Vector3(0.16, 1.08 + Math.cos(this.clock * 8) * 0.05, 0.42), k); else b.rest(k, "left");
        look = reach;
      } else if (this.apple.visible) { b.right.reach(new THREE.Vector3(-0.06, 1.48 + Math.sin(this.clock * 20) * 0.02, 0.42), k); b.rest(k, "left"); }
      else if ((h?.kind === "glove" || h?.kind === "ring") && using) { b.right.reach(new THREE.Vector3(-0.24, 1.46, 0.46), k); b.rest(k, "left"); }
      else b.rest(k);
      this.shine(0, k);
    }
    /* his head: at what he does; at you only now and then, and only when you are close (🌍 SANDWORLD, note 92: "these dudes
       are still looking at me"): a glance of two seconds in ten, within four blocks, as the game's villagers do */
    const c = this.st.camera.position, hp = b.head.getWorldPosition(new THREE.Vector3());
    const glance = (this.clock + (this.name.length * 1.7)) % 10 < 2;
    if (!look && !this.view && this.speed < 0.3 && glance && c.distanceTo(hp) < 4) look = c;
    let ty = 0, tx = 0;
    if (look) { const d = look.clone().sub(hp), w = Math.atan2(d.x, d.z) - this.heading; ty = Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(w), Math.cos(w)))); tx = -Math.max(-0.8, Math.min(0.8, Math.atan2(d.y - 0.2, Math.hypot(d.x, d.z)))); }
    b.head.rotation.y += (ty - b.head.rotation.y) * k * 0.6; b.head.rotation.x += (tx - b.head.rotation.x) * k * 0.6;
  }

  /** A thing on its way to him, then turning over the grass. */
  private fall(dt: number) {
    for (const d of this.drops) {
      d.t += dt; d.box.rotation.y += dt * 1.6;
      const p = d.box.position, g = (this.st.groundAt(p.x, p.z) ?? 0) + 0.28;
      /* it comes the last steps to him, as a dropped item does in the game; one that fell behind a wall or a rise comes all the way */
      const me = this.person.position, near = this.far(p);
      if (d.down && this.doing === "fetch" && near > 0.5 && (near < 1.6 || d.t > 4)) { const v = Math.min(1, (dt * 5) / near); p.x += (me.x - p.x) * v; p.z += (me.z - p.z) * v; }
      if (!d.down) { d.v.y -= 18 * dt; p.addScaledVector(d.v, dt); if (p.y <= g && d.v.y < 0) { p.y = g; d.down = true; d.t = 0; this.think = 0; } }
      else p.y = g + 0.06 + Math.sin(d.t * 2.6) * 0.06;
      this.st.dirty = true;
    }
  }

  /* ---- the camera with him ---- */

  look1(view: Companion["view"]) {
    const st = this.st;
    this.view = this.view === view ? null : view;
    if (st.anvil?.state === "up") st.anvil.leave(false);
    if (st.flyer?.on) st.land();
    if (st.follow) st.setFollow(null);
    st.camera.near = 0.02; st.camera.updateProjectionMatrix();
    st.controls.enabled = this.view !== "1st"; st.controls.minDistance = 0.1;
    const p = this.person.position, f = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)), t = p.clone().setY(p.y + 1.35);
    if (this.view !== "1st") {
      const back = this.view === "back" ? -1 : 1, side = new THREE.Vector3(-f.z, 0, f.x);
      st.controls.target.copy(t).addScaledVector(f, 0.3);
      st.camera.position.copy(t).addScaledVector(f, back * 2).addScaledVector(side, this.view === "back" ? 0.8 : 0.7).setY(t.y + 0.4);
    }
    this.rode.copy(p); this.body.head.visible = this.view !== "1st";
    st.controls.update(); st.wakeFights(); this.onChange?.();
  }
  private ride() {
    const st = this.st, p = this.person.position;
    if (!this.view) return;
    /* you took the view elsewhere */
    if (st.flyer?.on || st.follow || st.anvil?.state === "up") { this.view = null; this.body.head.visible = true; st.controls.enabled = !st.flyer?.on; this.onChange?.(); return; }
    if (this.view === "1st") {
      const eye = new THREE.Vector3(0, 0.3, 0.1).applyMatrix4(this.body.head.matrixWorld), d = new THREE.Vector3();
      if (this.doing === "use" && this.held?.kind === "gun") d.copy(this.aim).sub(eye).normalize(); else d.set(Math.sin(this.heading), -0.32, Math.cos(this.heading)).normalize();
      st.camera.position.copy(eye); st.controls.target.copy(eye).add(d);
      st.camera.lookAt(st.controls.target); st.camera.updateMatrixWorld();
    } else { const d = p.clone().sub(this.rode); st.camera.position.add(d); st.controls.target.add(d); }
    this.rode.copy(p); st.dirty = true;
  }

  /** What tests and the panels read. */
  state() {
    const h = this.held, b = this.body, r = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 100) / 100);
    const spot = (v: readonly [number, number, number]) => h!.pivot.localToWorld(new THREE.Vector3(...v));
    this.person.updateMatrixWorld(true);
    return {
      name: this.name, at: r(this.person.position), hp: Math.round(this.hp * 10) / 10, down: this.downT !== null, doing: this.doing, says: this.says(), needs: { ...this.needs, food: Math.round(this.needs.food * 10) / 10 }, trees: this.trees.length, built: this.built, house: [...this.laid.keys()].slice(0, 3).map((k) => { const [x, y, z] = k.split(",").map(Number) as [number, number, number]; return this.st.oneWorld().solid(x + 0.5, y + 0.5, z + 0.5); }), mag: this.mag, clip: h?.shot?.now ?? "", speed: Math.round(this.speed * 100) / 100,
      held: h ? { name: h.gift.name, kind: h.kind, scale: h.grips.scale, shots: h.shot?.shots ?? 0, shown: h.pivot.visible, /* how far each fist is from where it should hold, in blocks */ right: h.kind === "glove" || h.kind === "ring" ? 0 : Math.round(b.right.miss(spot(h.grips.main)) * 1000) / 1000, left: h.kind === "glove" || h.kind === "ring" || !h.grips.off ? null : Math.round(b.left.miss(spot(h.grips.off)) * 1000) / 1000 } : null,
      drops: this.drops.length, kept: this.kept, view: this.view, target: this.target ? r(this.target.position) : null, parts: h ? [...new Set<string>(((l: string[]) => { h.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) l.push(partName(o.name)); }); return l; })([]))] : [],
    };
  }
  dispose() { this.letGo(); for (const d of this.drops) d.box.removeFromParent(); this.drops = []; this.putTarget(null); this.raze(); this.one?.geometry.dispose(); }
}
