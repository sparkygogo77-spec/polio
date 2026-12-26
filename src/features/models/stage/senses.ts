/**
 * 🧩 STAGESPLIT: What each creature sees, hears and feels, the bodies kept apart, and the sense shapes you drag.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { type V3 } from "@/features/hub/simRules";
import * as THREE from "three";
import { STAGE_PIECE, type Other } from "@/features/creatures/guest";
import { holdOn, massOf, ringsOf, shakeAt, SHAKE_MODES, type ShakeMode } from "@/features/creatures/fight";
import { MC_TUNE, TUNE, perceive, sensesDefault, sensesOf, setTune, type Blockers, type SenseOverride, type Senses, type Tune } from "@/features/creatures/senses";
import { PlaceWorld } from "../placeWorld";
import { rigOf, shapeOf, type Shape } from "@/features/creatures/sensesBody";
import { bodyFrom, groundGap, separateBodies, type Body, type Cap } from "@/features/creatures/sensesContact";
import { SenseView, type DragKind } from "@/features/creatures/sensesView";
import type { ModelStage } from "../viewer";

/** A creature of the sandbox as the senses need it. */
export function creatureOf(this: ModelStage, id: string): { root: THREE.Object3D; at: THREE.Vector3; heading: number; headYaw: number; r: number; k: number; name: string; key: string; skip: (o: THREE.Object3D) => boolean; speed: number } | null {
  const w = this.world;
  if (id === "main") {
    if (!w || this.mainIsItem?.()) return null;
    const name = w.look.name || "creature";
    return { root: w.look, at: w.base, heading: this.life?.heading ?? 0, headYaw: this.mainHead?.yaw ?? 0, r: this.mainR * this.sized, k: this.sized, name, key: "main:" + name, skip: (o) => w.props.includes(o) || STAGE_PIECE.test(o.name), speed: this.life?.state === "move" ? 1.5 : 0 };
  }
  const g = this.guest(id);
  if (!g || g.item || g.isCityScenery || g.block) return null;
  const own = g as unknown as { headLook?: { yaw: number }; props?: THREE.Object3D[] };
  return { root: g.root, at: g.base, heading: g.heading, headYaw: own.headLook?.yaw ?? 0, r: g.radius, k: g.size, name: g.name + " " + g.url, key: g.id, skip: (o) => !!own.props?.includes(o) || STAGE_PIECE.test(o.name), speed: g.speedNow() };
}

/** One reading kept in `shapes`: the step it was read on (`at`, a count), when (`sec`, real seconds), and whether its rig is a skeleton. */
type Reading = { at: number; sec: number; shape: Shape; senses: Senses; skinned: boolean };
/** How long a reading serves callers that do not ask for a fresh one (seconds). */
const KEEP = 0.25;

/** Its shape and senses now (worked out each frame while it shows them or fights; else four times a second). */
export function shapeNow(this: ModelStage, id: string, fresh = false): Reading | null {
  /* Only this function fills `shapes`, so every entry is a whole Reading. */
  const had = this.shapes.get(id) as Reading | undefined, sec = performance.now() / 1000;
  if (had && (had.at === this.senseClock || (!fresh && sec - had.sec < KEEP))) return had;
  const c = this.creatureOf(id);
  if (!c) return null;
  const senses = sensesOf(c.name, c.r, this.senseOver[c.key], c.k);
  const rig = rigOf(c.root, c.skip);
  const shape = shapeOf(rig, c.root, c.at, c.heading, c.headYaw, senses.axis, c.r);
  const v: Reading = { at: this.senseClock, sec, shape, senses, skinned: rig.skinned };
  this.shapes.set(id, v);
  return v;
}

/**
 * 👁 SIGHT (🔮 FABLEVIEW #6): its one body now (capsules from its skeleton), in the world. Contact, sight and being
 * seen all read this one.
 */
export function bodyNow(this: ModelStage, id: string): Body | null {
  const s = this.shapeNow(id), c = this.creatureOf(id);
  if (!s || !c) return null;
  return bodyFrom(id, { x: c.at.x, z: c.at.z, gy: c.at.y, y: 0, r: c.r, heading: c.heading, caps: s.shape.caps }, s.skinned ? "skeleton" : "parts");
}
/** Tests: its body: what it was built from, how many capsules, its lowest and highest flesh, and its gap to the ground. */
export function bodyState(this: ModelStage, id: string) {
  const b = this.bodyNow(id);
  if (!b) return null;
  const r2 = (v: number) => Math.round(v * 100) / 100, g = groundGap(b, (x, z) => this.groundAt(x, z));
  return { id, from: b.from, caps: b.caps.length, low: r2(b.low), high: r2(b.high), mid: b.mid.map(r2), r: r2(b.r), ground: g === null ? null : r2(g) };
}

