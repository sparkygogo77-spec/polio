/**
 * 🧩 STAGESPLIT: The first creature's own life: its brain (task, mind, senses, acts), its fall, clips it plays and moods.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { settleBy, groundStep, turnBy, targetDistance } from "@/features/creatures/herd";
import { actAfter, auditFacts, factsOf, inPlaceTravel, isLimb, kindOf, pick, restFor, rng, sortClips, strideOf, turnTo, wanderTo, type ClipFacts } from "@/features/creatures/life";
import * as THREE from "three";
import { chargeOf, ChargePlayer } from "../float/charge";
import { Bend, bodyTall, contactGap, depthFor, keepUnder, standGap, surfaceGap, type Foe, type Other } from "@/features/creatures/guest";
import { LegStand } from "@/features/creatures/legReach";
import { Stitch } from "@/features/creatures/stitch";
import { hitDamage } from "@/features/creatures/mc";
import { footPace, noseWay } from "@/features/creatures/gait";
import { CONTACT, accelOf, closeGap, contactOf, knockOf, makeFighter, massOf, reachNow, tipOf, windUpOf, type FightEvent } from "@/features/creatures/fight";
import { TUNE } from "@/features/creatures/senses";
import { damageBy } from "@/features/creatures/mobDamage";
import { type V3c } from "@/features/creatures/sensesContact";
import { Mind, natureOf, type Choice } from "@/features/creatures/mind";
import { makeSchools, stepFish } from "@/features/creatures/fish";
import { bodyParts, clipFor, type Scene } from "@/features/creatures/scenes";
import { actBy, deathClip, fastMove, moveFor, restBy, revive, speedBy, type Mood } from "@/features/creatures/status";
import { MOVE_TUNE, blendTime, strideCadence, swimFor } from "@/features/creatures/moveTune";
import { blendInto, loopClip, mendLoop } from "@/features/creatures/blend";
import { groupKey } from "../clipGroups";
import { type TakeTime, fpsOfTimes } from "./common";
import type { ModelStage } from "../viewer";
import { Patrol, isItem, mayBe, sheetOf } from "@/features/creatures/behave";
import { preyFieldOf } from "@/features/creatures/prey";
import { stepPrey } from "./guests";
import { landNow, pastEdge } from "./places";
import { keepOnLand } from "@/features/world/world";
import { smartMain, smartOn } from "./smart";
import { castCharacterShadows } from "@/features/creatures/biomegen";
import { burnZoneOf, hitZoneOf, isVillagerName, standingVillager, standingVillagers, type StandingBurnStatus, type StandingHit, type StandingVillager } from "@/features/creatures/ragdoll";
import type { BurnZone, Extinguisher, HeatSource } from "@/features/play/villagerBurn";
import type { Caliber, HitZone } from "@/features/play/momentumKnockback";
import { isAquaticMob, isStaticPropOrStructure, swimDepthY, villagerLegLoss } from "@/features/creatures/brain";

/* ------------------------------------------------------------------------------------------------------------------
 * 🏙️ WAVE23 (J, 21 Dec 2026: "why are my floating cities acting like animals"; "my cities are stil walking around"): a
 * city, building, prop or item in the middle is a thing: no life, no mind, no fight, no bob, no fleeing. Read from
 * every name it has: the sandbox's, the scene's and its file's.
 * ------------------------------------------------------------------------------------------------------------------ */
function fileName(src: string): string {
  let s = src;
  try { for (let i = 0; i < 3 && /%[0-9a-f]{2}/i.test(s); i++) s = decodeURIComponent(s); } catch { /* as it came */ }
  return s.split(/[\\/=?&]/).filter(Boolean).pop() ?? "";
}
/** All the names the first model goes by. */
function mainNames(this: ModelStage): string {
  return `${this.name ?? ""} ${this.world?.look.name ?? ""} ${this.root?.name ?? ""} ${fileName(this.src ?? "")}`;
}
/** 🏙️ WAVE23: is the first model a structure or prop (never alive)? */
export function mainIsStatic(this: ModelStage): boolean {
  return isStaticPropOrStructure(mainNames.call(this));
}
/** 🌊 WAVE23: is the first model a swimmer of the sea by its name (a shark, a kraken; a crab only when it swims)? */
function mainAquatic(this: ModelStage): boolean {
  const L = this.life, swimming = !!L && L.state === "move" && !!L.baseName && SWIM.test(L.baseName);
  return isAquaticMob(mainNames.call(this), swimming);
}

/** J (03:16: "can i have realistically populated fish simmed"): schools by the water there is, one instanced mesh. */
export function spawnFish(this: ModelStage, x: number, z: number) {
  const gen = this.gen;
  if (this.fish) { this.fish.mesh.removeFromParent(); this.fish.mesh.geometry.dispose(); (this.fish.mesh.material as THREE.Material).dispose(); this.fish = null; }
  if (!gen) return;
  const r = rng(17 + Math.round(x) * 7 + Math.round(z) * 13);
  /* 🧹 SANDFIX (J, 6 Dec: "no point generating these fish all the way outside the rendered world size area"): the water
     only counts where the world is built and drawn; past its edge there is no water, so no school is set out there and none swims out. */
  const w = { water: (a: number, b: number) => (gen.onMap(a, b) ? gen.waterAt(a, b) : null), ground: (a: number, b: number) => gen.groundAt(a, b) };
  const { fish, schools } = makeSchools(w, x, z, r, 64);
  if (!fish.length) return;
  const geo = new THREE.BoxGeometry(0.16, 0.3, 0.62);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 }), fish.length);
  mesh.name = "sim_fish";
  const c = new THREE.Color();
  fish.forEach((f, i) => { c.set(schools[f.school]!.colour).offsetHSL(0, 0, ((i % 5) - 2) * 0.02); mesh.setColorAt(i, c); });
  mesh.frustumCulled = false;
  this.scene.add(mesh);
  this.fish = { list: fish, schools, mesh, r, at: new THREE.Vector3(x, 0, z), fleeing: 0 };
  this.placeFish();
}

/* Reused for every fish, every frame (`_fishS` and `_fishUp` never change). */
const _fishM = new THREE.Matrix4(), _fishQ = new THREE.Quaternion(), _fishP = new THREE.Vector3(), _fishS = new THREE.Vector3(1, 1, 1), _fishUp = new THREE.Vector3(0, 1, 0);
export function placeFish(this: ModelStage) {
  const f = this.fish!;
  for (let i = 0; i < f.list.length; i++) {
    const x = f.list[i]!;
    _fishQ.setFromAxisAngle(_fishUp, Math.atan2(x.v[0], x.v[2]));
    _fishP.set(x.p[0], x.p[1], x.p[2]);
    f.mesh.setMatrixAt(i, _fishM.compose(_fishP, _fishQ, _fishS));
  }
  f.mesh.instanceMatrix.needsUpdate = true;
}

export function stepFishNow(this: ModelStage, dt: number) {
  const f = this.fish!, gen = this.gen;
  if (!gen) return;
  /* The schools stay round what you look at: far behind, they are set out again round it. */
  const t = this.controls.target;
  if (Math.hypot(t.x - f.at.x, t.z - f.at.z) > 90) { this.spawnFish(t.x, t.z); return; }
  const threats = [...this.guests.filter((g) => g.water).map((g) => ({ x: g.base.x, y: g.base.y, z: g.base.z, r: g.radius })), ...(this.world?.water && this.world ? [{ x: this.world.base.x, y: this.world.base.y, z: this.world.base.z, r: this.mainR * this.sized }] : [])];
  f.fleeing = stepFish(f.list, f.schools, { water: (a, b) => (gen.onMap(a, b) ? gen.waterAt(a, b) : null), ground: (a, b) => gen.groundAt(a, b) }, threats, dt, f.r);
  this.placeFish();
  /* Fish cast no shadow: draw again, but leave the sun's shadow map as it is (`dirty` would redraw it). */
  this.isDirtyNow();
}

/** Tests: how many fish, how many fleeing, and the worst one out of the water (blocks over the surface; ≤ 0 = all in it). */
export function fishState(this: ModelStage): { count: number; schools: number; fleeing: number; worstOut: number; underBed: number } | null {
  const f = this.fish, gen = this.gen;
  if (!f || !gen) return null;
  let worst = -Infinity, under = 0;
  for (const x of f.list) { const top = gen.waterAt(x.p[0], x.p[2]); worst = Math.max(worst, top === null ? 99 : x.p[1] - top); if (x.p[1] < gen.groundAt(x.p[0], x.p[2])) under++; }
  return { count: f.list.length, schools: f.schools.length, fleeing: f.fleeing, worstOut: Math.round(worst * 100) / 100, underBed: under };
}


