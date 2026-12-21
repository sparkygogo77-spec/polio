/**
 * 🌙 MOON_RING_PARITY: one Ring Lab both the game (mc-allin) and the Builder read, plus the Earth → orbit → Moon trip,
 * the Lunar Stalker and the co-op Monolith. Plain data and small step functions, no Three.js, no DOM, so a test, the
 * Builder panel and a future server can all run the very same numbers.
 *
 * Where the numbers come from (read from the mod, `work-moonflight3`, 20 Dec 2026):
 *  - power sliders: `LabSettings.powerTune` ("power.size" / "power.speed" / "power.glow", percent, 25–300, 100 = as made
 *    and then left out of the file) and the power keys of `PowerFeels.Power`.
 *  - keys: `LanternRingClient` / `PanelHost` / `LanternShift` key mappings.
 *  - moon: `moon/MoonSettings` (/moon set <key> <value>), same min, max and step.
 * Powers the mod has no slider row for yet (flight bubble, tether, monolith charge) are marked `inMod: false`, so the
 * export says plainly which rows the game will ignore until it learns them.
 */

/* ───────────── schema ───────────── */

export const RING_CORPS = ["Green Will", "Yellow Fear", "Red Rage", "Blue Hope", "Indigo Compassion", "Violet Love", "Orange Greed", "White Life", "Black/Dark Lantern"] as const;
export type RingCorps = typeof RING_CORPS[number];

export const RING_POWERS = [
  { id: "shield", name: "Construct Shield", inMod: true, modMode: "SHIELD", note: "Will construct: a hard-light wall in front of you." },
  { id: "beam", name: "Beam", inMod: true, modMode: "BEAM", note: "Straight ring beam; also what charges the Monolith." },
  { id: "flight", name: "Flight Bubble", inMod: false, modMode: "FLIGHT", note: "The air bubble round you in flight and in space." },
  { id: "tether", name: "Tether", inMod: false, modMode: "TETHER", note: "A hard-light line that pulls a mob or a friend." },
  { id: "monolith", name: "Monolith Charge", inMod: false, modMode: "BEAM", note: "Beam held on the Monolith; adds charge each second." },
] as const;
export type RingPowerId = typeof RING_POWERS[number]["id"];

/** One power slider, exactly like `LabSettings.setTune`: percent, clamped 25–300, 100 = as made. */
export const TUNE_AXES = ["size", "speed", "glow"] as const;
export type TuneAxis = typeof TUNE_AXES[number];
export const TUNE_RANGE = { min: 25, max: 300, step: 5, start: 100 } as const;

/** The mod's key mappings (Minecraft "key.lanternring.*"), so the Builder shows the same keys. */
export const RING_KEYBINDS = {
  flight: { mod: "key.lanternring.flight", key: "V" },
  ring_wheel: { mod: "key.lanternring.ring_wheel", key: "G" },
  mode_cycle: { mod: "key.lanternring.mode_cycle", key: "CapsLock" },
  lantern: { mod: "key.lanternring.lantern", key: "R" },
  omega_beams: { mod: "key.lanternring.omega_beams", key: "X" },
  power_lab: { mod: "key.lanternring.power_lab", key: "H" },
  lab: { mod: "key.lanternring.lab", key: "K" },
  slide: { mod: "key.lanternring.slide", key: "ShiftLeft" },
} as const;
export type RingKeybind = keyof typeof RING_KEYBINDS;

/** `MoonSettings.Value`: [label, unit, start, min, max, step]. The lab's gravity start is J's 0.22 G (the mod ships 0.35). */
export const MOON_SETTINGS = {
  trip: ["Trip length", "s", 14, 10, 300, 1],
  boost: ["Sprint flies faster", "x", 2.5, 1, 6, 0.5],
  hard: ["Come down hard", "on", 1, 0, 1, 1],
  shock: ["Landing shock", "blocks", 16, 0, 500, 1],
  crater: ["Landing crater", "blocks", 0, 0, 500, 1],
  gravity: ["Moon gravity", "%", 0.22, 0.1, 1, 0.05],
  life: ["Moon creatures", "on", 1, 0, 1, 1],
  fierce: ["Creatures hit this hard", "%", 1, 0, 3, 0.1],
} as const;
export type MoonKey = keyof typeof MOON_SETTINGS;

