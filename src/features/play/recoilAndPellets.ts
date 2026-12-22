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