/**
 * 👁 SIGHT: what stands in `id`'s sight: its own body and the other creatures' bodies (their capsules, in the world;
 * not `except`, the one it looks at) and the world's blocks (a loaded place's solid blocks and leaves; a made world's
 * ground). The drawn cone and "can see" both use it.
 */
export function sightBlock(this: ModelStage, id: string, shape: Shape, except: string | null = null): Blockers {
  const [fx, fy, fz] = shape.feet;
  const caps: number[][] = shape.caps.map((c) => [fx + c[0], fy + c[1], fz + c[2], fx + c[3], fy + c[4], fz + c[5], c[6]]);
  for (const o of this.othersNow) if (o.id !== id && o.id !== except && !o.dead) { const b = this.bodyNow(o.id); if (b && b.from !== "circle") caps.push(...b.caps); }
  const g = this.gen;
  let solid: Blockers["solid"] = null;
  if (g instanceof PlaceWorld) {
    const pl = g.place, y0 = pl.yOf(0);
    solid = (x, y, z) => { const k = pl.kind(Math.floor(x) + pl.ox, Math.floor(y - y0), Math.floor(z) + pl.oz); return k === "solid" || k === "leaves"; };
  } else if (g) solid = (x, y, z) => y < g.groundAt(x, z) - 1e-3;
  return { caps, solid };
}

/** Who `id` notices now: in either sight cone, inside its hearing and the other's sound, or felt through the ground. */
export function perceivedBy(this: ModelStage, id: string): Other[] {
  const me = this.shapeNow(id);
  if (!me) return this.othersNow;
  return this.othersNow.filter((o) => {
    if (o.id === id) return true;
    const c = this.creatureOf(o.id), sh = this.shapeNow(o.id), b = this.bodyNow(o.id);
    /* 👁 SIGHT: it is seen at its body's middle (or its top), past whatever stands between. */
    const at: V3 = b && b.from !== "circle" ? b.mid : sh ? [o.at.x, o.at.y + sh.shape.headY * 0.5, o.at.z] : [o.at.x, o.at.y, o.at.z];
    return perceive({ eyes: me.shape.eyes, ear: me.shape.ear, feet: me.shape.feet, s: me.senses, block: this.sightBlock(id, me.shape, o.id) }, { at, r: sh?.shape.core ?? o.radius, heard: ringsOf(o.radius, c?.speed ?? 0).heard, moving: (c?.speed ?? 0) > 0.1 }).any;
  });
}

/** Each frame: the fighters get their striking part and body. */
export function feedShapes(this: ModelStage) {
  this.senseClock += 1;
  for (const g of this.guests) if (g.fighter) this.shaped(g.id, g.fighter);
}

/** How far apart two bodies are held: in a fight, their narrower sides (so they can touch); else their whole width. */
export function apartR(this: ModelStage, id: string, r: number): number {
  /* 🥊 CONTACT: a body read off its model is held apart by its flesh (`touchApart`), in a fight or not; the circle
     only keeps its narrow core from stacking. */
  const s = this.shapeNow(id);
  if (s?.shape.caps.length) return Math.min(r, s.shape.core);
  const busy = id === "main" ? this.mainTask?.kind === "fight" : !!this.guest(id)?.fighter;
  return busy ? Math.min(r, s?.shape.core ?? r) : r;
}

/**
 * 🥊 CONTACT (J: "they dont touch eachother"): every two bodies held apart where their flesh meets in 3D (capsules
 * round the bones), so they touch, coil and bite at real distance and nothing passes through; then a fighter that
 * just landed a hit keeps its grip on the other.
 */