export const RING_LAB_SCHEMA = {
  schema: "ring-lab",
  version: 1,
  target: "mc-allin",
  corps: RING_CORPS,
  powers: RING_POWERS,
  tune: { axes: TUNE_AXES, ...TUNE_RANGE, key: "<power>.<axis>" },
  keybinds: RING_KEYBINDS,
  moon: MOON_SETTINGS,
} as const;

/* ───────────── state + 1-to-1 JSON ───────────── */

export type RingLabState = {
  corps: RingCorps;
  power: RingPowerId;
  /** "shield.size" → percent; every power × axis is present (100 when untouched). */
  tune: Record<string, number>;
  moon: Record<MoonKey, number>;
  keybinds: Record<RingKeybind, string>;
};

export function initialRingLab(): RingLabState {
  const tune: Record<string, number> = {};
  for (const p of RING_POWERS) for (const a of TUNE_AXES) tune[p.id + "." + a] = TUNE_RANGE.start;
  const moon = {} as Record<MoonKey, number>;
  for (const k of Object.keys(MOON_SETTINGS) as MoonKey[]) moon[k] = MOON_SETTINGS[k][2];
  const keybinds = {} as Record<RingKeybind, string>;
  for (const k of Object.keys(RING_KEYBINDS) as RingKeybind[]) keybinds[k] = RING_KEYBINDS[k].key;
  return { corps: "Green Will", power: "shield", tune, moon, keybinds };
}

/** `LabSettings.setTune`: rounds to the slider step and clamps to 25–300. */
export function clampTune(v: number): number {
  if (!Number.isFinite(v)) return TUNE_RANGE.start;
  return Math.min(TUNE_RANGE.max, Math.max(TUNE_RANGE.min, Math.round(v / TUNE_RANGE.step) * TUNE_RANGE.step));
}

/** What the mod's `MoonSettings.Value.set` would store (it snaps to its own step). 0.22 G becomes 0.2 there. */
export function modMoonValue(key: MoonKey, v: number): number {
  const [, , , min, max, step] = MOON_SETTINGS[key];
  return Math.round(Math.max(min, Math.min(max, Math.round(v / step) * step)) * 1000) / 1000;
}

export function setTune(s: RingLabState, power: RingPowerId, axis: TuneAxis, v: number): RingLabState {
  return { ...s, tune: { ...s.tune, [power + "." + axis]: clampTune(v) } };
}

export type RingLabExport = {
  schema: "ring-lab";
  version: 1;
  saved_from: "Builder";
  /** Same shape as the mod's lantern-lab file: only changed sliders, 100s left out. */
  lab: { powerTune: Record<string, number> };
  /** Same shape as config/lanternring-moon.json (v 2). */
  moon: { v: 2 } & Record<MoonKey, number>;
  builder: { corps: RingCorps; power: RingPowerId; keybinds: Record<RingKeybind, string> };
  /** Rows the game does not read yet. */
  notInMod: string[];
};

export function exportRingLab(s: RingLabState): RingLabExport {
  const powerTune: Record<string, number> = {};
  for (const k of Object.keys(s.tune).sort()) if (s.tune[k] !== TUNE_RANGE.start) powerTune[k] = s.tune[k]!;
  const moon = { v: 2 } as { v: 2 } & Record<MoonKey, number>;
  for (const k of Object.keys(MOON_SETTINGS) as MoonKey[]) moon[k] = Math.round(s.moon[k] * 1000) / 1000;
  return {
    schema: "ring-lab", version: 1, saved_from: "Builder",
    lab: { powerTune }, moon,
    builder: { corps: s.corps, power: s.power, keybinds: { ...s.keybinds } },
    notInMod: RING_POWERS.filter((p) => !p.inMod).map((p) => p.id),
  };
}

