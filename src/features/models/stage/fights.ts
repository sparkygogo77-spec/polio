/**
 * 🧩 STAGESPLIT: Fights: teams, rings and waves, damage labels, hurt, shake, matchups, the recorded replay of the last hit.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { targetDistance } from "@/features/creatures/herd";
import { hurtClip, hurtRed } from "@/features/hub/simRules";
import * as THREE from "three";
import { type Blow } from "@/features/creatures/guest";
import { forgetSize, savedSize, saveSize } from "@/features/creatures/sizes";
import { standing } from "@/features/sizechart/measure";
import { YOUR_HIT } from "@/features/creatures/guest";
import { tradingBlows, contactOf, fleshGap, makeFighter, massOf, ringsOf, shakeAt, waveOf, type FightEvent, type Fighter, type ShakeMode } from "@/features/creatures/fight";
import { type V3c } from "@/features/creatures/sensesContact";
import { hit, hitPart } from "@/features/creatures/status";
import "@/features/creatures/massTune";
import { type ReplayFrame } from "./common";
import { feelIfAny, footfallByWeight } from "@/features/playtest/feel";
import { ModelStage } from "../viewer";
import { chainOpening, pairsOpening } from "@/features/creatures/stitch";
import { anatomyPaint } from "@/features/sandbox/anatomyLayers";

/** Every shake wave's ring, on every stage: shared, so a wave that ends frees only its own material. */
const WAVE_GEO = new THREE.RingGeometry(0.92, 1, 64);
const HURT_RED = new THREE.Color("#ff1a1a");

/** Camera shake: off, low or full (kept for every sandbox). */
export function setShake(this: ModelStage, mode: ShakeMode) { this.shakeMode = mode; try { localStorage.setItem("polio.sandbox.shake.v1", mode); } catch { /* private window */ } this.onPicks?.({ shake: mode }); this.wakeFights(); }

/** Slow motion (a quarter speed) on or off. */
export function setSlow(this: ModelStage, on: boolean) { this.slowBy = on ? 0.25 : 1; this.wakeFights(); }

/** Rings round one creature ("main" or a guest id), or every one ("all"). */
export function setRings(this: ModelStage, id: string, on: boolean) {
  const ids = id === "all" ? ["main", ...this.guests.map((g) => g.id)] : [id];
  for (const x of ids) if (on) this.ringIds.add(x); else this.ringIds.delete(x);
  if (!on && id === "all") this.ringIds.clear();
  this.senseView?.keep(new Set(this.ringIds));
  this.wakeFights(); this.dirty = true;
}


/** What the first model is in a fight (it has no fight engine of its own: it stands ready, so it can still dodge). */
export function mainFighter(this: ModelStage): Fighter | null {
  const w = this.world;
  if (!w || this.mainIsItem?.()) return null;
  const r = this.mainR * this.sized;
  return { ...makeFighter({ id: "main", name: `${this.mainName()} ${this.src ?? ""}`, x: w.base.x, z: w.base.z, heading: this.life?.heading ?? 0, r, walk: 0, hp: this.status.hp, maxHp: this.status.maxHp, fear: 0.15, anger: 0.5 }, () => 0.5), phase: this.status.dead ? "dead" : this.mainTask?.winding ? "windup" : (this.mainTask?.swing ?? 0) > 0 ? "strike" : "circle" };
}

/** A blow on the first model: health, the knockback, and (not busy) it turns on the one that hit it. */
export function hurtMain(this: ModelStage, by: number, blow?: Blow): boolean {
  if (this.mainIsItem?.()) return false;
  if (blow?.hit) { this.mainKnock[0] += blow.hit.dir[0] * blow.hit.knock; this.mainKnock[1] += blow.hit.dir[1] * blow.hit.knock; }
  if (this.hurt(by, "own") && blow?.hit) { const part = blow.part ?? nearestPart(this.root, blow.hit.at); if (part) hitPart(this.status, part, by); }
  if (!this.status.dead && blow && !this.mainTask && this.life) { this.attack("main", blow.from); const task = this.mainTask as ModelStage["mainTask"]; if (task) task.own = true; this.mainWhy = `hit by ${blow.from}: fighting back`; }
  return this.status.dead;
}


