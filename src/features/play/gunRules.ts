/**
 * 🔫 GUN1911B (J, 11 Dec 2026: "id want a nice silver or standard clean looking metal looking 1911 that has 1st person
 * full effects while shooting"): the 1911 in your hand in sandbox Play, as numbers only: the magazine and the chamber,
 * what a trigger pull does, the reloads, damage over distance, the recoil kick and the aim.
 *
 * No imports: tests/gun1911b.mjs runs this file as it is.
 *
 * A 1911 is semi-automatic: one shot per pull. Eight in the magazine and one in the chamber. The last shot locks the slide
 * back; a reload then drops the slide (the empty reload, longer). A reload with a round still in the chamber keeps it.
 */

/** The card's `weapon` numbers (🔫 GUN1911 cards: creatures/gun1911b/gun1911b_<T>.card.json). */
export type GunNumbers = {
  /** A rifle's listed capacity includes the round already chambered. */
  includesChamber?: boolean;
  magazine: number; reserve: number; damage: number; damage_min: number;
  falloff_start_blocks: number; falloff_end_blocks: number; headshot_x: number; sound_range_blocks: number; rpm_max: number;
};
export const GUN_1911: GunNumbers = {
  magazine: 8, reserve: 32, damage: 40, damage_min: 25, falloff_start_blocks: 12, falloff_end_blocks: 30, headshot_x: 2, sound_range_blocks: 48, rpm_max: 625,
};

/** The clips on every 1911 take (seconds), as the cards list them. */
export const CLIP_S = { g_fire: 13 / 30, g_fire_last: 13 / 30, g_dry: 10 / 30, g_reload: 60 / 30, g_reload_empty: 75 / 30, g_inspect: 90 / 30 } as const;
/** When in a clip each sound plays (seconds), from the cards' `sounds`. */
export const CLIP_SOUNDS: Record<string, Record<string, number>> = {
  g_fire: { shot: 1 / 30 },
  g_fire_last: { shot: 1 / 30, slide_lock: 3 / 30 },
  g_dry: { dry_click: 1 / 30 },
  g_reload: { mag_release: 8 / 30, mag_out: 11 / 30, mag_in: 42 / 30 },
  g_reload_empty: { mag_release: 8 / 30, mag_out: 11 / 30, mag_in: 42 / 30, slide_release: 51 / 30, slide_home: 54 / 30 },
};

export type GunAct = "fire" | "fire_last" | "dry" | "reload" | "reload_empty" | "inspect" | null;

/** Damage at a distance: full to falloff start, a straight line down to damage_min at falloff end, then flat.
 *  Always a finite whole number: a distance that is no number counts as point blank. */
export function damageAt(dist: number, w: GunNumbers, head = false): number {
  if (!Number.isFinite(dist)) dist = 0;
  const a = w.falloff_start_blocks, b = Math.max(a + 1e-6, w.falloff_end_blocks);
  const t = dist <= a ? 0 : dist >= b ? 1 : (dist - a) / (b - a);
  const d = w.damage + (w.damage_min - w.damage) * t;
  const hit = Math.round(d * (head ? w.headshot_x : 1));
  return Number.isFinite(hit) ? hit : 0;
}

/** How loud the shot is at a distance (1 at the gun, 0 at the sound range and past it). */
export function heardAt(dist: number, w: GunNumbers): number {
  return Math.max(0, 1 - dist / Math.max(1, w.sound_range_blocks)) ** 2;
}

/** The gun's state: rounds, slide, and what it is doing now. */
export class GunState {
  mag: number;
  chambered = true;
  reserve: number;
  slideLocked = false;
  /** The clip playing (null: held at rest) and how long it has run. */
  act: GunAct = null;
  t = 0;
  shots = 0;
  /** Counts clip starts (a second shot restarts the fire clip). */
  starts = 0;
  /** 🔊 SOUNDEAR: this gun's own marks (seconds), where they are not the 1911's: the magazine goes in when the model's does. */
  when: Partial<Record<string, Record<string, number>>> | null = null;
  private marks(clip: string) {
    const marks = this.when?.[clip] ?? CLIP_SOUNDS[clip];
    if (clip !== "g_reload" && clip !== "g_reload_empty") return marks;
    // Short round clips can end before the stock mag-in or chamber cue.
    const duration = this.len[clip] || CLIP_S[clip];
    const cues = { ...CLIP_SOUNDS[clip], ...marks };
    if (cues.mag_in! >= duration || (cues.slide_home ?? 0) >= duration) {
      const ratio = duration / CLIP_S[clip];
      for (const [name, time] of Object.entries(CLIP_SOUNDS[clip]!)) cues[name] = time * ratio;
    }
    return cues;
  }
  private lastShot = -1e9;
  private clock = 0;
  /** Real seconds the last step took: the most a late shot may carry over. */
  private lastStep = 0;
  w: GunNumbers;
  /** 🎭 SKINFIT: this gun's own clip lengths (seconds), where they are not the 1911's; a bolt is worked before the next shot. */
  len: Partial<Record<string, number>> = {};
  constructor(w: GunNumbers = GUN_1911) { this.w = w; this.mag = this.magLimit; this.reserve = w.reserve; }