/** Reads a Builder export or a bare mod file ({ powerTune } / { lab: { powerTune } } / moon json). Throws on bad rows. */
export function importRingLab(json: unknown, base: RingLabState = initialRingLab()): RingLabState {
  if (!json || typeof json !== "object" || Array.isArray(json)) throw Error("Expected a Ring Lab file");
  const o = json as Record<string, unknown>;
  const out: RingLabState = { ...base, tune: { ...base.tune }, moon: { ...base.moon }, keybinds: { ...base.keybinds } };
  const lab = (o.lab ?? o) as Record<string, unknown>;
  const tune = lab.powerTune as Record<string, unknown> | undefined;
  if (tune !== undefined) {
    if (!tune || typeof tune !== "object") throw Error("powerTune must be an object");
    for (const k of Object.keys(out.tune)) out.tune[k] = TUNE_RANGE.start; // left out = as made
    for (const [k, v] of Object.entries(tune)) {
      const [power, axis] = k.split(".");
      if (!RING_POWERS.some((p) => p.id === power) || !(TUNE_AXES as readonly string[]).includes(axis ?? "")) continue; // other mod rows (drill, saw…) are the game's own
      if (typeof v !== "number" || !Number.isFinite(v) || v < TUNE_RANGE.min || v > TUNE_RANGE.max) throw Error("Invalid " + k);
      out.tune[k] = v;
    }
  }
  const moon = o.moon as Record<string, unknown> | undefined;
  if (moon && typeof moon === "object") for (const k of Object.keys(MOON_SETTINGS) as MoonKey[]) {
    if (!(k in moon)) continue;
    const v = moon[k], [, , , min, max] = MOON_SETTINGS[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw Error("Invalid moon." + k);
    out.moon[k] = v;
  }
  const b = o.builder as Record<string, unknown> | undefined;
  if (b && typeof b === "object") {
    if (b.corps !== undefined) { if (!(RING_CORPS as readonly unknown[]).includes(b.corps)) throw Error("Unknown corps"); out.corps = b.corps as RingCorps; }
    if (b.power !== undefined) { if (!RING_POWERS.some((p) => p.id === b.power)) throw Error("Unknown power"); out.power = b.power as RingPowerId; }
    const kb = b.keybinds as Record<string, unknown> | undefined;
    if (kb && typeof kb === "object") for (const k of Object.keys(RING_KEYBINDS) as RingKeybind[]) if (typeof kb[k] === "string") out.keybinds[k] = kb[k] as string;
  }
  return out;
}

/** The chat commands that put the moon numbers into the game (`/moon set <key> <value>`). */
export function moonCommands(s: RingLabState): string[] {
  return (Object.keys(MOON_SETTINGS) as MoonKey[]).filter((k) => s.moon[k] !== MOON_SETTINGS[k][2] || k === "gravity").map((k) => `/moon set ${k} ${modMoonValue(k, s.moon[k])}`);
}

/* ───────────── Earth → orbit → Moon ───────────── */

export const FLIGHT_PHASES = ["earth", "upper_atmosphere", "orbit", "moon_surface"] as const;
export type FlightPhase = typeof FLIGHT_PHASES[number];

/** Minecraft gravity: 0.08 blocks/tick² = 32 blocks/s². A plain jump rises ~1.25 blocks. */
export const MC_GRAVITY = 32;
export const MC_JUMP_HEIGHT = 1.25;
export const JUMP_SPEED = Math.sqrt(2 * MC_GRAVITY * MC_JUMP_HEIGHT);
/** Heights in blocks above sea level where the sky changes over. */
export const ALTITUDE = { upperAtmosphere: 320, orbit: 2000 } as const;
export const OXYGEN = { max: 100, drainPerSec: 4, refillPerSec: 25, chokeDamagePerSec: 2, bubbleChargePerSec: 1.5 } as const;

export function phaseAt(altitude: number, landedOnMoon: boolean): FlightPhase {
  if (landedOnMoon) return "moon_surface";
  if (altitude >= ALTITUDE.orbit) return "orbit";
  if (altitude >= ALTITUDE.upperAtmosphere) return "upper_atmosphere";
  return "earth";
}

/** Gravity as a share of Earth's, per phase. Orbit is free fall (0), the Moon is the lab's moon.gravity. */
export function gravityFor(phase: FlightPhase, moonGravity: number): number {
  return phase === "earth" ? 1 : phase === "upper_atmosphere" ? 0.6 : phase === "orbit" ? 0 : moonGravity;
}
export function breathable(phase: FlightPhase): boolean { return phase === "earth"; }
/** How high one jump goes under this gravity share (same push as on Earth). */
export function jumpHeight(g: number): number { return g <= 0 ? Infinity : MC_JUMP_HEIGHT / g; }

export type FlightInput = { thrust?: number; jump?: boolean; bubble?: boolean };
export type FlightState = {
  phase: FlightPhase; altitude: number; y: number; vy: number; onGround: boolean;
  gravity: number; oxygen: number; ringCharge: number; health: number; bubble: boolean; contained: boolean;
};

/** One player's vertical trip. Altitude climbs with thrust; reaching the moon lands you on its surface (y = 0 there). */
export class MoonFlight {
  s: FlightState;
  moonGravity: number;
  constructor(moonGravity: number = MOON_SETTINGS.gravity[2]) {
    this.moonGravity = moonGravity;
    this.s = { phase: "earth", altitude: 64, y: 0, vy: 0, onGround: true, gravity: 1, oxygen: OXYGEN.max, ringCharge: 100, health: 20, bubble: false, contained: true };
  }
  /** Thrust past orbit and the trip lands you on the Moon. */
  arrive(): void { this.s.phase = "moon_surface"; this.s.y = 0; this.s.vy = 0; this.s.onGround = true; this.s.gravity = this.moonGravity; }
  step(dt: number, input: FlightInput = {}): FlightState {
    const s = this.s;
    s.bubble = !!input.bubble && s.ringCharge > 0;
    if (s.phase !== "moon_surface") {
      s.altitude = Math.max(0, s.altitude + (input.thrust ?? 0) * dt);
      s.phase = phaseAt(s.altitude, false);
      if (s.altitude >= ALTITUDE.orbit * 3) this.arrive();
    }
    s.gravity = gravityFor(s.phase, this.moonGravity);
    /* jump + fall on the ground you stand on */
    if (input.jump && s.onGround) { s.vy = JUMP_SPEED; s.onGround = false; }
    if (!s.onGround) {
      s.vy -= MC_GRAVITY * s.gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= 0 && s.gravity > 0) { s.y = 0; s.vy = 0; s.onGround = true; }
    }
    /* air: the bubble (ring charge) keeps you breathing off Earth */
    s.contained = breathable(s.phase) || s.bubble;
    if (s.bubble) s.ringCharge = Math.max(0, s.ringCharge - OXYGEN.bubbleChargePerSec * dt);
    if (s.contained) s.oxygen = Math.min(OXYGEN.max, s.oxygen + OXYGEN.refillPerSec * dt);
    else s.oxygen = Math.max(0, s.oxygen - OXYGEN.drainPerSec * dt);
    if (s.oxygen <= 0) s.health = Math.max(0, s.health - OXYGEN.chokeDamagePerSec * dt);
    return s;
  }
}

