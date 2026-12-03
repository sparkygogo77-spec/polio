/**
 * 🕷 SPIDERACT (J, 3 Dec 2026 on spider_orb): the sandbox's acid spit and torn-off legs, for the first model and the guests.
 * - Venom (`creatures/venom.ts` decides, this draws): a spider in a fight stops now and then and spits at its foe from
 *   range; drops fly an arc, splash what they hit, leave puddles that eat holes into the generated ground
 *   (`genWorld.melt`), burn, slow, smoke and glow as J set them in the pane (kept in this browser).
 * - Legs (`creatures/legloss.ts`): a croc's or crab's bite, or any heavy blow, can tear a leg off; the leg lies where it
 *   fell, the stump stays, the body leans and limps by which leg is gone, and no leg ever comes back.
 */
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import { LegLoss, legWords, ripChance, type LegKey } from "@/features/creatures/legloss";
import { canSpit, cleanVenom, loadVenom, saveVenom, venomColours, VenomSim, type Target, type V3, type Venom } from "@/features/creatures/venom";
import type { Blow } from "@/features/creatures/guest";
import { GenWorld } from "../genWorld";

const MOST = 900;
export type VenomPart = { sim: VenomSim; set: Venom; mesh: THREE.InstancedMesh; mat: THREE.MeshStandardMaterial; cool: Map<string, number>; hold: Map<string, number>; t: number; r: () => number; flushIn: number };

function part(this: ModelStage): VenomPart {
  if (this.venom) return this.venom;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, transparent: true, opacity: 0.92 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, MOST);
  mesh.name = "venom_bits"; mesh.count = 0; mesh.frustumCulled = false;
  mesh.setColorAt(0, new THREE.Color("#ffffff"));
  this.scene.add(mesh);
  let seed = 977;
  const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  return (this.venom = { sim: new VenomSim(), set: loadVenom(), mesh, mat, cool: new Map(), hold: new Map(), t: 0, r, flushIn: 0 });
}

const spitters = function (this: ModelStage): { id: string; name: string; at: THREE.Vector3; r: number; foe: { id: string; at: THREE.Vector3; r: number } | null }[] {
  const out: ReturnType<typeof spitters> = [], w = this.world;
  if (w && this.life && !this.status.dead && canSpit(`${this.name} ${w.look.name}`)) {
    const T = this.mainTask, fa = T?.kind === "fight" ? T.foe.at() : null;
    out.push({ id: "main", name: this.name, at: w.base.clone(), r: this.mainR * this.sized, foe: fa && T ? { id: T.foe.id, at: fa.clone(), r: T.foe.radius() } : null });
  }
  for (const g of this.guests) {
    if (g.status.dead || !canSpit(`${g.name} ${g.legs.body.name}`)) continue;
    const fa = g.task?.kind === "fight" ? g.foe?.at() ?? null : null;
    out.push({ id: g.id, name: g.name, at: g.base.clone(), r: g.radius, foe: fa && g.foe ? { id: g.foe.id, at: fa.clone(), r: g.foe.radius() } : null });
  }
  return out;
};

/** It stops and spits: at a creature (its id), else at the ground a few lengths ahead of it. False when it cannot spit. */
export function spit(this: ModelStage, from = "main", to?: string): boolean {
  const V = part.call(this), me = spitters.call(this).find((s) => s.id === from);
  if (!me) return false;
  const foe = to ? this.foe(to) : null, fa = foe?.at() ?? me.foe?.at ?? null;
  const heading = from === "main" ? this.life?.heading ?? 0 : this.guest(from)?.heading ?? 0;
  const aim = fa ? fa.clone() : new THREE.Vector3(me.at.x + Math.sin(heading) * me.r * 5, 0, me.at.z + Math.cos(heading) * me.r * 5);
  const ty = fa ? fa.y + (foe?.radius() ?? me.foe?.r ?? 1) * 0.4 : this.groundAt(aim.x, aim.z) ?? me.at.y;
  const d = Math.max(1e-3, Math.hypot(aim.x - me.at.x, aim.z - me.at.z));
  const mouth: V3 = [me.at.x + ((aim.x - me.at.x) / d) * me.r * 0.6, me.at.y + me.r * 0.55, me.at.z + ((aim.z - me.at.z) / d) * me.r * 0.6];
  V.sim.spit(mouth, [aim.x, ty, aim.z], V.set, V.r, from, Math.max(0.6, Math.min(4, me.r / 3)));
  /* It stops to spit (J: "some attacks it should maybe stop and spit"): a short hold, its strike clip as the spit. */
  V.hold.set(from, 1.1);
  if (from === "main") { const L = this.life; if (L) { L.heading = Math.atan2(aim.x - me.at.x, aim.z - me.at.z); this.lifeRest(1.1); const s = this.world?.clips.find((c) => /strike|spit/i.test(c.name)); if (s) this.layerClip(s.name); } this.mainWhy = `stops and spits acid${to ?? me.foe?.id ? ` at ${to ?? me.foe?.id}` : ""}`; }
  else { const g = this.guest(from); if (g) { g.heading = Math.atan2(aim.x - me.at.x, aim.z - me.at.z); g.why = `stops and spits acid${to ?? me.foe?.id ? ` at ${to ?? me.foe?.id}` : ""}`; } }
  this.dirty = true;
  return true;
}