  get magLimit() { return this.w.magazine - (this.w.includesChamber && this.chambered ? 1 : 0); }

  /** Rounds you can fire now (the chamber and the magazine). */
  get loaded() { return this.mag + (this.chambered ? 1 : 0); }
  /** Busy: a reload or an inspect is running (a shot may cut an inspect short). */
  busy() { return this.act === "reload" || this.act === "reload_empty"; }

  /** A trigger pull. Returns what happened. */
  pull(rate = this.w.rpm_max): "shot" | "last" | "dry" | "wait" {
    if (this.busy()) return "wait";
    /* a bolt or a pump is worked before the next shot */
    const worked = (this.len.g_fire ?? 0) > 0.8 ? this.len.g_fire! : 0;
    const gap = Math.max(60 / Math.min(rate, this.w.rpm_max), worked), due = this.lastShot + gap, late = this.clock - due;
    if (late < -1e-9) return "wait";
    if (!this.chambered) { this.start("dry"); return "dry"; }
    /* A shot that fell due inside the last frame counts from then, so the rate holds at any frame rate. Later than that (or a
       whole gap late) it counts from now: a pause never banks shots. A bolt always gets its full clip. */
    this.lastShot = !worked && late <= this.lastStep + 1e-9 && late < gap - 1e-9 ? due : this.clock;
    this.shots++;
    if (this.mag > 0) { this.mag--; this.start("fire"); return "shot"; }
    this.chambered = false;
    this.slideLocked = true;
    this.start("fire_last");
    return "last";
  }

  /** R: a reload when the magazine is not full and rounds are left. True when it started. */
  reload(): boolean {
    if (this.busy()) return false;
    /* 🔫 C117: a full magazine over an empty chamber (a reload put away before the slide went home) is racked, not refused */
    if (!this.chambered && this.mag > 0) { this.start("reload_empty"); return true; }
    if (this.reserve <= 0 || this.mag >= this.magLimit) return false;
    this.start(this.slideLocked || !this.chambered ? "reload_empty" : "reload");
    return true;
  }

  /** Look the gun over (only when nothing else is going on). */
  inspect(): boolean {
    if (this.act && this.act !== "inspect") return false;
    this.start("inspect");
    return true;
  }

  /** 🔫 C117: what it is doing stops here (the gun is put away, or the sights come up in a look over). Rounds stay as they are:
   *  a magazine that went in is in; one that had not is still in the pouch. */
  cancel() { this.act = null; this.t = 0; }

  /** Take the gun in hand again: full magazine, one chambered, the reserve back. */
  private drySeconds = 0;
  get refilling() { return this.drySeconds > 0; }

  stepSandboxAmmo(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (this.loaded || this.reserve) this.drySeconds = 0;
    else if ((this.drySeconds += dt) >= 1.5) this.refill();
  }

  refill() { this.drySeconds = this.lastStep = 0; this.lastShot = -1e9; this.chambered = true; this.mag = this.magLimit; this.slideLocked = false; this.reserve = this.w.reserve; this.act = null; this.t = 0; }

  private start(a: GunAct) { this.act = a; this.t = 0; this.starts++; }

