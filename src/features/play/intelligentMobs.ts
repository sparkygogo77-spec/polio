/**
 * 🧠 INTELLIGENT_MOBS_LAB (J, 20 Dec 2026):
 *   "villagers recognize if you pull a gun on them or begin to swing a weapon at them, cows should recognize if their being
 *   swung at and immediately begin turning away and running, pigs too dumb to notice before being hit, certain villagers can
 *   retaliate like wizards or blacksmiths or knights or secret agent villagers which will be rare … men in black type for the
 *   secret agent designs, loyal villager shape models though and faces just glasses and more animations and an earpiece and
 *   suit … they use guns and they put their hands up to speak to eachother and you can hear them and their voices calling out
 *   in direction to eachother from where you are in game and i need a system that bases whether or not they see you properly
 *   and they remember where you last were and sightline and can hear but not super accurately out of view".
 *
 * Two layers:
 *   - MobMind (pure, no three, no DOM): species, perception (sight cone + line of sight, uncertain hearing), last-known
 *     position memory, threat reactions, the MIB radio callout and pinch flanks, and the directional voice cue. Node runs it
 *     headless (tests/intelligent-mobs-lab.mjs).
 *   - IntelligentMobsLab (three): spawns blocky villager-shaped actors into the Builder sandbox you Play in, poses them
 *     (hands up, hand to earpiece, aiming, running, swinging, casting), reads your held item / fire / ADS / swing / steps,
 *     uses the sandbox's real blocks for line of sight, draws the brain debug overlay and plays the voices.
 */
import * as THREE from "three";
import type { PlayKit, PlayCtx } from "./kit.ts";

/* ───────────────────────── small maths ───────────────────────── */

export type V3 = [number, number, number];
const DEG = Math.PI / 180;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const flatLen = (a: V3) => Math.hypot(a[0], a[2]);
const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dist = (a: V3, b: V3) => len(sub(a, b));
export const flatDist = (a: V3, b: V3) => flatLen(sub(a, b));
/** yaw 0 faces +Z; yaw grows toward +X (three's rotation.y on a model built facing +Z). */
export const yawOf = (d: V3) => Math.atan2(d[0], d[2]);
export const facingOf = (yaw: number): V3 => [Math.sin(yaw), 0, Math.cos(yaw)];
export const wrapAngle = (a: number) => { let x = (a + Math.PI) % (2 * Math.PI); if (x < 0) x += 2 * Math.PI; return x - Math.PI; };
/** Degrees between two directions. */
export const angleBetween = (a: V3, b: V3) => Math.acos(clamp(dot(norm(a), norm(b)), -1, 1)) / DEG;
/** Seeded random (mulberry32) so tests are repeatable. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ───────────────────────── species ───────────────────────── */

export type Species = "cow" | "pig" | "villager" | "mib_agent" | "knight" | "blacksmith" | "wizard";
export const RETALIATORS: Species[] = ["mib_agent", "knight", "blacksmith", "wizard"];

export type SpeciesRules = {
  label: string;
  /** half-angle of the eyes' view cone (degrees) */
  fov: number;
  sight: number;
  /** how far they hear a gunshot / a swing / footsteps */
  hearShot: number; hearSwing: number; hearStep: number;
  walk: number; run: number;
  /** degrees per second they can turn */
  turn: number;
  health: number;
  /** fights back (and how) */
  fights: null | "gun" | "melee" | "spell";
  /** how close it wants to be when fighting */
  keep: number;
  /** seconds between attacks, damage per attack */
  cooldown: number; damage: number;
  /** eye height above the feet */
  eye: number;
};
export const SPECIES: Record<Species, SpeciesRules> = {
  cow: { label: "Cow", fov: 150, sight: 20, hearShot: 40, hearSwing: 10, hearStep: 6, walk: 0.9, run: 5.2, turn: 600, health: 10, fights: null, keep: 0, cooldown: 0, damage: 0, eye: 1.3 },
  pig: { label: "Pig", fov: 140, sight: 10, hearShot: 0, hearSwing: 0, hearStep: 0, walk: 0.8, run: 4.6, turn: 420, health: 10, fights: null, keep: 0, cooldown: 0, damage: 0, eye: 0.7 },
  villager: { label: "Villager", fov: 60, sight: 28, hearShot: 48, hearSwing: 8, hearStep: 7, walk: 1.1, run: 4.4, turn: 360, health: 20, fights: null, keep: 0, cooldown: 0, damage: 0, eye: 1.62 },
  mib_agent: { label: "Secret agent", fov: 55, sight: 40, hearShot: 64, hearSwing: 10, hearStep: 10, walk: 1.4, run: 5.0, turn: 420, health: 28, fights: "gun", keep: 13, cooldown: 0.65, damage: 3, eye: 1.62 },
  knight: { label: "Knight", fov: 50, sight: 30, hearShot: 48, hearSwing: 10, hearStep: 8, walk: 1.2, run: 4.2, turn: 300, health: 40, fights: "melee", keep: 1.7, cooldown: 1.0, damage: 6, eye: 1.62 },
  blacksmith: { label: "Blacksmith", fov: 55, sight: 24, hearShot: 48, hearSwing: 9, hearStep: 7, walk: 1.0, run: 3.6, turn: 260, health: 32, fights: "melee", keep: 1.7, cooldown: 1.3, damage: 7, eye: 1.62 },
  wizard: { label: "Wizard", fov: 70, sight: 32, hearShot: 52, hearSwing: 9, hearStep: 9, walk: 1.0, run: 3.8, turn: 360, health: 22, fights: "spell", keep: 10, cooldown: 2.0, damage: 5, eye: 1.62 },
};

/** How often each villager role turns up when a villager spawns (secret agents are rare: about one in ten). */
export const ROLE_ODDS: [Species, number][] = [["mib_agent", 0.1], ["knight", 0.06], ["blacksmith", 0.06], ["wizard", 0.04]];
export function rollVillagerRole(r: () => number): Species {
  let x = r();
  for (const [s, p] of ROLE_ODDS) { if (x < p) return s; x -= p; }
  return "villager";
}

/* ───────────────────────── the player's signal each frame ───────────────────────── */

export type PlayerSignal = {
  eye: V3;
  /** unit view direction */
  look: V3;
  holding: "gun" | "melee" | "none";
  /** aiming down sights (gun held, right mouse) */
  ads: boolean;
  /** a swing started this frame */
  swing: boolean;
  /** a shot went off this frame */
  fired: boolean;
  /** walking or running on the ground (footsteps) */
  moving: boolean;
};
export const quietPlayer = (eye: V3, look: V3 = [0, 0, -1]): PlayerSignal => ({ eye, look: norm(look), holding: "none", ads: false, swing: false, fired: false, moving: false });

/* ───────────────────────── tuning ───────────────────────── */

/** Pointing a gun at a villager: they react when they sit inside this cone around your aim (degrees, half-angle). */
export const ADS_CONE = 18;
/** Worst hearing error, at the edge of hearing (degrees either side). Closer sounds are more accurate. */
export const HEAR_ERROR = 25;
/** Best hearing error, right next to the sound. */
export const HEAR_ERROR_NEAR = 3;
/** How far a radio callout reaches other agents (blocks). */
export const RADIO_RANGE = 32;
/** How long a hand stays at the earpiece before the words go out (seconds). */
export const RADIO_POSE = 0.5;
/** How long between two callouts from one agent. */
export const RADIO_COOLDOWN = 3.5;
/** How far to each side a pinch flank swings out around the last known position. */
export const FLANK_SPREAD = 7;
/** How long a memory of you is kept (seconds) before they give up searching. */
export const MEMORY = 25;

/** The hearing error (degrees, either side) at a distance, for a sound heard out to `range`. */
export function hearingError(d: number, range: number) {
  return HEAR_ERROR_NEAR + (HEAR_ERROR - HEAR_ERROR_NEAR) * clamp(d / Math.max(1, range), 0, 1);
}

/* ───────────────────────── a mob's mind ───────────────────────── */

export type MobState =
  | "idle" | "wander" | "flee" | "panic" | "freeze" | "hands_up" | "scatter"
  | "alert" | "investigate" | "search" | "engage" | "flank" | "radio" | "dead";