/** One thing a fight sent out: a camera shake by its weight and distance, a wave on the ground, the log. */
export function fightEvent(this: ModelStage, e: FightEvent) {
  const y = this.groundAt(e.at[0], e.at[1]) ?? this.world?.base.y ?? 0;
  const p = new THREE.Vector3(e.at[0], y, e.at[1]), dist = p.distanceTo(this.camera.position);
  let amp = 0;
  if (e.kind === "hit") amp = shakeAt(e.mass, e.speed, dist, "hit", this.shakeMode);
  else if (e.kind === "step") {
    /* 🌪 PLAYFEEL2: while you Play in the sandbox a footfall is the game's (feel.json "footfall": by the creature's weight
       and how far it is from you, leaning away from its side), in place of the sandbox's own step shake. */
    const fk = this.flyer?.on && this.flyer.play ? feelIfAny(this) : null;
    if (fk && this.shakeMode !== "off") {
      const me = this.flyer!.pos, d3 = Math.hypot(p.x - me.x, p.z - me.z), yaw = this.flyer!.yaw;
      const right = (p.x - me.x) * Math.cos(yaw) - (p.z - me.z) * Math.sin(yaw);
      footfallByWeight(fk.feel, d3, this.radiusOf(e.from), right);
    } else amp = shakeAt(e.mass, e.speed, dist, "step", this.shakeMode);
  }
  else if (e.kind === "land") amp = shakeAt(e.mass, e.speed, dist, "hit", this.shakeMode);
  else if (e.kind === "death") amp = shakeAt(massOf(this.radiusOf(e.to)), 2, dist, "hit", this.shakeMode) * 0.8;
  this.shakeAmp = Math.min(1.5, Math.max(this.shakeAmp, amp));
  if (e.kind === "hit" || e.kind === "death" || (e.kind === "step" && e.mass > 0.6)) this.wave(p, e.kind === "step" ? e.mass : e.kind === "hit" ? e.mass : massOf(this.radiusOf(e.to)), e.kind === "step" ? 0.45 : 1);
  if (e.kind === "hit") {
    this.lastHitAt = this.fightClock; this.damageLabel(p, e.damage, !!e.crit);
    const a3: V3c = e.at3 ?? [e.at[0], y + this.radiusOf(e.to) * 0.5, e.at[1]];
    this.lastHit = { t: this.fightClock, from: e.from, to: e.to, at3: a3, dir: e.dir, knock: e.knock, gap: Math.round(e.gap * 1000) / 1000, slid: null };
  }
  /* 🎬 MOBMOVE2: the crash landing: a wave and a puff of dust (🐘 MOBMASS's thrown dirt blocks hook in here). */
  if (e.kind === "land") { this.wave(p, e.mass, 1); dustPuff(this, p, this.radiusOf(e.from)); }
  if (e.kind === "fall") this.damageLabel(p, e.damage, false);
  this.fightLog.push({ ...e, t: Math.round(this.fightClock * 100) / 100, shake: Math.round(amp * 1000) / 1000, dist: Math.round(dist * 10) / 10 });
  if (this.fightLog.length > 200) this.fightLog.splice(0, this.fightLog.length - 200);
}

