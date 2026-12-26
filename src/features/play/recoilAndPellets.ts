/** Target plane perpendicular to +X. x is screen right (+Y), y is up (+Z), in cm. */
type Pattern = "single" | "buckshot" | "plasma" | "shrapnel";
function profile(label: string, pitchDeg: number, backCm: number, durationMs: number,
  variation: number, bias: number, pattern: Pattern = "single", count = 1,
  radiusCm = 0, spreadCmPerM = 0) {
  return { label, pitchDeg, backCm, durationMs, variation, bias, pattern, count, radiusCm, spreadCmPerM };
}

export const weapons = {
  olympia: profile("Olympia", 10, 8, 390, .42, .22, "buckshot", 10, 9, 5),
  trench: profile("Trench", 7, 6, 320, .31, -.16, "buckshot", 8, 8, 4),
  raygun: profile("Ray Gun", 6, 5, 350, .46, -.24, "plasma", 12, 28),
  frag: profile("Frag", 4, 3, 290, .48, .05, "shrapnel", 18, 12, 38),
  rpg: profile("RPG", 13, 11, 460, .5, -.18, "shrapnel", 18, 16, 32),
  m1911: profile("M1911", 2, 2, 145, .04, .05),
  b23r: profile("B23R", 1.65, 1.8, 128, .16, .045),
  awm: profile("AWM", 4, 4, 195, .035, -.02),
  m16_burst: profile("M16 Burst", 1.3, 1.5, 125, .03, .04),
  deagle: profile("Desert Eagle", 8, 6, 310, .38, .15),
  ak74u: profile("AK-74u", 4, 3, 235, .32, .35),
  rifle: profile("Rifle", 2.4, 2, 185, .12, .08),
  pistol: profile("Pistol", 2, 1.8, 170, .1, -.05),
};
export type Weapon = keyof typeof weapons;

/**
 * 🔫 C117 (J: "super good gun firing realistic feeling recoil and muzzle and gun movement"): how each class of gun answers a
 * shot, on top of its own seeded kick above. One table: the springs, what a string leaves behind, the flash, smoke and brass at
 * the gun, the breath down the sights and how the gun's weight trails your body.
 */