export type Pose = "stand" | "walk" | "run" | "hands_up" | "radio" | "aim" | "swing" | "cast" | "look" | "dead";

export type Memory = {
  /** where they think you are */
  pos: V3;
  /** when it was last updated */
  t: number;
  /** true: they saw you there. false: a guess (heard you, or a teammate called it) */
  seen: boolean;
  /** how the guess came: "sight", "hearing", "radio" */
  via: "sight" | "hearing" | "radio";
  /** for a guess by ear: the true bearing error they made (degrees) and how wide it could have been */
  errDeg?: number; spreadDeg?: number;
};

export type Mob = {
  id: string;
  species: Species;
  pos: V3;
  yaw: number;
  state: MobState;
  pose: Pose;
  /** seconds in the current state / pose */
  stateT: number; poseT: number;
  health: number;
  /** angry at the player (fights back) */
  hostile: boolean;
  /** can see you right now */
  sees: boolean;
  memory: Memory | null;
  /** last thing heard (for the debug arc) */
  heard: { from: V3; bearing: number; spread: number; t: number; kind: "shot" | "swing" | "step" } | null;
  /** where it is heading */
  goal: V3 | null;
  /** pinch side: -1 left, +1 right, 0 none */
  flankSide: number;
  /** cooldowns */
  attackT: number; radioT: number;
  /** the radio call it is about to make (while its hand is at the earpiece) */
  pendingCall: { lkp: V3; text: string } | null;
  /** who it last radioed / heard from */
  links: string[];
  vel: V3;
};

export type MobEvent =
  | { type: "flee" | "panic" | "hands_up" | "freeze" | "scatter" | "spotted" | "lost" | "search" | "hostile" | "died"; id: string; t: number }
  | { type: "heard"; id: string; t: number; kind: "shot" | "swing" | "step"; bearing: number; errDeg: number; spreadDeg: number; guess: V3 }
  | { type: "radio_start"; id: string; t: number }
  | { type: "callout"; id: string; t: number; at: V3; lkp: V3; text: string; to: string[] }
  | { type: "radio_receive"; id: string; t: number; from: string; lkp: V3; side: number; flank: V3 }
  | { type: "attack"; id: string; t: number; kind: "gun" | "melee" | "spell"; from: V3; to: V3; damage: number; hit: boolean };