export function touchApart(this: ModelStage) {
  const w = this.world;
  /* Their bodies as they are posed now (the step just moved and animated them): read fresh, once each per step. */
  this.senseClock += 1;
  type B = { id: string; x: number; z: number; r: number; gy: number; y: number; heading: number; caps: Cap[]; mass: number; set: (x: number, z: number) => void };
  const all: B[] = [];
  const add = (id: string, at: THREE.Vector3, r: number, heading: number, mass: number, set: (x: number, z: number) => void) => {
    // Test the outer radii before walking a skeleton. Preserve pair order and
    // re-read positions after each separation, including chain collisions.
    all.push({ id, x: at.x, z: at.z, r, gy: at.y, y: 0, heading, caps: [], mass, set });
  };
  if (w && !this.mainIsItem?.()) add("main", w.base, this.mainR * this.sized, this.life?.heading ?? 0, this.life ? massOf(this.mainR * this.sized) : 1e9, (x, z) => { w.base.x = x; w.base.z = z; });
  for (const g of this.guests) {
    if (g.item || g.isCityScenery || g.block) continue;
    add(g.id, g.base, g.radius, g.heading, g.mass, (x, z) => { g.base.x = x; g.base.z = z; g.root.position.x = x; g.root.position.z = z; if (g.fighter) { g.fighter.x = x; g.fighter.z = z; } });
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i]!, b = all[j]!;
    const dx = b.x - a.x, dz = b.z - a.z, reach = a.r + b.r + 0.5;
    if (dx * dx + dz * dz > reach * reach) continue;
    if (!a.caps.length) a.caps = this.shapeNow(a.id, true)?.shape.caps ?? [];
    if (!a.caps.length) continue;
    if (!b.caps.length) b.caps = this.shapeNow(b.id, true)?.shape.caps ?? [];
    if (!b.caps.length) continue;
    const ax = a.x, az = a.z, bx = b.x, bz = b.z;
    separateBodies(a, b);
    if (a.x !== ax || a.z !== az) a.set(a.x, a.z);
    if (b.x !== bx || b.z !== bz) b.set(b.x, b.z);
  }
  for (const g of this.guests) {
    const f = g.fighter, them = g.foe?.fighter?.();
    if (!f?.hold || !them) continue;
    this.shaped(g.id, f); f.x = g.base.x; f.z = g.base.z;
    if (holdOn(f, them)) { g.base.x = f.x; g.base.z = f.z; g.root.position.x = f.x; g.root.position.z = f.z; }
  }
}

/** One creature's senses, for its pane and the tests: the values, the species' own, where the handles are (screen). */
export function senseState(this: ModelStage, id: string) {
  const s = this.shapeNow(id, true), c = this.creatureOf(id);
  if (!s || !c) return null;
  const hs = this.senseView?.handleAt(id) ?? null, rect = this.renderer.domElement.getBoundingClientRect();
  const screen = (p: V3) => { const v = new THREE.Vector3(...p).project(this.camera); return [Math.round(rect.left + ((v.x + 1) / 2) * rect.width), Math.round(rect.top + ((1 - v.y) / 2) * rect.height)]; };
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    id, ...s.senses, own: this.senseOver[c.key] ?? {}, species0: sensesDefault(c.name, c.r, c.k), tune: { ...TUNE }, size: r2(c.k), r: r2(c.r),
    eyes: s.shape.eyes.map((e) => ({ at: e.at.map(r2), dir: e.dir.map(r2) })), ear: s.shape.ear.map(r2), tipAt: s.shape.tipAt.map(r2), tip: s.shape.tip.map(r2), core: r2(s.shape.core), parts: s.shape.body.length,
    eyeScreen: screen(s.shape.eyes[0]!.at), heading: r2(c.heading), headYaw: r2(c.headYaw),
    handles: hs ? Object.fromEntries(Object.entries(hs).map(([k, p]) => [k, { at: p.map(r2), screen: screen(p) }])) : null,
    notices: this.perceivedBy(id).filter((o) => o.id !== id).map((o) => o.id),
  };
}

/** J's own values for one creature (null: back to its species'); saved for the sandbox. */
export function setSense(this: ModelStage, id: string, o: SenseOverride | null) {
  const c = this.creatureOf(id);
  if (!c) return;
  if (o === null) delete this.senseOver[c.key];
  else { const n = { ...this.senseOver[c.key], ...o }; for (const k of Object.keys(n) as (keyof SenseOverride)[]) if (!(typeof n[k] === "number" && isFinite(n[k]!))) delete n[k]; this.senseOver[c.key] = n; }
  try { localStorage.setItem("polio.sandbox.senses.v1", JSON.stringify(this.senseOver)); } catch { /* this visit only */ }
  this.onPicks?.({ senses: JSON.parse(JSON.stringify(this.senseOver)) as Record<string, Record<string, number>> });
  this.shapes.delete(id); this.wakeFights(); this.dirty = true;
}

/** 💾 SCENEFILE: a scene's own senses, fight settings and shake on this stage (nothing of another sandbox stays). */
export function setPicks(this: ModelStage, p: { senses: Record<string, SenseOverride>; tune: Partial<Tune>; shake: string }) {
  this.senseOver = JSON.parse(JSON.stringify(p.senses ?? {})) as Record<string, SenseOverride>;
  setTune(MC_TUNE); setTune(p.tune ?? {});
  this.shakeMode = (SHAKE_MODES as string[]).includes(p.shake) ? (p.shake as ShakeMode) : "full";
  this.shapes.clear(); this.wakeFights(); this.dirty = true;
}