export type GunClass = "pistol" | "smg" | "rifle" | "shotgun" | "sniper" | "special";
export type GunFeel = {
  weight: number; shove: number; damping: number;
  climbDeg: number; climbMax: number; driftDeg: number; side: number; hold: number; recover: number;
  /** How much of the string's climb tips the camera (pistols: a hint, and always under J's pistol shake limit). */
  climbView: number;
  flash: { size: number; ms: number; light: number };
  /** Puffs a shot, and how much one shot heats the barrel (1: it smokes on its own after the string). */
  smoke: number; heat: number;
  /** Down the sights: how far the point of aim breathes (degrees) and breaths a second. */
  breath: { deg: number; hz: number };
  /** The gun trails the hands: how fast it catches up (a second), how far it lags your run and jumps, how far it leans in a strafe. */
  inertia: { follow: number; drag: number; lean: number };
};
const feel = (f: GunFeel) => f;
export const GUN_FEEL: Record<GunClass, GunFeel> = {
  pistol: feel({ weight: 1.12, shove: 1.1, damping: 0.72, climbDeg: 0.32, climbMax: 1.5, driftDeg: 0.1, side: 0.15, hold: 0.09, recover: 9, climbView: 0.12,
    flash: { size: 1, ms: 42, light: 1 }, smoke: 2, heat: 0.09, breath: { deg: 0.02, hz: 0.24 }, inertia: { follow: 26, drag: 0.55, lean: 0.7 } }),
  smg: feel({ weight: 1.18, shove: 1.2, damping: 0.74, climbDeg: 0.3, climbMax: 2.4, driftDeg: 0.16, side: -0.2, hold: 0.1, recover: 7, climbView: 0.3,
    flash: { size: 0.9, ms: 36, light: 0.9 }, smoke: 2, heat: 0.07, breath: { deg: 0.024, hz: 0.24 }, inertia: { follow: 22, drag: 0.75, lean: 0.85 } }),
  rifle: feel({ weight: 0.96, shove: 1, damping: 0.7, climbDeg: 0.42, climbMax: 3, driftDeg: 0.2, side: 0.3, hold: 0.11, recover: 6, climbView: 0.32,
    flash: { size: 1.15, ms: 45, light: 1.2 }, smoke: 3, heat: 0.09, breath: { deg: 0.028, hz: 0.22 }, inertia: { follow: 17, drag: 1, lean: 1 } }),
  shotgun: feel({ weight: 0.68, shove: 0.72, damping: 0.66, climbDeg: 1.1, climbMax: 2.8, driftDeg: 0.25, side: 0.1, hold: 0.14, recover: 4.5, climbView: 0.35,
    flash: { size: 1.55, ms: 60, light: 1.7 }, smoke: 5, heat: 0.34, breath: { deg: 0.03, hz: 0.22 }, inertia: { follow: 15, drag: 1.1, lean: 1.05 } }),
  sniper: feel({ weight: 0.62, shove: 0.7, damping: 0.76, climbDeg: 0.9, climbMax: 1.8, driftDeg: 0.12, side: 0, hold: 0.16, recover: 3.6, climbView: 0.4,
    flash: { size: 1.45, ms: 55, light: 1.6 }, smoke: 4, heat: 0.3, breath: { deg: 0.075, hz: 0.2 }, inertia: { follow: 12, drag: 1.3, lean: 1.15 } }),
  special: feel({ weight: 0.9, shove: 0.85, damping: 0.7, climbDeg: 0.4, climbMax: 1.8, driftDeg: 0.1, side: 0, hold: 0.1, recover: 6, climbView: 0.25,
    flash: { size: 1, ms: 50, light: 1.2 }, smoke: 1, heat: 0.05, breath: { deg: 0.024, hz: 0.24 }, inertia: { follow: 20, drag: 0.8, lean: 0.85 } }),
};
/** The class a gun's name (take and file) and its recoil profile put it in. */
export function gunClassOf(name: string, weapon: Weapon | null = null): GunClass {
  const n = name.toLowerCase();
  if (weapon === "raygun" || weapon === "rpg" || /ray[ _-]?gun|wunder|rail[ _-]?gun|plasma|bfg|thundergun|wavegun|blundergat|paralyzer|shrinkray|sliquifier|winters[ _-]?howl|acidgat|magmagat|jetgun|smaw|rpg|chinalake|m72[ _-]?law|strela|warmachine|grim[ _-]?reaper|crossbow/.test(n)) return "special";
  if (weapon === "awm" || /awm|awp|ballista|dsr|sniper|locus|precision|barrett|m82|m107|kar98|m24(?!\d)|l96|intervention|cheytac|msr|svd|dragunov|psg[-_ ]?1|wa2000|ptrs[-_ ]?41|(?:^|[^a-z0-9])(?:xpr|svu|scavenger)(?![a-z])/.test(n)) return "sniper";
  if (weapon === "olympia" || weapon === "trench" || /olympia|spas|shotgun|trench|r870|m870|remington(?!.*(?:nma|revolver|44|magnum))|krm|ksg|brecci|benelli[ _-]?m4|aa[-_ ]?12|m1216|hs[-_ ]?10|stakeout|(?:^|[^a-z0-9])s12(?![a-z0-9])/.test(n)) return "shotgun";
  if (weapon === "b23r" || weapon === "m1911" || weapon === "pistol" || weapon === "deagle") return "pistol";
  if (weapon === "ak74u" && /74u|aks/.test(n)) return "smg";
  if (/mp5|mp7|mp40|smg|uzi|thompson|vector|peacekeeper|skorpion|pdw|msmc|p90|ak[s_-]*74u|mac[-_ ]?10|mac[-_ ]?11|(?:^|[^a-z0-9])mpl(?![a-z0-9])|kiparis|pm[-_ ]?63|ppsh[-_ ]?41|type[-_ ]?100|chicom|spectre/.test(n)) return "smg";
  if (weapon === "m16_burst" || weapon === "ak74u" || weapon === "rifle" || /an[-_ ]?94|m14|m16|m4(?!\d)|m24[09]|lmg|(?:^|[^a-z0-9])fal(?![a-z0-9])|fn[-_ ]?fal|ar[-_ ]?15|ak[-_ ]?47|scar|famas|garand|galil|xm4|maddox|krig|stg|carbine|rifle|m60|rpk|hk21|g3a3|m27|fg42|qbb|smr|enfield|m1919|gewehr[-_ ]?43|hamr|m8a1|lsat|mtar|swat[-_ ]?556|type[-_ ]?25|(?:^|[^a-z0-9])aug(?![a-z0-9])|commando|mg42|stoner[-_ ]?63|g11|mk48|death[-_ ]?machine/.test(n)) return "rifle";
  return "pistol";
}
/** A class's feel leaning the way this weapon's own profile pulls (an AK walks right, an Olympia too). */
export function gunFeel(name: string, weapon: Weapon | null = null): GunFeel & { kind: GunClass } {
  const kind = gunClassOf(name, weapon), base = GUN_FEEL[kind];
  return { ...base, kind, side: weapon ? Math.max(-1, Math.min(1, base.side * 0.4 + weapons[weapon].bias * 2)) : base.side };
}
/**
 * When and how a gun throws its brass: seconds after the shot (the slide has to be back first; a pump or a bolt throws it when
 * the hand works it, `backAt` from the gun's own clip), or only in the reload (a double barrel, a revolver), or never (plasma).
 */
