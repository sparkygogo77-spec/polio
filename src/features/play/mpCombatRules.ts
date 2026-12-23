/** Multiplayer damage is independent of the sandbox's mob wound effects.
 * All times are milliseconds, damage is HP, and fractions are in [0, 1]. */
export const HIT_ZONES = ["head", "upper_chest", "lower_torso", "arm", "leg"] as const;
export type HitZone = typeof HIT_ZONES[number];
export const SOFT_BLOCKS = ["wood_planks", "logs", "glass", "leaves", "wool", "drywall"] as const;
export const HARD_BLOCKS = ["obsidian", "iron_block", "stone_bricks", "bedrock", "reinforced_steel"] as const;
export type SoftBlock = typeof SOFT_BLOCKS[number];
export type BlockRule = { enabled: boolean; retention: number; maxThickness: number };
export type GunRules = {
  bulletPowerScale: number;
  /** Absolute fractions of original power after one, two, ... bodies. */
  collateralRetention: number[];
  blocks: Record<SoftBlock, BlockRule>;
};
export type SkillCeilingConfig = {
  antiOneShotCap: number;
  headshotSkillMultiplier: number;
  evasionStrafeBoost: number;
  turnSnapGrace: number;
};
export type MpCombatRules = {
  playerMaxHp: number; playerMaxHearts: number; bulletsToKillBody: number;
  hitZones: Record<HitZone, number>;
  flinchKick: number; movementSlowOnHit: number;
  skill: SkillCeilingConfig;
  guns: Record<string, GunRules>;
};

export const SKILL_PRESETS = {
  classic: { antiOneShotCap: 1, headshotSkillMultiplier: 1, evasionStrafeBoost: 0, turnSnapGrace: 0 },
  balanced: { antiOneShotCap: 0.65, headshotSkillMultiplier: 1.25, evasionStrafeBoost: 0.25, turnSnapGrace: 450 },
  agility: { antiOneShotCap: 0.45, headshotSkillMultiplier: 1.5, evasionStrafeBoost: 0.4, turnSnapGrace: 600 },
} satisfies Record<string, SkillCeilingConfig>;

/** Matches the Java mod: one log costs a bullet as much as four planks. */
const PLANK_RETENTION = 0.65, LOG_DENSITY = 4;

function gun(bulletPowerScale: number, collateralRetention: number[]): GunRules {
  return {
    bulletPowerScale, collateralRetention,
    blocks: {
      // Four times a log's cap, so four planks match one log even on an angled shot.
      wood_planks: { enabled: true, retention: PLANK_RETENTION, maxThickness: 1.5 * LOG_DENSITY },
      // Half a block over one log: a shot is never quite level, so a cap of 1 would never let it through.
      logs: { enabled: true, retention: PLANK_RETENTION ** LOG_DENSITY, maxThickness: 1.5 },
      glass: { enabled: true, retention: 0.9, maxThickness: 2 },
      leaves: { enabled: true, retention: 0.95, maxThickness: 4 },
      wool: { enabled: true, retention: 0.8, maxThickness: 2 },
      drywall: { enabled: true, retention: 0.75, maxThickness: 2 },
    },
  };
}

export const DEFAULT_COMBAT: MpCombatRules = {
  playerMaxHp: 100, playerMaxHearts: 20, bulletsToKillBody: 5,
  hitZones: { head: 1.5, upper_chest: 1, lower_torso: 0.95, arm: 0.75, leg: 0.8 },
  flinchKick: 1, movementSlowOnHit: 0.1,
  skill: { ...SKILL_PRESETS.balanced },
  guns: { M4: gun(1, [0.65, 0.35]), M1911: gun(0.85, [0.45, 0.2]), AWM: gun(1.6, [0.8, 0.55]) },
};
export const AMBUSH_WINDOW_MS = 250;
export type ShotPath = {
  playersPassed?: number;
  /** Each entry describes a continuous layer along the ray, in blocks. */
  layers?: { block: string; thickness: number }[];
};