/* ───────────── Lunar Stalker ───────────── */

/**
 * No air on the Moon: it hunts by feel through the ground. Each noise has a loudness (blocks it carries); the stalker
 * hears it when it is within that reach. Sneaking makes none, walking a little, landings / beams a lot.
 */
export const NOISE = { sneak: 0, walk: 6, sprint: 12, jump_land: 18, beam: 28, monolith: 40 } as const;
export type NoiseKind = keyof typeof NOISE;
export type StalkerMode = "idle" | "listen" | "stalk" | "ambush" | "recover";
export const STALKER = { listenSec: 0.75, speed: 5, ambushRange: 6, lungeSpeed: 16, hitRange: 1.5, damage: 6, recoverSec: 3, forgetSec: 8 } as const;
type V2 = { x: number; z: number };
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export class LunarStalker {
  mode: StalkerMode = "idle";
  pos: V2;
  heard: V2 | null = null;
  target: string | null = null;
  timer = 0;
  sinceHeard = Infinity;
  hits = 0;
  constructor(x = 0, z = 0) { this.pos = { x, z }; }
  /** A noise somewhere; returns true when it was heard. */
  hear(kind: NoiseKind, at: V2, who: string): boolean {
    const reach = NOISE[kind];
    if (reach <= 0 || dist(this.pos, at) > reach || this.mode === "recover") return false;
    this.heard = { ...at }; this.target = who; this.sinceHeard = 0;
    if (this.mode === "idle") { this.mode = "listen"; this.timer = STALKER.listenSec; }
    return true;
  }
  /** Moves and attacks; `players` are live positions. Returns the id of a player it struck this step. */
  step(dt: number, players: Record<string, V2>): string | null {
    this.sinceHeard += dt;
    let struck: string | null = null;
    const moveTo = (p: V2, speed: number) => { const d = dist(this.pos, p); if (d < 1e-6) return; const k = Math.min(1, speed * dt / d); this.pos.x += (p.x - this.pos.x) * k; this.pos.z += (p.z - this.pos.z) * k; };
    switch (this.mode) {
      case "listen": if ((this.timer -= dt) <= 0) this.mode = "stalk"; break;
      case "stalk":
        if (this.sinceHeard > STALKER.forgetSec || !this.heard) { this.mode = "idle"; this.heard = null; this.target = null; break; }
        moveTo(this.heard, STALKER.speed);
        if (dist(this.pos, this.heard) <= STALKER.ambushRange && this.target && players[this.target]) this.mode = "ambush";
        break;
      case "ambush": {
        const p = this.target ? players[this.target] : undefined;
        if (!p) { this.mode = "stalk"; break; }
        moveTo(p, STALKER.lungeSpeed);
        if (dist(this.pos, p) <= STALKER.hitRange) { struck = this.target; this.hits++; this.mode = "recover"; this.timer = STALKER.recoverSec; }
        break;
      }
      case "recover": if ((this.timer -= dt) <= 0) { this.mode = "idle"; this.heard = null; this.target = null; } break;
      default: break;
    }
    return struck;
  }
}