/** Any model of the sandbox as a foe (to fight, chase or flee). */
export function foeStage(this: ModelStage, id: string): Foe | null {
  if (id === "main") {
    if (!this.world) return null;
    return {
      id: "main", at: () => (this.world ? this.world.base.clone() : null), radius: () => this.mainR * this.sized, hurt: (by, blow) => { villagerBlow.call(this, "main", blow); return this.hurtMain(by, blow); }, dead: () => this.status.dead,
      fighter: () => { const f = this.mainFighter(); return f ? this.shaped("main", f) : null; }, parts: () => this.mainNow().parts,
      dodge: (from) => { const w = this.world; if (!w) return; const nx = w.base.x - from.x, nz = w.base.z - from.z, n = Math.max(1e-6, Math.hypot(nx, nz)); this.mainKnock[0] += (-nz / n) * 3; this.mainKnock[1] += (nx / n) * 3; },
    };
  }
  /* 🦖 BEHAVE: a prey animal (`prey.ts`). */
  if (id.startsWith("prey:")) return preyFieldOf(this.scene).foe(id);
  const g = this.guest(id);
  return g ? {
    id, at: () => (this.guests.includes(g) ? g.base.clone() : null), radius: () => g.radius, hurt: (by, blow) => { villagerBlow.call(this, id, blow); return g.hurt(by, blow?.part, blow); }, dead: () => g.status.dead,
    /* Not fighting: it stands ready unless asleep or eating (cannot dodge while unaware). */
    fighter: () => g.fighter ? this.shaped(id, g.fighter) : this.shaped(id, { ...makeFighter({ id, name: g.name + " " + g.url, x: g.base.x, z: g.base.z, heading: g.heading, r: g.radius, walk: 0, hp: g.status.hp, maxHp: g.status.maxHp, fear: 0.2, anger: 0.4 }, () => 0.5), phase: g.status.dead ? "dead" as const : g.unaware ? "stagger" as const : "circle" as const }),
    parts: () => g.parts(), dodge: (from) => g.dodge(from),
  } : null;
}

/** The nearest other model alive (null: it is alone). */
export function nearest(this: ModelStage, id: string): string | null {
  const me = this.whereIs(id);
  if (!me) return null;
  let best: string | null = null, d = Infinity;
  for (const o of ["main", ...this.guests.map((g) => g.id)]) {
    if (o === id) continue;
    const at = this.whereIs(o), f = this.foe(o);
    if (!at || !f || f.dead() || this.guest(o)?.item || (o === "main" && this.mainIsItem())) continue;
    const k = targetDistance(me, at);
    if (k < d) { d = k; best = o; }
  }
  return best;
}

/** J (03:28: "if i click on something while on its pane it should attack and try to kill it"). */
export function attack(this: ModelStage, id: string, target: string, kind: "fight" | "chase" | "flee" = "fight"): boolean {
  const foe = this.foe(target);
  if (!foe || foe.dead() || target === id || this.guest(target)?.item || (target === "main" && this.mainIsItem())) return false;
  if (id !== "main") { const g = this.guest(id); if (!g || g.status.dead) return false; g.go(kind, foe); return true; }
  if (!this.life || this.status.dead || mainIsStatic.call(this)) return false;
  this.mainTask = { kind, foe, left: kind === "fight" ? 60 : kind === "chase" ? 14 : 9, strike: 0 };
  this.dirty = true;
  return true;
}

/** The first model's fight, chase or flee, each frame (its life walks it; strikes are layered on). */
export function stepMainTask(this: ModelStage, dt: number) {
  const T = this.mainTask, L = this.life, w = this.world;
  if (!T || !L || !w) return;
  T.left -= dt;
  if (T.swing) T.swing = Math.max(0, T.swing - dt);
  const at = T.foe.at();
  if (!at || T.left <= 0 || this.status.dead || (T.kind !== "flee" && T.foe.dead())) { this.mainTask = null; this.mainWhy = at && T.foe.dead() ? `killed ${T.foe.id}` : ""; return; }
  const dx = at.x - w.base.x, dz = at.z - w.base.z, far = Math.hypot(dx, dz);
  /* 👁 SENSES: in reach when its striking part (facing the foe) is within its reach of the foe's body. */
  const meF = this.mainFighter(), themF = T.foe.fighter?.() ?? null;
  if (meF) this.shaped("main", meF);
  /* 🦖 C129FIGHT: this one stands and swings (no lunge), so a giant's arm reaches a tenth of its size past its body. */
  const far10 = this.mainR * this.sized > 8 ? this.mainR * this.sized * 0.1 : 0, reach = (meF && themF ? reachNow(meF) : CONTACT) + far10, close = meF && themF ? closeGap(meF, themF) : far - this.mainR * this.sized - T.foe.radius();
  if (T.kind === "flee") { const k = 12 / Math.max(0.1, far); this.walkTo("main", w.base.x - dx * k, w.base.z - dz * k); this.mainWhy = `fleeing ${T.foe.id}`; return; }
  /* 🐺 PACKHUNT: it winds up at a wolf running in, not once it is bitten (the swing then sweeps all in front of it). */
  if (close > reach + (T.foe.id.startsWith("prey:wolf:") ? 3 : 0)) { if (L.state !== "move" || !L.target || Math.hypot(L.target[0] - at.x, L.target[1] - at.z) > Math.max(1, this.mainR * this.sized * 0.2)) /* 🦖 C129FIGHT: a giant's foe shifts a block every frame: it set off anew each time and only crept */ this.walkTo("main", at.x, at.z); this.mainWhy = `${T.kind === "fight" ? "going for" : "chasing"} ${T.foe.id}`; return; }
  if (T.kind !== "fight") return;
  if (L.state === "move") this.lifeRest(30);
  L.heading += turnBy(turnTo(L.heading, Math.atan2(dx, dz)), dt);
  /* ⚔ FIGHTS: in contact it winds up (slower the heavier), then the blow lands with knockback by mass. */
  const mass = massOf(this.mainR * this.sized), wind = windUpOf(mass);
  if (T.strike <= 0 && !T.winding) { T.winding = true; T.strike = wind; const s = clipFor("strike", (w.clips ?? []).map((c) => c.name)); if (s) this.layerClip(s); this.mainWhy = `winding up at ${T.foe.id}`; return; }
  T.strike -= dt;
  if (T.strike <= 0 && T.winding) {
    T.winding = false; T.strike = 0.4 + wind * 0.6; T.swing = 0.45;
    const them = T.foe.fighter?.(), tm = them?.mass ?? massOf(T.foe.radius()), n = Math.max(1e-6, far);
    /* 👁 SENSES: the blow lands only if its striking part touches the foe's body now (it may have moved away). */
    const me = this.mainFighter(); if (me) { this.shaped("main", me); me.heading = L.heading; }
    const touch = me && them ? contactOf(me, them) : null, gap = touch ? touch.gap : close;
    if (Math.abs(turnTo(L.heading, Math.atan2(dx, dz))) > Math.PI / 3 || (me && them && gap > reachNow(me) + far10 * 2)) { this.fightEvent({ kind: "whiff", from: "main", to: T.foe.id, at: me ? tipOf(me) : [w.base.x, w.base.z] }); this.mainWhy = "missed"; return; }
    const e: Extract<FightEvent, { kind: "hit" }> = { kind: "hit", from: "main", to: T.foe.id, at: me ? tipOf(me) : [w.base.x + (dx / n) * (n - T.foe.radius()), w.base.z + (dz / n) * (n - T.foe.radius())], gap, damage: Math.round((me && them ? hitDamage(me.mc.damage, false, them.mc.armor, them.mc.toughness) /* 🦖 C129FIGHT: as every guest's blow is; by weight alone a giant killed anything in one */ : 1.5 + 2.5 * Math.cbrt(mass)) * TUNE.damage * damageBy("main") * 10) / 10, knock: knockOf(mass, tm) * TUNE.knock, dir: [dx / n, dz / n], mass, speed: 1, blocked: false, ...(touch ? { at3: touch.at.map((v) => Math.round(v * 1000) / 1000) as V3c } : {}) };
    this.fightEvent(e);
    const parts = T.foe.parts?.() ?? [];
    const killed = T.foe.hurt(e.damage, { from: "main", part: parts.length ? parts[Math.floor(Math.random() * parts.length)] : undefined, hit: e });
    if (killed) this.fightEvent({ kind: "death", from: "main", to: T.foe.id, at: [at.x, at.z] });
    this.mainWhy = killed ? `killed ${T.foe.id}` : `hit ${T.foe.id}`;
  }
}

export function stepMainMind(this: ModelStage, t: number) {
  const L = this.life, w = this.world;
  if (!L || !w || mainIsStatic.call(this)) return;
  if (!this.mainMind) this.mainMind = new Mind(natureOf(`${this.mainName()} ${w.look.name}`, this.mainR), rng(41));
  const M = this.mainMind;
  M.mood = this.status.mood;
  if (!this.guests.length) { stepPrey.call(this, t); this.othersNow = this.sandboxOthers(); }
  const arrived = this.mainWas === "move" && L.state === "rest";
  this.mainWas = L.state;
  /* 🧠 SMARTMOBS: its brain's order first; its own quiet day when there is none. */
  if (smartMain.call(this, t)) return;
  if (this.mainTask || this.fallMain) { M.held = true; return; }
  if (this.mainHold > 0) { this.mainHold -= t; if (arrived) this.mainHold = Math.min(this.mainHold, 6); /* 🐊 CROCWALK: sent, it stays on the spot a moment */ M.tick(t, this.mainSense()); if (this.mainHold > 0) return; this.mainScene = ""; M.left = 0; }
  M.held = false;
  const c = M.tick(t, this.mainSense(), arrived);
  if (c) this.mainEnact(c);
}