/** True while a creature holds still to spit. */
export function venomHolds(this: ModelStage, id: string): boolean { return (this.venom?.hold.get(id) ?? 0) > 0; }

export function setVenom(this: ModelStage, v: Partial<Venom>): Venom {
  const V = part.call(this);
  V.set = cleanVenom({ ...V.set, ...v, effects: { ...V.set.effects, ...(v.effects ?? {}) } });
  saveVenom(V.set);
  this.dirty = true;
  return V.set;
}

/** A torn-off leg laid on the ground where it fell. */
function dropLeg(this: ModelStage, leg: THREE.Object3D) {
  this.scene.add(leg);
  const g = this.groundAt(leg.position.x, leg.position.z);
  if (g !== null) { const box = new THREE.Box3().setFromObject(leg); leg.position.y += g - box.min.y; }
  leg.rotateZ(Math.PI / 2 * 0.85);
  if (g !== null) { leg.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(leg); leg.position.y += g - box.min.y; }
  this.severed.push(leg);
  this.dirty = true;
}

/** The first model's legs (made when it has some), bound to the body it has now. */
function mainLegsNow(this: ModelStage): LegLoss | null {
  const w = this.world;
  if (!w) return null;
  if (this.mainLegs?.body !== w.look) { this.mainLegs?.dispose(); this.mainLegs = new LegLoss(w.look); }
  return this.mainLegs.any ? this.mainLegs : null;
}

/** Tears a leg off a creature for good (the pane's button, a blow). `key` like "L1"; none: the nearest to `at`, else any. */
export function ripLeg(this: ModelStage, id = "main", key?: LegKey, by = "", at?: THREE.Vector3): boolean {
  if (id !== "main") { const g = this.guest(id); if (!g) return false; g.onRip ??= (leg) => dropLeg.call(this, leg); return g.loseLeg(key ?? g.legs.nearest(at ?? null), by); }
  const legs = mainLegsNow.call(this), k = key ?? legs?.nearest(at ?? null) ?? null, off = legs && k ? legs.rip(k) : null;
  if (!off || !k || !legs) return false;
  dropLeg.call(this, off);
  this.mainWhy = `${by ? `${by} tore off` : "lost"} its ${legWords(k, legs.pairs)}`;
  return true;
}

/** A blow on the first model: jaws, claws or a heavy hit may take the leg nearest it. */
export function mainBlow(this: ModelStage, by: number, blow?: Blow) {
  const legs = mainLegsNow.call(this);
  if (!blow || !legs) return;
  const ch = ripChance(blow.from, by, this.status.maxHp, blow.part);
  if (ch > 0 && Math.random() < ch) this.ripLeg("main", undefined, blow.from, blow.hit?.at3 ? new THREE.Vector3(...blow.hit.at3) : undefined);
}

