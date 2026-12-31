/**
 * 🧟 ZOMBIESAND (J, 11 Dec 2026: "I want my bo3 zombies mechanics in the game, i want zombies to move with varying
 * speed"): the sandbox's Zombies mode, the same round mode as the game's (🧟 ZOMBIEMOD), from the same rules and
 * numbers (`src/features/zombies/rules.ts`, `zombies.json`).
 *
 * Turned on, it starts round 1 round the player (the 1.8-block person, or you when you Play or fly): six spawn spots at
 * the sandbox's edge, 20 blocks out; the round director sends zombies in at its spawn gap, at most 24 up at once; each
 * comes in from its feet up (the sandbox's teleport-in) and rises for a second, then walks at its own rolled speed (walk,
 * run, sprint; crawl once its legs are shot off) along a flow field over the block grid toward the player, swiping
 * within reach. A click on a zombie fires the 1911 (the card's damage at that distance, head ×2, a damage number over
 * it, points); R or the HUD's button reloads. The last kill ends the round; after the pause the next one starts.
 *
 * Zombies are blocky cube figures (`zombies/figure.ts`) until the zombie model round lands. Far ones (out of the camera's
 * view) are not drawn; the sandbox keeps running with them.
 */
import * as THREE from "three";
import { postFeel } from "@/features/playtest/feel/bus";
import * as R from "@/features/zombies/rules";
import { ZOMBIES } from "@/features/zombies/numbers";
import { buildFlow, flowDir, flowStale, flowSteps, groundKey, type Flow } from "@/features/zombies/flow";
import { clearLine, EditedGround } from "@/features/zombies/standing";
import { floorNear, floorOnWay } from "@/features/play/nightMobs";
import { Wounds } from "@/features/play/wounds";
import { matterOf } from "@/features/play/woundRules";
import { poseFigure, zombieFigure, ZOMBIE_TALL, type Figure } from "@/features/zombies/figure";
import { beamIn, beaming } from "@/features/hub/sandui/beam";
import { simulateShot, MOMENTUM_SIM_SPEC, type Caliber, type HitZone, type MomentumHit, type Mob } from "@/features/play/momentumKnockback";
import { cappedCrawlSpeed, getPhysicsSettings, tuneHit, type PhysicsSettings } from "@/features/play/physicsSettings";
import type { ModelStage } from "../viewer";
import { crawlStroke, zombieLegLoss } from "@/features/creatures/brain";

const SPAWN_OUT = 20;
const FLOW_RADIUS = 32;
const HALF = 0.3;
/** Roofed blocks you can walk to that make a place beside you a cave: more than a house or an overhang has. */
const CAVE_CELLS = 256;
const EYE = 1.62;

/** What J sets with the HUD's sliders (sandbox only; the game reads zombies.json). */
export type ZombieTune = { startRound: number; players: number; gameSpeed: number };
export const TUNE_DEFAULT: ZombieTune = { startRound: 1, players: 1, gameSpeed: 1 };