/** 🎬 MOBMOVE2: dust thrown out round a crash: spreads, lifts and fades in 0.8 s. */
function dustPuff(stage: ModelStage, at: THREE.Vector3, r: number) {
  if (stage.disposed) return;
  const n = 60, from = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, d = r * (0.3 + 0.5 * Math.random()); from.set([Math.cos(a) * d, Math.random() * r * 0.3, Math.sin(a) * d], i * 3); }
  const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(from, 3));
  const mat = new THREE.PointsMaterial({ color: 0x9a8566, size: Math.max(0.15, r * 0.2), transparent: true, depthWrite: false });
  const dust = new THREE.Points(geo, mat);
  dust.name = "sim_crash_dust"; dust.position.copy(at); stage.scene.add(dust);
  const start = performance.now();
  const free = () => { stage.scene.remove(dust); geo.dispose(); mat.dispose(); };
  const frame = () => {
    if (stage.disposed) { free(); return; }
    const k = (performance.now() - start) / 800;
    if (k >= 1) { free(); stage.dirty = true; return; }
    dust.scale.set(1 + k, 1 + 2 * k, 1 + k); mat.opacity = 0.85 * (1 - k); stage.dirty = true;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** ⚔ FIGHTS 2: the damage of a hit, as a number and in hearts, rising over where it landed and fading (1.2 s). */
export function damageLabel(this: ModelStage, at: THREE.Vector3, dmg: number, crit: boolean) {
  const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
  const p = at.clone().project(this.camera);
  if (p.z > 1 || p.z < -1) return;
  const d = document.createElement("div");
  d.dataset.dmg = String(dmg);
  d.textContent = `${crit ? "✦ " : ""}−${dmg} (${Math.round((dmg / 2) * 10) / 10}♥)`;
  d.style.cssText = `position:absolute;pointer-events:none;transform:translate(-50%,-100%);left:${r.left - h.left + ((p.x + 1) / 2) * r.width}px;top:${r.top - h.top + ((1 - p.y) / 2) * r.height}px;padding:1px 6px;border-radius:6px;background:rgba(40,0,0,.7);color:${crit ? "#ffd479" : "#ff6b6b"};font:800 13px Inter,system-ui,sans-serif;white-space:nowrap;z-index:4;transition:transform 1.2s ease-out,opacity 1.2s ease-in`;
  this.host.appendChild(d);
  requestAnimationFrame(() => { d.style.transform = "translate(-50%,-180%)"; d.style.opacity = "0"; });
  window.setTimeout(() => d.remove(), 1300);
}


/** A shake wave: a ring on the ground that runs out to the mover's reach and fades. */
export function wave(this: ModelStage, at: THREE.Vector3, mass: number, strength: number) {
  const g = this.ringLayer();
  if (this.waves.length > 24) { const old = this.waves.shift()!; old.mesh.removeFromParent(); (old.mesh.material as THREE.Material).dispose(); }
  const mesh = new THREE.Mesh(WAVE_GEO, new THREE.MeshBasicMaterial({ color: strength >= 1 ? 0xff7a2a : 0xffc46b, transparent: true, opacity: 0.85 * strength, depthWrite: false, side: THREE.DoubleSide }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.copy(at).setY(at.y + 0.06); mesh.name = "sim_wave"; mesh.renderOrder = 5;
  g.add(mesh);
  this.waves.push({ mesh, age: 0, life: 0.5 + 0.25 * Math.cbrt(mass), reach: waveOf(mass) });
}

export function ringLayer(this: ModelStage): THREE.Group {
  if (!this.ringGroup) { this.ringGroup = new THREE.Group(); this.ringGroup.name = "sim_rings"; this.scene.add(this.ringGroup); }
  return this.ringGroup;
}

/** Each frame: the rings round the creatures that show them, the waves growing and fading, the shake dying away. */
export function drawFightRings(this: ModelStage, dt: number) {
  const g = this.ringLayer(), w = this.world;
  /* 👁 SENSES: 3D sight cones, hearing and sound spheres, the ground field and the reach (sensesView.ts). */
  this.drawSenses();
  for (const [id, loops] of this.ringMeshes) if (!this.ringIds.has(id)) { for (const l of loops) { l.removeFromParent(); l.geometry.dispose(); (l.material as THREE.Material).dispose(); } this.ringMeshes.delete(id); }
  /* 🐊 BITEFIGHT (J, 6 Dec: "Ring = sense radius"): with its senses, each mob shown has its rings on the ground, from
     its own sense numbers (👁 SIGHT's): how far it sees, how far it hears, how far it is heard, and its shake wave's
     reach, the orange one, brighter the harder its steps shake (its weight and speed). */
  for (const id of this.ringIds) {
    const gg = id === "main" ? null : this.guest(id);
    const at = id === "main" ? w?.base : gg?.base;
    if (!at || (id !== "main" && !gg)) continue;
    const radii = this.senseRadii(id);
    if (!radii) continue;
    let loops = this.ringMeshes.get(id);
    if (!loops) {
      const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.sin((i / 96) * Math.PI * 2), 0, Math.cos((i / 96) * Math.PI * 2))));
      loops = ModelStage.RING_LOOK.map(([k, color]) => { const l = new THREE.LineLoop(circle, new THREE.LineDashedMaterial({ color, transparent: true, opacity: k === "wave" ? 0.5 : 0.85, dashSize: 0.6, gapSize: 0.35, depthWrite: false })); l.name = `sim_ring_${k}`; l.renderOrder = 5; g.add(l); return l; });
      this.ringMeshes.set(id, loops);
    }
    ModelStage.RING_LOOK.forEach(([k], i) => { const l = loops![i]!; l.position.set(at.x, at.y + 0.08 + i * 0.02, at.z); l.scale.setScalar(Math.max(0.01, radii[k])); l.userData.radius = radii[k]; if (k === "wave") (l.material as THREE.LineDashedMaterial).opacity = 0.3 + 0.6 * Math.min(1, radii.shake / 1.5); });
  }
  for (const v of [...this.waves]) {
    v.age += dt;
    const k = Math.min(1, v.age / v.life);
    v.mesh.scale.setScalar(0.3 + v.reach * (1 - (1 - k) * (1 - k)));
    (v.mesh.material as THREE.MeshBasicMaterial).opacity *= Math.max(0, 1 - dt * 2.2);
    if (k >= 1) { v.mesh.removeFromParent(); (v.mesh.material as THREE.Material).dispose(); this.waves.splice(this.waves.indexOf(v), 1); }
  }
  this.shakeT += dt;
  this.shakeAmp *= Math.exp(-dt * 5);
  if (this.shakeAmp < 0.001) this.shakeAmp = 0;
  /* 🧹 SANDFIX: held (paused / replay hold: dt is 0) nothing here moved: marking the scene changed drew the world and
     its shadows again on every frame of a paused sandbox. */
  if (dt > 0) this.dirty = true;
}