export function mainSense(this: ModelStage) {
  const w = this.world!, me = this.mainR * this.sized, L = this.life!;
  const list = this.othersNow.filter((o) => o.id !== "main" && !o.dead);
  const near = (o: Other, d: number) => Math.hypot(o.at.x - w.base.x, o.at.z - w.base.z) < d;
  const names = w.clips.map((c) => c.name);
  if (smartOn(this)) return { prey: false, threat: false, kin: false, canEat: !!clipFor("eat", names), canSleep: L.sort.rests.length > 0, canMove: L.sort.moves.length > 0 };
  return { prey: list.some((o) => o.radius < me * 1.3 && near(o, 60)), threat: list.some((o) => o.hunter > 0.5 && o.radius > me * 1.5 && near(o, 14 + o.radius * 2)), kin: false, canEat: !!clipFor("eat", names), canSleep: L.sort.rests.length > 0, canMove: L.sort.moves.length > 0 };
}

export function mainEnact(this: ModelStage, c: Choice) {
  const L = this.life!, w = this.world!, names = w.clips.map((x) => x.name);
  this.mainWhy = c.why; this.mainLook = null;
  const list = this.othersNow.filter((o) => o.id !== "main" && !o.dead);
  const dist = (o: Other) => Math.hypot(o.at.x - w.base.x, o.at.z - w.base.z);
  const me = this.mainR * this.sized;
  switch (c.action) {
    case "wander": this.lifeMove(); return;
    case "explore": this.lifeMove(); if (L.target) L.target = [w.base.x + (L.target[0] - w.base.x) * 2.2, w.base.z + (L.target[1] - w.base.z) * 2.2]; return;
    case "rest": this.lifeRest(c.seconds); return;
    case "sleep": this.lifeRest(c.seconds, clipFor("sleep", names) ?? undefined); return;
    case "look": { this.lifeRest(c.seconds); const a = L.r() * Math.PI * 2; this.mainLook = new THREE.Vector3(w.base.x + Math.sin(a) * 10, w.base.y + 1, w.base.z + Math.cos(a) * 10); return; }
    case "eat": {
      /* 🕷 SPIDERACT (J, 3 Dec: "it should MOVE indpendently of EATING"): it walks on at its slowest move and the eat clip
         plays on top (its legs left to the walk), again and again until the meal is done; standing still only with no move. */
      eatOnTheMove.call(this, c.seconds);
      this.mainMind?.feel("ate"); return;
    }
    case "hunt": case "flee": {
      const food = sheetOf(w.look.name || "")?.food ?? [];
      const o = list.filter((x) => (c.action === "hunt" ? food.includes(x.name) || (!food.length && x.radius < me * 1.3) : x.hunter > 0.5 && x.radius > me * 1.2)).sort((a, b) => dist(a) - dist(b))[0];
      if (!o || !this.attack("main", o.id, c.action === "hunt" ? "fight" : "flee")) { this.lifeMove(); return; }
      if (this.mainTask) this.mainTask.left = c.seconds;
      this.mainWhy = c.why + ` (${o.name})`;
      return;
    }
    case "follow": this.lifeMove(); return;
  }
}

/** 🕷 SPIDERACT: eats for `seconds` while it walks on at its slowest move (no move: it stands); the eat clip goes on top. */
function eatOnTheMove(this: ModelStage, seconds: number) {
  const L = this.life, w = this.world;
  if (!L || !w) return;
  const e = clipFor("eat", w.clips.map((x) => x.name)), slow = [...L.sort.moves].sort((a, b) => (L.sort.speed[a] ?? 0) - (L.sort.speed[b] ?? 0))[0];
  if (slow) this.lifeMove(slow); else this.lifeRest(seconds);
  L.eat = e ? { clip: e, left: seconds } : null;
  if (e) this.layerClip(e);
}

/** The first model's scenario (the guests have their own, `Guest.doScene`). */
export function doScene(this: ModelStage, id: string, s: Scene, part?: string): boolean {
  if (id !== "main") {
    const g = this.guest(id);
    if (!g) return false;
    const near = s === "fight" || s === "chase" || s === "flee" ? this.nearest(id) : null;
    g.doScene(s, { part, foe: near ? this.foe(near) : null });
    return true;
  }
  const L = this.life, w = this.world;
  if (!L || !w) return false;
  const names = w.clips.map((c) => c.name);
  if (s !== "die" && this.status.dead) this.revive();
  this.mainScene = s;
  this.mainHold = s === "sleep" ? 14 : 6;
  if (s === "die") { if (!this.status.dead) { this.status.hp = 0; this.status.dead = true; this.flashHurt(); w.hurtAt = performance.now(); this.dieNow(); } this.mainWhy = "you pressed Dying"; }
  else if (s === "hurt") { this.hurt(); this.mainWhy = `hit on the ${(part ?? "body").toLowerCase()}`; }
  else if (s === "fall") { const g = this.groundAt(w.base.x, w.base.z) ?? w.base.y; this.fallMain = { from: g + 24, vy: 0 }; w.base.y = g + 24; L.target = null; this.lifeRest(30); this.mainWhy = "dropped from 24 blocks"; }
  else if (s === "eat") { eatOnTheMove.call(this, 6); this.mainWhy = "eating as it walks"; }
  else if (s === "sleep") { const c = clipFor("sleep", names); this.lifeRest(14, c ?? undefined); this.mainWhy = "sleeping"; }
  else { const n = this.nearest("main"); if (!n) { this.mainWhy = `no one near to ${s}`; return false; } this.attack("main", n, s); }
  this.dirty = true;
  return true;
}

/** A fall of the first model, each frame: down at Minecraft's pull, the fall damage when it lands. */
export function stepMainFall(this: ModelStage, dt: number) {
  const F = this.fallMain, w = this.world;
  if (!F || !w) return;
  F.vy -= 32 * dt; w.base.y += F.vy * dt;
  const g = this.groundAt(w.base.x, w.base.z) ?? 0;
  if (w.base.y > g) return;
  w.base.y = g; this.fallMain = null;
  const dmg = Math.max(0, Math.floor(F.from - g - 3));
  this.mainWhy = `fell ${Math.round(F.from - g)} blocks: ${dmg} damage`;
  for (let k = dmg; k > 0 && !this.status.dead; k -= 4) this.hurt();
  if (this.status.dead) this.mainWhy += ", it died";
}

/** What the first model is up to (the pane's line): its scenario or task, and why. */
export function mainNow(this: ModelStage): { scene: string; why: string; foe: string | null; parts: string[]; headYaw: number | null; needs: Record<string, number> | null; action: string | null; log: { t: number; action: string; why: string }[] } {
  const nodes: string[] = [];
  this.world?.look.traverse((o) => { if (o.name) nodes.push(o.name); });
  return { scene: this.mainTask?.kind ?? this.mainScene, why: this.status.dead ? "dead" : this.mainWhy, foe: this.mainTask?.foe.id ?? null, parts: bodyParts(nodes), headYaw: this.mainHead?.head ? Math.round(this.mainHead.yaw * 100) / 100 : null, needs: this.mainMind?.now() ?? null, action: this.mainTask?.kind ?? this.mainMind?.action ?? null, log: this.mainMind?.log.slice(-40) ?? [] };
}

export function canvasBox(this: ModelStage): { left: number; top: number; width: number; height: number } {
  const now = performance.now();
  if (!this.canvasAt || now - this.canvasAt.t > 500) {
    const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
    this.canvasAt = { t: now, left: r.left - h.left, top: r.top - h.top, width: r.width, height: r.height };
  }
  return this.canvasAt;
}


/** 🏠 HUB 5: in a scene, play this one clip of the file (looping); the bar's time and scrubber follow it. */
export function playOnly(this: ModelStage, name: string) {
  /* 🌊 SIMVIEW (J: "when I press one of the animations in the panel it does it like it's doing it in game, along with whatever it's doing"). */
  if (this.life) { this.doClip(name); return; }
  const w = this.world;
  /* 🎬 SIMONE: outside a scene too, so a file with several clips (walk, threat, crush …) plays one at a time. */
  const found = (w?.clips ?? this.allClips).find((x) => x.name === name);
  if (!found || !this.mixer) return;
  /* 🫨 FEELPACK: round and round with its seam eased, if it is a loop (blend.ts loopClip) */
  const c = loopClip(found, (n, d, t) => new THREE.AnimationClip(n, d, t));
  this.mixer.stopAllAction();
  this.clips = [c];
  this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
  this.mixer.update(0);
  this.paused = false;
  if (w) w.look.getWorldPosition(w.last);
  this.dirty = true;
}


/**
 * 🧰 SANDPANELS (J, 9 Dec: "I need a way for my animations to be properly playable in the sandbox"): one clip plays on a
 * loop where the creature stands, from its start, and stays on it: its own life (walking off, acts on top, its mind) is
 * off until `letLive`. Outside a world it is the plain loop (`playOnly`).
 */
export function holdClip(this: ModelStage, name: string) {
  const L = this.life, c = this.world?.clips.find((x) => x.name === name);
  if (!L || !c) { this.playOnly(name); return; }
  L.auto = false; L.state = "rest"; L.target = null; L.restLeft = Infinity; L.eat = null;
  this.mainTask = null;
  for (const a of L.layers.values()) { a.stop(); L.layer.uncacheAction(a.getClip()); }
  L.layers.clear();
  /* 🌫 SANDREAL (J, 10 Dec: "animations swap abruptly"): the clip you press blends in from what it was doing. It was
     reset after the blend was set, which throws the blend away: the new clip came in at full weight on one frame. */
  this.setBase(name, true);
  if (L.base) { L.base.time = 0; L.base.paused = false; L.base.enabled = true; }
  L.holding = name;
  this.paused = false;
  this.dirty = true;
}