export type MindOptions = {
  /** true when something solid sits between a and b (the sandbox's blocks). Default: open field. */
  blocked?: (a: V3, b: V3) => boolean;
  /** ground height under x,z (feet go there). Default: keep y. */
  groundAt?: (x: number, z: number) => number;
  /** can a body stand at x,y,z (no wall in the way). Default: yes. */
  free?: (x: number, y: number, z: number) => boolean;
  seed?: number;
};

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
/** World bearing → compass word (north is -Z, east is +X, as the sandbox's map). */
export function compassOf(from: V3, to: V3) {
  const d = sub(to, from), a = Math.atan2(d[0], -d[2]) / DEG; // 0 = north (-Z), 90 = east (+X)
  return COMPASS[((Math.round(a / 45) % 8) + 8) % 8]!;
}
const NUMBER_WORDS = ["zero", "ten", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** What an agent says on the radio: "Contact, north-east, thirty out. Moving to flank." */
export function calloutText(speaker: V3, lkp: V3, seen: boolean) {
  const d = Math.round(flatDist(speaker, lkp) / 10);
  const far = d <= 0 ? "close" : d < NUMBER_WORDS.length ? `${NUMBER_WORDS[d]} out` : "far out";
  return `${seen ? "Contact" : "Possible contact"}, ${compassOf(speaker, lkp)}, ${far}. Moving to flank.`;
}

/**
 * The directional voice cue for someone talking at `speaker`, heard by you at `eye` looking `look`.
 * pan -1 (left ear) .. +1 (right ear); gain falls with distance; a wall between muffles it (lowpass).
 */
export function voiceCue(eye: V3, look: V3, speaker: V3, occluded: boolean) {
  const to = sub(speaker, eye), d = len(to);
  const fwd = norm([look[0], 0, look[2]]), right: V3 = [-fwd[2], 0, fwd[0]];
  const t = norm([to[0], 0, to[2]]);
  const rel = Math.atan2(dot(t, right), dot(t, fwd)) / DEG; // + is to your right
  return {
    pan: clamp(Math.sin(rel * DEG), -1, 1),
    gain: clamp(1 / (1 + d / 14), 0.04, 1) * (occluded ? 0.55 : 1),
    lowpass: occluded ? 900 : 7000 - clamp(d * 60, 0, 4000),
    delay: d / 343,
    bearingDeg: rel,
    behind: Math.abs(rel) > 90,
  };
}

let nextId = 1;

export class MobMind {
  readonly mobs: Mob[] = [];
  t = 0;
  readonly random: () => number;
  private blocked: (a: V3, b: V3) => boolean;
  private groundAt: ((x: number, z: number) => number) | null;
  private free: (x: number, y: number, z: number) => boolean;
  /** the last frame's events (also returned by step) */
  events: MobEvent[] = [];

  constructor(o: MindOptions = {}) {
    this.random = rng(o.seed ?? 7);
    this.blocked = o.blocked ?? (() => false);
    this.groundAt = o.groundAt ?? null;
    this.free = o.free ?? (() => true);
  }
  setWorld(o: MindOptions) {
    if (o.blocked) this.blocked = o.blocked;
    if (o.groundAt) this.groundAt = o.groundAt;
    if (o.free) this.free = o.free;
  }

  spawn(species: Species, pos: V3, yaw = 0, id?: string): Mob {
    const m: Mob = {
      id: id ?? `${species}-${nextId++}`, species, pos: [...pos] as V3, yaw, state: "idle", pose: "stand", stateT: 0, poseT: 0,
      health: SPECIES[species].health, hostile: false, sees: false, memory: null, heard: null, goal: null, flankSide: 0,
      attackT: 0, radioT: 0, pendingCall: null, links: [], vel: [0, 0, 0],
    };
    this.mobs.push(m);
    return m;
  }
  /** A villager that may turn out to be a knight, blacksmith, wizard or (rarely) a secret agent. */
  spawnVillager(pos: V3, yaw = 0) { return this.spawn(rollVillagerRole(this.random), pos, yaw); }
  remove(id: string) { const i = this.mobs.findIndex((m) => m.id === id); if (i >= 0) this.mobs.splice(i, 1); }
  clear() { this.mobs.length = 0; }
  get(id: string) { return this.mobs.find((m) => m.id === id); }

  eyeOf(m: Mob): V3 { return [m.pos[0], m.pos[1] + SPECIES[m.species].eye, m.pos[2]]; }

  /** Is something solid between a and b? (the same test the mobs' eyes use) */
  sightBlocked(a: V3, b: V3) { return this.blocked(a, b); }

  /** Can this mob see the player right now? (inside its view cone, in range, and nothing solid between) */
  canSee(m: Mob, eye: V3) {
    const r = SPECIES[m.species], from = this.eyeOf(m), to = sub(eye, from), d = len(to);
    if (d > r.sight) return false;
    if (d > 1.2 && angleBetween(facingOf(m.yaw), [to[0], 0, to[2]]) > r.fov) return false;
    return !this.blocked(from, eye);
  }

  /** You hit it (melee or a bullet). */
  hit(id: string, damage: number, from: V3) {
    const m = this.get(id); if (!m || m.state === "dead") return;
    m.health -= damage;
    const out: MobEvent[] = [];
    if (m.health <= 0) { this.setState(m, "dead"); m.pose = "dead"; out.push({ type: "died", id, t: this.t }); this.events.push(...out); return; }
    if (m.species === "pig" || m.species === "cow" || m.species === "villager") {
      this.fleeFrom(m, from, m.species === "pig" ? "panic" : m.species === "cow" ? "flee" : "scatter", out);
    } else {
      this.remember(m, from, true, "sight");
      if (!m.hostile) { m.hostile = true; out.push({ type: "hostile", id, t: this.t }); }
      this.setState(m, "engage");
    }
    this.events.push(...out);
  }

  /** Advance every mind by dt for what the player did this frame. Returns the frame's events. */
  step(dt: number, p: PlayerSignal): MobEvent[] {
    this.t += dt;
    const out: MobEvent[] = this.events.splice(0);
    for (const m of this.mobs) {
      if (m.state === "dead") { m.stateT += dt; continue; }
      m.stateT += dt; m.poseT += dt;
      m.attackT = Math.max(0, m.attackT - dt); m.radioT = Math.max(0, m.radioT - dt);
      this.perceive(m, p, out);
      this.think(m, p, dt, out);
      this.move(m, dt);
    }
    this.events = [];
    return out;
  }

  /* — perception — */

  private perceive(m: Mob, p: PlayerSignal, out: MobEvent[]) {
    const r = SPECIES[m.species], d = dist(m.pos, p.eye);
    const saw = m.sees;
    /* pigs: too dumb to notice anything until struck */
    if (m.species === "pig") { m.sees = false; return; }
    m.sees = this.canSee(m, p.eye);
    if (m.sees) {
      this.remember(m, p.eye, true, "sight");
      if (!saw && (m.hostile || m.state === "search" || m.state === "investigate")) out.push({ type: "spotted", id: m.id, t: this.t });
    } else if (saw) out.push({ type: "lost", id: m.id, t: this.t });

    /* sounds: heard through walls and out of view, but only as a bearing that's off by up to ±25° */
    const sound: ["shot" | "swing" | "step", number] | null =
      p.fired && d <= r.hearShot ? ["shot", r.hearShot] : p.swing && d <= r.hearSwing ? ["swing", r.hearSwing] : p.moving && d <= r.hearStep ? ["step", r.hearStep] : null;
    if (sound) {
      const [kind, range] = sound, spread = hearingError(d, range);
      const err = (this.random() * 2 - 1) * spread;
      const trueYaw = yawOf(sub(p.eye, m.pos)), bearing = trueYaw + err * DEG;
      const rangeGuess = flatDist(m.pos, p.eye) * (0.8 + this.random() * 0.4);
      const guess: V3 = [m.pos[0] + Math.sin(bearing) * rangeGuess, p.eye[1], m.pos[2] + Math.cos(bearing) * rangeGuess];
      m.heard = { from: guess, bearing, spread, t: this.t, kind };
      if (!m.sees) {
        /* a new guess only replaces an older, staler or vaguer memory */
        const mem = m.memory;
        if (!mem || !mem.seen || this.t - mem.t > 1.5) { m.memory = { pos: guess, t: this.t, seen: false, via: "hearing", errDeg: err, spreadDeg: spread }; }
      }
      out.push({ type: "heard", id: m.id, t: this.t, kind, bearing, errDeg: err, spreadDeg: spread, guess });
    }
  }

  private remember(m: Mob, pos: V3, seen: boolean, via: Memory["via"]) { m.memory = { pos: [...pos] as V3, t: this.t, seen, via }; }

  /** Is the player threatening this mob right now (as far as it can tell)? */
  threat(m: Mob, p: PlayerSignal): null | "aim" | "swing" | "shot" {
    const d = dist(m.pos, p.eye);
    if (p.fired && m.heard?.kind === "shot" && m.heard.t === this.t) return "shot";
    if (p.swing && (m.sees || d < 4) && d <= SPECIES[m.species].hearSwing) return "swing";
    if (m.sees && p.holding === "gun" && p.ads && aimedAt(p, this.eyeOf(m), m.pos)) return "aim";
    return null;
  }

  /* — decisions — */

  private setState(m: Mob, s: MobState) { if (m.state !== s) { m.state = s; m.stateT = 0; } }
  private setPose(m: Mob, p: Pose) { if (m.pose !== p) { m.pose = p; m.poseT = 0; } }

  private fleeFrom(m: Mob, from: V3, s: MobState, out: MobEvent[]) {
    const away = norm([m.pos[0] - from[0], 0, m.pos[2] - from[2]]);
    const jitter = (this.random() - 0.5) * 50 * DEG, a = yawOf(away) + jitter, run = 14 + this.random() * 6;
    m.goal = [m.pos[0] + Math.sin(a) * run, m.pos[1], m.pos[2] + Math.cos(a) * run];
    if (m.state !== s) out.push({ type: s as "flee" | "panic" | "scatter", id: m.id, t: this.t });
    this.setState(m, s);
    m.stateT = 0;
  }

  private think(m: Mob, p: PlayerSignal, dt: number, out: MobEvent[]) {
    const r = SPECIES[m.species];
    const threat = this.threat(m, p);
    switch (m.species) {
      case "pig": {
        if (m.state === "panic" && m.stateT > 5) { this.setState(m, "idle"); m.goal = null; }
        if (m.state === "idle" || m.state === "wander") this.amble(m);
        this.setPose(m, m.state === "panic" ? "run" : m.goal ? "walk" : "stand");
        return;
      }
      case "cow": {
        if (threat === "swing" || threat === "shot" || (threat === "aim" && dist(m.pos, p.eye) < 8)) this.fleeFrom(m, p.eye, "flee", out);
        if (m.state === "flee" && m.stateT > 4.5) { this.setState(m, "idle"); m.goal = null; }
        if (m.state === "idle" || m.state === "wander") this.amble(m);
        this.setPose(m, m.state === "flee" ? "run" : m.goal ? "walk" : "stand");
        return;
      }
      case "villager": {
        if (threat === "aim") {
          /* pointed at: close up they freeze with their hands up; further out they break and run */
          if (dist(m.pos, p.eye) < 9) {
            if (m.state !== "hands_up") out.push({ type: "hands_up", id: m.id, t: this.t });
            this.setState(m, "hands_up"); m.goal = null;
            m.yaw = turnTo(m.yaw, yawOf(sub(p.eye, m.pos)), r.turn * DEG * dt);
          } else this.fleeFrom(m, p.eye, "scatter", out);
        } else if (threat === "swing" || threat === "shot") {
          this.fleeFrom(m, m.heard && !m.sees ? m.heard.from : p.eye, "scatter", out);
        }
        if (m.state === "hands_up" && threat !== "aim" && m.stateT > 1.2) { this.setState(m, "freeze"); }
        if (m.state === "freeze" && m.stateT > 1.5) this.fleeFrom(m, m.memory?.pos ?? p.eye, "scatter", out);
        if (m.state === "scatter" && m.stateT > 6) { this.setState(m, "idle"); m.goal = null; }
        if (m.state === "idle" || m.state === "wander") this.amble(m);
        this.setPose(m, m.state === "hands_up" || m.state === "freeze" ? "hands_up" : m.state === "scatter" ? "run" : m.goal ? "walk" : "stand");
        return;
      }
      default: this.fighter(m, p, threat, dt, out);
    }
  }

  /** knights, blacksmiths, wizards and secret agents */
  private fighter(m: Mob, p: PlayerSignal, threat: ReturnType<MobMind["threat"]>, dt: number, out: MobEvent[]) {
    const r = SPECIES[m.species];
    if (threat && !m.hostile) { m.hostile = true; out.push({ type: "hostile", id: m.id, t: this.t }); }
    if (!m.hostile) {
      if (m.state === "idle" || m.state === "wander") this.amble(m);
      this.setPose(m, m.goal ? "walk" : "stand");
      return;
    }
    const mem = m.memory;
    if (mem && this.t - mem.t > MEMORY) { m.memory = null; this.setState(m, "idle"); m.goal = null; out.push({ type: "search", id: m.id, t: this.t }); m.hostile = false; return; }

    /* secret agents: hand to the earpiece, then the words go out */
    if (m.state === "radio") {
      this.setPose(m, "radio"); m.goal = null;
      if (m.stateT >= RADIO_POSE && m.pendingCall) { this.broadcast(m, m.pendingCall.lkp, m.pendingCall.text, out); m.pendingCall = null; this.setState(m, m.sees ? "engage" : "flank"); }
      return;
    }
    if (m.species === "mib_agent" && mem && m.radioT <= 0 && (mem.via === "sight" || mem.via === "hearing") && this.t - mem.t < 0.25) {
      m.pendingCall = { lkp: [...mem.pos] as V3, text: calloutText(m.pos, mem.pos, mem.seen) };
      m.radioT = RADIO_COOLDOWN;
      this.setState(m, "radio"); this.setPose(m, "radio");
      out.push({ type: "radio_start", id: m.id, t: this.t });
      return;
    }

    if (m.sees) {
      /* in sight: face you, hold its distance, attack on its cooldown */
      this.setState(m, "engage");
      const d = flatDist(m.pos, p.eye), toYou = yawOf(sub(p.eye, m.pos));
      m.yaw = turnTo(m.yaw, toYou, r.turn * DEG * dt);
      if (d > r.keep + 1) m.goal = [p.eye[0], m.pos[1], p.eye[2]];
      else if (d < r.keep * 0.6 && r.fights !== "melee") m.goal = [m.pos[0] - Math.sin(toYou) * 4, m.pos[1], m.pos[2] - Math.cos(toYou) * 4];
      else m.goal = null;
      const inReach = r.fights === "melee" ? d <= r.keep + 0.6 : d <= r.sight;
      const facing = angleBetween(facingOf(m.yaw), sub(p.eye, m.pos)) < 15;
      if (inReach && facing && m.attackT <= 0) {
        m.attackT = r.cooldown;
        const spreadHit = r.fights === "melee" ? 1 : clamp(1 - d / (r.sight * 1.4), 0.25, 0.9);
        const hit = this.random() < spreadHit;
        out.push({ type: "attack", id: m.id, t: this.t, kind: r.fights!, from: this.eyeOf(m), to: [...p.eye] as V3, damage: r.damage, hit });
        this.setPose(m, r.fights === "gun" ? "aim" : r.fights === "spell" ? "cast" : "swing");
      } else if (m.poseT > 0.35 || m.pose === "stand" || m.pose === "walk" || m.pose === "run" || m.pose === "look") {
        this.setPose(m, r.fights === "gun" ? "aim" : m.goal ? "run" : "stand");
      }
      return;
    }

    /* out of sight: go where they last knew you were, never where you really are */
    if (!mem) { this.setState(m, "idle"); return; }
    if (m.state !== "flank") this.setState(m, mem.via === "hearing" ? "investigate" : m.state === "search" ? "search" : "investigate");
    const target = m.state === "flank" && m.goal ? m.goal : mem.pos;
    if (flatDist(m.pos, target) < 1.5) {
      if (m.state === "flank") { this.setState(m, "investigate"); m.goal = [...mem.pos] as V3; }
      else {
        if (m.state !== "search") out.push({ type: "search", id: m.id, t: this.t });
        this.setState(m, "search"); m.goal = null;
        m.yaw += 110 * DEG * dt; // looks around
        this.setPose(m, "look");
        return;
      }
    } else if (m.state !== "flank") m.goal = [...mem.pos] as V3;
    this.setPose(m, r.fights === "gun" ? "aim" : "run");
  }

  /** Radios the last known position to every other agent within RADIO_RANGE and splits them into pinch flanks. */
  private broadcast(m: Mob, lkp: V3, text: string, out: MobEvent[]) {
    const mates = this.mobs.filter((o) => o !== m && o.species === "mib_agent" && o.state !== "dead" && flatDist(o.pos, m.pos) <= RADIO_RANGE);
    m.links = mates.map((o) => o.id);
    out.push({ type: "callout", id: m.id, t: this.t, at: this.eyeOf(m), lkp, text, to: m.links });
    /* the caller takes one side, each listener the opposite of the one before: pairs come in from both sides */
    const team = [m, ...mates];
    const ax = norm([lkp[0] - m.pos[0], 0, lkp[2] - m.pos[2]]), perp: V3 = [-ax[2], 0, ax[0]];
    team.forEach((o, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      o.flankSide = side;
      const flank: V3 = [lkp[0] + perp[0] * FLANK_SPREAD * side - ax[0] * 2, lkp[1], lkp[2] + perp[2] * FLANK_SPREAD * side - ax[2] * 2];
      if (o === m) { if (!m.sees) m.goal = flank; return; }
      o.hostile = true;
      o.links = [m.id];
      if (!o.sees) { o.memory = { pos: [...lkp] as V3, t: this.t, seen: false, via: "radio" }; o.goal = flank; this.setState(o, "flank"); }
      out.push({ type: "radio_receive", id: o.id, t: this.t, from: m.id, lkp, side, flank });
    });
  }

  /* — moving — */

  private amble(m: Mob) {
    if (m.state === "idle" && m.stateT > 2 + this.random() * 3) {
      const a = this.random() * Math.PI * 2, r = 2 + this.random() * 4;
      m.goal = [m.pos[0] + Math.sin(a) * r, m.pos[1], m.pos[2] + Math.cos(a) * r];
      this.setState(m, "wander");
    } else if (m.state === "wander" && (!m.goal || flatDist(m.pos, m.goal) < 0.5 || m.stateT > 6)) { m.goal = null; this.setState(m, "idle"); }
  }

  private move(m: Mob, dt: number) {
    const r = SPECIES[m.species];
    if (!m.goal || m.state === "hands_up" || m.state === "freeze" || m.state === "radio") { m.vel = [0, 0, 0]; return; }
    const to = sub(m.goal, m.pos), d = flatLen(to);
    if (d < 0.3) { m.vel = [0, 0, 0]; return; }
    const want = yawOf(to);
    m.yaw = turnTo(m.yaw, want, r.turn * DEG * dt);
    /* they set off once mostly turned (a cow wheels round, then bolts) */
    const off = Math.abs(wrapAngle(want - m.yaw)) / DEG;
    const running = m.state === "flee" || m.state === "panic" || m.state === "scatter" || m.state === "engage" || m.state === "flank" || m.state === "investigate";
    const speed = (running ? r.run : r.walk) * (off > 70 ? 0.15 : off > 35 ? 0.6 : 1);
    const f = facingOf(m.yaw), step = Math.min(d, speed * dt);
    let nx = m.pos[0] + f[0] * step, nz = m.pos[2] + f[2] * step;
    let ny = m.pos[1];
    if (this.groundAt) { const g = this.groundAt(nx, nz); if (Number.isFinite(g)) { if (g - m.pos[1] > 1.1) { nx = m.pos[0]; nz = m.pos[2]; } else ny = g; } }
    if (!this.free(nx, ny + 0.5, nz)) {
      /* a wall: slide along whichever axis is open, else turn aside */
      if (this.free(nx, ny + 0.5, m.pos[2])) nz = m.pos[2];
      else if (this.free(m.pos[0], ny + 0.5, nz)) nx = m.pos[0];
      else { nx = m.pos[0]; nz = m.pos[2]; m.yaw += 90 * DEG * dt * 4; }
    }
    m.vel = [(nx - m.pos[0]) / dt, 0, (nz - m.pos[2]) / dt];
    m.pos = [nx, ny, nz];
  }
}

/** Is the player's aim line within ADS_CONE of this mob (its head or its body)? */
export function aimedAt(p: PlayerSignal, head: V3, feet: V3) {
  const body: V3 = [feet[0], (feet[1] + head[1]) / 2, feet[2]];
  return angleBetween(p.look, sub(head, p.eye)) <= ADS_CONE || angleBetween(p.look, sub(body, p.eye)) <= ADS_CONE;
}

export function turnTo(yaw: number, want: number, maxStep: number) {
  const d = wrapAngle(want - yaw);
  return wrapAngle(yaw + clamp(d, -maxStep, maxStep));
}

/* ───────────────────────── presets ───────────────────────── */

export type PresetEntry = { species: Species; count: number };
/** J's test set: a handful of civilians, cows and pigs, and three secret agents. */
export const PRESET: PresetEntry[] = [
  { species: "villager", count: 4 }, { species: "cow", count: 3 }, { species: "pig", count: 3 }, { species: "mib_agent", count: 3 },
];
export const DEBUG_FLAGS = ["sight", "lkp", "hearing", "radio", "hitboxes"] as const;
export type DebugFlag = typeof DEBUG_FLAGS[number];
export const DEBUG_LABELS: Record<DebugFlag, string> = { sight: "Sightline cones", lkp: "Last-known ghost", hearing: "Hearing arcs", radio: "Radio links", hitboxes: "Hitboxes" };

/* ═════════════════════════ the Builder bridge (three) ═════════════════════════ */

const ctxOf = (kit: PlayKit) => (kit as unknown as { ctx: PlayCtx | null }).ctx;
const v3 = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];