/** Any creatures against any others (each goes for the nearest of the other side); with no sides, everyone. */
export function matchup(this: ModelStage, a: string[], b: string[]): boolean {
  this.teams.clear();
  for (const x of a) this.teams.set(x, "A");
  for (const x of b) if (!this.teams.has(x)) this.teams.set(x, "B");
  this.teamLeft = 0;
  this.stepTeams(1);
  this.wakeFights();
  return a.length > 0 && b.length > 0;
}

/** J's "Brawl": everyone present, each for itself. */
export function brawl(this: ModelStage): number {
  const ids = [...(this.world ? ["main"] : []), ...this.guests.map((g) => g.id)];
  this.teams = new Map(ids.map((x) => [x, x]));
  this.teamLeft = 0;
  this.stepTeams(1);
  this.wakeFights();
  return ids.length;
}

/** Twice a second: a fighter of a side with no fight goes for the nearest of another side, until one side is left. */
/**
 * 🦖 C129FIGHT: seen from far off (a giant's view), grass and flowers are smaller than a dot and trees not much more: they
 * are not drawn past these many blocks from the camera. The land a 1,200-block giant asks for is five times the triangles.
 */
const DRAWN_TO: Record<string, number> = { gen_plants: 260, gen_flowers: 260, gen_logs: 700, gen_leaves: 700 };
const thinned = new WeakMap<ModelStage, number>();
function thinFarLand(st: ModelStage) {
  const n = (thinned.get(st) ?? 0) + 1, land = st.gen?.group; thinned.set(st, n);
  if (!land || n % 12) return;
  const eye = st.camera.position;
  land.traverse((o) => { const to = DRAWN_TO[o.name], at = to ? (o as THREE.InstancedMesh).boundingSphere?.center : null; if (at) o.visible = at.distanceTo(eye) < to!; });
}

export function stepTeams(this: ModelStage, dt: number) {
  thinFarLand(this);
  if (!this.teams.size || (this.teamLeft -= dt) > 0) return;
  this.teamLeft = 0.5;
  const alive = [...this.teams.keys()].filter((id) => { const f = this.foe(id); return f && !f.dead() && !this.guest(id)?.item && !(id === "main" && this.mainIsItem()); });
  if (new Set(alive.map((id) => this.teams.get(id))).size < 2) { this.teams.clear(); return; }
  for (const id of alive) {
    const busy = id === "main" ? this.mainTask?.kind === "fight" : this.guest(id)?.task?.kind === "fight";
    if (busy) continue;
    const me = this.whereIs(id);
    if (!me) continue;
    let best: string | null = null, d = Infinity;
    for (const o of alive) {
      if (this.teams.get(o) === this.teams.get(id)) continue;
      const at = this.whereIs(o);
      const k = at ? targetDistance(me, at) : Infinity;
      if (k < d) { d = k; best = o; }
    }
    if (best && this.attack(id, best)) { const g = this.guest(id); if (g?.task) g.task.left = 300; if (id === "main" && this.mainTask) this.mainTask.left = 300; }
  }
}