/** 🧰 SANDPANELS: the held clip lets go; the creature lives on its own again. */
export function letLive(this: ModelStage) {
  const L = this.life;
  if (!L || !L.holding) return;
  L.holding = "";
  L.auto = true;
  this.lifeRest(1);
}

/** 🧰 SANDPANELS: the clip held on a loop now ("" when it lives on its own). */
export function holdingNow(this: ModelStage): string { return this.life?.holding ?? ""; }

/**
 * 🐙 KRAKENVIEW: one animation with all its parts (every clip named `key` or `key|part`, clipGroups.ts), looping
 * together: what "Kill quick bite" means when the export split it into one clip per moving part.
 */
export function playGroup(this: ModelStage, key: string) {
  const w = this.world;
  const cs = (w?.clips ?? this.allClips).filter((x) => groupKey(x.name) === key);
  if (!cs.length || !this.mixer) return;
  if (cs.length === 1) return this.playOnly(cs[0]!.name);
  this.mixer.stopAllAction();
  this.clips = cs.map((c) => loopClip(c, (n, d, t) => new THREE.AnimationClip(n, d, t)));
  for (const c of this.clips) this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
  this.mixer.update(0);
  this.paused = false;
  if (w) w.look.getWorldPosition(w.last);
  this.dirty = true;
}


/** 🎬 SIMONE: every clip of the file again, together (as it opens). */
export function playAll(this: ModelStage) {
  if (!this.mixer || this.world) return;
  this.mixer.stopAllAction();
  this.clips = this.allClips.map((c) => loopClip(c, (n, d, t) => new THREE.AnimationClip(n, d, t)));
  for (const c of this.clips) this.mixer.clipAction(c).reset().setLoop(THREE.LoopRepeat, Infinity).play();
  this.mixer.update(0);
  this.dirty = true;
}


/** 🎬 SIMONE: the file's clips, and which play now (the pane). */
export function clipList(this: ModelStage): { name: string; duration: number; running: boolean }[] {
  const on = this.runningNames();
  return (this.world?.clips ?? this.allClips).map((c) => ({ name: c.name, duration: c.duration, running: on.has(c.name) }));
}


/** What plays now, by name: the base clip and every act layered on it. */
export function runningNames(this: ModelStage): Set<string> {
  const s = new Set(this.clips.map((c) => c.name));
  if (this.life) for (const n of this.life.layers.keys()) s.add(n);
  return s;
}


/**
 * 🌊 SIMVIEW: starts the creature's life in its world. The node that carries its travel is `<name>_motion` (else the
 * body's top node); each clip's travel is read off that node's track, so the brain knows which clips move it, how fast
 * and which way its front is. No clips: nothing to live by, it stays as the file has it.
 */
export function startLife(this: ModelStage, floor: boolean) {
  const w = this.world, root = this.root;
  this.life = null;
  /* 🏙️ CITY96: architecture never lives (its own loop plays as the file has it, travel and all). */
  if (!w || !root || !this.mixer || !w.clips.length || this.mainIsScenery() || mainIsStatic.call(this)) return;
  const prefix = (w.look.name.split("_")[0] ?? "").toLowerCase();
  let motion: THREE.Object3D | null = null;
  if (prefix) root.traverse((o) => { if (!motion && o.name.toLowerCase() === `${prefix}_motion`) motion = o; });
  if (!motion) { let o: THREE.Object3D = w.look; while (o.parent && o.parent !== root) o = o.parent; motion = o; }
  const mName = THREE.PropertyBinding.sanitizeNodeName((motion as THREE.Object3D).name);
  /* 🕷 SPIDERACT: each clip's climb, tip and props too, so a cave clip (a sleep up the wall, a kill with its cow) is never
     one it does by itself on open ground (J: "oh my?", "what the hell is it climbing"). */
  const san = THREE.PropertyBinding.sanitizeNodeName;
  const propNames = w.props.map((o) => san(o.name));
  /* 🎞 ANIMAUDIT: its stride along its own nose, and whether it ends where it starts. */
  const reach = Math.max(0.3, new THREE.Box3().setFromObject(w.look).getSize(new THREE.Vector3()).length() * 0.12);
  const facts: ClipFacts[] = w.clips.map((c) => {
    const a = auditFacts(factsOf(c, mName, san(w.look.name), propNames), c, mName, reach);
    /* 🦖 C129FIGHT: a walk made on the spot is moved at the pace its own feet go. */
    const p = /walk|run|trot|gallop|stalk|crawl|roam/i.test(c.name) && Math.hypot(a.travel[0], a.travel[2]) <= 0.3 ? footPace(root, c) : null;
    return p ? { ...a, stride: p / this.sized, paced: true } : a;
  });
  const sort = sortClips(facts);
  if (!sort.moves.length && !sort.rests.length) return;
  const span = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const nose = sort.forward === null ? noseWay(root) : null, forward = sort.forward ?? (nose ? Math.atan2(nose[0], nose[1]) : 0);
  const seed = [...this.name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) ^ Math.floor(performance.now());
  this.mixer.stopAllAction();
  this.life = {
    r: rng(seed), sort, motion: mName, floor, home: w.base.clone(), reach: Math.min(40, Math.max(8, Math.max(span.x, span.z) * 2.5)),
    forward, face: forward, heading: forward, speed: 0, state: "rest", target: null, restLeft: 1.5, actLeft: 4, base: null, baseName: "",
    inPlace: new Map(), layer: new THREE.AnimationMixer(root), layers: new Map(), auto: true, travelled: 0,
  };
  this.lifeRest(1.5);
  /* 🌊 WAVE23 (J: "when swimming it needs to be placed in water, we need this 1 to 1"): a sea creature set down on dry
     land goes to the nearest water deep enough for it, and its home is there */
  placeInWater.call(this);
  /* 🌫 SANDREAL3: a lantern or other item in the middle stands where it is: no mind of its own. */
  if (isItem(`${w.look.name} ${this.name}`, this.src ?? "")) this.life.auto = false;
}


/** A clip played where the creature is: its travel and heading taken off (the brain moves and turns it). */
export function inPlaceOf(this: ModelStage, name: string): THREE.AnimationClip | null {
  const L = this.life, c = this.world?.clips.find((x) => x.name === name);
  if (!L || !c) return null;
  if (!L.inPlace.has(name)) {
    const k = c.clone();
    const turn = c.tracks.find((t) => t.name === `${L.motion}.quaternion`);
    k.tracks = k.tracks.filter((t) => t.name !== `${L.motion}.quaternion`).map((t) => {
      if (t.name !== `${L.motion}.position`) return t;
      /* 🎞 ANIMAUDIT: a move keeps the file's own surge and sway about its steady line. */
      const nt = t.clone(); nt.values = L.sort.moves.includes(name) ? strideOf(t.times, t.values, turn?.times, turn?.values).sway : inPlaceTravel(t.times, t.values, false); return nt;
    });
    L.inPlace.set(name, k);
  }
  return L.inPlace.get(name)!;
}


/** 🌫 SANDREAL: a clip for playing round and round: its end eased back onto its start where they differ (`mendLoop`). */
export function loopOf(this: ModelStage, name: string): THREE.AnimationClip | null {
  const L = this.life, c = this.inPlaceOf(name);
  if (!L || !c) return null;
  const key = name + "\u0000loop";
  if (!L.inPlace.has(key)) L.inPlace.set(key, mendLoop(c, blendTime(this.mainR * this.sized), (n, d, t) => new THREE.AnimationClip(n, d, t)));
  return L.inPlace.get(key)!;
}

