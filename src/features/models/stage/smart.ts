/**
 * 🧠 SMARTMOBS (J, 12 Dec 2026: "the most smart behavior based activites involving their environment, surrounding mobs
 * and opportunities"): the sandbox's side of the mobs' brain. Each frame it tells `creatures/smart/field.ts` who is where
 * and what the land is like, and hands each mob its order: the guests (`Guest.obey`), the first creature (`smartMain`),
 * the farm animals (`PreyAnimal.order`) and the sandbox's person (`Companion.scare`). It also draws why: the card when
 * you point at one, and, with the switch on, sight cones, sound rings and the scent on the wind (`smart/view.ts`).
 */
import * as THREE from "three";
import { SmartField, type Body, type Cover, type Land, type Order } from "@/features/creatures/smart/field";
import { kindFor, useApex } from "@/features/creatures/smart/kinds";
import { SmartView } from "@/features/creatures/smart/view";
import { plainName } from "@/features/creatures/plainName";
import { isTrunk } from "@/features/creatures/place";
import { CHUNK, plantsOf, treesOf } from "@/features/creatures/terrain";
import { preyFieldOf } from "@/features/creatures/prey";
import { clipFor } from "@/features/creatures/scenes";
import { fastMove, moveFor } from "@/features/creatures/status";
import type { Mind } from "@/features/creatures/mind";
import { turnTo } from "@/features/creatures/life";
import { sensesOf } from "@/features/creatures/senses";
import { useDay } from "../engine/day";
import { GenWorld } from "../genWorld";
import { PlaceWorld } from "../placeWorld";
import { mainNeed } from "./life";
import { freeGod, godOrders, godState, stepGod } from "@/features/creatures/godwalk/walk";
import { CHART_EVENT, handPick, savedChart, type Chart } from "@/features/sizechart/chart";
import type { ModelStage } from "../viewer";

const KEY = "polio.sandbox.smart.v1";
export type Switches = { /** They think. */ on: boolean; /** Sight cones, sound rings and scent are drawn. */ show: boolean; rain: boolean };
type Smart = Switches & { field: SmartField; land: Land; map: LandMap | null; view: SmartView | null; t: number; mainDone: Order | null; mainAs: string };
const all = new WeakMap<ModelStage, Smart>();
const saved = (): Switches => { const d = { on: true, show: false, rain: false }; try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Switches> | null; return { on: v?.on !== false, show: v?.show === true, rain: v?.rain === true }; } catch { return d; } };
function smartOf(st: ModelStage): Smart {
  let s = all.get(st);
  if (!s) { s = { ...saved(), field: new SmartField(), land: { ground: () => null, water: () => null }, map: null, view: null, t: 0, mainDone: null, mainAs: "" }; all.set(st, s); }
  return s;
}
/** 🌋 GODWALK: who beats whom, where J picked it by hand in the size chart. Read again when the chart changes. */
let chart: Chart | null = null;
if (typeof window !== "undefined") for (const e of [CHART_EVENT, "storage"]) window.addEventListener(e, () => { chart = null; });
useApex((a, b) => handPick((chart ??= savedChart()), a, b));
/** Are the brains on in this sandbox (and has it land to think about)? */
export function smartOn(st: ModelStage): boolean { return !!st.gen && !!all.get(st)?.on; }

/** Pieces of land (and their house flags) kept at once; past this the oldest is dropped, one at a time. */
const KEPT = 200;
function keep<T>(m: Map<string, T>, key: string, v: T) {
  if (m.size >= KEPT) m.delete(m.keys().next().value!);
  m.set(key, v);
}
/** A frame's seconds, or 0 when it is broken (NaN, endless, backwards). */
const secs = (dt: number) => (Number.isFinite(dt) && dt > 0 ? dt : 0);

/**
 * The land as the brains read it: ground, water and cover by the block, worked out once for each 32 × 32 piece and kept
 * (a sight line reads hundreds of blocks; a place's ground is a walk down a column each time).
 */