/** The last few seconds, frame by frame (every creature's place and its clips' times), for the replay. */
export function record(this: ModelStage, dt: number) {
  this.fightClock += dt;
  if (!this.lastHitAt && !this.teams.size && !this.guests.some((g) => g.fighter)) { this.frames.length = 0; return; }
  const objs: { o: THREE.Object3D; mixer: THREE.AnimationMixer }[] = [...(this.root && this.mixer ? [{ o: this.root, mixer: this.mixer }] : []), ...this.guests.map((g) => ({ o: g.root, mixer: g.mixer }))];
  this.frames.push({ t: this.fightClock, poses: objs.map(({ o, mixer }) => ({ o, mixer, p: o.position.clone(), q: o.quaternion.clone(), acts: (mixer as unknown as { _actions: THREE.AnimationAction[] })._actions.filter((a) => a.isRunning() || a.getEffectiveWeight() > 0).map((a) => ({ a, time: a.time, w: a.getEffectiveWeight() })) })) });
  while (this.frames.length && this.frames[0]!.t < this.fightClock - 5) this.frames.shift();
}

/** Replays the last hit: 2.5 s before it to 1 s after, at a third of the speed, then back to now. */
export function replayLastHit(this: ModelStage, o: { freeze?: boolean } = {}): boolean {
  if (this.lastHitAt === null || this.frames.length < 4 || this.replaying) return false;
  const end = this.frames[this.frames.length - 1]!;
  const from = Math.max(this.frames[0]!.t, this.lastHitAt - 2.5), to = Math.min(end.t, this.lastHitAt + 1);
  /* 🥊 CONTACT: how far the struck body really slid (its place at the hit to a second after), for the arrow. */
  const H = this.lastHit, obj = H ? (H.to === "main" ? this.root : this.guest(H.to)?.root) : null;
  if (H && obj) {
    const at = (t: number) => (this.frames.find((f) => f.t >= t) ?? end).poses.find((x) => x.o === obj)?.p;
    const p0 = at(H.t), p1 = at(Math.min(end.t, H.t + 1));
    if (p0 && p1) H.slid = Math.round(Math.hypot(p1.x - p0.x, p1.z - p0.z) * 100) / 100;
  }
  this.replaying = { from, to, at: from, end, pause: 0, freeze: !!o.freeze, marked: false };
  this.wakeFights();
  return true;
}