/** The base clip, faded in over what it was doing. `loop`: round and round even if its end is not its start (the pane's "play this"). */
export function setBase(this: ModelStage, name: string, loop = false) {
  const L = this.life;
  if (!L || !this.mixer) return;
  /* 🎞 ANIMAUDIT: a rest whose end is not its start plays once and holds its last pose (no pop every loop). */
  const once = !loop && L.sort.once.includes(name);
  const clip = once ? this.inPlaceOf(name) : loopOf.call(this, name);
  if (!clip) return;
  const next = this.mixer.clipAction(clip);
  if (L.base !== next) {
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
    next.clampWhenFinished = once;
    /* 🌫 SANDREAL: blended over a time that fits its size, each clip from the weight it has now (`creatures/blend.ts`). */
    blendInto(next, (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.slice(), blendTime(this.mainR * this.sized, once ? clip.duration : undefined), once);
    if (!once) next.time = L.r() * clip.duration; /* 🦖 C129FIGHT: never in step with another of its kind */
    L.base = next;
  }
  L.baseName = name;
  this.clips = [clip];
}


export function lifeMove(this: ModelStage, name?: string) {
  const L = this.life, w = this.world;
  if (!L || !w) return;
  if (this.status.dead) return;
  const m = name ?? (fastMove(this.status.mood) ? moveFor(L.sort.moves, L.sort.speed, true) : L.r() < 0.7 ? moveFor(L.sort.moves, L.sort.speed, false) : pick(L.r, L.sort.moves)); /* 🐾 MOBWALK: calm, its everyday gait */
  if (!m) { this.lifeRest(); return; }
  L.state = "move";
  L.speed = (L.sort.speed[m] ?? 1) * speedBy(this.status.mood);
  /* An endless world: each leg sets off from where it is, so it roams on (never walks off: the ground is made as it goes). */
  if (this.gen) L.home.copy(w.base);
  L.target = wanderTo(L.r, L.home.toArray(), w.base.toArray(), { min: w.bounds.min, max: w.bounds.max }, w.margin + 1, L.reach);
  /* 🦖 BEHAVE (J: "it needs to patrol"): with a behaviour sheet it walks its patrol round, stop after stop; and a
     creature of the water (a reef crab: "shouldnt be able to leave water") is only ever sent where the water is. */
  const sh = sheetOf(w.look.name || ""), ok = (x: number, z: number) => mainMay.call(this, x, z);
  if (sh && !name && this.gen) {
    let p = patrols.get(this); if (!p) { p = new Patrol(w.base.toArray(), this.mainR * this.sized, sh, L.r, ok); patrols.set(this, p); }
    for (let k = 0; k < p.stops.length; k++) { const s = p.next(); if (ok(s[0], s[1])) { L.target = s; break; } }
  }
  if (L.target && !ok(L.target[0], L.target[1])) { const gen = this.gen; const wet = (sh?.habitat === "water" || w.water) && gen ? gen.nearestWater(L.target[0], L.target[1], mainNeed.call(this)) ?? gen.nearestWater(L.target[0], L.target[1], 1.5) : null; L.target = wet && ok(wet[0], wet[1]) ? wet : [w.base.x, w.base.z]; }
  /* 🪂 SANDGROUND: a spot past the land's edge is pulled back onto it (its whole body on the land) */
  { const land = landNow.call(this); if (land && L.target) L.target = keepOnLand(land, L.target[0], L.target[1], this.mainR * this.sized); }
  /* 🌋 GODWALK: a walk goes round and round, also one whose end is not its start (Godzilla's legs stopped after one cycle while he slid on) */
  this.setBase(m, true);
}


export function lifeRest(this: ModelStage, seconds?: number, name?: string) {
  const L = this.life;
  if (!L) return;
  const r = name ?? pick(L.r, L.sort.rests);
  if (!r) { this.lifeMove(); return; }
  L.state = "rest";
  L.target = null;
  L.cur = 0;
  L.restLeft = seconds ?? restBy(this.status.mood, restFor(L.r));
  this.setBase(r);
}


/**
 * 🌊 SIMVIEW: an act ON TOP of what the creature is doing, where it is (J: "eating while moving … multiple behaviours
 * and animations at once"): its travel taken off, parts it never moves left alone, and while it travels its legs left
 * to the walk. It plays once and fades, and the creature carries on. Several at once mix where they share a part.
 */
export function layerClip(this: ModelStage, name: string) {
  const L = this.life, c = this.world?.clips.find((x) => x.name === name);
  if (!L || !c) return;
  const old = L.layers.get(name);
  if (old) { old.stop(); L.layer.uncacheAction(old.getClip()); L.layers.delete(name); }
  const moving = L.state === "move";
  const k = c.clone();
  k.tracks = k.tracks.filter((t) => {
    const node = t.name.slice(0, t.name.lastIndexOf("."));
    if (node === L.motion || (moving && isLimb(node))) return false;
    const v = t.values, s = t.getValueSize();
    for (let i = s; i < v.length; i++) if (Math.abs(v[i]! - v[i % s]!) > 1e-4) return true;
    return false;
  });
  const a = L.layer.clipAction(k);
  a.reset().setLoop(THREE.LoopOnce, 1);
  a.clampWhenFinished = false;
  a.fadeIn(blendTime(this.mainR * this.sized, c.duration)).play();
  L.layers.set(name, a);
  this.dirty = true;
}


/** A clip pressed in the pane: a move or a rest becomes what it does now; anything else is layered on top. */
export function doClip(this: ModelStage, name: string) {
  const L = this.life, c = this.world?.clips.find((x) => x.name === name);
  if (!L || !c) return;
  const kind = kindOf({ name, duration: c.duration, travel: [0, 0, 0] });
  if (L.sort.moves.includes(name)) { this.lifeMove(name); if (L.target) swimSet.add(L.target); }
  else if (L.sort.rests.includes(name) && kind !== "act") this.lifeRest(8, name);
  else this.layerClip(name);
  this.paused = false;
  this.dirty = true;
}


/* 🏃 MOBMOVE: targets whose swim was already chosen (by distance, or pressed in the pane). */
const swimSet = new WeakSet<object>();
const SWIM = /swim|paddle|glide|cruise|jet|propel|drift/i;

/** 🦖 BEHAVE: each first model's patrol round. */
const patrols = new WeakMap<object, Patrol>();
/** 🦖 BEHAVE: may the first model be here, by its sheet (or the world it came in: water)? */
function mainMay(this: ModelStage, x: number, z: number): boolean {
  const gen = this.gen, w = this.world, L = this.life;
  if (!gen || !w || !L) return true;
  const sh = sheetOf(w.look.name || ""), habitat = sh?.habitat ?? (w.water || mainAquatic.call(this) ? "water" : null);
  if (!habitat) return true;
  return mayBe(habitat, mainDepth.call(this, x, z), habitat === "water" ? mainNeed.call(this) : 1, L.sort.moves.some((n) => SWIM.test(n)));
}
/** 🐾 MOBWALK: the water's depth at a spot (0 on dry land). */
function mainDepth(this: ModelStage, x: number, z: number): number {
  const gen = this.gen, top = gen?.waterAt(x, z) ?? null;
  return !gen || top === null ? 0 : top - gen.groundAt(x, z);
}
/** 🐾 MOBWALK: is the first model a creature of the water (its sheet, or the world it came in)? */
function mainOfWater(this: ModelStage): boolean {
  const w = this.world;
  /* 🏙️ WAVE23: a floating city is in the water, never of it (it was held under and bobbed like a fish) */
  if (!w || mainIsStatic.call(this)) return false;
  return sheetOf(w.look.name || "")?.habitat === "water" || (!sheetOf(w.look.name || "") && w.water) || mainAquatic.call(this);
}
/**
 * 🌊 WAVE23 (J: "when swimming it needs to be placed in water, we need this 1 to 1"): a creature of the water out on dry
 * land is put in the nearest water deep enough for it (else any water), its whole body under the top and over the bed.
 */
export function placeInWater(this: ModelStage): boolean {
  const gen = this.gen, w = this.world, L = this.life;
  if (!gen || !w || !mainOfWater.call(this) || this.status.dead) return false;
  const need = mainNeed.call(this);
  let x = w.base.x, z = w.base.z;
  if (mainDepth.call(this, x, z) <= 0.05) {
    const wet = gen.nearestWater(x, z, need) ?? gen.nearestWater(x, z, 1);
    if (!wet) return false;
    [x, z] = wet;
  }
  const top = gen.waterAt(x, z);
  if (top === null) return false;
  const rest = restTall.get(w.look), tall = rest !== undefined ? rest * this.sized : need;
  w.base.set(x, swimDepthY(w.base.y, top, gen.groundAt(x, z), Math.min(tall, top - gen.groundAt(x, z))), z);
  if (L) { L.home.copy(w.base); if (L.target && !mainMay.call(this, L.target[0], L.target[1])) L.target = [x, z]; }
  this.dirty = true;
  return true;
}
/** 🐾 MOBWALK: how tall the first model stands at rest at size 1 (measured once, the first time it is asked). */
const restTall = new WeakMap<object, number>();
/**
 * 🐾 MOBWALK (J, 9 Dec, the kraken in a shallow lake: "kraken is big enough to be deep sea biome creature only it wouldnt
 * come out here so shallow"): the water the first model needs to be in: its whole resting body under the top. It was 1
 * block, so the 18-block kraken crawled into 6-deep water and stood 14 blocks out of it.
 */
export function mainNeed(this: ModelStage): number {
  const w = this.world, root = this.root;
  if (!w || !root) return 2;
  let h = restTall.get(w.look);
  if (h === undefined) { root.updateMatrixWorld(true); h = bodyTall(root, w.look, w.props) / Math.max(1e-6, this.sized); restTall.set(w.look, h); }
  return depthFor(h * this.sized);
}

/** Each frame: the brain walks, turns and rests the creature; acts come on their own now and then; the layers play on top. */
export function stepLife(this: ModelStage, dt: number) {
  stepGuestVillagers.call(this, dt);
  const L = this.life, w = this.world, root = this.root;
  if (!L || !w || !root || this.status.dead) return;
  const pace = this.mixer?.timeScale ?? 1, t = dt * pace;
  /* 🦵 WAVE23 (J: "die from leg loss as a villager"): a villager whose legs were blown off goes down dead at once */
  if (villagerLegsGone.call(this)) { villagerWound.call(this, "main", "fatal_leg_loss", true); return; }
  /* 🔥 WIRE_STANDING_VILLAGER_BURN: a burning villager panics (runs off flailing), drops and rolls (stops), or pats. */
  const V = mainVillager.call(this), burnNow = V?.burn ? burnStatus.get(V) : undefined;
  if (burnNow?.ai === "panic_sprint" && L.state !== "move" && !this.mainTask) this.lifeMove();
  if (L.state === "move" && L.target) {
    const p = w.base, dx = L.target[0] - p.x, dz = L.target[1] - p.z, far = Math.hypot(dx, dz);
    if (far < 1.2) this.lifeRest();
    else {
      /* 🏃 MOBMOVE: a swimmer picks its swim by how far it is going, and slows as it nears. */
      if (SWIM.test(L.baseName)) {
        const swim = swimFor(L.sort.moves.filter((n) => SWIM.test(n)), L.sort.speed, far);
        if (swim) { if (!swimSet.has(L.target)) { swimSet.add(L.target); if (swim.move !== L.baseName) this.setBase(swim.move); } L.speed = swim.speed * speedBy(this.status.mood); }
      }
      /* J: "models should act according to their size": travel scales with the size, a big one turns slower. */
      const turn = turnTo(L.heading, Math.atan2(dx, dz)), most = (1.3 * t) / Math.sqrt(this.sized);
      L.heading += Math.max(-most, Math.min(most, turn));
      /* 🐊 CROCWALK (J: "its not moving to my thing"): near the spot it slows so its turning circle fits in what is left
         (most / t per second, so the circle is go / most): faster than that it circled the spot until it gave up. */
      /* 🌫 SANDREAL (J, 10 Dec: no abrupt swaps): it gains speed by its weight, as every other model of the sandbox does
         (it used to be at full speed on the frame it set off, with its walk still blending in). */
      const want = strideCadence(this.sized, L.speed).speed * (Math.abs(turn) > 1.2 ? 0.35 : 1) * (burnNow?.speedMul ?? 1), acc = accelOf(massOf(this.mainR * this.sized)) * t;
      L.cur = (L.cur ?? 0) + Math.max(-acc, Math.min(acc, want - (L.cur ?? 0)));
      const go = Math.min(L.cur * t, most * far * 0.5);
      /* 🎞 ANIMAUDIT: its walk plays at the pace it really goes (enraged it went 1.35× with the walk at 1: sliding feet). */
      { const natural = (L.sort.speed[L.baseName] ?? 0) * this.sized * MOVE_TUNE.stride; if (natural > 0.01 && t > 0) L.base?.setEffectiveTimeScale(Math.max(0.15, Math.min(4, go / t / natural))); }
      let nx = p.x + Math.sin(L.heading) * go, nz = p.z + Math.cos(L.heading) * go;
      if (this.gen && L.floor && !this.fallMain && !mainOfWater.call(this)) {
        const to = groundStep(p.x, p.z, nx, nz, (x,z) => this.groundAt(x,z));
        nx = to.x; nz = to.z;
      }
      /* 🦖 BEHAVE: it never steps where it may not be (out of the water for a crab, into the sea for a land animal). */
      /* 🐾 MOBWALK: one of the water caught in water too shallow for it may only head out into deeper water. */
      /* 🪂 SANDGROUND: never a step further past the land's edge (it turns and picks somewhere else) */
      const r = this.mainR * this.sized, off = pastEdge.call(this, nx, nz, r);
      if (off > 0 && off > pastEdge.call(this, p.x, p.z, r) - 1e-6) this.lifeMove();
      else if (mainMay.call(this, nx, nz) || (!mainMay.call(this, p.x, p.z) && (!mainOfWater.call(this) || mainDepth.call(this, nx, nz) >= mainDepth.call(this, p.x, p.z)))) { L.travelled += Math.hypot(nx - p.x, nz - p.z); p.x = nx; p.z = nz; } else this.lifeMove();
      if (L.floor && !this.fallMain) { const g = this.groundAt(p.x, p.z); if (g !== null) p.y += (g - p.y) * settleBy(t, 6.32); }
    }
  } else if (L.auto && !this.gen) { L.restLeft -= t; if (L.restLeft <= 0) this.lifeMove(); }
  if (L.state === "rest") L.base?.setEffectiveTimeScale(MOVE_TUNE.animSpeed);
  /* 🌊 SIMVIEW3 part B: in a generated world it lives by its mind (needs, a weighted random pick, why). */
  if (L.auto && this.gen) this.stepMainMind(t);
  if (L.eat) { L.eat.left -= t; if (L.eat.left <= 0 || this.mainTask) L.eat = null; else if (!L.layers.has(L.eat.clip)) this.layerClip(L.eat.clip); }
  if (L.auto && !this.gen) {
    L.actLeft -= t;
    if (L.actLeft <= 0) { L.actLeft = actBy(this.status.mood, actAfter(L.r)); const a = pick(L.r, L.sort.acts); if (a && !L.layers.size) this.layerClip(a); }
  }
  /* 🎞 ANIMAUDIT: while a move plays the body is turned so that clip's own stride points where it goes. */
  { const want = L.state === "move" ? L.sort.dir[L.baseName] ?? L.forward : L.forward; L.face += Math.max(-2.5 * t, Math.min(2.5 * t, turnTo(L.face, want))); }
  root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), L.heading - L.face);
  /* The layers blend from the pose the base just put on (not the file's rest pose), so a fade never snaps to a T-pose. */
  if (L.layers.size) {
    for (const b of (L.layer as unknown as { _bindings: { saveOriginalState(): void }[] })._bindings) b.saveOriginalState();
    L.layer.timeScale = pace;
    L.layer.update(dt);
    for (const [n, a] of [...L.layers]) {
      const d = a.getClip().duration;
      if (!a.isRunning() && a.time >= d - 1e-3) { a.stop(); L.layer.uncacheAction(a.getClip()); L.layers.delete(n); }
      else { const out = blendTime(this.mainR * this.sized, d); if (a.time > d - out && a.getEffectiveWeight() >= 1) a.fadeOut(out); }
    }
  }
  /* 🔥 Pain flinch, arm flail and singes ride on top of the pose the clips just put on; water puts it out, the burn hurts it. */
  if (V) {
    const waterTop = this.gen?.waterAt(w.base.x, w.base.z) ?? null;
    if (V.burn && waterTop !== null && waterTop > w.base.y + 0.1) V.extinguish("water");
    burnHurt.call(this, V, V.step(dt, this.gen ? (x, z) => this.groundAt(x, z) : undefined), (by) => { this.hurt(by, "own"); });
  }
  this.dirty = true;
}