function fraction(n: number) {
  if (!Number.isFinite(n) || n < 0 || n > 1) throw new RangeError("Expected a fraction in [0, 1]");
  return n;
}
function positive(n: number) {
  if (!Number.isFinite(n) || n <= 0) throw new RangeError("Expected a positive number");
  return n;
}

/** Unknown blocks stop the shot. Adjacent samples of the same material count
 * together, so splitting a thick wall into individual voxels cannot bypass it. */
export function penetration(gun: GunRules, { playersPassed = 0, layers = [] }: ShotPath = {}) {
  if (!Number.isSafeInteger(playersPassed) || playersPassed < 0) throw new RangeError("Invalid body count");
  let retained = playersPassed ? fraction(gun.collateralRetention[playersPassed - 1] ?? 0) : 1;
  let previous = "", depth = 0;
  for (const { block, thickness } of layers) {
    if (!SOFT_BLOCKS.includes(block as SoftBlock)) return 0;
    const rule = gun.blocks[block as SoftBlock];
    depth = (block === previous ? depth : 0) + positive(thickness);
    if (!rule?.enabled || depth > positive(rule.maxThickness)) return 0;
    retained *= fraction(rule.retention) ** thickness;
    previous = block;
  }
  return retained;
}

/** Nominal damage before the target's remaining HP and opening burst budget.
 * Keep fractional HP through a fight. Round only for display. */
export function bulletDamage(r: MpCombatRules, gunId: string, zone: HitZone = "upper_chest", path?: ShotPath) {
  const g = r.guns[gunId];
  if (!Object.hasOwn(r.guns, gunId) || !g) throw new Error("Unknown gun");
  if (!Number.isSafeInteger(r.bulletsToKillBody)) throw new RangeError("Expected whole bullets");
  const power = positive(g.bulletPowerScale) * positive(r.hitZones[zone]) *
    (zone === "head" ? positive(r.skill.headshotSkillMultiplier) : 1) * penetration(g, path);
  const ratio = power / positive(r.bulletsToKillBody);
  const shots = ratio ? Math.ceil(1 / ratio - 1e-10) : null;
  return {
    hp: positive(r.playerMaxHp) * ratio, hearts: positive(r.playerMaxHearts) * ratio,
    shots: shots === null ? null : Math.max(1, shots),
  };
}

export type Combatant = {
  hp: number; firstTagMs: number | null; openingBodyDamage: number;
};
export function spawnCombatant(r: MpCombatRules): Combatant {
  return { hp: positive(r.playerMaxHp), firstTagMs: null, openingBodyDamage: 0 };
}
export function strafeBoost(r: MpCombatRules, target: Combatant, now: number) {
  const first = target.firstTagMs;
  return first !== null && target.hp > 0 && now >= first && now - first < r.skill.turnSnapGrace
    ? fraction(r.skill.evasionStrafeBoost) : 0;
}

/** The opening cap is cumulative across guns and attackers, once per life.
 * Head damage bypasses it. A stopped bullet never tags or triggers a burst. */
export function applyHit(r: MpCombatRules, target: Combatant, hit: {
  atMs: number; gunId: string; zone: HitZone; path?: ShotPath;
}) {
  const { atMs, gunId, zone, path } = hit;
  if (!Number.isSafeInteger(atMs) || atMs < (target.firstTagMs ?? 0)) throw new RangeError("Invalid hit time");
  const first = target.firstTagMs ?? atMs;
  const opening = zone !== "head" && atMs - first < AMBUSH_WINDOW_MS;
  const budget = opening ? Math.max(0, r.playerMaxHp * fraction(r.skill.antiOneShotCap) - target.openingBodyDamage) : target.hp;
  const damage = Math.min(target.hp, budget, bulletDamage(r, gunId, zone, path).hp);
  const hp = target.hp - damage;
  const next: Combatant = {
    hp: hp < r.playerMaxHp * 1e-12 ? 0 : hp,
    firstTagMs: damage > 0 ? first : target.firstTagMs,
    openingBodyDamage: target.openingBodyDamage + (opening ? damage : 0),
  };
  const loss = damage / r.playerMaxHp;
  const severity = !damage ? "none" : !next.hp ? "fatal" : zone === "head" || loss >= 0.35 ? "critical" :
    loss >= 0.15 ? "serious" : "minor";
  const impulse = Math.min(1, loss * r.bulletsToKillBody);
  const boost = strafeBoost(r, next, atMs);
  return {
    target: next, damage, heartsLost: loss * r.playerMaxHearts, severity,
    flinchKick: r.flinchKick * impulse, movementSlowOnHit: fraction(r.movementSlowOnHit) * impulse,
    speedMultiplier: next.hp ? (1 + boost) * (1 - fraction(r.movementSlowOnHit) * impulse) : 0,
    boostUntilMs: next.firstTagMs === null ? null : next.firstTagMs + r.skill.turnSnapGrace,
  };
}