/* — blocky villager-shaped bodies — */

type Look = { robe: number; robe2?: number; skin: number; head?: number; hat?: "none" | "helmet" | "wizard" | "cap"; hatColour?: number; shades?: boolean; earpiece?: boolean; tie?: boolean; apron?: boolean; tool?: "none" | "pistol" | "sword" | "hammer" | "staff" };
const LOOKS: Record<Exclude<Species, "cow" | "pig">, Look> = {
  villager: { robe: 0x6e4a2f, robe2: 0x8a6a45, skin: 0xbd8b6a, hat: "none", tool: "none" },
  mib_agent: { robe: 0x121216, robe2: 0xf2f2f2, skin: 0xbd8b6a, hat: "none", shades: true, earpiece: true, tie: true, tool: "pistol" },
  knight: { robe: 0x9aa1a8, robe2: 0x5b6168, skin: 0xbd8b6a, hat: "helmet", hatColour: 0xb9c0c7, tool: "sword" },
  blacksmith: { robe: 0x3d3a37, robe2: 0x2a2018, skin: 0xa8765a, hat: "none", apron: true, tool: "hammer" },
  wizard: { robe: 0x4a2a7a, robe2: 0x2f1a52, skin: 0xbd8b6a, hat: "wizard", hatColour: 0x3a1f66, tool: "staff" },
};