/** The Fights panel's Settings (null: back to Minecraft's). */
export function setTuning(this: ModelStage, t: Partial<Tune> | null) {
  if (t === null) setTune(MC_TUNE); else setTune(t);
  try { localStorage.setItem("polio.sandbox.tune.v1", JSON.stringify(TUNE)); } catch { /* this visit only */ }
  this.onPicks?.({ tune: { ...TUNE } });
  this.shapes.clear(); this.wakeFights(); this.dirty = true;
}

/** A drag in the view: the value comes after the Settings' multiplier, J's own value is before it. */
export function senseDragged(this: ModelStage, id: string, kind: DragKind, value: number) {
  /* 👁 SIGHT: J's own value is kept at Size 1 (it grows with the Size slider like the species' own). */
  const size = kind === "width" ? 1 : this.creatureOf(id)?.k ?? 1;
  const k = (kind === "see" ? TUNE.sight : kind === "hear" ? TUNE.hearing : kind === "reach" ? TUNE.reach : 1) * size;
  this.setSense(id, { [kind]: Math.round((value / Math.max(0.01, k)) * 100) / 100 });
}

/** The camera on a creature's eyes from above and behind (the tests, before a real drag). */
export function lookAtSense(this: ModelStage, id: string) {
  const s = this.shapeNow(id, true);
  if (!s) return false;
  const e = new THREE.Vector3(...s.shape.eyes[0]!.at), d = Math.max(6, s.senses.see * 1.6);
  this.controls.target.copy(e);
  this.camera.position.copy(e).add(new THREE.Vector3(0, d * 0.9, -d * 0.6));
  this.camera.lookAt(e); this.camera.updateMatrixWorld(); this.controls.update(); this.dirty = true;
  return true;
}

/** The tests drag a handle to a world point the same way the pointer does. */
export function dragSense(this: ModelStage, id: string, kind: DragKind, p: V3): number | null {
  const v = this.senseView?.valueAt(id, kind, p) ?? null;
  if (v !== null) this.senseDragged(id, kind, v);
  return v;
}

/** 👁 SIGHT: every sense field shown in the view now, as data (the markup's `fields`). */
export function senseFields(this: ModelStage) { return this.senseView?.fields() ?? []; }
/** 👁 SIGHT: the shown fields a stroke on the screen crosses (points as fractions of the view). */
export function senseFieldsAt(this: ModelStage, screen: [number, number][]): string[] { return this.ringIds.size ? this.senseView?.touched(screen) ?? [] : []; }
/** 👁 SIGHT: how much of each of a creature's drawn cones its body or a block cuts short (the tests). */
export function sightCut(this: ModelStage, id: string): number[] | null { return this.senseView?.cut(id) ?? null; }

/** Each frame with rings on: every shown creature's volumes. */
/** 🐊 BITEFIGHT: one mob's ground rings (blocks): sees and hears (👁 SIGHT's numbers, as its volumes), how far it is
 *  heard and its shake wave's reach (`ringsOf`), and how hard its steps shake right beside it (0…1.5). */
export function senseRadii(this: ModelStage, id: string): { sees: number; hears: number; heard: number; wave: number; shake: number } | null {
  const s = this.shapeNow(id, true), c = this.creatureOf(id);
  if (!s || !c) return null;
  const rings = ringsOf(c.r, c.speed), r2 = (n: number) => Math.round(n * 100) / 100;
  return { sees: r2(s.senses.see), hears: r2(s.senses.hear), heard: r2(rings.heard), wave: r2(rings.wave), shake: r2(shakeAt(massOf(c.r), c.speed, 0, "step")) };
}
export function drawSenses(this: ModelStage) {
  if (!this.senseView) this.senseView = new SenseView(this.scene, this.camera, this.renderer.domElement, this.controls, (id, k, v) => this.senseDragged(id, k, v));
  const shown = new Set<string>();
  for (const id of this.ringIds) {
    const s = this.shapeNow(id, true), c = this.creatureOf(id);
    if (!s || !c) continue;
    const rings = ringsOf(c.r, c.speed);
    this.senseView.draw(id, s.shape, s.senses, rings.heard, s.senses.feel, this.sightBlock(id, s.shape));
    shown.add(id);
  }
  this.senseView.keep(shown);
}