export type DuelOptions = {
  reactionMs: number; shotIntervalMs: number; ambusherAccuracy: number;
  counterAccuracy: number; counterHeadshots: number; strafe: boolean;
};
export const DEFAULT_DUEL: DuelOptions = {
  reactionMs: 300, shotIntervalMs: 100, ambusherAccuracy: 0.75,
  counterAccuracy: 1, counterHeadshots: 0.75, strafe: true,
};

/** Fixed cadence, guaranteed opening body tag, then fractional aim accumulators
 * (e.g. 0.75 lands three of four shots). Same-time shots resolve together. */
export function simulateAmbush(r: MpCombatRules = DEFAULT_COMBAT, gunId = "M4", options: Partial<DuelOptions> = {}) {
  const o = { ...DEFAULT_DUEL, ...options };
  if (!Number.isSafeInteger(o.shotIntervalMs) || o.shotIntervalMs <= 0 ||
      !Number.isSafeInteger(o.reactionMs) || o.reactionMs < 0) throw new RangeError("Invalid duel timing");
  let ambusher = spawnCombatant(r), defender = spawnCombatant(r);
  let attackAt = 0, counterAt = o.reactionMs, attackAim = 0, counterAim = 0, headAim = 0;
  let attackHits = 0, counterHits = 0, heads = 0, elapsedMs = 0;
  const attackRate = fraction(o.ambusherAccuracy), counterRate = fraction(o.counterAccuracy);
  const headRate = fraction(o.counterHeadshots);
  // A fixed horizon also covers zero accuracy and extremely low power.
  while (ambusher.hp && defender.hp && Math.min(attackAt, counterAt) <= 10000) {
    elapsedMs = Math.min(attackAt, counterAt);
    if (attackAt === elapsedMs) {
      const dodge = o.strafe ? strafeBoost(r, defender, elapsedMs) : 0;
      attackAim += elapsedMs === 0 ? 1 : attackRate * (1 - dodge);
      if (attackAim >= 1 - 1e-10) {
        attackAim--;
        attackHits++;
        defender = applyHit(r, defender, { gunId, atMs: elapsedMs, zone: "upper_chest" }).target;
      }
      attackAt += o.shotIntervalMs;
    }
    if (counterAt === elapsedMs) {
      counterAim += counterRate;
      if (counterAim >= 1 - 1e-10) {
        counterAim--;
        counterHits++;
        headAim += headRate;
        const head = headAim >= 1 - 1e-10;
        if (head) { headAim--; heads++; }
        ambusher = applyHit(r, ambusher, { gunId, atMs: elapsedMs, zone: head ? "head" : "upper_chest" }).target;
      }
      counterAt += o.shotIntervalMs;
    }
  }
  const winner = ambusher.hp && !defender.hp ? "ambusher" : defender.hp && !ambusher.hp ? "defender" : "draw";
  return { winner, elapsedMs, attackHits, counterHits, heads, ambusherHp: ambusher.hp, defenderHp: defender.hp };
}

export function canTurnOnAmbush(r = DEFAULT_COMBAT, gunId = "M4", options: Partial<DuelOptions> = {}) {
  return simulateAmbush(r, gunId, options).winner === "defender";
}