export type Rig = { root: THREE.Group; body: THREE.Group; head: THREE.Group; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group; tool: THREE.Object3D | null; hitbox: THREE.Mesh; quad: boolean; muzzle: THREE.Object3D | null };

const boxCache = new Map<string, THREE.BoxGeometry>();
const matCache = new Map<number, THREE.MeshLambertMaterial>();
function box(w: number, h: number, d: number, colour: number, at: [number, number, number] = [0, 0, 0]) {
  const k = `${w},${h},${d}`;
  let g = boxCache.get(k); if (!g) { g = new THREE.BoxGeometry(w, h, d); boxCache.set(k, g); }
  let m = matCache.get(colour); if (!m) { m = new THREE.MeshLambertMaterial({ color: colour }); matCache.set(colour, m); }
  const mesh = new THREE.Mesh(g, m); mesh.position.set(...at); mesh.castShadow = true; return mesh;
}
const pivot = (at: [number, number, number], ...kids: THREE.Object3D[]) => { const g = new THREE.Group(); g.position.set(...at); kids.forEach((k) => g.add(k)); return g; };

/** A blocky villager shape (big head, long nose, robe, folded-able arms): the same frame for civilians, knights, smiths, wizards and agents. */
export function buildVillagerRig(species: Exclude<Species, "cow" | "pig">): Rig {
  const L = LOOKS[species], root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  /* robe / suit body */
  body.add(box(0.5, 0.75, 0.32, L.robe, [0, 1.07, 0]));
  body.add(box(0.52, 0.18, 0.34, L.robe2 ?? L.robe, [0, 0.62, 0]));
  if (L.tie) { body.add(box(0.16, 0.5, 0.02, 0xf2f2f2, [0, 1.17, 0.165])); body.add(box(0.06, 0.42, 0.025, 0x0a0a0c, [0, 1.15, 0.172])); }
  if (L.apron) body.add(box(0.42, 0.62, 0.03, 0x5a3a20, [0, 0.98, 0.17]));
  /* head: villager-sized block, long nose */
  const head = pivot([0, 1.45, 0]);
  head.add(box(0.46, 0.56, 0.46, L.skin, [0, 0.28, 0]));
  head.add(box(0.11, 0.22, 0.1, L.skin - 0x101010, [0, 0.16, 0.27]));
  head.add(box(0.36, 0.06, 0.02, 0x2a2018, [0, 0.42, 0.235])); // brow
  if (L.shades) { head.add(box(0.42, 0.1, 0.03, 0x050505, [0, 0.33, 0.245])); head.add(box(0.03, 0.04, 0.22, 0x050505, [0.225, 0.34, 0.12])); head.add(box(0.03, 0.04, 0.22, 0x050505, [-0.225, 0.34, 0.12])); }
  else { head.add(box(0.07, 0.07, 0.02, 0x2d6b2a, [0.1, 0.33, 0.235])); head.add(box(0.07, 0.07, 0.02, 0x2d6b2a, [-0.1, 0.33, 0.235])); }
  if (L.earpiece) { head.add(box(0.05, 0.08, 0.06, 0x111111, [0.245, 0.28, 0])); head.add(box(0.015, 0.22, 0.015, 0xe8e8e8, [0.25, 0.13, -0.02])); }
  if (L.hat === "helmet") { head.add(box(0.52, 0.3, 0.52, L.hatColour!, [0, 0.44, 0])); head.add(box(0.5, 0.06, 0.04, 0x222222, [0, 0.33, 0.26])); }
  if (L.hat === "wizard") { head.add(box(0.6, 0.06, 0.6, L.hatColour!, [0, 0.58, 0])); head.add(box(0.4, 0.22, 0.4, L.hatColour!, [0, 0.72, 0])); head.add(box(0.24, 0.2, 0.24, L.hatColour!, [0, 0.92, 0])); head.add(box(0.1, 0.16, 0.1, L.hatColour!, [0.04, 1.08, 0])); }
  body.add(head);
  /* arms hang from the shoulders so they can rise (hands up, hand to ear, aim) */
  const arm = (x: number) => { const g = pivot([x, 1.4, 0]); g.add(box(0.18, 0.62, 0.18, L.robe2 && species === "mib_agent" ? L.robe : L.robe, [0, -0.3, 0])); g.add(box(0.16, 0.14, 0.16, L.skin, [0, -0.66, 0])); return g; };
  const armL = arm(-0.34), armR = arm(0.34);
  body.add(armL, armR);
  const leg = (x: number) => { const g = pivot([x, 0.62, 0]); g.add(box(0.2, 0.62, 0.22, species === "mib_agent" ? 0x121216 : 0x3b2a1e, [0, -0.31, 0])); return g; };
  const legL = leg(-0.13), legR = leg(0.13);
  body.add(legL, legR);
  /* the tool, in the right hand */
  let tool: THREE.Object3D | null = null, muzzle: THREE.Object3D | null = null;
  if (L.tool === "pistol") { tool = pivot([0, -0.7, 0.08], box(0.06, 0.12, 0.08, 0x1a1a1a, [0, -0.02, 0]), box(0.06, 0.07, 0.26, 0x222226, [0, 0.06, 0.1])); muzzle = pivot([0, 0.06, 0.24]); tool.add(muzzle); }
  if (L.tool === "sword") tool = pivot([0, -0.7, 0.05], box(0.06, 0.06, 0.22, 0x5a3a20, [0, 0, 0]), box(0.04, 0.9, 0.1, 0xd6dbe0, [0, 0.48, 0.05]));
  if (L.tool === "hammer") tool = pivot([0, -0.7, 0.05], box(0.06, 0.5, 0.06, 0x5a3a20, [0, 0.2, 0]), box(0.22, 0.16, 0.14, 0x3a3a3a, [0, 0.48, 0]));
  if (L.tool === "staff") { tool = pivot([0, -0.7, 0.05], box(0.06, 1.3, 0.06, 0x6b4a2a, [0, 0.35, 0]), box(0.14, 0.14, 0.14, 0x7ad8ff, [0, 1.05, 0])); }
  if (tool) armR.add(tool);
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.05, 0.6), new THREE.MeshBasicMaterial({ color: 0x39ff6a, wireframe: true, transparent: true, opacity: 0.5 }));
  hitbox.position.y = 1.02; hitbox.visible = false; root.add(hitbox);
  return { root, body, head, armL, armR, legL, legR, tool, hitbox, quad: false, muzzle };
}