export function brassPlan(name: string, kind: GunClass, backAt: number | null): { when: "shot"; delay: number } | { when: "reload"; count: number } | { when: "never" } {
  if (kind === "special") return { when: "never" };
  if (/olympia|double.?barrel/i.test(name)) return { when: "reload", count: 2 };
  if (/revolver|python|magnum(?!.*(eagle|deagle))/i.test(name)) return { when: "reload", count: 6 };
  return { when: "shot", delay: Math.max(0.008, Math.min(1.2, backAt ?? (kind === "shotgun" ? 0.03 : 0.018))) };
}
export const KICK_COUNT = 32;
export const CELL_CM = 5;
const CHIP_PERCENT = 10;

function randomStream(weapon: Weapon, seed: number) {
  let state = seed >>> 0;
  for (const c of weapon) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

type Point = { x: number; y: number };

/** Unit disk samples stratified by area, or a ring centred on plasma impact. */
function offsets(weapon: Weapon, seed: number) {
  const { pattern, count } = weapons[weapon];
  const random = randomStream(weapon, seed);
  const phase = random() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    if (pattern === "single") return { x: 0, y: 0 };
    const ring = pattern === "plasma";
    const angle = phase + (ring ? i * 2 * Math.PI / count : i * 2.399963 + random() * .35);
    const r = ring ? 1 : Math.sqrt((i + random()) / count);
    return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
  });
}

/** Combine overlapping hits, including across shots, without over-damaging a cell. */
export function chipCells(hits: readonly Point[]) {
  const cells = new Map<string, Point & { damagePercent: number }>();
  for (const hit of hits) {
    const x = Math.round(hit.x / CELL_CM) || 0;
    const y = Math.round(hit.y / CELL_CM) || 0;
    const key = x + "," + y;
    const damagePercent = Math.min(100, (cells.get(key)?.damagePercent ?? 0) + CHIP_PERCENT);
    cells.set(key, { x, y, damagePercent });
  }
  return Array.from(cells.values());
}

/** For shrapnel, distance starts at the detonation and +X follows the blast axis. */
export function simulateShot(weapon: Weapon, distanceM: number, seed = 0) {
  if (!Number.isFinite(distanceM) || distanceM < 0) throw new RangeError("Invalid target distance");
  const p = weapons[weapon];
  const radius = p.radiusCm + p.spreadCmPerM * distanceM;
  const hits = offsets(weapon, seed).map(({ x, y }) => ({ x: x * radius, y: y * radius }));
  return { hits, cells: chipCells(hits) };
}

const round = (n: number) => Math.round(n * 10000) / 10000 || 0;

/** Sampled local transforms. Slide peaks first, then rotation, then residual climb. */
export function generateKickSequence(weapon: Weapon, seed = 0) {
  const p = weapons[weapon];
  const random = randomStream(weapon, seed);
  const vary = () => (random() * 2 - 1) * p.variation;
  return Array.from({ length: KICK_COUNT }, (_, index) => {
    const pitch = p.pitchDeg * (1 + vary());
    const yaw = pitch * (p.bias + vary());
    const roll = pitch * (vary() - p.bias * .55);
    const back = p.backCm * (1 + vary());
    const durationMs = Math.round(p.durationMs * (1 + vary() * .35));
    const peak = .15 + vary() * .12;
    const frames = Array.from({ length: 33 }, (_, frame) => {
      const t = frame / 32;
      // Fast smooth attack and a longer eased release with a small counter-kick.
      function pulse(at: number) {
        if (t < at) return Math.sin(t / at * Math.PI / 2);
        const u = (t - at) / (1 - at);
        return (1 - u) ** 2 * Math.cos(u * Math.PI);
      }
      return {
        timeMs: round(t * durationMs),
        pitch: round(pitch * pulse(peak)),
        yaw: round(yaw * pulse(peak * 1.3)),
        roll: round(roll * pulse(peak * 1.6)),
        zKickback: round(-back * pulse(peak * .58)),
        muzzleClimb: round(pitch * .32 * pulse(peak * 2.1)),
      };
    });
    return { index, durationMs, frames };
  });
}

/** Bake on demand so importing the solver never allocates the entire animation library. */
export const RECOIL_PELLETS_SIM_SPEC = {
  version: 1,
  kickCount: KICK_COUNT,
  cellCm: CELL_CM,
  chipPercent: CHIP_PERCENT,
  weapons,
  target: "Scale unit offsets by radiusCm + distanceM * spreadCmPerM. x maps to +Y, y to +Z. Round to nearest cell. Cap damage at 100%. Shrapnel starts at detonation.",
  animation: "Interpolate timeMs linearly. Pitch, yaw and roll in degrees. Add zKickback to local X and muzzleClimb to local Z in cm.",
} as const;

export function exportSimSpec(seed = 0) {
  const library = (Object.keys(weapons) as Weapon[]).map(weapon => ({
    weapon,
    kicks: generateKickSequence(weapon, seed).map(kick => ({
      ...kick, unitOffsets: offsets(weapon, seed + kick.index),
    })),
  }));
  return JSON.stringify({ ...RECOIL_PELLETS_SIM_SPEC, seed, library });
}