  /** Time passes. Returns the sounds whose moment came in this step. */
  step(dt: number, elapsed = dt): string[] {
    /* one bad frame time would stay in the clocks: a reload would never end, no shot would come again */
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    if (!Number.isFinite(elapsed) || elapsed < 0) elapsed = 0;
    this.clock += elapsed;
    this.lastStep = elapsed;
    if (!this.act) return [];
    const clip = `g_${this.act}` as keyof typeof CLIP_S;
    const t0 = this.t, t1 = (this.t += dt);
    const out: string[] = [];
    const marks = this.marks(clip);
    for (const [name, at] of Object.entries(marks ?? {})) if (at >= t0 && at < t1 && name !== "shot") out.push(name);
    /* the magazine goes in at mag_in: the rounds move then */
    const magIn = marks?.mag_in;
    if (magIn !== undefined && magIn >= t0 && magIn < t1) {
      const take = Math.min(this.magLimit - this.mag, this.reserve);
      this.mag += take; this.reserve -= take;
    }
    const slideHome = marks?.slide_home;
    if (this.busy() && !this.chambered && slideHome !== undefined && slideHome >= t0 && slideHome < t1 && this.mag > 0) { this.mag--; this.chambered = true; this.slideLocked = false; }
    if (t1 >= (this.len[clip] ?? CLIP_S[clip] ?? 0)) { this.act = null; this.t = 0; }
    return out;
  }
}

/** 🔫 C117: how one class of gun answers a shot (the table is `GUN_FEEL` in recoilAndPellets.ts). */
export type RecoilFeel = {
  /** Spring speed against the plain 1911 (a light pistol snaps back over 1, a shotgun rolls back under it) for the muzzle, and for the shove into the hand. */
  weight: number; shove: number;
  /** Under 1 it settles a little past home before it is still. */
  damping: number;
  /** Degrees a round of a string leaves behind, the most of it, how far it walks sideways and to which side (-1..1). */
  climbDeg: number; climbMax: number; driftDeg: number; side: number;
  /** Seconds after a shot before the climb lets go, then how fast (a second). */
  hold: number; recover: number;
};
/** A damping the bouncing spring can use: at 1 and over it would divide by zero, so it stops just short (as does one that is no number). */
const dampingOf = (z: number) => (Number.isFinite(z) ? Math.max(0, Math.min(0.999, z)) : 0.999);
/** A weight the spring can use: one that is no number, or not over zero, is the plain 1911's. */
const weightOf = (w: number) => (Number.isFinite(w) && w > 0 ? w : 1);
/** What an impulse is multiplied by so a spring of this weight and damping peaks where the plain 1911's does. */
export function springGain(weight: number, damping: number) {
  const z = dampingOf(damping), peak = Math.exp(-z / Math.sqrt(1 - z * z) * Math.acos(z));
  return weightOf(weight) * Math.exp(-1) / peak;
}

/**
 * 🔫 C117: when a gun's own reload clip takes the magazine out, seats the new one and lets the slide go (seconds), read off the
 * clip's moving parts, so the hand, the rounds and the sounds follow this model and not the 1911's timings. Null: no magazine
 * (or shell) in the clip that leaves and comes home.
 */
export type ClipLike = { duration: number; tracks: readonly { name: string; times: ArrayLike<number>; values: ArrayLike<number> }[] };
const MAG_TRACK = /(?:^|[/.:])(?:g_)?(?:mag|magazine|shell)\.position$/i;
export const SLIDE_TRACK = /(?:^|[/.:])(?:g_)?(?:slide|bolt|bolt_carrier|charging_handle|cocking_handle|pump_forend|pump)\.position$/i;
/** How far (metres) each key of a position track is from key `from`. */
const awayFrom = (t: ClipLike["tracks"][number], from: number) => Array.from(t.times, (_, i) => Math.hypot(...[0, 1, 2].map((a) => t.values[i * 3 + a]! - t.values[from * 3 + a]!)));
export function reloadMarks(clip: ClipLike): Record<string, number> | null {
  const mag = clip.tracks.find((t) => MAG_TRACK.test(t.name)); if (!mag || mag.times.length < 3) return null;
  const away = awayFrom(mag, 0), last = away.length - 1, out = away.findIndex((d) => d > 0.006);
  if (out < 1 || away[last]! > 0.006) return null;
  let home = last; while (home > 0 && away[home - 1]! <= 0.006) home--;
  const mag_out = mag.times[out]!, mag_in = mag.times[home]!;
  if (!(mag_in > mag_out) || Math.max(...away) < 0.03) return null;
  const marks: Record<string, number> = { mag_release: Math.max(0.02, mag_out - 0.07), mag_out, mag_in };
  let best: { release: number; at: number; far: number } | null = null;
  for (const t of clip.tracks) {
    if (!SLIDE_TRACK.test(t.name)) continue;
    const end = t.times.length - 1, d = awayFrom(t, end), far = Math.max(...d); if (far < 0.01) continue;
    let closed = end; while (closed > 0 && d[closed - 1]! < far * 0.15) closed--;
    let open = closed; while (open > 0 && d[open]! < far * 0.85) open--;
    const release = t.times[open]!, at = t.times[closed]!;
    if (at > mag_in && far > (best?.far ?? 0)) best = { release: Math.max(mag_in, release), at, far };
  }
  if (best) { marks.slide_release = Math.min(best.release, best.at - 0.005); marks.slide_home = best.at; }
  return marks;
}