/** A blocky cow or pig. */
export function buildAnimalRig(species: "cow" | "pig"): Rig {
  const cow = species === "cow", root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hide = cow ? 0x3d2a1e : 0xe7a0a0, spot = cow ? 0xf2efe8 : 0xd88a8a;
  const H = cow ? 0.8 : 0.5;
  body.add(box(cow ? 0.9 : 0.6, cow ? 0.7 : 0.5, cow ? 1.3 : 0.95, hide, [0, H + 0.2, 0]));
  body.add(box(cow ? 0.5 : 0.3, 0.3, 0.02, spot, [cow ? 0.2 : 0.1, H + 0.3, cow ? 0.66 : 0.48]));
  body.add(box(0.02, 0.32, 0.5, spot, [cow ? 0.46 : 0.31, H + 0.25, 0.1]));
  const head = pivot([0, H + 0.35, cow ? 0.7 : 0.5]);
  head.add(box(cow ? 0.5 : 0.48, cow ? 0.5 : 0.44, 0.4, hide, [0, 0, 0.18]));
  head.add(box(cow ? 0.34 : 0.26, cow ? 0.18 : 0.16, 0.08, cow ? 0xd9b49a : 0xf2b4b4, [0, -0.1, 0.41]));
  head.add(box(0.07, 0.07, 0.02, 0x111111, [0.14, 0.09, 0.39])); head.add(box(0.07, 0.07, 0.02, 0x111111, [-0.14, 0.09, 0.39]));
  if (cow) { head.add(box(0.08, 0.12, 0.08, 0xe8e0d0, [0.26, 0.26, 0.12])); head.add(box(0.08, 0.12, 0.08, 0xe8e0d0, [-0.26, 0.26, 0.12])); }
  body.add(head);
  const leg = (x: number, z: number) => { const g = pivot([x, H - 0.05, z]); g.add(box(0.2, H - 0.05, 0.2, hide, [0, -(H - 0.05) / 2, 0])); return g; };
  const lx = cow ? 0.28 : 0.18, lz = cow ? 0.45 : 0.3;
  const legL = leg(-lx, lz), legR = leg(lx, lz), armL = leg(-lx, -lz), armR = leg(lx, -lz);
  body.add(legL, legR, armL, armR);
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(cow ? 0.95 : 0.7, cow ? 1.4 : 0.9, cow ? 1.6 : 1.15), new THREE.MeshBasicMaterial({ color: 0x39ff6a, wireframe: true, transparent: true, opacity: 0.5 }));
  hitbox.position.y = cow ? 0.7 : 0.45; hitbox.visible = false; root.add(hitbox);
  return { root, body, head, armL, armR, legL, legR, tool: null, hitbox, quad: true, muzzle: null };
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Puts a rig in its mob's pose (eased; t is the walk clock). */
export function poseRig(rig: Rig, m: Mob, t: number, dt: number) {
  const k = 1 - Math.exp(-14 * dt);
  const speed = Math.hypot(m.vel[0], m.vel[2]);
  const gait = Math.sin(t * (4 + speed * 2.2)) * clamp(speed / 3, 0, 1) * 0.9;
  if (m.pose === "dead") {
    rig.body.rotation.z = lerp(rig.body.rotation.z, Math.PI / 2, 1 - Math.exp(-5 * dt));
    rig.body.position.y = lerp(rig.body.position.y, rig.quad ? 0.1 : 0.3, k);
    return;
  }
  rig.body.rotation.z = lerp(rig.body.rotation.z, 0, k); rig.body.position.y = lerp(rig.body.position.y, 0, k);
  if (rig.quad) {
    rig.legL.rotation.x = gait; rig.legR.rotation.x = -gait; rig.armL.rotation.x = -gait; rig.armR.rotation.x = gait;
    rig.head.rotation.x = lerp(rig.head.rotation.x, m.state === "flee" || m.state === "panic" ? -0.25 : Math.sin(t * 0.7) * 0.08 + 0.1, k);
    rig.body.rotation.x = lerp(rig.body.rotation.x, m.state === "panic" ? Math.sin(t * 20) * 0.06 : 0, k);
    return;
  }
  rig.legL.rotation.x = gait; rig.legR.rotation.x = -gait;
  /* [left x, left z, right x, right z] shoulder angles per pose */
  let a: [number, number, number, number] = [-gait * 0.8, 0.05, gait * 0.8, -0.05];
  let headX = 0, headY = 0;
  switch (m.pose) {
    case "hands_up": a = [-2.9, 0.25, -2.9, -0.25]; headX = -0.1; break;
    case "radio": a = [-gait * 0.5, 0.05, -2.35, -0.95]; headY = -0.25; headX = 0.12; break; // right hand to the earpiece, head tilted in
    case "aim": a = [-1.45, -0.45, -1.55, 0.05]; break; // two-handed pistol, out in front
    case "swing": { const s = clamp(m.poseT / 0.35, 0, 1); a = [-0.3, 0.05, -2.6 + s * 2.4, -0.1]; break; }
    case "cast": { const s = clamp(m.poseT / 0.5, 0, 1); a = [-1.8 + s * 0.4, 0.3, -2.2 + s * 0.6, -0.2]; break; }
    case "look": headY = Math.sin(t * 1.6) * 0.7; break;
    case "run": a = [-gait * 1.2, 0.1, gait * 1.2, -0.1]; break;
    default: break;
  }
  rig.armL.rotation.x = lerp(rig.armL.rotation.x, a[0], k); rig.armL.rotation.z = lerp(rig.armL.rotation.z, a[1], k);
  rig.armR.rotation.x = lerp(rig.armR.rotation.x, a[2], k); rig.armR.rotation.z = lerp(rig.armR.rotation.z, a[3], k);
  rig.head.rotation.x = lerp(rig.head.rotation.x, headX, k); rig.head.rotation.y = lerp(rig.head.rotation.y, headY, k);
  if (rig.tool) rig.tool.rotation.x = lerp(rig.tool.rotation.x, m.pose === "aim" ? Math.PI / 2 : 0, k);
}

/* — voices: a radio squelch and a short burst of speech-like blips, panned to where the agent stands, plus the words — */

export class MobVoices {
  ctx: AudioContext | null = null;
  speak = true;
  on = true;
  private ensure() {
    if (this.ctx || typeof window === "undefined") return this.ctx;
    const A = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (A) this.ctx = new A();
    return this.ctx;
  }
  unlock() { const c = this.ensure(); if (c && c.state === "suspended") void c.resume(); }
  private chain(cue: ReturnType<typeof voiceCue>) {
    const c = this.ensure(); if (!c) return null;
    const out = c.createGain(); out.gain.value = cue.gain;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cue.lowpass;
    const pan = c.createStereoPanner(); pan.pan.value = cue.pan;
    out.connect(lp).connect(pan).connect(c.destination);
    return { c, out, at: c.currentTime + cue.delay };
  }
  /** The radio call: a squelch, a mumble of voice, a squelch; and the words said aloud (quieter when far). */
  callout(cue: ReturnType<typeof voiceCue>, text: string, pitch = 0.8) {
    if (!this.on) return;
    const ch = this.chain(cue); if (!ch) return;
    const { c, out, at } = ch;
    const squelch = (t0: number) => {
      const n = c.createBufferSource(), buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.09), c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      n.buffer = buf; const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 1.2;
      const g = c.createGain(); g.gain.value = 0.35; n.connect(bp).connect(g).connect(out); n.start(t0);
    };
    squelch(at);
    const words = Math.min(10, Math.max(4, text.split(" ").length));
    for (let i = 0; i < words; i++) {
      const t0 = at + 0.1 + i * 0.11, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(110 + Math.random() * 40, t0);
      f.type = "bandpass"; f.frequency.value = 700 + Math.random() * 900; f.Q.value = 4;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.28, t0 + 0.02); g.gain.linearRampToValueAtTime(0, t0 + 0.09);
      o.connect(f).connect(g).connect(out); o.start(t0); o.stop(t0 + 0.1);
    }
    squelch(at + 0.15 + words * 0.11);
    if (this.speak && typeof speechSynthesis !== "undefined") {
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.volume = clamp(cue.gain * 1.4, 0.08, 1); u.pitch = pitch; u.rate = 1.15;
        speechSynthesis.speak(u);
      } catch { /* no voices here */ }
    }
  }
  /** A gunshot or spell from a mob, panned to where it is. */
  shot(cue: ReturnType<typeof voiceCue>, kind: "gun" | "spell" | "melee") {
    if (!this.on) return;
    const ch = this.chain(cue); if (!ch) return;
    const { c, out, at } = ch;
    if (kind === "spell") {
      const o = c.createOscillator(), g = c.createGain(); o.type = "triangle";
      o.frequency.setValueAtTime(900, at); o.frequency.exponentialRampToValueAtTime(220, at + 0.4);
      g.gain.setValueAtTime(0.25, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.45); o.connect(g).connect(out); o.start(at); o.stop(at + 0.5); return;
    }
    const len = kind === "gun" ? 0.18 : 0.08, n = c.createBufferSource(), buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    n.buffer = buf; const g = c.createGain(); g.gain.value = kind === "gun" ? 0.8 : 0.4;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = kind === "gun" ? 3200 : 1400;
    n.connect(lp).connect(g).connect(out); n.start(at);
  }
}