export function pose(this: ModelStage, f: ReplayFrame) {
  for (const x of f.poses) {
    x.o.position.copy(x.p); x.o.quaternion.copy(x.q);
    /* Only what played then shows (any other clip of it is weighed out). */
    const on = new Set(x.acts.map((a) => a.a));
    for (const a of (x.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) if (!on.has(a)) a.setEffectiveWeight(0);
    for (const a of x.acts) { a.a.enabled = true; if (!a.a.isScheduled()) a.a.play(); a.a.time = a.time; a.a.setEffectiveWeight(a.w); }
    x.mixer.update(0);
  }
}

/** 🥊 CONTACT: the replay's marks at the hit: a spark where the part met the flesh and an arrow the way (and as far as) it knocked. */
export function markHit(this: ModelStage, on: boolean) {
  if (!on && this.hitView) { this.camera.position.copy(this.hitView.p); this.controls.target.copy(this.hitView.t); this.hitView = null; }
  if (this.hitMarks) { this.hitMarks.removeFromParent(); this.hitMarks.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }); this.hitMarks = null; }
  const H = this.lastHit;
  if (!on || !H) return;
  const g = new THREE.Group(); g.name = "sim_hit_marks";
  const size = Math.max(0.25, 0.18 * this.radiusOf(H.to));
  const hot = (c: number, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false });
  const core = new THREE.Mesh(new THREE.SphereGeometry(size * 0.45, 16, 12), hot(0xffffff)); core.name = "sim_spark";
  const glow = new THREE.Mesh(new THREE.SphereGeometry(size, 20, 14), hot(0xffb030, 0.45));
  g.add(core, glow);
  /* Rays out of the spark (a star). */
  for (let i = 0; i < 10; i++) {
    const ray = new THREE.Mesh(new THREE.ConeGeometry(size * 0.12, size * 2.2, 6), hot(0xffd24a, 0.9));
    const a = (i / 10) * Math.PI * 2, b = (i % 2 ? 0.5 : -0.4);
    ray.position.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(size * 1.4);
    ray.lookAt(new THREE.Vector3()); ray.rotateX(-Math.PI / 2);
    g.add(ray);
  }
  g.position.set(H.at3[0], H.at3[1], H.at3[2]);
  /* The knock: from the contact, the way the blow pushed, as long as the body really slid (at least its size). */
  const len = Math.max(size * 3, H.slid ?? H.knock * 4);
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(H.dir[0], 0, H.dir[1]).normalize(), new THREE.Vector3(), len, 0xff3b30, Math.min(len * 0.35, size * 2.5), size * 1.2);
  arrow.name = "sim_knock_arrow";
  arrow.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) { m.depthTest = false; m.transparent = true; } o.renderOrder = 10; });
  g.add(arrow);
  g.traverse((o) => { o.renderOrder = 10; });
  this.scene.add(g);
  this.hitMarks = g;
  /* The view turns to the hit (moved, not swung: it keeps its angle) and goes back when the replay ends. */
  if (!this.flyer?.on) {
    this.hitView = { p: this.camera.position.clone(), t: this.controls.target.clone() };
    const d = g.position.clone().sub(this.controls.target), want = Math.max(4, 10 * size);
    this.camera.position.add(d); this.controls.target.copy(g.position);
    const off = this.camera.position.clone().sub(g.position), k = off.length();
    if (k > want) this.camera.position.copy(g.position).add(off.multiplyScalar(want / k));
  }
}

export function stepReplay(this: ModelStage, dt: number) {
  const R = this.replaying!;
  /* 🥊 CONTACT: at the moment of the hit the replay holds (a second; or until asked, frozen) with its spark and arrow. */
  if (R.pause > 0) { R.pause -= dt; this.shakeAmp = 0; this.dirty = true; if (R.pause > 0) return; }
  R.at += dt / 3;
  if (!R.marked && this.lastHitAt !== null && R.at >= this.lastHitAt) {
    R.marked = true; R.at = this.lastHitAt; R.pause = R.freeze ? Infinity : 1.2;
    this.pose(this.frames.find((x) => x.t >= R.at) ?? R.end); this.markHit(true); this.dirty = true; return;
  }
  if (R.at >= R.to) { this.pose(R.end); this.replaying = null; this.markHit(false); this.dirty = true; return; }
  const f = this.frames.find((x) => x.t >= R.at) ?? R.end;
  this.pose(f);
  this.shakeAmp = 0;
  this.dirty = true;
}


/** 🥊 CONTACT: each fighter's flesh gap to its foe now (3D; negative overlaps), whether it holds on, its capsules and head pitch. */
export function contactNow(this: ModelStage) {
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return this.guests.filter((g) => g.fighter && g.foe).map((g) => {
    const f = this.shaped(g.id, g.fighter!), them = g.foe!.fighter?.(), s = this.shapeNow(g.id);
    return { id: g.id, foe: g.foe!.id, gap: them ? r3(fleshGap(f, them)) : null, part: them ? r3(contactOf(f, them).gap) : null, hold: r3(f.hold ?? 0), phase: f.phase, caps: f.caps?.length ?? 0, onGround: f.onGround && (them?.onGround ?? true), pitch: r3(s?.shape.pitch ?? 0), tipY: r3(f.tipY ?? 0) };
  });
}