export class LandMap {
  private houses = new Map<string, boolean>();
  /** 🌋 Houses in this 16 × 16 piece of a place (doors, planks, panes, cut stone). */
  village = (x: number, z: number): boolean => {
    if (!(this.gen instanceof PlaceWorld)) return false;
    const pl = this.gen.place, cx = Math.floor(x / CHUNK), cz = Math.floor(z / CHUNK), key = `${cx},${cz}`;
    let h = this.houses.get(key);
    if (h === undefined) {
      let n = 0;
      for (let a = 0; a < CHUNK && n < 12; a++) for (let b = 0; b < CHUNK && n < 12; b++) { const X = cx * CHUNK + a, Z = cz * CHUNK + b, j = Math.round(pl.groundAt(X + 0.5, Z + 0.5) - 1 - pl.yOf(0)); if (/planks|door|glass|cut_sandstone|smooth_sandstone|bell|_slab|_stairs|_wall/.test(pl.name(X + pl.ox, j, Z + pl.oz))) n++; }
      keep(this.houses, key, (h = n >= 12));
    }
    return h;
  };
  /** 🌋 Blocks went here: this piece is read again when next asked for. */
  forget(x: number, z: number) { const key = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`; this.pieces.delete(key); this.houses.delete(key); }
  private pieces = new Map<string, { g: Float32Array; w: Float32Array; c: Uint8Array | null }>();
  constructor(readonly gen: GenWorld | PlaceWorld) {}
  private piece(cx: number, cz: number) {
    const key = `${cx},${cz}`;
    let p = this.pieces.get(key);
    if (!p) {
      p = { g: new Float32Array(CHUNK * CHUNK), w: new Float32Array(CHUNK * CHUNK), c: null };
      for (let i = 0; i < CHUNK; i++) for (let k = 0; k < CHUNK; k++) { const x = cx * CHUNK + i + 0.5, z = cz * CHUNK + k + 0.5; p.g[k * CHUNK + i] = this.gen.groundAt(x, z); p.w[k * CHUNK + i] = this.gen.waterAt(x, z) ?? NaN; }
      keep(this.pieces, key, p);
    }
    return p;
  }
  private at(x: number, z: number) { const fx = Math.floor(x), fz = Math.floor(z), cx = Math.floor(fx / CHUNK), cz = Math.floor(fz / CHUNK); return { p: this.piece(cx, cz), cx, cz, i: (fz - cz * CHUNK) * CHUNK + fx - cx * CHUNK }; }
  ground = (x: number, z: number): number => { const { p, i } = this.at(x, z); return p.g[i]!; };
  water = (x: number, z: number): number | null => { const { p, i } = this.at(x, z), w = p.w[i]!; return w === w ? w : null; };
  cover = (x: number, z: number): Cover => {
    const { p, cx, cz, i } = this.at(x, z);
    if (!p.c) {
      const c = (p.c = new Uint8Array(CHUNK * CHUNK)), put = (bx: number, bz: number, v: number) => { const a = Math.floor(bx) - cx * CHUNK, b = Math.floor(bz) - cz * CHUNK; if (a >= 0 && b >= 0 && a < CHUNK && b < CHUNK) c[b * CHUNK + a] = v; };
      /* A boulder: a block or two standing up out of the ground round it. */
      for (let a = 0; a < CHUNK; a++) for (let b = 0; b < CHUNK; b++) { const X = cx * CHUNK + a, Z = cz * CHUNK + b, g = p.g[b * CHUNK + a]!; if ((this.gen.groundAt(X - 2, Z) <= g - 2 && this.gen.groundAt(X + 3, Z) <= g - 2) || (this.gen.groundAt(X, Z - 2) <= g - 2 && this.gen.groundAt(X, Z + 3) <= g - 2)) c[b * CHUNK + a] = 3; }
      if (this.gen instanceof PlaceWorld) {
        const pl = this.gen.place, y0 = pl.yOf(0);
        for (let a = 0; a < CHUNK; a++) for (let b = 0; b < CHUNK; b++) {
          const I = cx * CHUNK + a + pl.ox, K = cz * CHUNK + b + pl.oz, j = Math.round(p.g[b * CHUNK + a]! - y0), name = pl.name(I, j, K), up = pl.name(I, j + 1, K);
          if (isTrunk(name)) c[b * CHUNK + a] = 1; else if (/tall_grass|large_fern|sugar_cane|bamboo|bush|tall_seagrass|kelp/.test(name) || (pl.kind(I, j, K) === "plant" && pl.kind(I, j + 1, K) === "plant") || (pl.kind(I, j, K) === "leaves" && up !== "")) c[b * CHUNK + a] = 2;
        }
      } else {
        for (const q of plantsOf(this.gen.ground, cx, cz, this.gen.seed)) if (q.tall >= 2) put(q.x, q.z, 2);
        for (const t of treesOf(this.gen.ground, cx, cz, this.gen.seed)) put(t.x, t.z, 1);
      }
    }
    const v = p.c[i];
    return v === 1 ? "tree" : v === 2 ? "grass" : v === 3 ? "rock" : null;
  };
}

/** Everyone in the sandbox as the brains need them. */
function bodiesOf(this: ModelStage): Body[] {
  const out: Body[] = [], w = this.world!, L = this.life;
  const senses = (key: string, name: string, r: number, k: number) => (this.senseOver[key] && Object.keys(this.senseOver[key]!).length ? sensesOf(name, r, this.senseOver[key], k) : undefined);
  const word = (name: string, url: string) => { const k = kindFor(name, url); return k.id === "other" ? plainName(name).replace(/^the /, "") : k.label; };
  if (!this.mainIsItem() && !this.mainIsScenery?.()) {
    const name = `${this.mainName()} ${w.look.name}`, r = this.mainR * this.sized, wet = kindFor(name, this.src ?? "").lives;
    out.push({ id: "main", name, url: this.src ?? "", label: word(name, this.src ?? ""), x: w.base.x, y: w.base.y, z: w.base.z, heading: L?.heading ?? 0, r, speed: L?.state === "move" ? L.cur ?? 0 : 0, hp: this.status.maxHp ? this.status.hp / this.status.maxHp : 1, dead: this.status.dead,
      busy: this.mainTask?.foe.id ?? null, senses: senses("main:" + (w.look.name || "creature"), name, r, this.sized), lives: w.water && wet !== "shore" ? "water" : undefined, deep: wet === "water" || w.water ? Math.min(mainNeed.call(this), 30) : undefined, mood: this.status.mood, resting: /sleep/i.test(L?.baseName ?? ""), driven: !L || !L.auto });
  }
  for (const g of this.guests) if (!g.item && !g.isCityScenery && !g.block) {
    const kind = kindFor(g.name, g.url), o = g.smart;
    out.push({ id: g.id, name: g.name, url: g.url, label: word(g.name, g.url), x: g.base.x, y: g.base.y, z: g.base.z, heading: g.heading, r: g.radius, speed: g.speedNow(), hp: g.status.maxHp ? g.status.hp / g.status.maxHp : 1, dead: g.status.dead,
      busy: g.foe?.id ?? (o && (o.act === "eat" || o.act === "flank" || o.act === "drive") ? o.target : null), senses: senses(g.id, g.name + " " + g.url, g.radius, g.size), lives: g.water ? "water" : kind.lives === "shore" && g.keepsDry ? "land" : kind.lives === "water" ? "shore" : undefined, deep: g.water ? g.needDepth : undefined,
      mood: g.status.mood, resting: g.state === "rest" && (g.mind.action === "sleep" || g.mind.action === "rest"), driven: !g.auto });
  }
  for (const p of preyFieldOf(this.scene).list) {
    const mob = p.mob && p.kind !== "wolf";
    out.push({ id: p.id, name: p.kind, label: p.kind, x: p.at.x, y: p.at.y, z: p.at.z, heading: p.heading, r: p.radius, speed: p.dead ? 0 : p.pace, hp: Math.max(0, p.hp / p.k.hp), dead: p.dead, young: p.young, driven: !mob, busy: p.kind === "wolf" ? "main" : null, deep: p.k.habitat === "water" ? 1 : undefined });
  }
  const man = w.person;
  if (man?.visible && this.person && this.person.view === null && !w.water) out.push({ id: "villager", name: "villager", x: man.position.x, y: man.position.y, z: man.position.z, heading: man.rotation.y, r: 0.4, speed: this.person.going, hp: 1, dead: false, safe: true });
  if (this.zombieMode?.on) for (const z of this.zombieMode.zs) if (z.alive) out.push({ id: `zombie:${z.id}`, name: "zombie", x: z.p.x, y: z.p.y, z: z.p.z, heading: (-z.yaw * Math.PI) / 180, r: 0.4, speed: z.speed, hp: 1, dead: false, safe: true, driven: true });
  return out;
}

/** Each frame, before anyone moves: they sense, think, and get their orders. */
export function stepSmart(this: ModelStage, dt: number) {
  const s = smartOf(this), gen = this.gen;
  const prey = preyFieldOf(this.scene);
  if (!s.on || !gen) { if (s.t) { s.t = 0; s.mainDone = null; for (const g of this.guests) g.smart = null; for (const p of prey.list) p.order = null; if (this.person) this.person.scare = null; } return; }
  /* A broken frame time: everyone keeps the orders they have. */
  if (!Number.isFinite(dt) || dt < 0) return;
  s.t += dt;
  prey.babies = true;
  if (s.map?.gen !== gen) { s.map = new LandMap(gen as GenWorld | PlaceWorld); s.field = new SmartField(); }
  const map = s.map!, turn = s.t * 0.01 + 0.8;
  /* The wind goes slowly round. */
  s.land = { ground: map.ground, water: map.water, cover: map.cover, village: map.village, onMap: (x, z) => gen.onMap(x, z), nearestWater: (x, z, deep) => gen.nearestWater(x, z, deep), hour: useDay.getState().hour, rain: s.rain, wind: [Math.sin(turn) * 1.6, Math.cos(turn) * 1.6] };
  const f = s.field;
  f.step(dt, bodiesOf.call(this), s.land);
  godOrders(this, f);
  for (const g of this.guests) {
    const m = g.item || g.isCityScenery || g.block ? null : f.mobs.get(g.id);
    g.smart = m && !m.b.driven ? m.order : null;
    if (m) shareNeeds(g.mind, m.needs, g.minded ? m.order : null);
  }
  const main = f.mobs.get("main");
  if (main && this.mainMind) shareNeeds(this.mainMind, main.needs, this.mainHold > 0 ? null : main.order);
  for (const p of prey.list) {
    if (p.dead) { const left = f.food.get(p.id); if (left !== undefined) { if (left <= 0.02) p.deadFor = Math.max(p.deadFor, 61); else if (p.deadFor > 55) p.deadFor = Math.min(p.deadFor, 55 + f.t % 1); } continue; }
    const o = f.mobs.get(p.id)?.order;
    p.order = !o || o.act === "free" || !p.mob || p.kind === "wolf" ? null : { goal: o.via ?? o.goal, pace: o.pace, face: o.face };
  }
  if (this.person) { const o = f.mobs.get("villager")?.order; const go = o && (o.act === "flee" || o.act === "hide" || o.act === "ring") ? o.via ?? o.goal : null; this.person.scare = o && go ? { x: go[0], z: go[1], still: o.pace === "still" } : null; }
}
/** 🌋 GODWALK: once everyone has moved: his heat, his feet, the blocks he sends flying, and the walk (K). */
export function stepGodwalk(this: ModelStage, dt: number) { stepGod(this, dt, (x, z) => all.get(this)?.map?.forget(x, z)); }
const DOES = { attack: "hunt", drive: "hunt", flank: "hunt", stalk: "hunt", ambush: "hunt", flee: "flee", hide: "flee", eat: "eat", drink: "eat", sleep: "sleep", rest: "rest", shelter: "rest", follow: "follow", herd: "follow", ring: "follow" } as const;
/** Its pane shows the same needs its brain has, and what it does in the pane's own words. */
function shareNeeds(mind: Mind, n: { hunger: number; tired: number; fear: number }, o: Order | null) {
  mind.needs.hunger = n.hunger; mind.needs.tiredness = n.tired; mind.needs.fear = n.fear;
  if (!o || o.act === "free") return;
  const a = DOES[o.act as keyof typeof DOES] ?? "look";
  if (mind.action === a && mind.why === o.say) return;
  mind.action = a; mind.why = o.say; mind.log.push({ t: Math.round(mind.t * 10) / 10, action: a, why: o.say }); if (mind.log.length > 200) mind.log.shift();
}

/** The first creature acts out its order. True: it did (its plain mind waits); false: its own quiet day. */
export function smartMain(this: ModelStage, t: number): boolean {
  t = secs(t);
  const s = all.get(this), L = this.life, w = this.world;
  if (!s?.on || !this.gen || !L || !w || !L.auto || this.mainIsScenery?.() || this.status.dead || this.fallMain || this.mainHold > 0) return false;
  if (this.mainTask && !this.mainTask.own) return false;
  const o = s.field.mobs.get("main")?.order;
  if (!o) return false;
  const fresh = o !== s.mainDone; s.mainDone = o;
  if (this.mainTask && (this.mainTask.winding || (this.mainTask.swing ?? 0) > 0)) return true;
  if (o.act === "attack" && o.target) {
    if (this.mainTask?.foe.id === o.target) { if (fresh) this.mainTask.left = Math.max(this.mainTask.left, 4); return true; }
    if (fresh && !this.foe(o.target)?.dead() && this.attack("main", o.target)) { this.mainTask!.own = true; this.mainTask!.left = 6; this.mainHold = 0; this.mainWhy = o.say; s.mainAs = "attack"; return true; }
  }
  if (this.mainTask) { this.mainTask = null; this.lifeRest(1); }
  if (o.act === "free") { if (s.mainAs) { s.mainAs = ""; if (this.mainMind) this.mainMind.left = 0; this.mainWhy = ""; } if (o.say) this.mainWhy = o.say; return false; }
  this.mainMind!.held = false; this.mainMind!.t += t;
  this.mainWhy = o.say;
  const to = o.via ?? o.goal, names = w.clips.map((c) => c.name);
  if (o.pace !== "still" && to && Math.hypot(to[0] - w.base.x, to[1] - w.base.z) > 1.3) {
    const as = `go ${o.pace}`;
    if (L.state !== "move" || s.mainAs !== as) { const run = o.pace === "run" || fastMove(this.status.mood); this.lifeMove(moveFor(L.sort.moves, L.sort.speed, run) ?? undefined); if (L.state === "move") L.speed *= o.pace === "run" ? 1.25 : o.pace === "creep" ? 0.6 : 1; s.mainAs = as; }
    if (L.state === "move") L.target = [to[0], to[1]];
    return true;
  }
  const as = o.act === "drink" && /^lifts/.test(o.say) ? "look" : o.act, eat = as === "eat" || as === "drink" ? clipFor("eat", names) : null;
  if (s.mainAs !== as || L.state === "move") { this.lifeRest(1e9, (as === "sleep" ? clipFor("sleep", names) : null) ?? undefined); if (as === "roar") { const r = names.find((n) => /roar|trumpet|bellow|howl|threat/i.test(n)); if (r) this.layerClip(r); } s.mainAs = as; }
  if (eat && !L.layers.has(eat)) this.layerClip(eat);
  if (o.face) { const turn = turnTo(L.heading, Math.atan2(o.face[0] - w.base.x, o.face[1] - w.base.z)), most = (0.9 * t) / Math.sqrt(this.sized > 1e-4 ? this.sized : 1e-4); /* 🦣 MOTION96: never chase a spot it stands on */ const near = Math.hypot(o.face[0] - w.base.x, o.face[1] - w.base.z) < Math.max(0.8, this.mainR * this.sized); if (!near && Math.abs(turn) > 0.12) L.heading += Math.max(-most, Math.min(most, turn)); (this.mainLook ??= new THREE.Vector3()).set(o.face[0], w.base.y + 1, o.face[1]); } else this.mainLook = null;
  return true;
}

/** The switches: thinking on or off, what they sense drawn, rain. Kept in this browser. */
export function smartSwitch(this: ModelStage, p: Partial<Switches> = {}): Switches {
  const s = smartOf(this);
  Object.assign(s, p);
  const now = { on: s.on, show: s.show, rain: s.rain };
  if (Object.keys(p).length) { try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* this visit only */ } this.wakeFights(); this.dirty = true; }
  return now;
}
/** Why one does what it does, in words: what it senses, wants and does. */
export function smartReport(this: ModelStage, id: string) { const s = all.get(this); return s?.on ? s.field.report(id) : null; }
/** Tests and tuning: every mob's order, and what thinking costs a frame (ms). */
export function smartState(this: ModelStage) {
  const s = all.get(this);
  if (!s) return null;
  return { god: godState(this), on: s.on, show: s.show, rain: s.rain, cost: { ...s.field.cost }, thinking: [...s.field.mobs.values()].filter((m) => !m.b.driven).length, mobs: [...s.field.mobs.values()].map((m) => ({ id: m.id, kind: m.kind.id, young: m.young, act: m.order.act, target: m.order.target, say: m.order.say, at: [m.b.x, m.b.z], needs: { ...m.needs } })), hover: s.view?.over ?? null };
}
/** Tests and the pane: sets what one needs now (hunger, thirst, tired, fear). */
export function smartNeeds(st: ModelStage, id: string, n: Partial<{ hunger: number; thirst: number; tired: number; fear: number }>) { const m = all.get(st)?.field.mobs.get(id); if (m) Object.assign(m.needs, n); return !!m; }

/** Each frame: the card of the mob you point at, and (switched on) what everyone senses. */
export function drawSmart(this: ModelStage, dt: number) {
  const s = all.get(this);
  if (!s) return;
  if (!s.on || !this.gen) { s.view?.clear(); return; }
  dt = secs(dt);
  s.view ??= new SmartView(this.scene, this.host);
  const c = this.cursor, at = c && performance.now() - c.at < 60000 ? { x: c.x, y: c.y } : null;
  s.view.card(s.field, this.camera, this.renderer.domElement, at);
  if (s.show) { s.view.senses(s.field, dt); this.dirty = true; } else s.view.hide();
  if (s.rain || s.view.raining) { s.view.rain(s.rain, dt, this.camera.position, s.land); this.dirty = true; }
}
export function freeSmart(st: ModelStage) { const s = all.get(st); s?.view?.dispose(); all.delete(st); freeGod(st); }
