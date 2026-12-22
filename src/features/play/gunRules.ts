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

/** Damage at a distance: full to falloff start, a straight line down to damage_min at falloff end, then flat. */
export function damageAt(dist: number, w: GunNumbers, head = false): number {
  const a = w.falloff_start_blocks, b = Math.max(a + 1e-6, w.falloff_end_blocks);
  const t = dist <= a ? 0 : dist >= b ? 1 : (dist - a) / (b - a);
  const d = w.damage + (w.damage_min - w.damage) * t;
  return Math.round(d * (head ? w.headshot_x : 1));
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
  w: GunNumbers;
  /** 🎭 SKINFIT: this gun's own clip lengths (seconds), where they are not the 1911's; a bolt is worked before the next shot. */
  len: Partial<Record<string, number>> = {};
  constructor(w: GunNumbers = GUN_1911) { this.w = w; this.mag = w.magazine; this.reserve = w.reserve; }

  /** Rounds you can fire now (the chamber and the magazine). */
  get loaded() { return this.mag + (this.chambered ? 1 : 0); }
  /** Busy: a reload or an inspect is running (a shot may cut an inspect short). */
  busy() { return this.act === "reload" || this.act === "reload_empty"; }

  /** A trigger pull. Returns what happened. */
  pull(rate = this.w.rpm_max): "shot" | "last" | "dry" | "wait" {
    if (this.busy()) return "wait";
    if (this.clock - this.lastShot + 1e-9 < Math.max(60 / Math.min(rate, this.w.rpm_max), (this.len.g_fire ?? 0) > 0.8 ? this.len.g_fire! : 0)) return "wait";
    if (!this.chambered) { this.start("dry"); return "dry"; }
    this.lastShot = this.clock;
    this.shots++;
    if (this.mag > 0) { this.mag--; this.start("fire"); return "shot"; }
    this.chambered = false;
    this.slideLocked = true;
    this.start("fire_last");
    return "last";
  }

  /** R: a reload when the magazine is not full and rounds are left. True when it started. */
  reload(): boolean {
    if (this.busy() || this.reserve <= 0 || this.mag >= this.w.magazine) return false;
    this.start(this.slideLocked || !this.chambered ? "reload_empty" : "reload");
    return true;
  }

  /** Look the gun over (only when nothing else is going on). */
  inspect(): boolean {
    if (this.act && this.act !== "inspect") return false;
    this.start("inspect");
    return true;
  }

  /** Take the gun in hand again: full magazine, one chambered, the reserve back. */
  private drySeconds = 0;
  get refilling() { return this.drySeconds > 0; }

  stepSandboxAmmo(dt: number) {
    if (this.loaded || this.reserve) this.drySeconds = 0;
    else if ((this.drySeconds += dt) >= 1.5) this.refill();
  }

  refill() { this.drySeconds = 0; this.lastShot = -1e9; this.mag = this.w.magazine; this.chambered = true; this.slideLocked = false; this.reserve = this.w.reserve; this.act = null; this.t = 0; }

  private start(a: GunAct) { this.act = a; this.t = 0; this.starts++; }

  /** Time passes. Returns the sounds whose moment came in this step. */
  step(dt: number, elapsed = dt): string[] {
    this.clock += elapsed;
    if (!this.act) return [];
    const clip = `g_${this.act}` as keyof typeof CLIP_S;
    const t0 = this.t, t1 = (this.t += dt);
    const out: string[] = [];
    const marks = this.marks(clip);
    for (const [name, at] of Object.entries(marks ?? {})) if (at >= t0 && at < t1 && name !== "shot") out.push(name);
    /* the magazine goes in at mag_in: the rounds move then */
    const magIn = marks?.mag_in;
    if (magIn !== undefined && magIn >= t0 && magIn < t1) {
      const take = Math.min(this.w.magazine - this.mag, this.reserve);
      this.mag += take; this.reserve -= take;
    }
    const slideHome = marks?.slide_home;
    if (this.busy() && !this.chambered && slideHome !== undefined && slideHome >= t0 && slideHome < t1 && this.mag > 0) { this.mag--; this.chambered = true; this.slideLocked = false; }
    if (t1 >= (this.len[clip] ?? CLIP_S[clip] ?? 0)) { this.act = null; this.t = 0; }
    return out;
  }
}

/**
 * The kick: a shot throws the view up and a little sideways and the hand back and up; both spring home. Aiming down
 * the sights kicks less. Numbers in degrees and blocks.
 */
export class Recoil {
  pitch = 0; yaw = 0; back = 0; up = 0; roll = 0;
  private vp = 0; private vy = 0; private vb = 0; private vu = 0; private vr = 0;
  /** `by`: how hard this gun kicks against the plain 1911 (🎛 SANDGUN2: its card's degrees up, times the anvil's Kick). */
  /** 💥 BLAST96: `shape` (from `shotPattern.ts`'s kick table) leans the kick: more rise, more push back, more roll. */
  kick(aim: number, rand: () => number = Math.random, by = 1, shape?: { rise: number; back: number; roll: number }) {
    const k = (1 - 0.45 * aim) * by;
    const rise = k * (shape?.rise ?? 1);
    // Cap the combined impulse of burst clips and rapid fire.
    this.vp = Math.min(560, this.vp + 260 * rise);
    this.vy += (rand() - 0.5) * 52 * k;
    // The receiver hits the shoulder before the muzzle reaches peak climb.
    this.vb = Math.min(12, this.vb + 6.3 * k * (shape?.back ?? 1));
    this.vu = Math.min(2, this.vu + 0.88 * rise);
    this.vr += (rand() - 0.3) * 75 * k * (shape?.roll ?? 1);
  }
  /** Exact critically damped spring. An impulse peaks at 1/rate seconds, even across slow frames. */
  step(dt: number) {
    const spring = (x: number, v: number, rate: number): [number, number] => {
      const decay = Math.exp(-rate * dt), travel = (v + rate * x) * dt;
      return [(x + travel) * decay, (v - rate * travel) * decay];
    };
    [this.pitch, this.vp] = spring(this.pitch, this.vp, 24);
    [this.yaw, this.vy] = spring(this.yaw, this.vy, 21);
    [this.back, this.vb] = spring(this.back, this.vb, 42);
    [this.up, this.vu] = spring(this.up, this.vu, 26);
    [this.roll, this.vr] = spring(this.roll, this.vr, 22);
    return this.moving();
  }
  cameraGain(aim: number, quick = 0) {
    return 0.24 * (1 - 0.35 * aim) / (1 + Math.max(0, quick - 1) * 0.35);
  }
  moving() {
    return Math.max(...[this.pitch, this.vp, this.yaw, this.vy, this.back, this.vb, this.up, this.vu, this.roll, this.vr].map(Math.abs)) > 1e-3;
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