/** The fights now (tests and the pane): each fighter, the shake, the rings drawn, the last events. */
export function fightState(this: ModelStage) {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  /* 🦖 C129FIGHT (J: "the tabs are saying their fighting but thats a bug"): fighting = a blow landed between the two just now. */
  const trades = (id: string, foe: string | null) => !!foe && tradingBlows(this.fightLog, id, foe, this.fightClock);
  const ring = (id: string) => { if (!this.ringIds.has(id)) return null; const s = this.shapeNow(id), c = this.creatureOf(id); if (!s || !c) return null; const k = ringsOf(c.r, c.speed); return { sees: s.senses.see, half: s.senses.half, hears: s.senses.hear, heard: k.heard, wave: k.wave, feel: s.senses.feel, reach: s.senses.reach }; };
  return {
    shake: this.shakeMode, shakeNow: r2(this.shakeAmp), slow: this.slowBy < 1, replaying: !!this.replaying, teams: Object.fromEntries(this.teams),
    fighters: [...(this.world ? [{ id: "main", hp: this.status.hp, maxHp: this.status.maxHp, dead: this.status.dead, mass: r2(massOf(this.mainR * this.sized)), phase: this.mainTask?.kind === "fight" ? (this.mainTask.winding ? "windup" : this.mainTask.swing ? "strike" : trades("main", this.mainTask.foe.id) ? "circle" : "approach") : "", foe: this.mainTask?.foe.id ?? null, fighting: !this.status.dead && trades("main", this.mainTask?.foe.id ?? null), long: r2(this.mainR * this.sized * 2), at: this.world.base.toArray().map(r2), r: r2(this.mainR * this.sized), rings: ring("main") }] : []),
      ...this.guests.map((g) => ({ id: g.id, hp: g.status.hp, maxHp: g.status.maxHp, dead: g.status.dead, mass: r2(g.mass), phase: g.fighter?.phase ?? "", foe: g.foe?.id ?? null, fighting: !g.status.dead && trades(g.id, g.foe?.id ?? null), long: r2(g.radius * 2), at: g.base.toArray().map(r2), r: r2(g.radius), rings: ring(g.id) }))],
    waves: this.waves.length, events: this.fightLog.slice(-60),
    lastHit: this.lastHit, marks: this.hitMarks ? { spark: this.hitMarks.position.toArray().map(r2), arrow: !!this.hitMarks.getObjectByName("sim_knock_arrow") } : null,
    contact: this.contactNow(),
  };
}


/** `how` "own": a mob's blow or fire, already in health points; a number with none is your weapon's (its damage / 40). */
export function hurt(this: ModelStage, given?: number, how?: "own"): boolean {
  const w = this.world;
  /* 🦖 C129FIGHT: every round counts, as on any other mob. */
  const by = given === undefined ? 4 : how || given >= 1e5 ? given : given * YOUR_HIT;
  if (!w || !this.root || this.status.dead || this.mainIsItem?.()) return false;
  w.hurtAt = performance.now();
  /* 🌊 SIMVIEW2 (the Creatures room's health): each hit takes some; at none it dies. */
  if (this.life && hit(this.status, by)) { this.flashHurt(); this.dieNow(); this.dirty = true; return true; }
  const clip = hurtClip(w.clips);
  /* 🌊 SIMVIEW: in its life the hurt plays on top of what it does, and it carries on. */
  if (clip && this.life) this.layerClip(clip.name);
  else if (clip && this.mixer) {
    const was = this.clips[0];
    if (was && was !== clip) w.back = was.name;
    this.mixer.stopAllAction();
    this.clips = [clip];
    const a = this.mixer.clipAction(clip).reset().setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.play();
    const done = (e: { action: THREE.AnimationAction }) => {
      if (e.action !== a) return;
      this.mixer?.removeEventListener("finished", done);
      const back = w.back; w.back = null;
      if (back && this.world === w) this.playOnly(back);
    };
    this.mixer.addEventListener("finished", done);
    this.paused = false;
  }
  this.flashHurt();
  this.dirty = true;
  return true;
}


/** 🐘 MOBMASS: the named mesh whose middle is nearest where the blow landed (x, z). */
function nearestPart(root: THREE.Object3D | null, at: readonly number[]): string | null {
  let best: string | null = null, gap = Infinity;
  const box = new THREE.Box3(), c = new THREE.Vector3();
  root?.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || !o.name) return;
    box.setFromObject(o).getCenter(c);
    const d = Math.hypot(c.x - at[0]!, c.z - at[1]!);
    if (d < gap) { gap = d; best = o.name; }
  });
  return best;
}