/** Its lowest foot's height above the ground under it now (tests: 0 = standing on it). */
export function feetNow(this: ModelStage): number | null {
  const w = this.world, root = this.root;
  if (!w || !root || !this.gen) return null;
  /* 🪂 SANDGROUND: against the ground under its low parts (its feet), not under its middle */
  return standGap(root, w.look, w.props, (x, z) => this.groundAt(x, z));
}

export function setMood(this: ModelStage, m: Mood) {
  this.status.mood = m;
  const L = this.life;
  if (L) { if (L.state === "rest") L.restLeft = Math.min(L.restLeft, restBy(m, 3)); L.actLeft = Math.min(L.actLeft, actBy(m, 4)); }
  /* 💬 SANDWORDS: its mind takes the mood at once; enraged, a rest or a sleep is cut short (it picks again). */
  const M = this.mainMind;
  if (M) { M.mood = m; if (m === "enraged" && (M.action === "rest" || M.action === "sleep") && !M.held) M.left = 0; }
  this.dirty = true;
}

/** Its death clip once (it stays on the last frame), its life stopped; nothing more moves it. */
export function dieNow(this: ModelStage) {
  /* 🔥 The fallen body is the ragdoll's now (villagerFall.ts carries its own burn); the standing hooks let go. */
  if (this.root) { standingVillagers.get(this.root)?.dispose(); }
  const L = this.life, w = this.world;
  if (!L || !w || !this.mixer) return;
  for (const a of L.layers.values()) a.stop();
  L.layers.clear();
  L.target = null; L.cur = 0;
  const d = deathClip(w.clips.map((c) => c.name));
  const clip = d ? this.inPlaceOf(d) : null;
  const all = (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.slice();
  /* 🌫 SANDREAL (J, 10 Dec: "animations swap abruptly"): it goes down from the pose it died in. Every clip was stopped
     first, so the body snapped to the file's own pose for a frame and the death clip began from there. */
  if (clip) { const a = this.mixer.clipAction(clip).setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; blendInto(a, all, blendTime(this.mainR * this.sized, clip.duration), true); L.base = a; this.clips = [clip]; L.baseName = d!; }
  else { for (const a of all) a.paused = true; L.base = null; L.baseName = ""; }
}

export function reviveStage(this: ModelStage) {
  revive(this.status);
  if (this.root) standingVillagers.get(this.root)?.dispose();
  const L = this.life;
  /* 🌫 SANDREAL: it gets up out of the pose it lay in (its clips were stopped first: one frame in the file's own pose). */
  if (L) this.lifeRest(2);
  this.dirty = true;
}


/** 🌊 SIMVIEW: what the creature's life is doing now (tests, the pane). */
export function lifeState(this: ModelStage): { state: string; doing: string; layers: string[]; eating: string | null; at: number[]; heading: number; travelled: number; moves: string[]; rests: string[]; acts: string[] } | null {
  const L = this.life, w = this.world;
  if (!L || !w) return null;
  return { state: L.state, doing: L.baseName, layers: [...L.layers.keys()], eating: L.eat?.clip ?? null, at: w.base.toArray().map((x) => Math.round(x * 100) / 100), heading: Math.round(L.heading * 100) / 100, travelled: Math.round(L.travelled * 100) / 100, moves: L.sort.moves, rests: L.sort.rests, acts: L.sort.acts };
}

/** 🦶 GROUNDUP: a model of the sandbox does a clip now ("main" or a guest's id); a guest still loading starts on it. */
export function startWith(this: ModelStage, id: string, clip: string) {
  if (id === "main") { this.doClip(clip); return; }
  const g = this.guest(id);
  if (g) g.play(clip); else this.startClips.set(id, clip);
  this.dirty = true;
}

/**
 * 🦶 GROUNDUP (J, 2 Dec: "these snakes ( they are floating at some point in their animations"): in a generated world the
 * first model stands on the ground under its contact parts every frame (its long body bent over the hills), its lowest
 * contact touching; one that swims is only kept out of the bed. Falling, it is left to fall.
 */
export function standMain(this: ModelStage) {
  const w = this.world, root = this.root, L = this.life;
  if (root) this.mainLegs?.undo(root);
  if (!w || !root || !this.gen || this.fallMain) return;
  const ground = (x: number, z: number) => this.groundAt(x, z), floor = !!L?.floor;
  if (floor) { this.mainBend ??= new Bend(w.look); this.mainBend.apply(root, ground, w.base); }
  /* 🦵 LEGFIX (J, 6 Dec, the crab on the slope: "its body is floating when its legs should be its support points … it can
     be on multiple y levels"): a creature on legs stands on all of them: tipped with the ground under its feet, at the
     middle of it, each foot bent onto its own ground (the lowest part no longer sets the height for the whole body). */
  if (floor) {
    this.mainLegs ??= new LegStand(root, w.props);
    if (this.mainLegs.on) { const g = this.mainLegs.stand(root, ground); if (g !== null) { this.mainGap = Math.round(g * 100) / 100; mainUnder.call(this); return; } }
  }
  const gap = contactGap(root, w.look, w.props, ground);
  if (gap === null) { this.mainGap = null; mainUnder.call(this); return; }
  /* 👁 SIGHT (GROUNDUP's leftover: "a resting megalodon settles on it"): the view's own swimmer, resting in the sea,
     sinks onto the bed the way a resting guest fish does (its spot goes down by a share of the gap each frame). */
  /* 🌫 SANDREAL (J, 10 Dec: "when i pause … it teleports the mob? shouldnt be possible"): paused, nothing moves it: it
     went on sinking to the bed (or rising to its swimming height) frame after frame while the clock was stopped. */
  if (this.paused) { /* held */ }
  else if (!floor && w.water && L?.state === "rest" && gap > 0.02) w.base.y -= gap * 0.08;
  /* On the move it rises back to its swimming height. */
  else if (!floor && w.water && L?.state === "move" && w.base.y < L.home.y - 0.01) w.base.y += (L.home.y - w.base.y) * 0.04;
  const d = floor ? -gap : Math.max(0, -gap);
  root.position.y += d; root.updateMatrixWorld(true);
  this.mainGap = Math.round((gap + d) * 100) / 100;
  mainUnder.call(this);
}
/** 🐾 MOBWALK (tests): how far each model's highest part is under the water's top now (negative: out of it). */
export function waterGaps(this: ModelStage): Record<string, number | null> {
  const gen = this.gen, w = this.world, root = this.root, out: Record<string, number | null> = {};
  if (gen && w && root) out.main = surfaceGap(root, w.look, w.props, (x, z) => gen.waterAt(x, z));
  for (const g of this.guests) out[g.id] = g.waterGap();
  return out;
}
/** 🐾 MOBWALK (J: "it needs to be in the water"): the first model, if it is of the water, posed now, held under the top. */
function mainUnder(this: ModelStage) {
  const gen = this.gen, w = this.world, root = this.root;
  if (!gen || !w || !root || !mainOfWater.call(this)) return; /* dead too: a dead kraken lies in the sea, not out of it */
  root.updateMatrixWorld(true);
  keepUnder(root, w.look, w.props, (x, z) => gen.waterAt(x, z), Math.min(0.5, this.mainR * this.sized * 0.05));
}


/** 🏠 HUB 5: each clip's speed and distance as measured while it played here (blocks/s, blocks per run of the clip). */
export function clipMoves(this: ModelStage): Record<string, { speed: number; distance: number }> {
  const out: Record<string, { speed: number; distance: number }> = {};
  for (const [name, m] of Object.entries(this.world?.moves ?? {})) {
    if (m.time < 0.3) continue;
    const len = this.world?.clips.find((c) => c.name === name)?.duration ?? 0;
    out[name] = { speed: m.distance / m.time, distance: (m.distance / m.time) * len };
  }
  return out;
}


/**
 * 💡 LIGHTLOOP: what the file carries plays by itself, on a loop, with no button (J has approved none): every glTF
 * animation (LoopRepeat, so a clip whose last key is its first never jumps), and a baked light timeline when the
 * file has one (`extras.polioCharge`, the Dark Lantern's G3 charge; `float/charge.ts`).
 */
export function play(this: ModelStage, gltf: { animations: THREE.AnimationClip[]; scene: THREE.Object3D; parser?: { json?: unknown } }) {
  this.mixer?.stopAllAction();
  this.mixer = null;
  this.clips = gltf.animations ?? [];
  this.allClips = [...this.clips];
  /* 🐊 BITEFIGHT: its loose body's joints, read now while it stands as the file made it */
  this.mainStitch = new Stitch(gltf.scene);
  /* 🌑 CHARACTER SHADOW (J, 20 Dec: "missing my character shadow here, only my doom gauntlets have them"): the body casts too. */
  castCharacterShadows(gltf.scene);
  if (this.clips.length) {
    this.mixer = new THREE.AnimationMixer(gltf.scene);
    this.clips = this.clips.map((c) => loopClip(c, (n, d, t) => new THREE.AnimationClip(n, d, t)));
    for (const c of this.clips) this.mixer.clipAction(c).setLoop(THREE.LoopRepeat, Infinity).play();
  }
  const timeline = chargeOf(gltf.parser?.json);
  this.charge = timeline ? new ChargePlayer(timeline, gltf.scene) : null;
  this.dirty = true;
}


/** 🏮 MODELBOARD: the loop's length and where it is (seconds): the longest clip, else the charge. Null when nothing moves. */
export function timelineStage(this: ModelStage): { time: number; duration: number; paused: boolean } | null {
  /* 🦶 GROUNDUP (J: "the dock is disconnected when i rewind it while im on the titanaboa pane"): with another model's
     pane open the dock follows what that one plays. */
  const g = this.followId !== "main" ? this.guest(this.followId) : null;
  if (g) { const c = g.clipTime(); if (c) return { ...c, paused: this.paused }; }
  const longest = this.clips.reduce<THREE.AnimationClip | null>((a, c) => (!a || c.duration > a.duration ? c : a), null);
  if (longest && longest.duration > 0) return { time: this.mixer?.existingAction(longest)?.time ?? 0, duration: longest.duration, paused: this.paused };
  if (this.charge) return { time: (this.charge.state() as unknown as { time: number }).time, duration: this.charge.duration, paused: this.paused };
  return null;
}


/** 🎞 VIEWER: the frame rate the take was recorded at (its keys), 24 for a baked light timeline, null for a still. */
export function fpsStage(this: ModelStage): number | null {
  const tracks = this.clips.flatMap((c) => c.tracks.map((t) => t.times));
  const raw = fpsOfTimes(tracks);
  /* Sparse procedural keyframes can report 1-2 fps, making the scrubber jump 1/2 -> 2/2 like a skipping bar. */
  if (raw !== null && raw >= 12) return raw;
  return this.clips.length || this.charge ? 24 : null;
}


/**
 * 🎞 VIEWER (coordinator 37 for ✏️ MARKBOX: "J pauses a take with space, then draws marks, and wants the chats to know
 * the frame he paused on"): where the take is now. `frame` is 1-based at the take's own rate (as the play bar shows
 * it); null for a model that does not move. Mark up saves this on each mark.
 */
export function takeTime(this: ModelStage): TakeTime | null {
  const t = this.timeline();
  if (!t) return null;
  const fps = this.fps() ?? 24;
  const frames = Math.max(1, Math.round(t.duration * fps));
  return { time: Math.round(t.time * 1000) / 1000, frame: Math.min(frames, Math.floor(t.time * fps) + 1), frames, fps, duration: Math.round(t.duration * 1000) / 1000, paused: t.paused };
}


/** 🏮 MODELBOARD: puts every clip (and the charge) at one time, playing or paused. */
export function seek(this: ModelStage, seconds: number) {
  /* 🦶 GROUNDUP (J: "it is reversing only for hte crab which it should be associated or ALL of them i shoud be able to
     toggle"): "This one" moves only the model whose pane is open; "All" moves every model of the sandbox together. */
  const ground = (x: number, z: number) => this.groundAt(x, z);
  const one = this.followId !== "main" ? this.guest(this.followId) : null;
  if (this.rewindAll) for (const g of this.guests) g.seekTo(seconds, ground);
  else if (one) { one.seekTo(seconds, ground); this.dirty = true; return; }
  if (this.mixer) {
    for (const c of this.clips) {
      const a = this.mixer.existingAction(c);
      if (a) a.time = c.duration > 0 ? ((seconds % c.duration) + c.duration) % c.duration : 0;
    }
    this.mixer.update(0);
  }
  if (this.loose.length) this.stepLoose(0);
  this.charge?.seek(seconds);
  this.dirty = true;
}


/** What is playing, for the checks: the file's clips (name, seconds, where it is) and the charge's place. */
export function playing(this: ModelStage): { clips: { name: string; duration: number; time: number }[]; charge: ReturnType<ChargePlayer["state"]> | null } {
  return {
    clips: this.clips.map((c) => ({ name: c.name, duration: c.duration, time: this.mixer?.existingAction(c)?.time ?? 0 })),
    charge: this.charge?.state() ?? null,
  };
}

export function knitMain(this: ModelStage) {
  const st = this.mainStitch, m = this.mixer as unknown as { _actions: THREE.AnimationAction[]; _nActiveActions: number } | null;
  if (!st?.on || !m) return;
  st.blend(m._actions.slice(0, m._nActiveActions).map((a) => ({ clip: a.getClip(), time: a.time, weight: a.getEffectiveWeight() })));
  st.apply();
}

export function rest(this: ModelStage, on: boolean) {
  if (on) { if (this.restLeft < 0) this.restLeft = performance.now() + 900; return; }
  if (this.restLeft < 0) return;
  this.restLeft = -1;
  this.wakeLoop();
}


/* ------------------------------------------------------------------------------------------------------------------
 * 🔥 WIRE_STANDING_VILLAGER_BURN (J, 20 Dec: "the fire depending on where it touches its body he will slowly catch on
 * fire and singe depending on where he was first burnt but its not a big window"; "make them react to pain with
 * certain accurate movements"). A villager on its feet (the main model or a guest) feeds villagerFall.ts's Wave 16
 * hooks through `StandingVillager` (ragdoll.ts): fire contact by limb, the ~2.2 s save window, pain poses and blood.
 * ------------------------------------------------------------------------------------------------------------------ */
const burnStatus = new WeakMap<StandingVillager, StandingBurnStatus>();
const burnHpSeen = new WeakMap<StandingVillager, number>();
const guestVillagers = new WeakMap<ModelStage, Map<string, StandingVillager>>();

/** The main model's hooks when it is a villager (null otherwise). */
export function mainVillager(this: ModelStage): StandingVillager | null {
  const root = this.root;
  if (!root || this.status.dead || !isVillagerName(`${this.mainName()} ${root.name}`)) return null;
  return standingVillager(root);
}

/** A standing villager's hooks by id ("main" or a guest's id); null: not a villager, gone or dead. */
export function villagerHooks(this: ModelStage, id: string): StandingVillager | null {
  if (id === "main") return mainVillager.call(this);
  const g = this.guest(id);
  if (!g || g.status.dead || !this.guests.includes(g) || !isVillagerName(`${g.name} ${g.url} ${g.root.name}`)) return null;
  let all = guestVillagers.get(this);
  if (!all) guestVillagers.set(this, all = new Map());
  let v = all.get(id);
  if (!v || v.root !== g.root) { v?.dispose(); all.set(id, v = standingVillager(g.root)); }
  return v;
}

/** Fire touches a standing villager on a body part (or zone): a direct flame lights it there, any other source heats it this frame. */
export function villagerFire(this: ModelStage, id: string, where: string, source: HeatSource = "direct_flame"): boolean {
  const v = villagerHooks.call(this, id);
  if (!v) return false;
  const zone: BurnZone = burnZoneOf(where);
  if (source === "direct_flame") v.touchFlame(zone); else v.contact(zone, source);
  this.dirty = true;
  return true;
}

/** Water or a roll on a standing villager: true when every flame is out (one is enough inside the save window). */
export function villagerDouse(this: ModelStage, id: string, how: Extinguisher = "water"): boolean {
  return villagerHooks.call(this, id)?.extinguish(how) ?? true;
}

/** A shot on a standing villager: the pain pose, blood and bone. Direction points away from the shooter. */
export function villagerShot(this: ModelStage, id: string, caliber: Caliber, part: string, direction: { x: number; z: number }, point?: THREE.Vector3): StandingHit | null {
  const v = villagerHooks.call(this, id);
  if (!v) return null;
  this.dirty = true;
  return v.hit(caliber, hitZoneOf(part) as HitZone, direction, point);
}

/** The burn of a standing villager now (tests, the panel). */
export function villagerBurnNow(this: ModelStage, id = "main"): StandingBurnStatus | null {
  const v = villagerHooks.call(this, id);
  return v ? burnStatus.get(v) ?? null : null;
}

/** A fight's blow on a villager: the pain flinch and blood of the lightest round (a fist or a claw is no rifle). */
function villagerBlow(this: ModelStage, id: string, blow?: { from: string; part?: string; hit?: { dir: [number, number]; at3?: readonly number[] } }) {
  if (!blow?.hit) return;
  const v = villagerHooks.call(this, id);
  if (!v) return;
  const at = blow.hit.at3 && blow.hit.at3.length === 3 ? new THREE.Vector3(blow.hit.at3[0], blow.hit.at3[1], blow.hit.at3[2]) : undefined;
  v.hit("9mm", hitZoneOf(blow.part ?? "chest") as HitZone, { x: blow.hit.dir[0], z: blow.hit.dir[1] }, at);
}

/** The burn's own damage goes through the stage's hurt (whole points, so a hurt clip does not play every frame). */
function burnHurt(this: ModelStage, v: StandingVillager, s: StandingBurnStatus, hurt: (by: number) => void) {
  burnStatus.set(v, s);
  const seen = burnHpSeen.get(v) ?? s.hp, lost = seen - s.hp;
  if (s.ai === "down") { burnHpSeen.set(v, s.hp); hurt(1e3); return; }
  if (lost >= 1) { burnHpSeen.set(v, seen - Math.floor(lost)); hurt(Math.floor(lost)); }
  else if (!burnHpSeen.has(v)) burnHpSeen.set(v, s.hp);
}

/** Guests that are villagers: their burn ticks, their blood falls, the burn hurts them. */
function stepGuestVillagers(this: ModelStage, dt: number) {
  const all = guestVillagers.get(this);
  if (!all?.size) return;
  for (const [id, v] of [...all]) {
    const g = this.guest(id);
    if (!g || g.status.dead || !this.guests.includes(g) || g.root !== v.root) { v.dispose(); all.delete(id); continue; }
    const waterTop = this.gen?.waterAt(g.base.x, g.base.z) ?? null;
    if (v.burn && waterTop !== null && waterTop > g.base.y + 0.1) v.extinguish("water");
    burnHurt.call(this, v, v.step(dt, this.gen ? (x, z) => this.groundAt(x, z) : undefined), (by) => { g.hurt(by); });
  }
}

/* ------------------------------------------------------------------------------------------------------------------
 * 🦵 WAVE23 (J: "powerful enough to take legs off zombies or villagers and force them to crawl or die from leg loss as
 * a villager"): a villager never crawls. Its legs gone (the Ray Gun splash's `fatal_leg_loss`, or a wound that blew both
 * off), it collapses and dies there and then: no standing, no walking on.
 * ------------------------------------------------------------------------------------------------------------------ */
const LEG = /(^|[^a-z])(leg|legs|thigh|shin|calf|foot|feet)([^a-z]|$)|leg_?[lr]$|^(left|right)_?leg/i;
/** Is a node, or anything over it, hidden? */
const hiddenUp = (o: THREE.Object3D | null) => { for (let x = o; x; x = x.parent) if (!x.visible) return true; return false; };
/** 🦵 WAVE23: the first model is a villager with every leg it had hidden (blown off by the wounds). */
function villagerLegsGone(this: ModelStage): boolean {
  const root = this.root;
  if (!root || this.status.dead || !isVillagerName(`${this.mainName()} ${root.name}`)) return false;
  const legs: THREE.Object3D[] = [];
  root.traverse((o) => { if (o !== root && LEG.test(o.name) && !(o.parent && LEG.test(o.parent.name))) legs.push(o); });
  return legs.length > 0 && legs.every(hiddenUp);
}
/**
 * 🦵 WAVE23: a wound's outcome on a villager ("main" or a guest's id): leg loss (`fatal_leg_loss`, crawling, legs
 * severed) kills it at once: it collapses (its death clip, its fall) where it stands. True when it died of it.
 */
export function villagerWound(this: ModelStage, id: string, state: string, legsSevered = false): boolean {
  if (villagerLegLoss(state, legsSevered) !== "die") return false;
  if (id === "main") {
    const root = this.root;
    if (!root || this.status.dead || !isVillagerName(`${this.mainName()} ${root.name}`)) return false;
    this.mainTask = null;
    if (this.life) { this.life.target = null; this.life.state = "rest"; this.life.speed = 0; }
    this.status.hp = 0; this.status.dead = true;
    this.mainWhy = "lost its legs: died";
    this.flashHurt(); if (this.world) this.world.hurtAt = performance.now();
    this.dieNow();
    this.dirty = true;
    return true;
  }
  const g = this.guest(id);
  if (!g || g.status.dead || !this.guests.includes(g) || !isVillagerName(`${g.name} ${g.url} ${g.root.name}`)) return false;
  g.hurt(1e6);
  this.dirty = true;
  return g.status.dead;
}