/* ───────────── Co-op Lantern Monolith ───────────── */

export const MONOLITH = { full: 1000, perBeamPerSec: 10, coopBonusPerExtra: 0.25, coopBonusMax: 1.75, decayPerSec: 5, range: 24 } as const;
export type MonolithSnapshot = { tick: number; charge: number; charged: boolean; contributors: Record<string, number> };
export type BeamOn = { player: string; distance: number; tune?: number };

/** A player's beam strength from the lab: average of beam size and glow, as a share of 100%. */
export function beamStrength(s: RingLabState): number {
  return ((s.tune["beam.size"] ?? 100) + (s.tune["beam.glow"] ?? 100)) / 200;
}
export function coopMultiplier(beamers: number): number {
  return beamers <= 1 ? 1 : Math.min(MONOLITH.coopBonusMax, 1 + MONOLITH.coopBonusPerExtra * (beamers - 1));
}

/** Server-side: one copy per world, fed every player's beam that frame; the snapshot is what gets synced. */
export class Monolith {
  tick = 0;
  charge = 0;
  contributors: Record<string, number> = {};
  get charged(): boolean { return this.charge >= MONOLITH.full; }
  /** One server step. Each player counts once per step, however many beams it sends. */
  step(dt: number, beams: BeamOn[]): number {
    this.tick++;
    if (this.charged) return 0;
    const byPlayer = new Map<string, number>();
    for (const b of beams) if (b.distance <= MONOLITH.range) byPlayer.set(b.player, Math.max(byPlayer.get(b.player) ?? 0, Math.max(0.25, Math.min(3, b.tune ?? 1))));
    if (!byPlayer.size) { this.charge = Math.max(0, this.charge - MONOLITH.decayPerSec * dt); return 0; }
    const mult = coopMultiplier(byPlayer.size);
    let gain = 0;
    const room = MONOLITH.full - this.charge;
    const raw = [...byPlayer.values()].reduce((a, t) => a + MONOLITH.perBeamPerSec * t * mult * dt, 0);
    const scale = raw > room ? room / raw : 1;
    for (const [id, t] of byPlayer) {
      const g = MONOLITH.perBeamPerSec * t * mult * dt * scale;
      this.contributors[id] = (this.contributors[id] ?? 0) + g;
      gain += g;
    }
    this.charge = Math.min(MONOLITH.full, this.charge + gain);
    return gain;
  }
  snapshot(): MonolithSnapshot {
    const contributors: Record<string, number> = {};
    for (const k of Object.keys(this.contributors).sort()) contributors[k] = Math.round(this.contributors[k]! * 1000) / 1000;
    return { tick: this.tick, charge: Math.round(this.charge * 1000) / 1000, charged: this.charged, contributors };
  }
  static from(s: MonolithSnapshot): Monolith {
    const m = new Monolith(); m.tick = s.tick; m.charge = s.charge; m.contributors = { ...s.contributors }; return m;
  }
}