/** Each frame, after the clips: legs put on, spits decided, drops and puddles stepped and drawn. */
export function stepVenom(this: ModelStage, dt: number) {
  const w = this.world;
  if (!w) return;
  const legs = mainLegsNow.call(this);
  legs?.apply(dt, this.life?.state === "move", this.status.dead);
  const who = spitters.call(this);
  for (const g of this.guests) { g.onRip ??= (leg) => dropLeg.call(this, leg); }
  if (!who.length && !this.venom) return;
  const V = part.call(this), t = dt * (this.mixer?.timeScale ?? 1);
  V.t += t;
  for (const [id, left] of V.hold) { if (left - t <= 0) V.hold.delete(id); else V.hold.set(id, left - t); }
  /* In a fight, from range, it stops and spits now and then (never while the foe is in its legs' reach). */
  for (const s of who) {
    const cool = (V.cool.get(s.id) ?? 2 + V.r() * 2) - t;
    V.cool.set(s.id, cool);
    if (!s.foe || cool > 0) continue;
    const far = Math.hypot(s.foe.at.x - s.at.x, s.foe.at.z - s.at.z) - s.r - s.foe.r;
    if (far > s.r * 0.6 && far < 14 + s.r * 6) { this.spit(s.id, s.foe.id); V.cool.set(s.id, 4.5 + V.r() * 4); }
  }
  const targets: Target[] = [];
  if (this.life && !this.status.dead) { const r = this.mainR * this.sized; targets.push({ id: "main", x: w.base.x, y: w.base.y, z: w.base.z, r, h: r * 1.6 }); }
  for (const g of this.guests) if (!g.status.dead) targets.push({ id: g.id, x: g.base.x, y: g.base.y, z: g.base.z, r: g.radius, h: g.radius * 1.6 });
  const col = venomColours(V.set), gen = this.gen instanceof GenWorld ? this.gen : null;
  if (gen) gen.scorch = col.scorch;
  V.sim.step(t, V.set, {
    ground: (x, z) => this.groundAt(x, z) ?? w.base.y,
    melt: (x, z) => { gen?.melt(x, z, 1); },
    hit: (id, damage, by) => { this.foe(id)?.hurt(Math.round(damage * 10) / 10, { from: by }); },
  }, targets);
  for (const g of this.guests) g.slow = V.hold.has(g.id) ? 0 : V.sim.paceOf(g.id);
  if ((V.flushIn -= dt) <= 0 && gen?.flush()) { V.flushIn = 0.12; this.dirty = true; }
  /* Draw: every drop, rope, puddle tile, bubble, foam and smoke puff is one cube of the same mesh. */
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), drop = new THREE.Color(col.drop);
  let n = 0;
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: THREE.Color) => { if (n >= MOST) return; m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)); V.mesh.setMatrixAt(n, m); V.mesh.setColorAt(n++, colour); };
  const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (const d of V.sim.drops) {
    put(d.p[0], d.p[1], d.p[2], d.size, d.size, d.size, drop);
    d.trail.forEach((p, i) => put(p[0], p[1], p[2], d.size * 0.45, d.size * 0.45, d.size * 0.45, c.copy(drop).multiplyScalar(0.7 + 0.04 * i)));
  }
  const tex = V.set.texture;
  for (const p of V.sim.pools) {
    const fade = Math.max(0.15, Math.min(1, p.left / Math.max(0.1, p.total))), rr = Math.ceil(p.r), x0 = Math.floor(p.x), z0 = Math.floor(p.z);
    for (let i = -rr; i <= rr; i++) for (let k = -rr; k <= rr; k++) {
      const x = x0 + i + 0.5, z = z0 + k + 0.5;
      if (Math.hypot(x - p.x, z - p.z) > Math.max(0.71, p.r * fade)) continue;
      const g = this.groundAt(x, z) ?? p.y, h = hash(x, z);
      put(x, g + 0.05, z, 1, tex === "slick" ? 0.06 : 0.12, 1, c.copy(drop).multiplyScalar(0.75 + 0.25 * h));
      if (tex === "bubbly" && h > 0.45) { const b = Math.abs(Math.sin(V.t * (3 + h * 4) + h * 9)); put(x + (h - 0.7) * 0.6, g + 0.1 + b * 0.35, z + (0.6 - h) * 0.6, 0.22, 0.22, 0.22, c.copy(drop).lerp(new THREE.Color("#ffffff"), 0.35)); }
      if (tex === "foamy") { put(x + (h - 0.5) * 0.5, g + 0.2 + h * 0.25 * fade, z + (0.5 - h) * 0.5, 0.55, 0.4 * fade + 0.1, 0.55, c.set("#f1fbd0")); }
      if (tex === "stringy" && h > 0.6) put(x, g + 0.25, z, 0.12, 0.5, 0.12, c.copy(drop).multiplyScalar(0.8));
    }
    if (V.set.effects.smoke) for (let s = 0; s < 3; s++) { const u = (V.t * 0.9 + s / 3 + hash(p.x, s)) % 1; put(p.x + (hash(s, p.z) - 0.5) * p.r, p.y + 0.3 + u * 3.2, p.z + (hash(p.x, s + 2) - 0.5) * p.r, 0.3 + u * 0.5, 0.3 + u * 0.5, 0.3 + u * 0.5, c.set(col.smoke).multiplyScalar(1 - u * 0.5)); }
  }
  if (V.mesh.count !== n || n) this.dirty = true;
  V.mesh.count = n;
  V.mesh.instanceMatrix.needsUpdate = true;
  if (V.mesh.instanceColor) V.mesh.instanceColor.needsUpdate = true;
  V.mat.emissive.set(V.set.effects.glow ? col.drop : "#000000"); V.mat.emissiveIntensity = V.set.effects.glow ? 0.55 : 0;
}

/** What the venom and a creature's legs are doing now (tests, the pane). */
export function venomState(this: ModelStage, id = "main") {
  const V = this.venom, g = id === "main" ? null : this.guest(id);
  const legs = id === "main" ? mainLegsNow.call(this) : g?.legs.any ? g.legs : null;
  const name = id === "main" ? `${this.name} ${this.world?.look.name ?? ""}` : g ? `${g.name} ${g.legs.body.name}` : "";
  return {
    can: canSpit(name), venom: V?.set ?? loadVenom(), spits: V?.sim.spits ?? 0, drops: V?.sim.drops.length ?? 0, pools: V?.sim.pools.length ?? 0, melted: V?.sim.melted ?? 0, bits: V?.mesh.count ?? 0,
    slowed: V ? [...V.sim.slowed.keys()] : [], holding: this.venomHolds(id),
    legs: legs ? { ...legs.state(), all: [...legs.legs.keys()].sort(), names: Object.fromEntries([...legs.legs.keys()].map((k) => [k, legWords(k, legs.pairs)])), severed: this.severed.length } : null,
  };
}

export function disposeVenom(this: ModelStage) {
  const V = this.venom;
  if (V) { V.mesh.removeFromParent(); V.mesh.geometry.dispose(); V.mat.dispose(); this.venom = null; }
  for (const o of this.severed) o.removeFromParent();
  this.severed.length = 0;
  this.mainLegs?.dispose(); this.mainLegs = null;
}
