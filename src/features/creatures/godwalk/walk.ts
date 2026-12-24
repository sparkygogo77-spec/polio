/**
 * 🌋 GODWALK (J, 13 Dec 2026): Godzilla in the sandbox. Whatever the sandbox holds, his heat goes with him, what fits
 * under his feet is crushed, houses he walks or fights through fly apart, and a giant he catches is pinned: it breaks free
 * the first time, the second time it is crushed. K starts his walk: sixteen squares, one per biome, a T-rex hunted on
 * the way and caught in the village. The brain (`creatures/smart`) still decides; only the walk itself is laid out here.
 */
import * as THREE from "three";
import type { ModelStage } from "@/features/models/viewer";
import { PlaceWorld } from "@/features/models/placeWorld";
import type { Guest } from "../guest";
import { kindFor } from "../smart/kinds";
import type { Order, SmartField } from "../smart/field";
import { preyFieldOf } from "../prey";
import { massOf } from "../fight";
import { useSandbox } from "../sandbox";
import { modelUrl, readModelList, useModelList } from "@/features/agents/coordpanel/files/data";
import { Debris } from "./debris";
import { GodView } from "./view";
import { Scorch } from "./scorch";
import { SQUARES, middle, squareAt, walkPlace } from "./land";
import { WAYS, crushPose, wayOf, type Way } from "./crush";

type Big = { id: string; guest: Guest | null; x: number; y: number; z: number; r: number; heading: number; root: THREE.Object3D };
type Flat = { root: THREE.Object3D; was: THREE.Vector3; way: Way; t: number; y: number; /** undone at this moment: it breaks free */ free: number | null; id: string; burst: boolean; r: number; /** its own tilt, and the tilt last put on it: the two differ until its own step writes its pose again */ baseRoll: number; put: number };
type Show = { phase: "coming" | "cross" | "hunt" | "village" | "over"; n: number; t: number; far: number; best: number; /** the T-rex has been set down */ rex?: boolean };
type God = {
  onControlStart: () => void; key: (e: KeyboardEvent) => void; move: (e: PointerEvent) => void; at: { x: number; y: number }; forget: (x: number, z: number) => void;
  view: GodView | null; debris: Debris; scorch: Scorch | null; flat: Flat[]; caught: Map<string, number>; freeUntil: Map<string, number>;
  was: Map<string, [number, number]>; show: Show | null; t: number; every: number; /** when the bodies' places in `was` were last read */ seen: number; haze: [number, number] | null; order: Map<string, Order>; /** the walk moves the camera, until J takes it */ cam: boolean; dirty: Map<string, [number, number]>; tidy: number;
};
const all = new WeakMap<ModelStage, God>();
const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable); };