/** 🐘 MOBMASS (J: "the damage box highlighted red should be the whole animal"): one box round all of it while hurt. */
const hurtBoxes = new WeakMap<ModelStage, THREE.Box3Helper>();
function hurtBox(stage: ModelStage, root: THREE.Object3D, red: number) {
  let helper = hurtBoxes.get(stage);
  if (red === 0) {
    if (helper) { stage.scene.remove(helper); helper.dispose(); hurtBoxes.delete(stage); }
    return;
  }
  if (!helper) {
    helper = new THREE.Box3Helper(new THREE.Box3(), 0xff1a1a);
    helper.name = "sim_hurt_box";
    hurtBoxes.set(stage, helper);
  }
  if (helper.parent !== stage.scene) stage.scene.add(helper);
  helper.box.setFromObject(root);
}

/** The red of a hurt, on every material of the model (put back as it was once the half second is over). */
export function flashHurt(this: ModelStage) {
  const w = this.world;
  if (!w || !this.root || w.hurtAt < 0) return;
  const red = hurtRed((performance.now() - w.hurtAt) / 1000);
  this.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mat of ([] as THREE.Material[]).concat(anatomyPaint(m)) as THREE.MeshStandardMaterial[]) {
      if (!mat?.emissive) continue;
      if (!w.reds.has(mat)) w.reds.set(mat, { c: mat.emissive.clone(), i: mat.emissiveIntensity });
      const was = w.reds.get(mat)!;
      mat.emissive.copy(was.c).lerp(HURT_RED, red * 0.75);
      mat.emissiveIntensity = was.i + (1 - was.i) * red;
    }
  });
  hurtBox(this, this.root, red);
  if (red === 0) { w.hurtAt = -1; w.reds.clear(); }
  this.dirty = true;
}

export function bodyGaps(this: ModelStage): { main: { gap: number; at: string; pairs: number } | null; guests: Record<string, { gap: number; at: string; pairs: number }> } {
  const r = (o: { gap: number; at: string; pairs: number }) => ({ ...o, gap: Math.round(o.gap * 1000) / 1000 });
  const s = this.mainStitch, main = s ? (() => { const c = chainOpening(s.chain), p = pairsOpening(s.pairs); return { ...(p.gap > c.gap ? p : c), pairs: s.pairs.length }; })() : null;
  return { main: main ? r(main) : null, guests: Object.fromEntries(this.guests.map((g) => [g.id, r(g.bodyGap())])) };
}

/**
 * 🦖 C129FIGHT (J: "make large creatures like 1200 blocks lets test"): one model of the sandbox made `long` blocks long
 * (null: its chart or real size again), kept for its file; the camera steps back until all of it is in view.
 */
export function sizeMember(st: ModelStage, id: string, long: number | null): number {
  const g = id === "main" ? null : st.guest(id), url = g?.url ?? st.src ?? "";
  if (id !== "main" && !g) return 0;
  const now = g ? g.size : st.sizeNow(), wide = 2 * (g ? g.radius : st.mainR * st.sized);
  const own = () => (g ? standing(g.root, g.clips) : st.root ? standing(st.root, st.allClips) : null)?.dims ?? null;
  if (long === null) forgetSize(url);
  const k = long === null ? savedSize(url, own) ?? 1 : now * (Math.max(0.2, Math.min(3000, long)) / Math.max(1e-3, wide));
  if (long !== null) saveSize(url, k);
  if (g) { g.setSize(k); g.place(g.base.x, g.base.z, (x, z) => st.groundAt(x, z)); } else st.setSize(k);
  const size = (wide * k) / now, at = st.whereIs(id);
  if (at && !st.flyer?.on) {
    const t = st.controls.target, dir = st.camera.position.clone().sub(t).normalize();
    if (dir.y < 0.25) dir.setY(0.25).normalize();
    st.controls.maxDistance = Math.max(st.controls.maxDistance, size * 4);
    t.set(at[0], at[1] + size * 0.15, at[2]);
    st.camera.position.copy(t).addScaledVector(dir, Math.max(8, size * 1.3));
  }
  st.sun.stale = true; st.wakeFights(); st.dirty = true;
  return size;
}