/* — the lab itself — */

export type LabLine = { t: number; text: string };

export class IntelligentMobsLab {
  readonly mind = new MobMind();
  readonly group = new THREE.Group();
  readonly voices = new MobVoices();
  readonly rigs = new Map<string, Rig>();
  readonly debug: Record<DebugFlag, boolean> = { sight: true, lkp: true, hearing: true, radio: true, hitboxes: false };
  /** the latest callouts and reactions, for the panel */
  readonly log: LabLine[] = [];
  /** damage the mobs have done to you (the sandbox has no player health yet: counted here) */
  hurt = 0;
  private raf = 0;
  private last = 0;
  private clock = 0;
  private lines: THREE.LineSegments;
  private ghosts = new Map<string, THREE.Mesh>();
  private tracers: { obj: THREE.Line; life: number }[] = [];
  private lastEye = new THREE.Vector3(NaN, 0, 0);
  private press = { swing: false, fire: false, ads: false };
  private radioLinks: { a: string; b: string; life: number }[] = [];

  constructor(readonly kit: PlayKit) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6 * 4096), 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(6 * 4096), 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, depthTest: false }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 999;
    this.group.add(this.lines);
    this.group.name = "intelligent-mobs-lab";
    this.bindWorld();
  }

  /** In Play? */
  get live() { return !!ctxOf(this.kit); }

  /** The mind sees the sandbox's own blocks (your placed iron walls block sight too). */
  private bindWorld() {
    const solid = (x: number, y: number, z: number) => { const c = ctxOf(this.kit); return !!c && this.kit.edits.solid(c.world, Math.floor(x), Math.floor(y), Math.floor(z)); };
    this.mind.setWorld({
      blocked: (a, b) => {
        const d = dist(a, b), n = Math.ceil(d / 0.35);
        for (let i = 1; i < n; i++) { const k = i / n; if (solid(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k)) return true; }
        return false;
      },
      groundAt: (x, z) => {
        const c = ctxOf(this.kit); if (!c) return NaN;
        const h = c.world.heightAt(x, z); const base = Number.isFinite(h) ? Math.floor(h) : 0;
        for (let y = base + 4; y > base - 8; y--) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z)) return y;
        return h;
      },
      free: (x, y, z) => !solid(x, y, z) && !solid(x, y + 1, z),
    });
  }

  private addRig(m: Mob) {
    const rig = m.species === "cow" || m.species === "pig" ? buildAnimalRig(m.species) : buildVillagerRig(m.species);
    rig.root.userData.mobId = m.id;
    rig.hitbox.visible = this.debug.hitboxes;
    this.rigs.set(m.id, rig); this.group.add(rig.root);
    rig.root.position.set(...m.pos); rig.root.rotation.y = m.yaw;
  }

  /** Spawns one mob of a kind in front of you (in a ring at `ahead` blocks). */
  spawn(species: Species, ahead = 12, spread = 1) {
    const c = ctxOf(this.kit); if (!c) return null;
    const look = c.camera.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const a = Math.atan2(look.x, look.z) + (this.mind.random() - 0.5) * 1.6 * spread;
    const r = ahead * (0.7 + this.mind.random() * 0.6);
    const x = c.eye.x + Math.sin(a) * r, z = c.eye.z + Math.cos(a) * r;
    const h = c.world.heightAt(x, z), y = Number.isFinite(h) ? h : c.eye.y - 1.62;
    /* they face roughly toward you, idle */
    const m = this.mind.spawn(species, [x, y, z], Math.atan2(c.eye.x - x, c.eye.z - z) + (this.mind.random() - 0.5) * 1.2);
    this.addRig(m);
    return m;
  }

  /** J's test set: 4 civilians, 3 cows, 3 pigs and 3 secret agents (two spawned together, one further off). */
  spawnPreset() {
    if (!this.live) return 0;
    let n = 0;
    for (const { species, count } of PRESET) for (let i = 0; i < count; i++) { if (this.spawn(species, species === "mib_agent" ? 18 + i * 6 : 10, 1)) n++; }
    this.say(`Spawned ${n}: civilians, cows, pigs and 3 secret agents.`);
    return n;
  }
  /** A villager whose role is rolled (secret agents about 1 in 10). */
  spawnRolled() { const s = rollVillagerRole(this.mind.random); this.spawn(s, 10); return s; }

  clear() {
    for (const r of this.rigs.values()) r.root.removeFromParent();
    this.rigs.clear(); this.mind.clear();
    for (const g of this.ghosts.values()) g.removeFromParent();
    this.ghosts.clear();
    this.say("Cleared.");
  }

  setDebug(f: DebugFlag, on: boolean) {
    this.debug[f] = on;
    if (f === "hitboxes") for (const r of this.rigs.values()) r.hitbox.visible = on;
  }

  private say(text: string) { this.log.unshift({ t: this.mind.t, text }); if (this.log.length > 14) this.log.pop(); }

  start() {
    if (this.raf || typeof window === "undefined") return;
    this.last = performance.now();
    window.addEventListener("pointerdown", this.onDown, { capture: true });
    window.addEventListener("pointerup", this.onUp, { capture: true });
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
      const c = ctxOf(this.kit); if (!c) return;
      if (this.group.parent !== c.scene) c.scene.add(this.group);
      this.frame(c, dt);
    };
    this.raf = requestAnimationFrame(tick);
  }
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (typeof window !== "undefined") { window.removeEventListener("pointerdown", this.onDown, { capture: true }); window.removeEventListener("pointerup", this.onUp, { capture: true }); }
  }
  dispose() { this.stop(); this.clear(); this.group.removeFromParent(); this.lines.geometry.dispose(); }

  /* the mouse, read only (never blocks Play's own handling): left fires or swings, right held aims down sights */
  private locked() { return typeof document !== "undefined" && !!document.pointerLockElement; }
  private onDown = (e: PointerEvent) => {
    if (!this.locked()) return;
    if (e.button === 0) { if (this.holding() === "gun") this.press.fire = true; else this.press.swing = true; }
    if (e.button === 2) this.press.ads = true;
  };
  private onUp = (e: PointerEvent) => { if (e.button === 2) this.press.ads = false; };
  private holding(): PlayerSignal["holding"] {
    const k = this.kit.hotbar.held.kind;
    return k === "gun" ? "gun" : k === "hand" || k === "glove" || k === "block" || k === "lantern" || k === "thing" || k === "ring" || k === "power" ? "melee" : "none";
  }

  /** One frame: read you, think, pose, hit, draw the brain. */
  frame(c: PlayCtx, dt: number) {
    this.clock += dt;
    const eye = c.camera.getWorldPosition(new THREE.Vector3()), look = c.camera.getWorldDirection(new THREE.Vector3());
    const moved = Number.isFinite(this.lastEye.x) ? Math.hypot(eye.x - this.lastEye.x, eye.z - this.lastEye.z) / Math.max(dt, 1e-3) : 0;
    this.lastEye.copy(eye);
    const holding = this.holding();
    const p: PlayerSignal = { eye: v3(eye), look: v3(look), holding, ads: holding === "gun" && this.press.ads, swing: this.press.swing, fired: this.press.fire, moving: c.onGround && moved > 1.5 };
    /* your hits land first, so a struck pig knows it this same frame */
    if (p.fired || p.swing) this.playerHits(p);
    this.press.swing = false; this.press.fire = false;
    const events = this.mind.step(dt, p);
    this.react(events, p);
    for (const m of this.mind.mobs) {
      const rig = this.rigs.get(m.id); if (!rig) continue;
      rig.root.position.set(...m.pos); rig.root.rotation.y = m.yaw;
      poseRig(rig, m, this.clock, dt);
      if (m.state === "dead" && m.stateT > 3) { rig.root.removeFromParent(); this.rigs.delete(m.id); this.mind.remove(m.id); this.ghosts.get(m.id)?.removeFromParent(); this.ghosts.delete(m.id); }
    }
    this.draw(p);
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i]!; tr.life -= dt;
      (tr.obj.material as THREE.LineBasicMaterial).opacity = clamp(tr.life / 0.12, 0, 1);
      if (tr.life <= 0) { tr.obj.removeFromParent(); tr.obj.geometry.dispose(); (tr.obj.material as THREE.Material).dispose(); this.tracers.splice(i, 1); }
    }
    for (let i = this.radioLinks.length - 1; i >= 0; i--) { this.radioLinks[i]!.life -= dt; if (this.radioLinks[i]!.life <= 0) this.radioLinks.splice(i, 1); }
  }

  /** Your swing or shot: the nearest mob on the line (and in the clear) takes it. */
  private playerHits(p: PlayerSignal) {
    const reach = p.fired ? 80 : 3.6;
    let best: Mob | null = null, bestD = Infinity;
    for (const m of this.mind.mobs) {
      if (m.state === "dead") continue;
      const quad = m.species === "cow" || m.species === "pig";
      const centre: V3 = [m.pos[0], m.pos[1] + (quad ? 0.6 : 1.0), m.pos[2]];
      const to = sub(centre, p.eye), d = len(to); if (d > reach) continue;
      const along = dot(to, p.look); if (along <= 0) continue;
      const off = Math.sqrt(Math.max(0, d * d - along * along));
      if (off > (p.fired ? (quad ? 0.6 : 0.45) : 0.9)) continue;
      if (along < bestD && !(p.fired && this.mind.sightBlocked(p.eye, centre))) { best = m; bestD = along; }
    }
    if (best) this.mind.hit(best.id, p.fired ? 6 : 4, p.eye);
  }

  private react(events: MobEvent[], p: PlayerSignal) {
    const c = ctxOf(this.kit);
    for (const e of events) {
      const m = this.mind.get(e.id), name = m ? SPECIES[m.species].label : "?";
      if (e.type === "callout") {
        const occluded = this.mind.sightBlocked(p.eye, e.at);
        this.voices.callout(voiceCue(p.eye, p.look, e.at, occluded), e.text);
        for (const to of e.to) this.radioLinks.push({ a: e.id, b: to, life: 2.5 });
        const cue = voiceCue(p.eye, p.look, e.at, occluded);
        this.say(`📻 ${e.text} (${cue.behind ? "behind you" : cue.pan > 0.3 ? "to your right" : cue.pan < -0.3 ? "to your left" : "ahead"}, ${e.to.length} agent${e.to.length === 1 ? "" : "s"} told)`);
      } else if (e.type === "attack" && c) {
        this.voices.shot(voiceCue(p.eye, p.look, e.from, false), e.kind);
        if (e.kind !== "melee") this.tracer(e.from, e.hit ? e.to : [e.to[0] + (Math.random() - 0.5) * 2, e.to[1] + (Math.random() - 0.5) * 1.2, e.to[2] + (Math.random() - 0.5) * 2], e.kind === "spell" ? 0xb07bff : 0xffe08a);
        if (e.hit) { this.hurt += e.damage; this.say(`${name} hit you (−${e.damage}).`); }
      } else if (e.type === "hands_up" || e.type === "flee" || e.type === "panic" || e.type === "scatter" || e.type === "hostile" || e.type === "lost" || e.type === "died") {
        const words: Record<string, string> = { hands_up: "puts their hands up", flee: "turns and runs", panic: "squeals and bolts", scatter: "scatters", hostile: "fights back", lost: "lost sight of you", died: "is down" };
        this.say(`${name} ${words[e.type]}.`);
      }
    }
  }

  private tracer(a: V3, b: V3, colour: number) {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colour, transparent: true }));
    this.group.add(l); this.tracers.push({ obj: l, life: 0.12 });
  }

  /** The brain debug overlay: view cones (green when it sees you), last-known ghost, hearing arcs, radio links. */
  private draw(p: PlayerSignal) {
    const pos = this.lines.geometry.getAttribute("position") as THREE.BufferAttribute, col = this.lines.geometry.getAttribute("color") as THREE.BufferAttribute;
    let n = 0;
    const max = pos.count - 2;
    const seg = (a: V3, b: V3, c: number) => { if (n >= max) return; const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, bl = (c & 255) / 255; pos.setXYZ(n, ...a); col.setXYZ(n++, r, g, bl); pos.setXYZ(n, ...b); col.setXYZ(n++, r, g, bl); };
    for (const m of this.mind.mobs) {
      if (m.state === "dead") continue;
      const r = SPECIES[m.species], e = this.mind.eyeOf(m);
      if (this.debug.sight && m.species !== "pig") {
        const c = m.sees ? 0x39ff6a : m.hostile ? 0xff5a4a : 0x6a8aff, reach = Math.min(r.sight, 14);
        const edge = (s: number): V3 => { const a = m.yaw + s * r.fov * DEG; return [e[0] + Math.sin(a) * reach, e[1], e[2] + Math.cos(a) * reach]; };
        seg(e, edge(-1), c); seg(e, edge(1), c);
        for (let i = 0; i < 8; i++) seg(edge(-1 + (i / 8) * 2), edge(-1 + ((i + 1) / 8) * 2), c);
        if (m.sees) seg(e, p.eye, 0x39ff6a);
      }
      if (this.debug.hearing && m.heard && this.mind.t - m.heard.t < 2) {
        const { bearing, spread } = m.heard, R = 3.2, c = 0xffc04a;
        const pt = (a: number): V3 => [m.pos[0] + Math.sin(a) * R, e[1] - 0.3, m.pos[2] + Math.cos(a) * R];
        for (let i = 0; i < 10; i++) seg(pt(bearing + (-1 + (i / 10) * 2) * spread * DEG), pt(bearing + (-1 + ((i + 1) / 10) * 2) * spread * DEG), c);
        seg([m.pos[0], e[1] - 0.3, m.pos[2]], pt(bearing), c);
      }
      if (this.debug.lkp && m.memory) {
        const mem = m.memory, colour = mem.seen ? 0xff4a4a : mem.via === "radio" ? 0x4ad8ff : 0xffc04a;
        let g = this.ghosts.get(m.id);
        if (!g) { g = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), new THREE.MeshBasicMaterial({ color: colour, wireframe: true, transparent: true, opacity: 0.6, depthTest: false })); this.ghosts.set(m.id, g); this.group.add(g); }
        (g.material as THREE.MeshBasicMaterial).color.setHex(colour);
        g.position.set(mem.pos[0], mem.pos[1] - 0.72, mem.pos[2]); g.visible = !m.sees;
        if (!m.sees) seg(e, mem.pos, colour);
        if (m.goal && m.state === "flank") seg([m.pos[0], m.pos[1] + 0.1, m.pos[2]], [m.goal[0], m.pos[1] + 0.1, m.goal[2]], 0x4ad8ff);
      } else { const g = this.ghosts.get(m.id); if (g) g.visible = false; }
    }
    if (this.debug.radio) for (const l of this.radioLinks) {
      const a = this.mind.get(l.a), b = this.mind.get(l.b); if (!a || !b) continue;
      const ea = this.mind.eyeOf(a), eb = this.mind.eyeOf(b); ea[1] += 0.5; eb[1] += 0.5;
      seg(ea, eb, 0x4ad8ff);
    }
    for (const g of this.ghosts.values()) if (!this.debug.lkp) g.visible = false;
    this.lines.geometry.setDrawRange(0, n);
    pos.needsUpdate = true; col.needsUpdate = true;
  }

  /** A short read-out for the panel. */
  info() {
    return this.mind.mobs.map((m) => ({
      id: m.id, species: m.species, label: SPECIES[m.species].label, state: m.state, pose: m.pose, sees: m.sees, hostile: m.hostile,
      health: Math.max(0, Math.round(m.health)), memory: m.memory ? { via: m.memory.via, age: Math.round((this.mind.t - m.memory.t) * 10) / 10, seen: m.memory.seen } : null,
      flank: m.flankSide,
    }));
  }
}