function godOf(st: ModelStage, forget: God["forget"]): God {
  let g = all.get(st);
  if (!g) {
    const at = { x: -1, y: -1 };
    g = {
      at, forget, view: null, debris: new Debris(), scorch: null, flat: [], caught: new Map(), freeUntil: new Map(), was: new Map(), show: null, t: 0, every: 0, seen: 0, haze: null, order: new Map(), cam: false, dirty: new Map(), tidy: 0,
      onControlStart: () => { const mine = all.get(st); if (mine) mine.cam = false; },
      move: (e) => { at.x = e.clientX; at.y = e.clientY; },
      key: (e) => {
        if (e.code !== "KeyK" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
        const el = st.renderer.domElement;
        if (document.pointerLockElement !== el && !(at.x >= 0 && el.contains(document.elementFromPoint(at.x, at.y)))) return;
        e.preventDefault(); if (walking(st)) endWalk(st); else startWalk(st);
      },
    };
    st.controls.addEventListener("start", g.onControlStart);
    window.addEventListener("keydown", g.key); window.addEventListener("pointermove", g.move);
    all.set(st, g);
  }
  return g;
}
/** The tilt a crush put on a body comes off again (not where its own step has posed it since). */
function unroll(f: Flat) { if (f.root.rotation.z === f.put) f.root.rotation.z = f.put = f.baseRoll; }
/** Everything being crushed stands as it did. */
function unflatten(g: God) { for (const f of g.flat) { f.root.scale.copy(f.was); unroll(f); } g.flat = []; }
export function freeGod(st: ModelStage) {
  const g = all.get(st);
  if (!g) return;
  window.removeEventListener("keydown", g.key); window.removeEventListener("pointermove", g.move);
  st.controls.removeEventListener("start", g.onControlStart);
  unflatten(g); g.debris.clear(); g.scorch = null;
  g.view?.dispose(); all.delete(st);
}
export const walking = (st: ModelStage) => { const s = all.get(st)?.show; return !!s && s.phase !== "over"; };
/** Tests and tuning: where the walk is and what it did. */
export function godState(st: ModelStage) { const g = all.get(st); return g ? { show: g.show && { ...g.show, square: SQUARES[g.show.n]?.name }, burning: g.scorch?.burningNow ?? 0, done: g.scorch ? { ...g.scorch.done } : null, flying: g.debris.moving, blocks: g.debris.n, flat: g.flat.map((f) => [f.id, f.way, Math.round(f.t * 10) / 10]), caught: [...g.caught] } : null; }

/** Everyone here as a body, the first creature too. */
function bodies(st: ModelStage): (Big & { kind: string; dead: boolean })[] {
  const out: (Big & { kind: string; dead: boolean })[] = [], w = st.world;
  if (w && st.root && !st.mainIsItem()) out.push({ id: "main", guest: null, x: w.base.x, y: w.base.y, z: w.base.z, r: st.mainR * st.sized, heading: st.life?.heading ?? 0, root: st.root, kind: kindFor(`${st.mainName()} ${w.look.name}`, st.src ?? "").id, dead: st.status.dead });
  for (const g of st.guests) if (!g.item) out.push({ id: g.id, guest: g, x: g.base.x, y: g.base.y, z: g.base.z, r: g.radius, heading: g.heading, root: g.root, kind: kindFor(g.name, g.url).id, dead: g.status.dead });
  return out;
}
function put(st: ModelStage, b: Big, x: number, z: number) {
  if (b.guest) { b.guest.place(x, z, (a, c) => st.groundAt(a, c)); return; }
  const w = st.world!, root = st.root!, dx = x - w.base.x, dz = z - w.base.z, y = st.groundAt(x, z) ?? w.base.y;
  root.position.x += dx; root.position.z += dz; w.last.add(new THREE.Vector3(dx, 0, dz)); w.base.set(x, y, z);
  if (st.life) { st.life.home.copy(w.base); st.life.target = null; }
}

/* ---- the walk ---- */
const files = () => (useModelList.getState().list?.projects ?? []).flatMap((p) => p.groups.flatMap((g) => (g.models as { name: string; path: string; ext: string }[]).filter((m) => m.ext === "glb").map((m) => ({ ...m, project: p.id }))));
async function bring(kind: "godzilla" | "trex") {
  if (!useModelList.getState().list) await readModelList().catch(() => undefined);
  const own = files().filter((m) => m.path.startsWith(`creatures/${kind}/`)), m = own.find((x) => /kept/.test(x.path)) ?? own[0];
  if (m) useSandbox.getState().add({ name: kind === "trex" ? "T-rex" : "Godzilla", url: modelUrl(m.project, m.path) });
  return !!m;
}
export function startWalk(st: ModelStage): boolean {
  const g = all.get(st);
  if (!g || !st.world) return false;
  useSandbox.getState().capture({ place: null });
  st.smartSwitch({ on: true });
  if (!st.loadPlace(walkPlace())) return false;
  const here = bodies(st), coming = useSandbox.getState().guests;
  for (const k of ["godzilla", "trex"] as const) { const dead = here.find((b) => b.kind === k && b.dead); if (dead) { if (dead.guest) dead.guest.revive(); } else if (!here.some((b) => b.kind === k) && !coming.some((m) => kindFor(m.name, m.url).id === k)) void bring(k); }
  g.view?.clear(); g.debris.clear(); unflatten(g); g.caught.clear(); g.freeUntil.clear(); g.order.clear(); g.scorch = null; g.cam = false;
  g.show = { phase: "coming", n: 0, t: 0, far: 0, best: Infinity };
  return true;
}
export function endWalk(st: ModelStage) { const g = all.get(st); if (g?.show) { g.show.phase = "over"; g.order.clear(); } }

/** Between thinking and moving: the walk's own orders, and a hunter who pins instead of trading blows. */
export function godOrders(st: ModelStage, f: SmartField) {
  const g = all.get(st);
  if (!g) return;
  const b = bodies(st), god = b.find((x) => x.kind === "godzilla" && !x.dead), rex = b.find((x) => x.kind === "trex" && !x.dead), s = g.show;
  const order = (id: string, o: Omit<Order, "via" | "score" | "since" | "wants" | "target"> & { target?: string | null }, via = true) => {
    const m = f.mobs.get(id);
    if (!m) return;
    const had = g.order.get(id), same = had && had.act === o.act && had.pace === o.pace && had.say === o.say && g.t - had.since < 0.4;
    const now: Order = same ? had : { ...o, target: o.target ?? null, via: via && o.goal ? f.route(m, o.goal, true) : null, wants: "", score: 2, since: g.t };
    g.order.set(id, now); m.order = now;
  };
  if (!god) return;
  const held = g.flat.find((x) => x.way === "pinned" && x.free !== -1 && x.t < WAYS.pinned.takes);
  if (held) {
    order(god.id, { act: "roar", pace: "still", goal: null, face: [held.root.position.x, held.root.position.z], say: "has it under his foot" });
    order(held.id, { act: "rest", pace: "still", goal: null, face: null, say: held.free === null ? "is pinned and cannot get out" : "is pinned: struggles to break free" });
    return;
  }
  if (s && s.phase !== "over" && s.phase !== "coming") {
    const loose = rex && (g.freeUntil.get(rex.id) ?? 0) > g.t, to = middle(s.n), hunting = !!rex && (s.phase === "hunt" || s.phase === "village") && !loose;
    /* Over the village it is a fight, not a walk: he goes through the houses after it, from side to side. */
    const tear = s.phase === "village" && !spent(g), mid = middle(SQUARES.length - 1), side = Math.floor(s.t / 5) % 4;
    if (tear) order(god.id, { act: "goto", pace: "run", goal: [mid[0] + [0, 9, 0, -9][side]!, mid[1] + [-9, 0, 9, 0][side]!], face: null, target: null, say: rex ? "tears through the houses after the T-rex" : "comes through the village" });
    else if (hunting) order(god.id, { act: "goto", pace: "run", goal: [rex.x, rex.z], face: null, target: rex.id, say: "hunts the T-rex" });
    else order(god.id, { act: "goto", pace: "run", goal: to, face: null, say: s.phase === "village" ? "comes through the village" : `crosses the ${SQUARES[s.n]!.name}` });
    if (rex) {
      const v = middle(SQUARES.length - 1);
      if (s.phase === "cross" && !loose) { const w = middle(8); order(rex.id, Math.hypot(w[0] - rex.x, w[1] - rex.z) > 6 && !g.caught.size ? { act: "goto", pace: "walk", goal: w, face: null, say: "goes about its day" } : g.caught.size ? { act: Math.hypot(v[0] - rex.x, v[1] - rex.z) > 10 ? "flee" : "hide", pace: Math.hypot(v[0] - rex.x, v[1] - rex.z) > 10 ? "run" : "still", goal: v, face: null, say: "hides among the houses" } : { act: "rest", pace: "still", goal: null, face: null, say: "rests" }); }
      else if (s.phase === "hunt" || loose) {
        const m = f.mobs.get(rex.id), far = Math.hypot(rex.x - god.x, rex.z - god.z), k = (far + 40) / Math.max(1, far), away: [number, number] = [god.x + (rex.x - god.x) * k, god.z + (rex.z - god.z) * k];
        order(rex.id, { act: "flee", pace: s.phase === "hunt" && s.t > 14 ? "walk" : "run", goal: g.caught.size || !m || !f.stands(m, away[0], away[1]) ? v : away, face: null, say: s.t > 14 ? "runs from Godzilla, out of breath" : "runs from Godzilla" });
      } else if (s.phase === "village") { const a = g.t * 0.35; order(rex.id, spent(g) ? { act: "rest", pace: "still", goal: null, face: [god.x, god.z], say: "is cornered among the houses" } : { act: "flee", pace: "run", goal: [v[0] + Math.sin(a) * 30, v[1] + Math.cos(a) * 30], face: null, say: "runs between the houses" }); }
    }
    return;
  }
  /* Any other day: he goes for a giant a good deal smaller than he is by running it down, not by trading blows. */
  const m = f.mobs.get(god.id), o = m?.order, prey = o?.act === "attack" ? b.find((x) => x.id === o.target) : null;
  if (m && prey && prey.kind !== "godzilla" && prey.r < god.r * 0.8) order(god.id, { act: "goto", pace: "run", goal: [prey.x, prey.z], face: null, target: prey.id, say: o!.say });
}

/** The fight over the village is spent: most of it is down, or it has gone on long enough. */
const spent = (g: God) => g.show!.t > 45 || ((g.scorch?.done.broken ?? 0) > 420 && g.show!.t > 10);
function crush(g: God, root: THREE.Object3D, id: string, way: Way, r: number, free: number | null) { if (!g.flat.some((f) => f.root === root)) g.flat.push({ root, was: root.scale.clone(), way, t: 0, y: root.position.y, free, id, burst: false, r, baseRoll: root.rotation.z, put: root.rotation.z }); }

/** Each frame, once everyone has moved. `forget`: the brain's copy of the land is read again there. */
export function stepGod(st: ModelStage, dt: number, forget: God["forget"]) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const g = godOf(st, forget); g.forget = forget; g.t += dt;
  const b = bodies(st), god = b.find((x) => x.kind === "godzilla" && !x.dead), s = g.show, gen = st.gen;
  if (s && s.phase !== "over") steer(st, g, b, god ?? null, dt);
  if (!god && !g.flat.length && !g.debris.n) return;
  const view = (g.view ??= new GodView(st.scene));
  if (gen instanceof PlaceWorld) {
    if (g.scorch?.gw !== gen) { g.scorch = new Scorch(gen); g.scorch.onAsh = (x, _y, z) => view.ashAt(x, gen.groundAt(x, z), z); g.scorch.onChange = (x, z) => { g.dirty.set(`${Math.floor(x / 16)},${Math.floor(z / 16)}`, [x, z]); }; view.clear(); g.debris.clear(); }
  } else g.scorch = null;
  const ground = (x: number, z: number) => st.groundAt(x, z);
  if (god) {
    const was = g.was.get(god.id) ?? [god.x, god.z], dx = god.x - was[0], dz = god.z - was[1], speed = Math.min(14, Math.hypot(dx, dz) / Math.max(1e-3, dt));
    g.was.set(god.id, [god.x, god.z]);
    const foot = Math.max(1.5, god.r * 0.3), hx = Math.sin(god.heading), hz = Math.cos(god.heading);
    if ((g.every -= dt) <= 0) {
      g.every = 0.12;
      const since = Math.max(1e-3, g.t - g.seen); g.seen = g.t;
      /* his head end, middle and tail end: the aura is as long as he is */
      for (const k of [0.45, 0, -0.45]) g.scorch?.heat(god.x + hx * god.r * k, god.z + hz * god.r * k, foot * 2.2, k ? foot * 0.7 : foot);
      for (let i = 0; i < 6; i++) view.spark(god.x, god.y, god.z, foot * 1.6);
      if (speed > 0.4) {
        const mass = massOf(god.r);
        for (const k of [0.6, 0.2, -0.3]) g.scorch?.smash(god.x + hx * god.r * k, god.z + hz * god.r * k, foot * 1.15, [hx, hz], Math.max(speed, 3), mass, g.debris);
      }
      /* the others, by how far each came since the last look (read while he stands too, or its first step would look like a leap) */
      for (const x of b) {
        if (x.id === god.id || x.r < 2 || x.dead) continue;
        const p = g.was.get(x.id) ?? [x.x, x.z], vx = (x.x - p[0]) / since, vz = (x.z - p[1]) / since, v = Math.hypot(vx, vz);
        g.was.set(x.id, [x.x, x.z]);
        if (speed > 0.4 && v > 1.5 && v < 40) g.scorch?.smash(x.x, x.z, x.r * 0.5, [vx / v, vz / v], v, massOf(x.r), g.debris);
      }
      if (!g.haze || Math.hypot(god.x - g.haze[0], god.z - g.haze[1]) > foot * 0.8 || g.t % 1.2 < 0.12) { g.haze = [god.x, god.z]; view.warm(god.x - hx * god.r * 0.2, god.y, god.z - hz * god.r * 0.2, foot * 1.8); }
      /* under his feet */
      if (speed > 0.3) {
        for (const p of preyFieldOf(st.scene).list) if (!p.dead && p.radius < foot * 0.5 && Math.hypot(p.at.x - god.x, p.at.z - god.z) < foot + p.radius) { crush(g, p.mesh, p.id, wayOf(p.kind), p.radius, null); p.hp = 0; p.dead = true; p.goal = null; }
        for (const x of b) if (x.guest && !x.dead && x.kind !== "godzilla" && x.r < foot * 0.5 && Math.hypot(x.x - god.x, x.z - god.z) < foot + x.r) { crush(g, x.root, x.id, wayOf(x.guest.name, x.guest.url), x.r, null); flatten(x.guest); }
      }
    }
    /* A giant he runs down: pinned. It breaks free once; the second time it does not. */
    for (const x of b) {
      if (!x.guest || x.dead || x.kind === "godzilla" || x.r < foot * 0.5 || x.r >= god.r * 0.8 || (g.freeUntil.get(x.id) ?? 0) > g.t || g.flat.some((f) => f.id === x.id)) continue;
      const order = g.order.get(god.id);
      if (g.show?.phase === "village" && !spent(g)) continue;
      if (order?.target !== x.id || Math.hypot(x.x - god.x, x.z - god.z) > god.r + x.r + 1.5) continue;
      const times = (g.caught.get(x.id) ?? 0) + 1; g.caught.set(x.id, times);
      crush(g, x.root, x.id, "pinned", x.r, times === 1 ? WAYS.pinned.takes * 0.55 : null);
      st.fightEvent({ kind: "hit", at: [x.x, x.z], mass: massOf(god.r), speed: 8 } as never);
    }
  }
  /* what is being crushed */
  for (const f of [...g.flat]) {
    const owner = st.guests.find((x) => x.root === f.root);
    f.t += dt;
    if (f.free !== null && f.free >= 0 && f.t >= f.free) {
      /* it wrenches itself out and springs back up */
      f.free = -1; f.t = 0; g.freeUntil.set(f.id, g.t + 9);
      if (g.show && g.show.phase === "hunt") { g.show.phase = "cross"; g.show.t = 0; g.show.best = Infinity; }
    }
    if (f.free === -1) { unroll(f); const k = Math.min(1, f.t / 0.5), e = 1 + Math.sin(k * Math.PI) * 0.12; f.root.scale.set(f.was.x * (1.1 - 0.1 * k), f.was.y * (0.7 + 0.3 * k) * e, f.was.z * (1.05 - 0.05 * k)); if (k >= 1) { f.root.scale.copy(f.was); g.flat = g.flat.filter((x) => x !== f); } continue; }
    const p = crushPose(f.way, f.t), at = f.root.position;
    f.root.scale.set(f.was.x * p.w, f.was.y * p.h, f.was.z * p.l);
    if (p.shake) { f.root.position.x += (Math.random() - 0.5) * p.shake * f.r * 0.3; f.root.position.z += (Math.random() - 0.5) * p.shake * f.r * 0.3; }
    /* from its own tilt, not from the last frame's; a body whose own step posed it since then starts from that pose */
    if (f.root.rotation.z !== f.put) f.baseRoll = f.root.rotation.z;
    f.root.rotation.z = f.baseRoll + p.roll; f.put = f.root.rotation.z;
    if (!f.burst && p.h < 0.4) { f.burst = true; for (let i = 0; i < WAYS[f.way].bits; i++) { const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 4 + f.r; g.debris.add(at.x, at.y + 0.2, at.z, Math.cos(a) * v, 3 + Math.random() * 5, Math.sin(a) * v, i % 3 ? 0x7a2a22 : 0xd8ceb4, Math.min(0.9, 0.12 + f.r * 0.12)); } if (owner && f.way === "pinned") flatten(owner); if (g.show?.phase === "village" && f.way === "pinned") { g.show.phase = "over"; g.order.clear(); } }
    if (p.done && !owner && f.t > 45) g.flat = g.flat.filter((x) => x !== f);
  }
  /* the brain's copy of the land: one piece at a time, once its burning has settled */
  if (g.dirty.size && (g.tidy -= dt) <= 0) { g.tidy = 0.4; const [k, v] = g.dirty.entries().next().value!; g.dirty.delete(k); g.forget(v[0], v[1]); }
  if (god && walking(st)) { hasten(st, god, dt); if (g.cam) film(st, god, dt); }
  g.scorch?.step(dt); g.debris.step(dt, ground); view.step(dt, g.debris);
  st.dirty = true;
}
/** On his walk he gets going in a few seconds, not in a minute (his own weight lets him gain a quarter block a second), up to half his clip's own pace. */
function hasten(st: ModelStage, b: Big, dt: number) {
  const L = (b.guest ?? st.life) as unknown as { state: string; speed: number; cur?: number } | null;
  if (!L || L.state !== "move" || L.speed <= 0) return;
  const top = Math.min(16, L.speed * (b.guest ? b.guest.size : st.sized) * 0.6);
  if ((L.cur ?? 0) < top) L.cur = Math.min(top, (L.cur ?? 0) + 3 * dt);
}
/** The walk's camera: beside him and a little behind, low enough to look across the land; it swings round slowly as he turns. Any drag hands it to J. */
function film(st: ModelStage, b: Big, dt: number) {
  const r = b.r, a = b.heading + 2.1, far = r * 3.3 + 14, k = 1 - Math.exp(-dt * 0.9), t = st.controls.target, c = st.camera.position;
  const x = b.x + Math.sin(a) * far, z = b.z + Math.cos(a) * far, y = Math.max(b.y + r * 1.5 + 8, (st.groundAt(x, z) ?? b.y) + 14);
  /* round him, not through him */
  const now = Math.atan2(c.x - b.x, c.z - b.z); let turn = a - now; turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
  const at = now + turn * k, d = Math.hypot(c.x - b.x, c.z - b.z) * (1 - k) + far * k;
  c.set(b.x + Math.sin(at) * d, c.y + (y - c.y) * k, b.z + Math.cos(at) * d);
  t.x += (b.x + Math.sin(b.heading) * r * -0.3 - t.x) * k; t.z += (b.z + Math.cos(b.heading) * r * -0.3 - t.z) * k; t.y += (b.y + r * 0.75 - t.y) * k;
}
function flatten(x: Guest) { x.status.hp = 0; x.status.dead = true; x.state = "dead"; x.target = null; x.task = null; x.foe = null; x.fighter = null; x.why = "crushed under Godzilla's foot"; }