/**
 * The kick: a shot throws the view up and a little sideways and the hand back and up; both spring home. Aiming down
 * the sights kicks less. Numbers in degrees and blocks.
 */
export class Recoil {
  pitch = 0; yaw = 0; back = 0; up = 0; roll = 0; side = 0;
  /** 🔫 C117: the gun's class (`recoilAndPellets.ts` GUN_FEEL). Null: the plain critically damped 1911 springs. */
  feel: RecoilFeel | null = null;
  /** What a string of shots leaves behind (degrees): the muzzle walks up and to its own side, then eases home once you let go. */
  climb = 0; drift = 0;
  /** Shots in this string, and the seconds since the last. */
  string = 0; private since = 1e9;
  private vp = 0; private vy = 0; private vb = 0; private vu = 0; private vr = 0; private vs = 0;
  reset() {
    this.pitch = this.yaw = this.back = this.up = this.roll = this.side = 0;
    this.climb = this.drift = this.string = 0; this.since = 1e9;
    this.vp = this.vy = this.vb = this.vu = this.vr = this.vs = 0;
  }
  /** `by`: how hard this gun kicks against the plain 1911 (🎛 SANDGUN2: its card's degrees up, times the anvil's Kick). */
  /** 💥 BLAST96: `shape` (from `shotPattern.ts`'s kick table) leans the kick: more rise, more push back, more roll. */
  kick(aim: number, rand: () => number = Math.random, by = 1, shape?: { rise: number; back: number; roll: number }) {
    const a = Number.isFinite(aim) ? Math.max(0, Math.min(1, aim)) : 0;
    const scale = Number.isFinite(by) && by >= 0 ? Math.min(20, by) : 1;
    const sample = () => { const v = rand(); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.5; };
    const sRise = Number.isFinite(shape?.rise) && shape!.rise >= 0 ? Math.min(10, shape!.rise) : 1;
    const sBack = Number.isFinite(shape?.back) && shape!.back >= 0 ? Math.min(10, shape!.back) : 1;
    const sRoll = Number.isFinite(shape?.roll) && shape!.roll >= 0 ? Math.min(10, shape!.roll) : 1;
    const k = (1 - 0.45 * a) * scale;
    const rise = k * sRise;
    const f = this.feel;
    if (f) {
      const hold = Number.isFinite(f.hold) && f.hold >= 0 ? f.hold : 0.1;
      const climbMax = Number.isFinite(f.climbMax) && f.climbMax > 1e-6 ? f.climbMax : 1e-6;
      const climbDeg = Number.isFinite(f.climbDeg) ? f.climbDeg : 0;
      const driftDeg = Number.isFinite(f.driftDeg) ? f.driftDeg : 0;
      const bias = Number.isFinite(f.side) ? Math.max(-1, Math.min(1, f.side)) : 0;
      if (this.since > hold + 0.3) this.string = 0;
      /* the first round barely moves it, the next ones add up to the class's most */
      const room = 1 - Math.min(1, this.climb / climbMax);
      this.climb = Math.max(0, Math.min(climbMax, this.climb + climbDeg * rise * room * (this.string ? 1 : 0.6)));
      this.drift += driftDeg * k * (bias + 0.8 * Math.sin(this.string * 1.15 + 0.5));
      this.drift = Math.max(-climbMax * 0.6, Math.min(climbMax * 0.6, this.drift));
      this.string++; this.since = 0;
    }
    const rYaw = sample(), rRoll = sample();
    // Cap the combined impulse of burst clips and rapid fire.
    this.vp = Math.min(560, this.vp + 260 * rise);
    this.vy = Math.max(-180, Math.min(180, this.vy + (rYaw - 0.5) * 52 * k));
    // The receiver hits the shoulder before the muzzle reaches peak climb.
    this.vb = Math.min(12, this.vb + 6.3 * k * sBack);
    this.vu = Math.min(2, this.vu + 0.88 * rise);
    this.vr = Math.max(-220, Math.min(220, this.vr + (rRoll - 0.3) * 75 * k * sRoll));
    // Subtle lateral impulse tied to horizontal kick variance (0 when centered).
    this.vs = Math.max(-0.8, Math.min(0.8, this.vs + (rYaw - 0.5) * 0.16 * k));
  }
  /** A small knock with no shot behind it (the hammer falling on nothing, a slide going home): degrees a second. */
  jolt(pitch: number, back = 0) {
    if (Number.isFinite(pitch)) this.vp = Math.max(-560, Math.min(560, this.vp + pitch));
    if (Number.isFinite(back)) this.vb = Math.max(-12, Math.min(12, this.vb + back));
  }
  /** Exact critically damped spring. An impulse peaks at 1/rate seconds, even across slow frames. With a class's `feel`
   *  the spring has that class's weight and settles a touch past home; its peak stays the tuned one. */
  step(dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return this.moving();
    const f = this.feel;
    if (f) {
      const hold = Number.isFinite(f.hold) && f.hold >= 0 ? f.hold : 0.1;
      const recover = Number.isFinite(f.recover) && f.recover > 0 ? f.recover : 6;
      this.since += dt;
      const over = Math.max(0, Math.min(dt, this.since - hold));
      const home = Math.exp(-recover * over);
      this.climb *= home; this.drift *= home;
      if (this.climb < 1e-3) this.climb = 0;
      if (Math.abs(this.drift) < 1e-3) this.drift = 0;
      const go = (x: number, v: number, base: number, weight: number): [number, number] => {
        const w = base * weightOf(weight), z = dampingOf(f.damping), wd = w * Math.sqrt(1 - z * z), gain = springGain(weight, z);
        /* velocities are kept as the plain spring's would be, so `kick` needs no class of its own */
        const v0 = v * gain, decay = Math.exp(-z * w * dt), c = Math.cos(wd * dt), n = Math.sin(wd * dt), b = (v0 + z * w * x) / wd;
        const x1 = decay * (x * c + b * n);
        return [x1, (decay * (b * wd * c - x * wd * n) - z * w * x1) / gain];
      };
      [this.pitch, this.vp] = go(this.pitch, this.vp, 24, f.weight);
      [this.yaw, this.vy] = go(this.yaw, this.vy, 21, f.weight);
      [this.back, this.vb] = go(this.back, this.vb, 42, f.shove);
      [this.up, this.vu] = go(this.up, this.vu, 26, f.weight);
      [this.roll, this.vr] = go(this.roll, this.vr, 22, f.weight);
      [this.side, this.vs] = go(this.side, this.vs, 34, f.shove);
      return this.moving();
    }
    const spring = (x: number, v: number, rate: number): [number, number] => {
      const decay = Math.exp(-rate * dt), travel = (v + rate * x) * dt;
      return [(x + travel) * decay, (v - rate * travel) * decay];
    };
    [this.pitch, this.vp] = spring(this.pitch, this.vp, 24);
    [this.yaw, this.vy] = spring(this.yaw, this.vy, 21);
    [this.back, this.vb] = spring(this.back, this.vb, 42);
    [this.up, this.vu] = spring(this.up, this.vu, 26);
    [this.roll, this.vr] = spring(this.roll, this.vr, 22);
    [this.side, this.vs] = spring(this.side, this.vs, 34);
    return this.moving();
  }
  cameraGain(aim: number, quick = 0) {
    return 0.24 * (1 - 0.35 * aim) / (1 + Math.max(0, quick - 1) * 0.35);
  }
  moving() {
    return Math.max(...[this.pitch, this.vp, this.yaw, this.vy, this.back, this.vb, this.up, this.vu, this.roll, this.vr, this.side, this.vs, this.climb, this.drift].map(Math.abs)) > 1e-3;
  }
}

/** How far a shot may stray (degrees): little aimed, more from the hip, more again moving. */
export function spreadDeg(aim: number, moving: boolean, shotsQuick: number): number {
  return (1.6 * (1 - aim) + 0.12 * aim) * (moving ? 1.6 : 1) + Math.min(1.2, shotsQuick * 0.25) * (1 - 0.6 * aim);
}

/** The six takes of round gun1911b-1: what J picks between. */
export const GUN_TAKES: { take: string; title: string; sounds: string }[] = [
  { take: "A", title: "Big blocks", sounds: "A" },
  { take: "B", title: "Fine blocks", sounds: "B" },
  { take: "C", title: "Micro blocks", sounds: "C" },
  { take: "D", title: "Sharp plates", sounds: "D" },
  { take: "E", title: "Chamfered plates", sounds: "E" },
  { take: "F", title: "Rounded plates", sounds: "D" },
];