type Z = {
  gaitSeed: number; flankBias: number; slotAngle: number; stun: number;
  skin: THREE.MeshStandardMaterial[];
  id: number; fig: Figure; roll: R.ZombieRoll; tier: R.Tier; speed: number; body: R.Body; p: THREE.Vector3; yaw: number;
  alive: boolean; rise: number; swipeCd: number; swipeT: number; dieT: number; moved: number; hitFlash: number; beamed: boolean;
  /** 🌍 SANDWORLD (J, note 63: "react extremely dynamically to every angle of a shot"): the shove a hit gives (blocks/s,
   *  dies away), and the jolt of the body (0..1) about the axis across the shot, bigger the heavier the round. */
  knock: THREE.Vector3; jolt: number; joltAxis: THREE.Vector3;
  /** 💥 MOMENTUM (J, note 398): its own walking velocity (blocks/s, smoothed), and which way the last hit tips it:
   *  +1 back along the shot, -1 forward toward the shooter (it was charging in harder than the round pushed). */
  vel: THREE.Vector3; tip: number;
  /** 🎛 Its speed before it lost its legs (the crawl slider works from it), and whether it is still falling off a ledge. */
  upright?: number; air?: boolean;
};
// Figure textures and materials are shared. Give each zombie its own emissive colour.
function ownSkin(fig: Figure) {
  const copies = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  function copy(m: THREE.Material) {
    if (!(m instanceof THREE.MeshStandardMaterial)) return m;
    if (!copies.has(m)) copies.set(m, m.clone());
    return copies.get(m)!;
  }
  fig.root.traverse((mesh) => {
    if (mesh instanceof THREE.Mesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(copy) : copy(mesh.material);
  });
  return [...copies.values()];
}
function removeFigure(z: Z) {
  z.fig.root.removeFromParent();
  for (const m of z.skin) m.dispose();
}

function turnToward(z: Z, x: number, y: number, dt: number) {
  const target = Math.atan2(-x, y) * 180 / Math.PI;
  const delta = ((target - z.yaw) % 360 + 540) % 360 - 180;
  z.yaw += Math.max(-300 * dt, Math.min(300 * dt, delta * (1 - Math.exp(-10 * dt))));
}
const seedOf = (id: number, salt: number) => {
  const v = Math.sin(id * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 🎛 A legless zombie's pace from its walking speed, by J's "Zombie crawl speed" slider (0.35 by default). */
const crawlSpeed = (walking: number) => cappedCrawlSpeed(walking, getPhysicsSettings());
/** A hit from the gun in your hand (`play/gun.ts`): where it went in, its damage at that range, the zone its wound took. */
export type HandHit = { point: THREE.Vector3; damage: number; zone?: string; burst?: boolean; caliber?: Caliber };

type HandTarget = { id: string; root: THREE.Object3D; name: string; alive: () => boolean; hurt: (dir: [number, number], by?: number, hit?: HandHit) => void };

/** 💥 MOMENTUM: the sim's kick (m/s) is real-sized; this makes it read on screen without changing which way it falls. */
export const MOMENTUM_ARCADE = 4;
/** How fast a shoved body drops off a ledge at 1x gravity (blocks a second): the 0.5 a frame it always was at 60 fps. */
const FALL = 30;
/** The round a hit stands for when the gun doesn't say: by its damage (one shotgun pellet reads as buckshot). */
export function caliberOf(dmg: number, hint?: string, burst = false): Caliber {
  if (hint && hint in MOMENTUM_SIM_SPEC.rounds) return hint as Caliber;
  if (burst) return "raygun";
  return dmg >= 150 ? ".338_awm" : dmg >= 75 ? "5.56" : "9mm";
}
/** The sim's zone for a zombie part, the body split at the waist by how high on it the round went in (0 feet, 1 top). */
export function zoneOfPart(part: R.Part, share: number): HitZone {
  return part === "head" ? "head" : part === "leg_l" || part === "leg_r" ? "legs" : share < 0.55 ? "stomach" : "chest";
}
export type MomentumShot = { zone: HitZone; vx: number; vz: number; mob?: Mob };
/**
 * 💥 MOMENTUM: one round through zombies in ray order (nearest first), each with its own live velocity. `dir` points
 * away from the shooter. Returns each body's hit: the energy it took, the velocity it leaves with, and `tip` (+1 back,
 * -1 forward toward the shooter). Pure: Node runs it in tests/momentum-live.mjs. 🎛 `s`: J's "Knockback" slider scales the
 * push (and so which way it falls), never the energy or what the round goes through; at 1 the sim's answer is untouched.
 */
export function momentumShot(caliber: Caliber, line: readonly MomentumShot[], dir: { x: number; z: number }, s: Readonly<PhysicsSettings> = getPhysicsSettings()) {
  if (!line.length || !Math.hypot(dir.x, dir.z)) return [];
  const targets = line.map((t) => ({ mob: t.mob ?? "zombie" as const, zone: t.zone, vx: t.vx, vz: t.vz }));
  const hits: MomentumHit[] = simulateShot(caliber, targets, dir).map((h, i) => s.knockbackScale === 1 ? h : tuneHit(h, targets[i]!, s, dir));
  return hits.map((h) => ({ ...h, tip: tipOf(h) }));
}
/** Legs buckle forward; otherwise the sign of the sim's pitch (a dead-still, dead-even hit goes back with the round). */
export function tipOf(h: MomentumHit): number { return h.zone === "legs" || h.fall === "forward" ? -1 : 1; }
type Label = { sprite: THREE.Sprite; t: number; from: THREE.Vector3 };
/** One moment for the HUD's big words (round start, round over, down, a power-up), with its own enter and leave. */
export type Moment = { key: number; text: string; sub: string; at: number };

export type ZombieState = {
  on: boolean; round: number; total: number; spawned: number; alive: number; points: number; teamPoints: number; hp: number; down: boolean;
  mag: number; reserve: number; reloading: boolean; phase: "spawning" | "pause"; pauseLeft: number; drops: number; tune: ZombieTune;
  zombies: { id: number; tier: string; speed: number; hp: number; x: number; y: number; z: number; rising: boolean; beaming: boolean; beamed: boolean; crawl: boolean }[];
  moment: Moment | null;
  /** 💥 `fall`/`pose` are the momentum sim's answer for that hit (forward/backward, forward_stumble…); `through` = the round went on. */
  lastShot: { damage: number; part: string; points: number; killed: boolean; fall?: string; pose?: string; through?: boolean } | null;
  /** The damage numbers floating over hits now, and every one made since the mode went on. */
  damageNumbers: string[]; damageMade: string[];
};

export class ZombieMode {
  readonly N = ZOMBIES;
  on = true;
  tune: ZombieTune;
  d: R.Director;
  player: R.PlayerState;
  points: number;
  gun: { mag: number; reserve: number; reload: number; refire: number; locked: boolean };
  zs: Z[] = [];
  spawners: THREE.Vector3[] = [];
  flow: Flow | null = null;
  flowKey = 0;
  flowCheck = 0;
  private editSeen = -1;
  labels: Label[] = [];
  group = new THREE.Group();
  moment: Moment | null = null;
  lastShot: ZombieState["lastShot"] = null;
  private nextId = 1;
  private made: string[] = [];
  private clock = 0;
  private onDown = (e: PointerEvent) => this.click(e);
  private onKey = (e: KeyboardEvent) => { if ((e.key === "r" || e.key === "R") && !e.shiftKey && !(e.target as Element | null)?.closest?.("input, textarea, [contenteditable=true]")) this.reload(); };

  private wounds = new Wounds();
  /** `handTargets()`'s list, kept until a zombie comes up, dies or is cleared away (null: make it again). */
  private targets: HandTarget[] | null = null;
  private handWay = new THREE.Vector3();
  constructor(readonly stage: ModelStage, tune: Partial<ZombieTune> = {}) {
    this.tune = { ...TUNE_DEFAULT, ...tune };
    this.group.name = "__zombies";
    stage.scene.add(this.group);
    stage.scene.add(this.wounds.group);
    this.d = R.newDirector(this.N, this.tune.players, (Date.now() & 0xffff) || 1, this.tune.startRound).d;
    this.player = R.freshPlayer(this.N);
    this.points = this.N.points.start;
    const G = this.N.start_gun;
    this.gun = { mag: G.magazine, reserve: G.reserve, reload: 0, refire: 0, locked: false };
    this.placeSpawners();
    this.say(`Round ${this.d.round}`, `${this.d.total} zombies`);
    stage.renderer.domElement.addEventListener("pointerdown", this.onDown, { capture: true });
    window.addEventListener("keydown", this.onKey);
  }

  /** Where the player stands: you when you Play or fly, else the sandbox's 1.8-block person, else what the view looks at. */
  playerAt(): THREE.Vector3 {
    const s = this.stage, f = s.flyer;
    /* your own feet: crouched the eye is lower, and in third person the camera is behind you */
    if (f?.on && f.player) return new THREE.Vector3(f.player.x, f.feet, f.player.z);
    if (f?.on) return new THREE.Vector3(s.camera.position.x, s.camera.position.y - EYE, s.camera.position.z);
    if (s.world?.person) return s.world.person.position.clone();
    return s.controls.target.clone();
  }
  /** In a cave or a building: each one stands on the floor at its own height, not on the highest block over it. */
  private roofed = false;
  private floors = new Map<number, number | null>();
  private madeIn: unknown = null;
  /** The ground at a spot, for whoever stands at height `near` (you, when nobody is named). */
  private ground(x: number, z: number, near = this.level): number | null { return this.roofed || this.edited.has(x, z) ? this.floorAt(x, z, near) : this.stage.groundAt(x, z); }
  /** The blocks J placed and dug: a wall he builds is a wall to them, a doorway he digs is a way in. */
  private edited = new EditedGround();
  /** Your own height, for the path finding (one field for all). */
  private level = 0;
  /** A block column's floor by height, kept until the next look at the ground (a second at most). */
  private floorAt(x: number, z: number, near: number): number | null {
    const i = Math.floor(x), k = Math.floor(z), h = Math.floor(near + 1e-3), key = ((i + 1e4) * 2e4 + k + 1e4) * 1024 + h + 512;
    let y = this.floors.get(key);
    if (y === undefined) {
      if (this.edited.has(x, z)) y = this.edited.floor(x, z, h, this.stage.gen?.groundAt?.(i + 0.5, k + 0.5) ?? this.stage.groundAt(i + 0.5, k + 0.5));
      else y = floorOnWay(this.stage.oneWorld(), i + 0.5, k + 0.5, h);
      this.floors.set(key, y);
    }
    return y;
  }
  /** Rock or a ceiling over you, or over most of what is round you (a cave with a hole in its roof). A tree is neither. */
  /** Out on a ledge or a step from the mouth of a cave you were in counts as in it: they follow you out.
   *  So does starting there (`first`), when a cave's worth of floor under that roof can be walked to from where you stand. */
  private underRoof(me: THREE.Vector3, was: boolean, first: boolean): boolean {
    const w = this.stage.oneWorld?.();
    if (!w?.solid) return false;
    const over = (x: number, z: number) => {
      const i = Math.floor(x) + 0.5, k = Math.floor(z) + 0.5, top = w.heightAt(i, k);
      if (!(top > me.y + 3) || floorNear(w, i, k, me.y) > me.y + 3) return 0;
      return /leaves|_log|_wood|stem|mushroom_block/.test(w.blockAt?.(i, top - 0.5, k) ?? "") ? 0 : 1;
    };
    if (over(me.x, me.z)) return true;
    const beside = () => { for (let a = 0; a < 8; a++) for (const r of [2, 4, 6]) { const t = a / 8 * Math.PI * 2; if (over(me.x + Math.cos(t) * r, me.z + Math.sin(t) * r)) return true; } return false; };
    if ((was || first) && beside() && (was || this.caveFrom(me, over))) return true;
    let under = 0;
    for (let a = 0; a < 16; a++) { const t = a / 16 * Math.PI * 2; under += over(me.x + Math.cos(t) * 13, me.z + Math.sin(t) * 13); }
    return under >= 8;
  }
  /** Whether a cave's worth of roofed floor can be walked to from here. */
  private caveFrom(me: THREE.Vector3, over: (x: number, z: number) => number): boolean {
    const was = this.roofed;
    this.roofed = true; // the floors under the roof, not the hill over them
    const way = this.makeFlow(me);
    this.roofed = was;
    let cells = 0;
    for (let c = 0; c < way.dist.length; c++) {
      if (way.dist[c]! < 0) continue;
      cells += over(way.x0 + c % way.size + 0.5, way.z0 + Math.floor(c / way.size) + 0.5);
      if (cells >= CAVE_CELLS) return true;
    }
    return false;
  }
  private lookRound(me: THREE.Vector3, first = false) {
    this.floors.clear();
    this.level = me.y;
    this.edited.look(this.stage.oneWorld?.(), this.stage.playKit?.()?.edits);
    this.roofed = this.underRoof(me, this.roofed, first);
  }
  /** Nothing solid between its chest and yours: no swipe through a wall. */
  private sees(z: Z, me: THREE.Vector3) {
    const solid = this.edited.solid, f = this.stage.flyer, lift = f?.on ? f.player?.eyeLift ?? EYE : EYE;
    return !solid || clearLine(solid, { x: z.p.x, y: z.p.y + 1.2, z: z.p.z }, { x: me.x, y: me.y + lift - 0.4, z: me.z });
  }
  /** Two blocks meeting at a corner leave no gap to slip through (only where J has changed the ground). */
  private cutsCorner(z: Z, nx: number, nz: number) {
    if (!this.edited.any || Math.floor(nx) === Math.floor(z.p.x) || Math.floor(nz) === Math.floor(z.p.z)) return false;
    const shut = (x: number, k: number) => { const y = this.ground(x, k, z.p.y); return y === null || y - z.p.y > 1.05; };
    return shut(nx, z.p.z) && shut(z.p.x, nz);
  }
  private wet(x: number, z: number, near?: number): boolean { const g = this.stage.gen; if (!g || !("waterAt" in g)) return false; const w = (g as { waterAt: (x: number, z: number) => number | null }).waterAt(x, z); const h = this.ground(x, z, near); return w !== null && h !== null && w > h + 0.3; }

  /** Six spawn spots on a ring at the sandbox's edge round the player, each on dry ground. */
  placeSpawners() {
    const p = this.playerAt();
    this.spawners = [];
    if (this.madeIn !== this.stage.gen) this.roofed = false;
    this.madeIn = this.stage.gen;
    this.lookRound(p, true);
    if (this.roofed) { this.placeInside(p); return; }
    for (let i = 0; i < 6; i++) {
      for (let r = SPAWN_OUT; r >= 8; r -= 2) {
        const a = (i / 6) * Math.PI * 2 + 0.3, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, y = this.ground(x, z);
        if (y !== null && !this.wet(x, z)) { this.spawners.push(new THREE.Vector3(x, y, z)); break; }
      }
    }
    if (!this.spawners.length) this.spawners.push(new THREE.Vector3(p.x + SPAWN_OUT, p.y, p.z));
  }

  /** Under a roof: on your level, where a zombie fits and can walk to you from; nearer in when the ring is mostly rock. */
  private placeInside(p: THREE.Vector3) {
    const way = this.makeFlow(p);
    const fits = (x: number, z: number) => {
      const y = this.ground(x, z, p.y);
      if (y === null || Math.abs(y - p.y) > 4 || this.wet(x, z, p.y) || flowSteps(way, x, z) < 0) return null;
      return new THREE.Vector3(Math.floor(x) + 0.5, y, Math.floor(z) + 0.5);
    };
    const round = (from: number, to: number) => {
      for (let i = 0; i < 6; i++) for (let r = from; r >= to; r--) {
        const a = (i / 6) * Math.PI * 2 + 0.3, at = fits(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
        if (at && !this.spawners.some((s) => s.distanceTo(at) < 1)) { this.spawners.push(at); break; }
      }
    };
    round(SPAWN_OUT, 8);
    if (this.spawners.length < 2) round(7, 2);
    if (!this.spawners.length) this.spawners.push(p.clone());
  }
  private makeFlow(me: THREE.Vector3) { return buildFlow(me.x, me.z, FLOW_RADIUS, (x, z) => this.ground(x, z), { water: (x, z) => this.wet(x, z) }); }

  private say(text: string, sub = "") { this.moment = { key: (this.moment?.key ?? 0) + 1, text, sub, at: performance.now() }; }

  /** A tick of the mode: `real` seconds of the sandbox's clock (times the game-speed slider). */
  step(real: number) {
    this.wounds.step(Math.min(0.1, real), (x, z) => this.ground(x, z) ?? 0);
    if (!this.on) return;
    let left = Math.min(0.25, real) * this.tune.gameSpeed;
    /* In steps of at most a game tick, so a slow frame or a fast game speed plays the same game. */
    while (left > 1e-6) { const dt = Math.min(0.05, left); this.tick(dt); left -= dt; }
    this.drawFrame(real);
  }

  private tick(dt: number) {
    const N = this.N;
    this.clock += dt;
    if (!this.player.down) {
      for (const e of R.stepDirector(this.d, dt, N)) {
        if (e.kind === "spawn") this.spawn(e.zombie, e.hp);
        if (e.kind === "round_start") this.say(`Round ${e.round}`, `${e.total} zombies`);
      }
    }
    R.stepPlayer(this.player, dt, N);
    if (this.gun.refire > 0) this.gun.refire -= dt;
    if (this.gun.reload > 0) {
      this.gun.reload -= dt;
      if (this.gun.reload <= 0) { [this.gun.mag, this.gun.reserve] = R.reloadInto(this.gun.mag, this.gun.reserve, N.start_gun.magazine); this.gun.locked = false; this.gun.reload = 0; }
    }
    const me = this.playerAt();
    /* another place under him: the old spots are inside its rock, or over it */
    if (this.stage.gen !== this.madeIn) { this.placeSpawners(); this.flow = null; }
    /* The flow field: again when the player crosses a cell, terrain is edited (dug crater / placed wall), or the ground under it changes. */
    const editVer = this.stage.playKit?.()?.edits.editVersion ?? this.stage.flyer?.edits?.editVersion ?? 0;
    const edited = editVer !== this.editSeen;
    this.flowCheck -= dt;
    if (edited || this.flowCheck <= 0 || !this.flow || flowStale(this.flow, me.x, me.z)) this.lookRound(me);
    if (!this.flow || edited || flowStale(this.flow, me.x, me.z) || (this.flowCheck <= 0 && groundKey(this.flow, (x, z) => this.ground(x, z)) !== this.flowKey)) {
      this.flow = this.makeFlow(me);
      this.flowKey = groundKey(this.flow, (x, z) => this.ground(x, z));
      this.editSeen = editVer;
      this.flowCheck = 1;
    } else if (this.flowCheck <= 0) this.flowCheck = 1;
    const live = this.zs.filter((z) => z.alive);
    /* 🎛 the crawl slider moves the ones already crawling too */
    for (const z of live) if (z.upright !== undefined) z.speed = crawlSpeed(z.upright);
    /* 🎛 GRAVITY: how fast a shoved body drops off a ledge, and how hard the ground grips it as it slides. At any
       setting a body off a ledge falls all the way before it walks again. */
    const g = getPhysicsSettings().gravityScale;
    /* 🌍 SANDWORLD: a hit's shove carries the body back over the ground (never up a wall or into water), dying away;
       a crater dug under a standing zombie drops it into air so it falls to the new floor instead of hovering. */
    for (const z of this.zs) {
      if (edited && z.rise <= 0) {
        const surface = this.ground(z.p.x, z.p.z, z.p.y);
        if (surface !== null && surface > z.p.y) { z.p.y = surface; z.air = false; }
      }
      const still = z.knock.lengthSq() < 1e-4;
      if (still && !z.air) {
        if (z.rise <= 0) {
          const here = this.ground(z.p.x, z.p.z, z.p.y);
          if (here !== null && z.p.y > here + 0.05) z.air = true;
        }
        if (!z.air) continue;
      }
      const nx = z.p.x + z.knock.x * dt, nz = z.p.z + z.knock.z * dt, gy = this.ground(nx, nz, z.p.y);
      if (gy !== null && gy - z.p.y <= 0.6 && !this.wet(nx, nz, z.p.y)) {
        z.p.set(nx, Math.max(gy, z.p.y - FALL * g * dt), nz);
        z.air = z.p.y > gy;
      } else {
        /* stopped by a wall or water: standing on its own ground it is down, over a drop it goes on falling */
        const here = this.ground(z.p.x, z.p.z, z.p.y);
        z.knock.set(0, 0, 0);
        if (here !== null && z.p.y > here) z.p.y = Math.max(here, z.p.y - FALL * g * dt);
        z.air = here !== null && z.p.y > here;
      }
      z.knock.multiplyScalar(Math.exp(-7 * g * dt));
    }
    for (const z of live) {
      z.moved = 0;
      const ox = z.p.x, oz = z.p.z;
      this.walk(z, dt, me, live);
      /* 💥 MOMENTUM: its velocity is what its own legs did this tick (not a hit's shove), eased so one blocked step
         doesn't zero a charge */
      const ease = 1 - Math.exp(-12 * dt);
      const wx = z.moved > 0 ? (z.p.x - ox) / dt : 0, wz = z.moved > 0 ? (z.p.z - oz) / dt : 0;
      z.vel.x += (wx - z.vel.x) * ease; z.vel.z += (wz - z.vel.z) * ease;
    }
    for (const z of this.zs) if (!z.alive && z.dieT < 1) z.dieT = Math.min(1, z.dieT + dt * 1.6 * Math.sqrt(g));
    /* The fallen fade out after their fall. */
    this.zs = this.zs.filter((z) => { if (!z.alive && z.dieT >= 1) { removeFigure(z); return false; } return true; });
  }

  /** One zombie's tick of walking, or swiping once in reach. */
  private walk(z: Z, dt: number, me: THREE.Vector3, live: Z[]) {
    const N = this.N;
    /* a heavy hit staggers: no step while the jolt is big */
    if (z.stun > 0) { z.stun = Math.max(0, z.stun - dt); return; }
    if (z.jolt > 0.45 || z.air) return;
    if (z.rise > 0) { z.rise = Math.max(0, z.rise - dt); if (z.rise <= 0) this.targets = null; return; }
    if (z.swipeT > 0) z.swipeT = Math.max(0, z.swipeT - dt * 2.5);
    const dx = me.x - z.p.x, dz = me.z - z.p.z, gap = Math.hypot(dx, dz);
    const reach = N.zombie.reach;
    /* in reach but behind a wall it keeps walking, round to the way in */
    const near = gap <= reach - 0.05 + 1e-6, walled = gap <= 2.5 && !this.sees(z, me);
    if (!near || walled) {
      const field = this.flow && flowDir(this.flow, z.p.x, z.p.z);
      const [fx, fz] = field ?? [dx / (gap || 1), dz / (gap || 1)];
      const flank = gap > 2.2 ? z.flankBias * 0.48 * Math.min(1, gap - 2.2) : 0;
      let x = fx - fz * flank, y = fz + fx * flank;
      if (gap <= 2.5 && !walled) {
        // Aim inside swipe range so even a slot on the far side keeps closing.
        const blend = Math.min(1, (2.5 - gap) * 3);
        x += ((dx + Math.cos(z.slotAngle) * reach * 0.8) / gap - x) * blend;
        y += ((dz + Math.sin(z.slotAngle) * reach * 0.8) / gap - y) * blend;
      }
      for (const o of live) {
        if (o === z) continue;
        const sx = z.p.x - o.p.x, sz = z.p.z - o.p.z, r = Math.hypot(sx, sz);
        if (r < 1.8 && r > 1e-6) {
          const push = (1 - r / 1.8) ** 2 * 1.4 / r;
          x += sx * push; y += sz * push;
        }
      }
      const length = Math.hypot(x, y) || 1;
      /* 🧟 WAVE23: a crawler drags itself on in pulls (each arm's stroke surges it on, the reach between slows it) */
      const limp = !z.body.crawling && (z.body.legL <= 0 || z.body.legR <= 0);
      const surge = z.body.crawling ? crawlStroke(z.fig.phase).surge : 1 + (limp ? 0.2 : 0.08) * Math.sin(z.fig.phase + z.gaitSeed);
      const want = Math.min(z.speed * (limp ? 0.72 : 1) * surge * dt, walled ? Infinity : gap - (reach - 0.05));
      let nx = z.p.x + x / length * want, nz = z.p.z + y / length * want;
      /* Keep 0.6 apart: no zombie walks into another. */
      for (const o of live) {
        if (o === z) continue;
        const ox = nx - o.p.x, oz = nz - o.p.z, od = Math.hypot(ox, oz);
        if (od < 2 * HALF && od > 1e-6) { nx = o.p.x + (ox / od) * 2 * HALF; nz = o.p.z + (oz / od) * 2 * HALF; }
      }
      let gy = this.ground(nx, nz, z.p.y);
      // A flank can clip a wall even when the field's step is clear.
      if (field && (gy === null || gy - z.p.y > 1.05 || z.p.y - gy > 3.05 || this.wet(nx, nz, z.p.y))) {
        nx = z.p.x + fx * want; nz = z.p.z + fz * want;
        gy = this.ground(nx, nz, z.p.y);
        if (live.some((o) => o !== z && Math.hypot(nx - o.p.x, nz - o.p.z) < 2 * HALF)) return;
      }
      /* Up a block at most, down three at most, never into water. Stepping over a drop > 0.6 drops smoothly with gravity. */
      if (gy !== null && gy - z.p.y <= 1.05 && z.p.y - gy <= 3.05 && !this.wet(nx, nz, z.p.y) && !this.cutsCorner(z, nx, nz)) {
        z.moved = Math.hypot(nx - z.p.x, nz - z.p.z);
        if (z.p.y - gy > 0.6) { z.p.set(nx, z.p.y, nz); z.air = true; }
        else z.p.set(nx, gy, nz);
      }
      turnToward(z, x, y, dt);
    } else {
      turnToward(z, dx, dz, dt);
      if (!this.player.down) {
        z.swipeCd -= dt;
        if (z.swipeCd <= 1e-9) {
          z.swipeCd = N.zombie.swipe_every; z.swipeT = 1;
          if (R.swipe(this.player, N)) { this.say("Down", `round ${this.d.round} · ${this.points} points`); }
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.stage.camera.quaternion);
          const side = dx * right.x + dz * right.z > 0 ? -1 : 1;
          postFeel("player_hurt", 1, side);
          this.stage.shakeAmp = Math.max(this.stage.shakeAmp ?? 0, 0.65);
        }
      }
    }
  }

  private spawn(roll: R.ZombieRoll, hp: number) {
    const at = this.spawners[(this.d.spawned - 1) % this.spawners.length]!;
    const fig = zombieFigure();
    const p = at.clone();
    p.x += (Math.random() - 0.5) * 1.2; p.z += (Math.random() - 0.5) * 1.2;
    p.y = this.ground(p.x, p.z, at.y) ?? at.y;
    if (this.roofed && Math.abs(p.y - at.y) > 1.05) p.copy(at);
    fig.root.position.copy(p);
    this.group.add(fig.root);
    this.stage.sun?.dress?.(fig.root);
    const id = this.nextId++;
    fig.phase = seedOf(id, 1) * Math.PI * 2;
    const z: Z = {
      gaitSeed: fig.phase, flankBias: seedOf(id, 2) * 2 - 1, slotAngle: seedOf(id, 3) * Math.PI * 2, stun: 0, skin: ownSkin(fig),
      id, fig, roll, tier: roll.tier, speed: roll.speed, body: R.freshBody(hp, this.N), p, yaw: 0, alive: true,
      rise: this.N.zombie.rise_s, swipeCd: 0, swipeT: 0, dieT: 0, moved: 0, hitFlash: 0, beamed: false,
      knock: new THREE.Vector3(), jolt: 0, joltAxis: new THREE.Vector3(1, 0, 0), vel: new THREE.Vector3(), tip: 1 };
    fig.root.userData.zombie = z.id;
    this.zs.push(z);
    this.targets = null;
    /* 🧭 SANDUI's teleport-in: built from its feet up. */
    z.beamed = beamIn(this.stage as never, fig.root);
  }

  /** Pose and place every figure; only those in the camera's view are drawn (three culls the rest). */
  private drawFrame(real: number) {
    for (const z of this.zs) {
      const f = z.fig;
      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - real * 4);
        for (const m of z.skin) m.emissive.setRGB(0.65 * z.hitFlash, 0.09 * z.hitFlash, 0.03 * z.hitFlash);
      }
      f.root.position.copy(z.p);
      f.root.rotation.set(0, (-z.yaw * Math.PI) / 180, 0);
      /* 💥 MOMENTUM: the dead go down about the axis across the killing shot: back along it, or (a charge the round
         couldn't stop, a leg shot) forward onto their face toward the shooter */
      if (!z.alive) { f.root.rotateOnWorldAxis(z.joltAxis, z.tip * (z.dieT * (Math.PI / 2) * 0.98 + z.jolt * 0.5 * (1 - z.dieT))); if (z.jolt > 0) z.jolt = Math.max(0, z.jolt - real * 2.5); continue; }
      /* It comes in by the teleport-in (feet up), then stands its rise out still: no sinking into the ground here. */
      /* 🧟 WAVE23: both legs blown off by a wound (the Ray Gun's splash hides them): it goes down and crawls */
      if (!z.body.crawling && legGone(f.legL) && legGone(f.legR)) this.toCrawl(z);
      const stride = z.body.crawling ? 1 : 1 + 0.13 * Math.cos(z.gaitSeed);
      const limp = z.body.crawling ? 0 : (z.body.legL <= 0 ? 1 : 0) - (z.body.legR <= 0 ? 1 : 0);
      poseFigure(f, { tier: z.tier, moved: z.moved * stride, crawl: z.body.crawling, rise: 0, swipe: z.swipeT > 0 ? 1 - z.swipeT : 0, t: this.clock + z.gaitSeed, seed: seedOf(z.id, 4), limp, headSnap: z.stun > 0 ? (z.stun / 0.28) * 0.35 : 0 });
      if (z.body.crawling) crawlPose(f);
      /* 🌍 SANDWORLD: the body thrown back about the axis across the shot, springing up again */
      if (z.jolt > 0) { f.root.rotateOnWorldAxis(z.joltAxis, z.tip * z.jolt * 0.55 * Math.cos(Math.min(1, z.jolt) * 0.5)); z.jolt = Math.max(0, z.jolt - real * 2.2); this.stage.isDirty = true; }
    }
    for (const l of this.labels) {
      l.t += real;
      l.sprite.position.set(l.from.x, l.from.y + l.t * 0.9, l.from.z);
      (l.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - l.t / 1.1);
    }
    this.labels = this.labels.filter((l) => { if (l.t >= 1.1) { l.sprite.removeFromParent(); (l.sprite.material as THREE.SpriteMaterial).map?.dispose(); l.sprite.material.dispose(); return false; } return true; });
  }

  /** A click on a zombie fires the 1911 at it (left button, no Shift: Shift-click stays the lantern charge). */
  private click(e: PointerEvent) {
    /* 🌍 SANDWORLD (note 63: "bullets arent doing any effects … except a 40 once in a while"): while you Play the gun in your
       hand fires (`handTargets`); this old card shot fired too, at wherever the hidden pointer last was */
    if (!this.on || e.button !== 0 || e.shiftKey || this.stage.flyer?.on) return;
    const rect = this.stage.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.stage.camera);
    /* 💥 MOMENTUM: every zombie on the ray, nearest first, once each: the round tears on through while it has energy */
    const line: { z: Z; part: R.Part; at: THREE.Vector3 }[] = [];
    for (const h of ray.intersectObject(this.group, true)) {
      const z = this.zombieOf(h.object);
      if (z?.alive && !line.some((l) => l.z === z)) line.push({ z, part: this.partOf(z, h.point), at: h.point.clone() });
    }
    const first = line.shift();
    if (!first) return;
    e.preventDefault(); e.stopPropagation();
    this.fireAt(first.z, first.part, first.at, line);
  }
  private zombieOf(o: THREE.Object3D | null): Z | undefined {
    for (let x: THREE.Object3D | null = o; x; x = x.parent) if (typeof x.userData.zombie === "number") return this.zs.find((z) => z.id === x!.userData.zombie);
    return undefined;
  }
  private partOf(z: Z, at: THREE.Vector3): R.Part {
    if (z.body.crawling) return "body";
    const share = (at.y - z.p.y) / ZOMBIE_TALL;
    const local = at.clone().sub(z.p).applyAxisAngle(new THREE.Vector3(0, 1, 0), (z.yaw * Math.PI) / 180);
    return R.partAt(share, local.x >= 0 ? -1 : 1, this.N);
  }

  /** One shot of the 1911 at a zombie's part: the card's damage at the distance, points, maybe a kill. Null when it cannot fire. */
  fireAt(z: Z, part: R.Part, at?: THREE.Vector3, behind: readonly { z: Z; part: R.Part; at: THREE.Vector3 }[] = []): ZombieState["lastShot"] {
    const G = this.N.start_gun;
    if (this.gun.reload > 0 || this.gun.refire > 0 || this.player.down) return null;
    if (this.gun.mag <= 0) { this.reload(); return null; }
    this.gun.mag -= 1; this.gun.refire = 60 / (G.rpm_max ?? 625);
    if (this.gun.mag === 0) this.gun.locked = true;
    const hitAt = at ?? this.pointOn(z, part);
    const eye = this.stage.flyer?.on ? this.stage.camera.position.clone() : this.playerAt().add(new THREE.Vector3(0, EYE, 0));
    const dmg = R.damageAt(eye.distanceTo(hitAt), G, part === "head");
    const way = hitAt.clone().sub(eye).normalize();
    /* 💥 MOMENTUM: the 1911's .45 sits with the sim's 9mm; one round through the whole line, each body's own velocity */
    const cal: Caliber = "9mm";
    const line = [{ z, part, at: hitAt }, ...behind];
    const hits = momentumShot(cal, line.map((l) => this.momentumTarget(l.z, l.part, l.at)), { x: way.x, z: way.z });
    if (!hits.length) return this.applyHit(z, part, dmg, hitAt, way, false, cal);
    const shots = hits.map((h, i) => {
      const l = line[i]!;
      /* behind the first, the round does damage in proportion to the energy it still carries */
      const share = h.incoming / MOMENTUM_SIM_SPEC.rounds[cal].energy;
      return this.applyHit(l.z, l.part, Math.max(1, Math.round(dmg * share)), l.at, way, false, cal, h);
    });
    this.lastShot = shots[0] ?? null;
    return this.lastShot;
  }

  private pointOn(z: Z, part: R.Part) { return new THREE.Vector3(z.p.x, z.p.y + (part === "head" ? 0.89 : part === "body" ? 0.57 : 0.18) * ZOMBIE_TALL, z.p.z); }
  /** 💥 MOMENTUM: a zombie as the sim sees it: its zone at this point, its live velocity, crawlers lighter. */
  private momentumTarget(z: Z, part: R.Part, at: THREE.Vector3): MomentumShot {
    return { zone: zoneOfPart(part, (at.y - z.p.y) / ZOMBIE_TALL), vx: z.vel.x, vz: z.vel.z, mob: z.body.crawling ? "crawler" : "zombie" };
  }

  /** 🌍 SANDWORLD: what any hit does to a zombie (the card's 1911 or the gun in your hand): wound, shove, jolt, points, number. */
  private applyHit(z: Z, part: R.Part, dmg: number, hitAt: THREE.Vector3, way: THREE.Vector3, burst: boolean, caliber?: Caliber, sim?: ReturnType<typeof momentumShot>[number], { fromHand = false, lethal = false } = {}): ZombieState["lastShot"] {
    const intact = z.body.legL > 0 && z.body.legR > 0;
    const take = burst || lethal ? Math.max(dmg, z.body.hp) : dmg;
    const r = R.shotOn(z.body, part, take, this.N);
    if (intact && (z.body.legL <= 0 || z.body.legR <= 0)) z.jolt += 0.35;
    if (part === "head" && !r.killed) z.stun = 0.28;
    this.points += r.points;
    if (r.legsLost) this.toCrawl(z);
    if (r.killed) {
      z.alive = false;
      this.targets = null;
      for (const e of R.zombieDied(this.d, this.N, r.points)) {
        if (e.kind === "drop") this.say(e.what.replace(/_/g, " "), "power-up");
        if (e.kind === "round_end") this.say(`Round ${e.round} over`, `next in ${this.N.rounds.pause_between} s`);
      }
    }
    const head = z.fig.head;
    /* 🌍 SANDWORLD: jolted about the axis across the shot, more for a heavier hit, the head most */
    const heavy = Math.min(1.6, dmg / 60) * (part === "head" ? 1.3 : part === "body" ? 1 : 0.6);
    z.joltAxis.set(way.z, 0, -way.x).normalize(); if (z.joltAxis.lengthSq() < 0.5) z.joltAxis.set(1, 0, 0);
    z.jolt = Math.min(1.2, z.jolt + 0.35 + 0.45 * heavy);
    /* 💥 MOMENTUM (J, note 398: "they fall forward if their momentum is toward me enough"): the round's kick against the
       body's own charge. The kick shoves it along the shot; a dead body keeps its charge too and slides on with it, and it
       tips whichever way the sim says (a charging zombie hit by a 9mm pitches forward at you, a buckshot launches it back). */
    const m = sim ?? momentumShot(caliber ?? caliberOf(dmg, undefined, burst), [this.momentumTarget(z, part, hitAt)], { x: way.x, z: way.z })[0];
    if (m) {
      const kx = (m.vx - z.vel.x) * MOMENTUM_ARCADE, kz = (m.vz - z.vel.z) * MOMENTUM_ARCADE;
      if (r.killed) z.knock.set(z.vel.x + kx, 0, z.vel.z + kz); else z.knock.x += kx, z.knock.z += kz;
      const most = 8 * getPhysicsSettings().knockbackScale;
      if (z.knock.length() > most) z.knock.setLength(most);
      z.tip = m.tip;
    } else z.tip = 1;
    if (burst === true && r.killed && part === "head" && head.visible) {
      const b = new THREE.Box3().setFromObject(head); this.wounds.scatter(b.getCenter(new THREE.Vector3()), b.getSize(new THREE.Vector3()), way, "#5d7a45", matterOf("head", "dry"), 1); head.visible = false;
    } else if (!fromHand) this.wounds.chips(hitAt, way.clone().negate(), part === "head" ? "head" : part === "body" ? "body" : "limb", "zombie");
    z.hitFlash = 1;
    if (!fromHand) this.label(hitAt, `${dmg}${part === "head" ? "!" : ""}`, part === "head" ? "#ffd84d" : "#ffffff");
    this.lastShot = { damage: dmg, part, points: r.points, killed: r.killed, ...(m ? { fall: m.fall, pose: m.pose, through: m.penetrated } : {}) };
    this.stage.isDirty = true;
    return this.lastShot;
  }

  reload() {
    const G = this.N.start_gun;
    if (this.gun.reload > 0 || this.gun.mag >= G.magazine || this.gun.reserve <= 0) return;
    this.gun.reload = G.reload_s;
  }

  /** A damage number that floats up over the hit and fades. */
  private label(at: THREE.Vector3, text: string, colour: string) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64;
    const g = c.getContext("2d")!;
    g.font = "900 44px Inter, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 8; g.strokeStyle = "rgba(10,6,20,.85)"; g.strokeText(text, 64, 34);
    g.fillStyle = colour; g.fillText(text, 64, 34);
    const t = new THREE.CanvasTexture(c);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    sprite.scale.set(0.9, 0.45, 1);
    sprite.renderOrder = 999;
    sprite.userData.damage = text;
    this.made.push(text);
    this.group.add(sprite);
    this.labels.push({ sprite, t: 0, from: at.clone().add(new THREE.Vector3(0, 0.3, 0)) });
  }

  setTune(t: Partial<ZombieTune>) { this.tune = { ...this.tune, ...t }; }

  /** Starts again from the tune's round (the HUD's ↺). */
  restart() {
    for (const z of this.zs) removeFigure(z);
    this.zs = []; this.targets = null;
    this.d = R.newDirector(this.N, this.tune.players, (Date.now() & 0xffff) || 1, this.tune.startRound).d;
    this.player = R.freshPlayer(this.N);
    this.points = this.N.points.start;
    const G = this.N.start_gun;
    this.gun = { mag: G.magazine, reserve: G.reserve, reload: 0, refire: 0, locked: false };
    this.placeSpawners();
    this.flow = null;
    this.say(`Round ${this.d.round}`, `${this.d.total} zombies`);
  }

  state(): ZombieState {
    return {
      on: this.on, round: this.d.round, total: this.d.total, spawned: this.d.spawned, alive: this.d.alive, points: this.points, teamPoints: this.d.teamPoints,
      hp: Math.round(this.player.hp), down: this.player.down, mag: this.gun.mag, reserve: this.gun.reserve, reloading: this.gun.reload > 0,
      phase: this.d.phase, pauseLeft: Math.max(0, this.d.pauseLeft), drops: this.d.dropsThisRound, tune: { ...this.tune },
      zombies: this.zs.filter((z) => z.alive).map((z) => ({ id: z.id, tier: z.tier, speed: z.speed, hp: z.body.hp, x: z.p.x, y: z.p.y, z: z.p.z, rising: z.rise > 0, beaming: beaming(z.fig.root) === "in", beamed: z.beamed, crawl: z.body.crawling })),
      moment: this.moment, lastShot: this.lastShot, damageNumbers: this.labels.map((l) => String(l.sprite.userData.damage)), damageMade: this.made.slice(-20),
    };
  }

  /**
   * 🌍 SANDWORLD (note 63): the zombies as things the gun in your hand hits (`play/gun.ts` casts at their bodies): the
   * zone its wound took picks the part (head, body, a limb by height), its damage at range is the hit's, a burst head kills.
   * The same list each time while the same zombies are up: a change makes a new one, so a caller part-way through is safe.
   */
  handTargets(): readonly HandTarget[] {
    return this.targets ??= this.zs.filter((z) => z.alive && z.rise <= 0).map((z) => ({
      id: `zombie_${z.id}`, root: z.fig.root, name: "zombie", alive: () => z.alive,
      hurt: (dir: [number, number], by = 1, hit?: HandHit) => {
        if (!z.alive) return;
        const at = hit?.point ?? new THREE.Vector3(z.p.x, z.p.y + 0.6 * ZOMBIE_TALL, z.p.z);
        const part: R.Part = hit?.zone === "head" ? "head" : hit?.zone === "body" ? "body" : this.partOf(z, at);
        const dmg = Math.max(1, Math.round(hit?.damage ?? 40 * by));
        /* 🧟 WAVE23 (J: "powerful enough to take legs off zombies … and force them to crawl"): the Ray Gun's splash
           that took its legs (gun.ts sends those as a limb hit) drops it to a crawl; only the kill ends it */
        if (hit?.caliber === "raygun" && hit.zone === "limb" && by < 1e5 && zombieLegLoss("crawling", true) === "crawl") this.toCrawl(z);
        this.applyHit(z, part, dmg, at, this.handWay.set(dir[0], 0, dir[1]), hit?.burst === true, hit?.caliber, undefined,
          { fromHand: true, lethal: by >= 1e5 });
      },
    }));
  }

  /**
   * 🧟 WAVE23: a zombie whose legs are gone: both legs at nothing, down on its belly (the crawl pose), its own pace cut
   * to the crawl slider's share. Once only (its speed is never cut twice).
   */
  private toCrawl(z: Z) {
    if (!z.alive) return;
    z.body.legL = 0; z.body.legR = 0;
    if (z.tier === "crawl" && z.body.crawling) return;
    const was = z.upright = z.speed;
    z.body.crawling = true; z.tier = "crawl"; z.speed = crawlSpeed(was);
    this.stage.isDirty = true;
  }
  /** For a test or a script: the n-th zombie up loses both legs (what the Ray Gun's splash does), as it would in play. */
  severLegsNth(n: number): { id: number; speed: number; was: number; crawl: boolean } | null {
    const z = this.zs.filter((x) => x.alive && x.rise <= 0)[n];
    if (!z) return null;
    const was = z.speed; this.toCrawl(z);
    return { id: z.id, speed: z.speed, was, crawl: z.body.crawling };
  }
  /** For a test: how a crawler is posed now (torso height over its feet, its tip forward, its arms). */
  crawlNow(id: number): { torsoY: number; tilt: number; armL: number; armR: number; legs: boolean; pace: number } | null {
    const z = this.zs.find((x) => x.id === id && x.alive);
    if (!z || !z.body.crawling) return null;
    const f = z.fig;
    return { torsoY: f.rig.position.y, tilt: f.rig.rotation.x, armL: f.armL.rotation.x, armR: f.armR.rotation.x, legs: f.legL.visible || f.legR.visible, pace: getPhysicsSettings().zombieCrawlSpeedCap };
  }

  /** For a test or a script: a shot at the n-th zombie up (by id order) on a part. */
  shootNth(n: number, part: R.Part = "body") { const z = this.zs.filter((x) => x.alive && x.rise <= 0)[n]; return z ? this.fireAt(z, part) : null; }

  dispose() {
    this.on = false;
    this.stage.renderer.domElement.removeEventListener("pointerdown", this.onDown, { capture: true });
    window.removeEventListener("keydown", this.onKey);
    for (const l of this.labels) { (l.sprite.material as THREE.SpriteMaterial).map?.dispose(); l.sprite.material.dispose(); }
    for (const z of this.zs) removeFigure(z);
    this.group.removeFromParent(); this.wounds.dispose();
    this.zs = []; this.labels = []; this.targets = null;
    this.stage.isDirty = true;
  }
}

/** 🧟 WAVE23: a leg with nothing of it left to see (the wounds hid it when it was blown off). */
function legGone(leg: THREE.Object3D): boolean {
  if (!leg.visible) return true;
  let seen = false;
  leg.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) seen = true; });
  return !seen;
}
/**
 * 🧟 WAVE23 (J: "force them to crawl"): the live arm-pull crawl, over the figure's belly pose: the torso down at the
 * ground, tipped forward flat, the arms reaching and pulling in turn, the body lurching on each pull and rolling toward
 * the pulling arm, the head up to see where it goes.
 */
function crawlPose(f: Figure) {
  const c = crawlStroke(f.phase);
  f.rig.rotation.x = c.tilt;
  f.rig.rotation.z = c.roll;
  f.rig.position.set(0, c.torsoY, -0.75 + c.lurch);
  f.legL.visible = f.legR.visible = false;
  f.armL.rotation.set(c.armL, 0, 0.1);
  f.armR.rotation.set(c.armR, 0, -0.1);
  f.head.rotation.x = -1.2;
}