/** Where the walk is: who is here, which square is next, when the hunts begin and end. */
function steer(st: ModelStage, g: God, b: (Big & { kind: string })[], god: Big | null, dt: number) {
  const s = g.show!, rex = b.find((x) => x.kind === "trex" && !st.guests.find((q) => q.id === x.id)?.status.dead) ?? null;
  s.t += dt;
  if (s.phase === "coming") {
    const due = !rex && useSandbox.getState().guests.some((m) => kindFor(m.name, m.url).id === "trex");
    if (!god || (!rex && s.t < (due ? 60 : 20))) { if (s.t > 90) s.phase = "over"; return; }
    const [x, z] = middle(0); put(st, god, x, z); if (rex) { const [a, c] = middle(8); put(st, rex, a, c); s.rex = true; }
    s.phase = "cross"; s.n = 1; s.t = 0; s.best = Infinity; g.was.clear();
    useSandbox.getState().select(god.id);
    g.cam = true; st.controls.maxDistance = Math.max(st.controls.maxDistance, god.r * 12); film(st, { ...god, x, z }, 99);
    return;
  }
  if (!god) return;
  /* it loaded late: it joins two squares ahead of him */
  if (rex && !s.rex) { s.rex = true; const [a, c] = middle(Math.min(SQUARES.length - 1, Math.max(8, s.n + 2))); put(st, rex, a, c); }
  const last = SQUARES.length - 1, [x, z] = middle(s.n), d = Math.hypot(x - god.x, z - god.z);
  if (d < s.best - 1) { s.best = d; s.far = s.t; }
  if (s.phase === "cross") {
    /* the T-rex is ahead: the hunt */
    if (rex && !g.caught.size && s.n >= 7 && squareAt(god.x, god.z) >= 6) { s.phase = "hunt"; s.t = 0; return; }
    /* there, or as near as the land lets him come */
    if (d < Math.max(6, god.r * 0.35) || s.t - s.far > 12) { s.t = 0; s.far = 0; s.best = Infinity; if (s.n >= last) s.phase = "village"; else s.n++; if (s.n === last && rex) s.phase = "village"; }
  } else if (s.phase === "hunt" && s.t > 45) { s.phase = "cross"; s.t = 0; s.best = Infinity; g.caught.set(rex?.id ?? "none", 1); if (s.n < 9) s.n = 9; }
  else if (s.phase === "village" && (s.t > 75 || (!rex && (g.scorch?.done.broken ?? 0) > 420))) { s.phase = "over"; g.order.clear(); }
}
