/**
 * 🏠 MOD HUB SANDBOX (Goal 1):
 * "A mod hub as home: every Builder setting and button, with a sandbox built for each thing
 *  (Nuketown, or a real generated cave with real hostile mobs)."
 *
 * Pure, deterministic configuration, 5 dedicated 1-click Sandbox Presets, procedural voxel PlaceFile
 * builders, validated setting round-trips, default sandbox reset, and live Unified Builder wiring.
 * Zero DOM/canvas dependencies: runs identically in headless Node tests and in the live Builder.
 */
import { useEffect, useId } from "react";
import * as THREE from "three";
import { create } from "zustand";
import { isPlain, parsed, rebase } from "../../core/otherTabs.ts";
import { Grid, SEA, hash, seedOf, type GenPlace } from "../creatures/biomegen.ts";
import type { PlaceFile } from "../creatures/place.ts";
import { preyFieldOf } from "../creatures/prey.ts";
import { LOOK } from "../models/gameLook.ts";
import { SKYSET, START_HOUR } from "../models/engine/daylight.ts";
import { DEFAULTS as PLAYER_PHYSICS_DEFAULTS, TUNE as PLAYER_PHYSICS_TUNE } from "../playtest/physics.ts";
import { defaultsFor, useBallistics, type FireMode } from "./ballistics.ts";
import { createDefenseBuild } from "./defenseBuild.ts";
import { DOOM_EXTRA, GUNS, ITEMS, POWERS, corps, type Corps, type HeldItem } from "./hotbar.ts";
import { DESTRUCTION_PRESETS, makeDestructionConfig, type DestructionPreset } from "./killstreakTablet.ts";
import { slideSpeedDefaults, useModPhysics } from "./modPhysics.ts";
import { MOON_SETTINGS } from "./moonRingLab.ts";
import { DEFAULT_COMBAT, SKILL_PRESETS, bulletDamage, type MpCombatRules } from "./mpCombatRules.ts";
import { NIGHT_MOB_SPAWN_EGGS, type Egg } from "./nightMobs.ts";
import {
  PHYSICS_DEFAULTS,
  PHYSICS_FIELDS,
  PIXELGORE_DEFAULTS,
  PIXELGORE_FIELDS,
  clearPhysicsOverride,
  clearPixelGoreOverride,
  getPhysicsSettings,
  getPixelGoreSettings,
  overridePhysicsSettings,
  overridePixelGoreSettings,
  validPhysics,
  validPixelGore,
  type PhysicsSettings,
  type PixelGoreSettings,
} from "./physicsSettings.ts";
import { WEAPON_SHAPES, type WeaponShape } from "./pixelGore.ts";
import { usePowerSlam, type LandingMode } from "./powerSlam.ts";
import { initialRing, powers, type Ring } from "./ringLab.ts";
import { DEFAULT_SND_RULES, SND_MAPS, sndConfigError, type SndRules } from "./sndMatch.ts";
import { WALL_JUMP_DEFAULTS, useWallJump, type CameraFlipMode, type GunFlipStyle } from "./wallJump.ts";

/* ─────────────────────────── Setting Groups & Identifiers ─────────────────────────── */

export const MOD_HUB_SETTING_GROUP_IDS = ["gunplay", "movement", "pixelgore", "combat", "mobs"] as const;
export type ModHubSettingGroupId = (typeof MOD_HUB_SETTING_GROUP_IDS)[number];

export type ModHubSettingGroup = {
  readonly id: ModHubSettingGroupId;
  readonly label: string;
  readonly shortLabel: string;
  readonly summary: string;
  readonly keywords: readonly string[];
};

export const MOD_HUB_SETTING_GROUPS: readonly ModHubSettingGroup[] = Object.freeze([
  {
    id: "gunplay",
    label: "Gunplay & ADS",
    shortLabel: "Guns",
    summary: "Fire mode, RPM, caliber, power, recoil, sights & unified gun settings",
    keywords: ["gun", "ads", "sights", "recoil", "fire", "burst", "auto", "semi", "rpm", "bullet", "scope"],
  },
  {
    id: "movement",
    label: "Movement, Slide & Flight",
    shortLabel: "Move",
    summary: "Gravity, jump/flight boost, Titanfall slide, Frost Walker, wall-jump & slams",
    keywords: ["move", "slide", "flight", "gravity", "jump", "wall", "speed", "frost", "slam", "rope", "moon"],
  },
  {
    id: "pixelgore",
    label: "PixelGore+ Wounds & Corpses",
    shortLabel: "Gore+",
    summary: "5 weapon wound shapes, 4×4×4 torso voxel carving, corpse drag, decay & bleed-out",
    keywords: ["gore", "wound", "anatomy", "corpse", "decay", "carving", "bleed", "drag", "dismember", "slash", "blast"],
  },
  {
    id: "combat",
    label: "Combat, TTK & Penetration",
    shortLabel: "Combat",
    summary: "Skill ceiling TTK, S&D rules, defense block budget & Map-Safe / full destruction",
    keywords: ["combat", "ttk", "snd", "nuketown", "defense", "penetration", "destruction", "map-safe", "headshot"],
  },
  {
    id: "mobs",
    label: "Mobs & Bosses",
    shortLabel: "Mobs",
    summary: "Hostile cave packs, BO3 zombie waves, crawl speed, MIB AI & co-op boss scaling",
    keywords: ["mob", "zombie", "boss", "doom", "cave", "creeper", "spider", "skeleton", "villager", "cow", "ai"],
  },
]);

export const MOD_HUB_PRESET_IDS = [
  "nuketown_match",
  "hostile_cave_arena",
  "moon_crater_low_g",
  "pixelgore_wound_lab",
  "coop_boss_arena",
] as const;
export type ModHubPresetId = (typeof MOD_HUB_PRESET_IDS)[number];

export type ModHubTerrainMode =
  | "generated"
  | "nuketown_yard"
  | "cave_arena"
  | "moon_crater"
  | "wound_lab"
  | "boss_arena";

export type SkillPresetId = keyof typeof SKILL_PRESETS;
export type AnatomyTargetKind = "villager" | "cow" | "zombie";
export type NightEggName = Egg["name"];

export type ModHubTerrainConfig = {
  mode: ModHubTerrainMode;
  placeId: string | null;
  seed: string;
  size: number;
  worldRadius: number;
  clearWater: boolean;
  enclosure: { roofY: number; lightLevel: number; ambientHex: string } | null;
};

export type ModHubLightingConfig = {
  hour: number;
  runDay: boolean;
  skyTurn: number;
  skyStrength: number;
  shaded: boolean;
  skyMode: "always" | "play" | "never";
  starfield: boolean;
  fogColor: string;
  fogDensity: number;
};

export type ModHubGravityConfig = {
  gravityScale: number;
  playerGravity: number;
  jumpSpeed: number;
  flySpeed: number;
  moonGravity: number;
  lowGFlightBoost: boolean;
};

export type ModHubMovementConfig = {
  slideEnabled: boolean;
  frostWalker: boolean;
  slideSpeed: number;
  frostSlideSpeed: number;
  wallJumpEnabled: boolean;
  wallJumpCameraMode: CameraFlipMode;
  wallJumpGunStyle: GunFlipStyle;
  survivalNoFly: boolean;
  superSpeed: boolean;
  timeSlowEnabled: boolean;
  timeSlowRadius: number;
  timeSlowScale: number;
  waterRunEnabled: boolean;
  verletRopeEnabled: boolean;
  landingMode: LandingMode;
  flightMode: "walk" | "fly";
};

export type ModHubCombatConfig = {
  sndEnabled: boolean;
  sndMap: keyof typeof SND_MAPS;
  sndRules: Partial<SndRules>;
  defenseMap: "nuketown" | "hijacked" | "arena" | "moon_crater" | null;
  defenseLimited: boolean;
  destructionPreset: DestructionPreset;
  blockDestruction: number;
  skillPreset: SkillPresetId;
  bulletsToKillBody: number;
  fireMode: FireMode;
  rpm: number;
  bulletMm: number;
  gunPower: number;
  chipScale: number;
  kickScale: number;
};

export type ModHubMobsConfig = {
  zombiesMode: boolean;
  zombieStartRound: number;
  zombieGameSpeed: number;
  nightEggs: NightEggName[];
  anatomyTargets: AnatomyTargetKind[];
  boss: {
    enabled: boolean;
    name: string;
    scale: number;
    maxHp: number;
    wingman: boolean;
    waveAllies: number;
  };
};

export type ModHubLoadoutConfig = {
  primarySlot: number;
  items: HeldItem[];
  ringCorps: Corps;
  ringPower: Ring["power"];
};

export type ModHubSandboxConfig = {
  version: 1;
  activePresetId: ModHubPresetId | null;
  terrain: ModHubTerrainConfig;
  lighting: ModHubLightingConfig;
  gravity: ModHubGravityConfig;
  physics: PhysicsSettings;
  movement: ModHubMovementConfig;
  pixelGore: PixelGoreSettings;
  combat: ModHubCombatConfig;
  mobs: ModHubMobsConfig;
  loadout: ModHubLoadoutConfig;
};

export type ModHubSandboxPreset = {
  readonly id: ModHubPresetId;
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly description: string;
  readonly accent: string;
  readonly goalTag: string;
  readonly badges: readonly string[];
  readonly recommendedLabs: readonly string[];
  readonly config: Readonly<ModHubSandboxConfig>;
};

/* ─────────────────────────── Loadout Helpers (Real Workspace Assets) ─────────────────────────── */

const byId = (id: string): HeldItem => {
  const found = ITEMS.find((item) => item.id === id);
  if (!found) throw new Error(`Missing stock hotbar item: ${id}`);
  return { ...found };
};

const gunItem = (id: string, label: string, take: string, url = `/models/gun1911b_${take}.glb`): HeldItem => ({
  id,
  label,
  kind: "gun",
  take,
  url,
});

const labRingItem = (ringCorps: Corps): HeldItem => ({
  id: "lab-ring",
  label: `${ringCorps} Ring`,
  kind: "ring",
  colour: corps[ringCorps],
});

const DEFAULT_LOADOUT_ITEMS: readonly HeldItem[] = Object.freeze([
  byId("dark_lantern"),
  { ...GUNS[0]! },
  byId("grass"),
  byId("stone"),
]);

/* ─────────────────────────── Default Sandbox Snapshot ─────────────────────────── */

const BASE_DEFAULTS: ModHubSandboxConfig = {
  version: 1,
  activePresetId: null,
  terrain: {
    mode: "generated",
    placeId: null,
    seed: "18",
    size: 128,
    worldRadius: 2,
    clearWater: false,
    enclosure: null,
  },
  lighting: {
    hour: START_HOUR,
    runDay: false,
    skyTurn: 0,
    skyStrength: 1,
    shaded: true,
    skyMode: "always",
    starfield: false,
    fogColor: "#9cc8e8",
    fogDensity: 0.004,
  },
  gravity: {
    gravityScale: PHYSICS_DEFAULTS.gravityScale,
    playerGravity: PLAYER_PHYSICS_DEFAULTS.gravity,
    jumpSpeed: PLAYER_PHYSICS_DEFAULTS.jump,
    flySpeed: PLAYER_PHYSICS_DEFAULTS.flySpeed,
    moonGravity: PLAYER_PHYSICS_DEFAULTS.moonGravity,
    lowGFlightBoost: false,
  },
  physics: { ...PHYSICS_DEFAULTS },
  movement: {
    slideEnabled: true,
    frostWalker: false,
    slideSpeed: slideSpeedDefaults.slideSpeed,
    frostSlideSpeed: slideSpeedDefaults.frostSlideSpeed,
    wallJumpEnabled: WALL_JUMP_DEFAULTS.enabled,
    wallJumpCameraMode: WALL_JUMP_DEFAULTS.cameraMode,
    wallJumpGunStyle: WALL_JUMP_DEFAULTS.gunStyle,
    survivalNoFly: WALL_JUMP_DEFAULTS.survivalNoFly,
    superSpeed: false,
    timeSlowEnabled: true,
    timeSlowRadius: 10,
    timeSlowScale: 0.25,
    waterRunEnabled: true,
    verletRopeEnabled: true,
    landingMode: "dissolve",
    flightMode: "walk",
  },
  pixelGore: { ...PIXELGORE_DEFAULTS },
  combat: {
    sndEnabled: false,
    sndMap: "nuketown",
    sndRules: { ...DEFAULT_SND_RULES },
    defenseMap: null,
    defenseLimited: false,
    destructionPreset: "map_safe",
    blockDestruction: DESTRUCTION_PRESETS.map_safe.blockDestruction,
    skillPreset: "balanced",
    bulletsToKillBody: DEFAULT_COMBAT.bulletsToKillBody,
    fireMode: "Semi",
    rpm: 600,
    bulletMm: 9,
    gunPower: 1,
    chipScale: 1,
    kickScale: 1,
  },
  mobs: {
    zombiesMode: false,
    zombieStartRound: 1,
    zombieGameSpeed: 1,
    nightEggs: [],
    anatomyTargets: [],
    boss: {
      enabled: false,
      name: "Doctor Doom · Iron Sovereign",
      scale: 1,
      maxHp: 1000,
      wingman: false,
      waveAllies: 0,
    },
  },
  loadout: {
    primarySlot: 0,
    items: DEFAULT_LOADOUT_ITEMS.map((item) => ({ ...item })),
    ringCorps: initialRing.corps,
    ringPower: initialRing.power,
  },
};

function deepClone<T>(value: T): T {
  return structuredClone(value);
}

function deepFreeze<T>(value: T): Readonly<T> {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  }
  return value;
}

export const DEFAULT_SANDBOX_CONFIG: Readonly<ModHubSandboxConfig> = deepFreeze(deepClone(BASE_DEFAULTS));

function makePresetConfig(
  id: ModHubPresetId,
  patch: {
    terrain?: Partial<ModHubTerrainConfig>;
    lighting?: Partial<ModHubLightingConfig>;
    gravity?: Partial<ModHubGravityConfig>;
    physics?: Partial<PhysicsSettings>;
    movement?: Partial<ModHubMovementConfig>;
    pixelGore?: Partial<PixelGoreSettings>;
    combat?: Partial<ModHubCombatConfig>;
    mobs?: Partial<Omit<ModHubMobsConfig, "boss">> & { boss?: Partial<ModHubMobsConfig["boss"]> };
    loadout?: Partial<ModHubLoadoutConfig>;
  },
): ModHubSandboxConfig {
  const base = deepClone(BASE_DEFAULTS);
  const physics = validPhysics(patch.physics ?? {}, base.physics);
  const pixelGore = validPixelGore(patch.pixelGore ?? {}, base.pixelGore);
  const destructionPreset = patch.combat?.destructionPreset ?? base.combat.destructionPreset;
  const blockDestruction = patch.combat?.blockDestruction ?? DESTRUCTION_PRESETS[destructionPreset].blockDestruction;
  return {
    version: 1,
    activePresetId: id,
    terrain: { ...base.terrain, ...(patch.terrain ?? {}) },
    lighting: { ...base.lighting, ...(patch.lighting ?? {}) },
    gravity: { ...base.gravity, ...(patch.gravity ?? {}), gravityScale: patch.gravity?.gravityScale ?? physics.gravityScale },
    physics: { ...physics, gravityScale: patch.gravity?.gravityScale ?? physics.gravityScale },
    movement: { ...base.movement, ...(patch.movement ?? {}) },
    pixelGore,
    combat: {
      ...base.combat,
      ...(patch.combat ?? {}),
      destructionPreset,
      blockDestruction,
      sndRules: { ...base.combat.sndRules, ...(patch.combat?.sndRules ?? {}) },
    },
    mobs: {
      ...base.mobs,
      ...(patch.mobs ?? {}),
      nightEggs: [...(patch.mobs?.nightEggs ?? base.mobs.nightEggs)],
      anatomyTargets: [...(patch.mobs?.anatomyTargets ?? base.mobs.anatomyTargets)],
      boss: { ...base.mobs.boss, ...(patch.mobs?.boss ?? {}) },
    },
    loadout: {
      ...base.loadout,
      ...(patch.loadout ?? {}),
      items: (patch.loadout?.items ?? base.loadout.items).map((item) => ({ ...item })),
    },
  };
}

/* ─────────────────────────── 5 Dedicated 1-Click Sandbox Presets ─────────────────────────── */

export const MOD_HUB_PRESETS: Readonly<Record<ModHubPresetId, ModHubSandboxPreset>> = deepFreeze({
  nuketown_match: {
    id: "nuketown_match",
    name: "Nuketown Match",
    shortName: "Nuketown",
    tagline: "S&D tactical yard · defense blocks · Map-Safe destruction",
    description:
      "Configures the shared Builder sandbox as a Nuketown cul-de-sac Search & Destroy match with BO2 tactical gun loadout, 16-block defense build budget, balanced 5-shot TTK, and Map-Safe destruction.",
    accent: "#38bdf8",
    goalTag: "Goal 4 · Gunplay",
    badges: ["S&D Rules", "16 Defense Blocks", "BO2 Loadout", "Map-Safe"],
    recommendedLabs: ["nuketown", "sndMatch", "killstreakTablet", "adsView"],
    config: makePresetConfig("nuketown_match", {
      terrain: {
        mode: "nuketown_yard",
        placeId: "modhub_nuketown_match",
        seed: "1960",
        size: 64,
        worldRadius: 2,
        clearWater: false,
        enclosure: null,
      },
      lighting: {
        hour: 12.5,
        runDay: false,
        skyTurn: 20,
        skyStrength: 1.05,
        shaded: true,
        skyMode: "always",
        starfield: false,
        fogColor: "#9cc8e8",
        fogDensity: 0.003,
      },
      gravity: {
        gravityScale: 1,
        playerGravity: 32,
        jumpSpeed: 8.4,
        flySpeed: 60,
        moonGravity: 0.16,
        lowGFlightBoost: false,
      },
      physics: {
        gravityScale: 1,
        knockbackScale: 0.75,
        rayGunSplashScale: 0.75,
        dismemberForceThreshold: 1.35,
        pistolShakeCapDeg: 0.7,
        zombieCrawlSpeedCap: 0.25,
      },
      movement: {
        slideEnabled: true,
        frostWalker: false,
        wallJumpEnabled: true,
        survivalNoFly: true,
        superSpeed: false,
        timeSlowEnabled: false,
        waterRunEnabled: false,
        verletRopeEnabled: false,
        landingMode: "stop",
        flightMode: "walk",
      },
      pixelGore: {
        weaponShape: "bullet",
        torsoVoxelCarving: true,
        corpseDragging: false,
        corpseDecay: true,
        decayMinutes: 3,
        scavenging: false,
        gutToLoot: false,
        bleedOut: false,
        fireAndWater: true,
      },
      combat: {
        sndEnabled: true,
        sndMap: "nuketown",
        sndRules: { ...DEFAULT_SND_RULES, teamSize: 3, roundsToWin: 4, swapEvery: 3 },
        defenseMap: "nuketown",
        defenseLimited: true,
        destructionPreset: "map_safe",
        blockDestruction: DESTRUCTION_PRESETS.map_safe.blockDestruction,
        skillPreset: "balanced",
        bulletsToKillBody: 5,
        fireMode: "Burst",
        rpm: 900,
        bulletMm: 5.56,
        gunPower: 2.2,
        chipScale: 0.35,
        kickScale: 0.85,
      },
      mobs: {
        zombiesMode: false,
        zombieStartRound: 1,
        zombieGameSpeed: 1,
        nightEggs: [],
        anatomyTargets: [],
        boss: { enabled: false, scale: 1, wingman: false, waveAllies: 0 },
      },
      loadout: {
        primarySlot: 0,
        items: [
          gunItem("bo2_an94_burst", "BO2 AN-94 · 2-Rd Burst", "D"),
          gunItem("bo2_m1911_tac", "BO2 M1911 · Tactical", "E"),
          byId("planks"),
          byId("stone"),
          byId("glass"),
        ],
        ringCorps: "Green Will",
        ringPower: "Wall",
      },
    }),
  },

  hostile_cave_arena: {
    id: "hostile_cave_arena",
    name: "Hostile Cave Arena",
    shortName: "Cave Arena",
    tagline: "Generated rock cavern · dim enclosure · real hostile mobs",
    description:
      "Builds a vaulted subterranean stone and deepslate cavern with glowing ore pockets, low cavern lighting, real hostile zombies & night mobs, plus a melee, rifle, and Dark Lantern loadout.",
    accent: "#f59e0b",
    goalTag: "Goal 5 · Scary Mobs",
    badges: ["Generated Cave", "Cavern Lighting", "Hostile Pack", "Melee + Rifle"],
    recommendedLabs: ["mobs", "villagerBurn", "recoilPellets"],
    config: makePresetConfig("hostile_cave_arena", {
      terrain: {
        mode: "cave_arena",
        placeId: "modhub_hostile_cave_arena",
        seed: "404",
        size: 64,
        worldRadius: 2,
        clearWater: false,
        enclosure: { roofY: 16, lightLevel: 0.28, ambientHex: "#1c2030" },
      },
      lighting: {
        hour: 23.0,
        runDay: false,
        skyTurn: 0,
        skyStrength: 0.22,
        shaded: true,
        skyMode: "always",
        starfield: false,
        fogColor: "#0c0f18",
        fogDensity: 0.032,
      },
      gravity: {
        gravityScale: 1,
        playerGravity: 32,
        jumpSpeed: 8.4,
        flySpeed: 48,
        moonGravity: 0.16,
        lowGFlightBoost: false,
      },
      physics: {
        gravityScale: 1,
        knockbackScale: 1.1,
        rayGunSplashScale: 1,
        dismemberForceThreshold: 0.9,
        pistolShakeCapDeg: 0.9,
        zombieCrawlSpeedCap: 0.35,
      },
      movement: {
        slideEnabled: true,
        frostWalker: false,
        wallJumpEnabled: true,
        survivalNoFly: true,
        superSpeed: false,
        timeSlowEnabled: true,
        waterRunEnabled: false,
        verletRopeEnabled: true,
        landingMode: "dissolve",
        flightMode: "walk",
      },
      pixelGore: {
        weaponShape: "slash",
        torsoVoxelCarving: true,
        corpseDragging: true,
        corpseDecay: true,
        decayMinutes: 4,
        scavenging: true,
        gutToLoot: false,
        bleedOut: true,
        fireAndWater: true,
      },
      combat: {
        sndEnabled: false,
        sndMap: "nuketown",
        defenseMap: "arena",
        defenseLimited: false,
        destructionPreset: "tactical",
        blockDestruction: DESTRUCTION_PRESETS.tactical.blockDestruction,
        skillPreset: "classic",
        bulletsToKillBody: 4,
        fireMode: "Auto",
        rpm: 720,
        bulletMm: 7.62,
        gunPower: 2.6,
        chipScale: 1.15,
        kickScale: 1.1,
      },
      mobs: {
        zombiesMode: true,
        zombieStartRound: 1,
        zombieGameSpeed: 1,
        nightEggs: ["Zombie", "Skeleton", "Spider", "Creeper"],
        anatomyTargets: ["zombie"],
        boss: { enabled: false, scale: 1, wingman: false, waveAllies: 0 },
      },
      loadout: {
        primarySlot: 0,
        items: [
          gunItem("cave_rifle_762", "Cavern Carbine · 7.62 Auto", "C"),
          byId("dark_lantern"),
          gunItem("cave_sidearm_1911", "Sidearm · 1911", "D"),
          byId("stone"),
          byId("planks"),
        ],
        ringCorps: "Green Will",
        ringPower: "Beam",
      },
    }),
  },

  moon_crater_low_g: {
    id: "moon_crater_low_g",
    name: "Moon Crater & Low-G",
    shortName: "Moon Low-G",
    tagline: "0.16g lunar gravity · low-G flight boost · dark starfield sky",
    description:
      "Drops you into a regolith crater basin under a deep starfield sky with 0.16× lunar gravity, boosted low-G jumps and flight speed, Lantern Ring energy constructs, and Moon Ring Lab parity.",
    accent: "#4ade80",
    goalTag: "Goal 3 · Moon & Ring",
    badges: ["0.16× Gravity", "Starfield Sky", "Crater Basin", "Lantern Loadout"],
    recommendedLabs: ["moon", "story", "momentum"],
    config: makePresetConfig("moon_crater_low_g", {
      terrain: {
        mode: "moon_crater",
        placeId: "modhub_moon_crater_low_g",
        seed: "1969",
        size: 64,
        worldRadius: 3,
        clearWater: false,
        enclosure: null,
      },
      lighting: {
        hour: 0.5,
        runDay: false,
        skyTurn: 45,
        skyStrength: 0.28,
        shaded: true,
        skyMode: "always",
        starfield: true,
        fogColor: "#04060d",
        fogDensity: 0.006,
      },
      gravity: {
        gravityScale: 0.16,
        playerGravity: Number((PLAYER_PHYSICS_DEFAULTS.gravity * 0.16).toFixed(2)),
        jumpSpeed: 10.4,
        flySpeed: 96,
        moonGravity: MOON_SETTINGS.gravity[2],
        lowGFlightBoost: true,
      },
      physics: {
        gravityScale: 0.16,
        knockbackScale: 1.45,
        rayGunSplashScale: 1.4,
        dismemberForceThreshold: 0.9,
        pistolShakeCapDeg: 0.85,
        zombieCrawlSpeedCap: 0.35,
      },
      movement: {
        slideEnabled: true,
        frostWalker: true,
        wallJumpEnabled: true,
        survivalNoFly: false,
        superSpeed: true,
        timeSlowEnabled: true,
        timeSlowRadius: 16,
        timeSlowScale: 0.25,
        waterRunEnabled: true,
        verletRopeEnabled: true,
        landingMode: "dissolve",
        flightMode: "walk",
      },
      pixelGore: {
        weaponShape: "blast",
        torsoVoxelCarving: true,
        corpseDragging: true,
        corpseDecay: false,
        decayMinutes: 0,
        scavenging: false,
        gutToLoot: false,
        bleedOut: false,
        fireAndWater: true,
      },
      combat: {
        sndEnabled: false,
        sndMap: "nuketown",
        defenseMap: "moon_crater",
        defenseLimited: false,
        destructionPreset: "tactical",
        blockDestruction: DESTRUCTION_PRESETS.tactical.blockDestruction,
        skillPreset: "agility",
        bulletsToKillBody: 5,
        fireMode: "Auto",
        rpm: 600,
        bulletMm: 14,
        gunPower: 3.4,
        chipScale: 1.4,
        kickScale: 0.8,
      },
      mobs: {
        zombiesMode: false,
        zombieStartRound: 1,
        zombieGameSpeed: 1,
        nightEggs: ["Enderman", "Phantom"],
        anatomyTargets: [],
        boss: { enabled: false, scale: 1, wingman: false, waveAllies: 0 },
      },
      loadout: {
        primarySlot: 0,
        items: [
          labRingItem("Green Will"),
          byId("dark_lantern_g3"),
          { ...DOOM_EXTRA[0]! },
          { ...POWERS[0]! },
          gunItem("lunar_energy_pistol", "Lunar Ray Sidearm · Energy", "F"),
        ],
        ringCorps: "Green Will",
        ringPower: "Flight",
      },
    }),
  },

  pixelgore_wound_lab: {
    id: "pixelgore_wound_lab",
    name: "PixelGore+ Wound Lab",
    shortName: "Wound Lab",
    tagline: "Anatomy targets · 4×4×4 voxel carving · drag & decay on",
    description:
      "Opens a high-visibility anatomical range with villager, cow, and zombie targets, water & fire stations, 4×4×4 torso voxel carving, all 5 weapon wound shapes, corpse dragging, and active decay.",
    accent: "#f43f5e",
    goalTag: "Goal 4 · PixelGore+",
    badges: ["Villager/Cow/Zombie", "Voxel Carving", "5 Wound Shapes", "Drag & Decay"],
    recommendedLabs: ["anatomy", "villagerBurn", "momentum", "killCam"],
    config: makePresetConfig("pixelgore_wound_lab", {
      terrain: {
        mode: "wound_lab",
        placeId: "modhub_pixelgore_wound_lab",
        seed: "777",
        size: 64,
        worldRadius: 2,
        clearWater: true,
        enclosure: null,
      },
      lighting: {
        hour: 11.0,
        runDay: false,
        skyTurn: 0,
        skyStrength: 1.15,
        shaded: true,
        skyMode: "always",
        starfield: false,
        fogColor: "#b8d6ee",
        fogDensity: 0.002,
      },
      gravity: {
        gravityScale: 1,
        playerGravity: 32,
        jumpSpeed: 8.4,
        flySpeed: 60,
        moonGravity: 0.16,
        lowGFlightBoost: false,
      },
      physics: {
        gravityScale: 1,
        knockbackScale: 1.2,
        rayGunSplashScale: 1.15,
        dismemberForceThreshold: 0.65,
        pistolShakeCapDeg: 0.85,
        zombieCrawlSpeedCap: 0.35,
      },
      movement: {
        slideEnabled: true,
        frostWalker: false,
        wallJumpEnabled: true,
        survivalNoFly: false,
        superSpeed: false,
        timeSlowEnabled: true,
        waterRunEnabled: true,
        verletRopeEnabled: true,
        landingMode: "stop",
        flightMode: "walk",
      },
      pixelGore: {
        weaponShape: "blast",
        torsoVoxelCarving: true,
        corpseDragging: true,
        corpseDecay: true,
        decayMinutes: 2.5,
        scavenging: true,
        gutToLoot: true,
        bleedOut: true,
        fireAndWater: true,
      },
      combat: {
        sndEnabled: false,
        sndMap: "nuketown",
        defenseMap: null,
        defenseLimited: false,
        destructionPreset: "map_safe",
        blockDestruction: DESTRUCTION_PRESETS.map_safe.blockDestruction,
        skillPreset: "classic",
        bulletsToKillBody: 3,
        fireMode: "Semi",
        rpm: 480,
        bulletMm: 12.7,
        gunPower: 4.0,
        chipScale: 1.2,
        kickScale: 1.0,
      },
      mobs: {
        zombiesMode: false,
        zombieStartRound: 1,
        zombieGameSpeed: 1,
        nightEggs: ["Zombie", "Drowned"],
        anatomyTargets: ["villager", "cow", "zombie"],
        boss: { enabled: false, scale: 1, wingman: false, waveAllies: 0 },
      },
      loadout: {
        primarySlot: 0,
        items: [
          gunItem("wound_lab_heavy", "Heavy .50 Test Rifle · Spine Break", "A"),
          gunItem("wound_lab_1911", "Precision 1911 · 9mm", "D"),
          gunItem("wound_lab_buck", "Scattergun · 12ga Buck", "B"),
          byId("dark_lantern"),
          byId("planks"),
        ],
        ringCorps: "Red Rage",
        ringPower: "Blast",
      },
    }),
  },

  coop_boss_arena: {
    id: "coop_boss_arena",
    name: "Co-Op Boss Arena",
    shortName: "Boss Arena",
    tagline: "2.8× giant boss · wave allies · full destruction · heavy + Lantern",
    description:
      "Stages an octagonal colosseum at dusk with destructible iron cover pillars, a 2.8× scaled co-op boss encounter with AI wingman allies, full Real-Game destruction, heavy weapons, and Lantern + Doom powers.",
    accent: "#a855f7",
    goalTag: "Goal 2 · Doom & Co-Op",
    badges: ["2.8× Giant Boss", "Co-Op Wingman", "Full Destruction", "Heavy + Lantern"],
    recommendedLabs: ["doomBoss", "titanoboa", "moon", "mpSync"],
    config: makePresetConfig("coop_boss_arena", {
      terrain: {
        mode: "boss_arena",
        placeId: "modhub_coop_boss_arena",
        seed: "2099",
        size: 64,
        worldRadius: 3,
        clearWater: false,
        enclosure: null,
      },
      lighting: {
        hour: 17.6,
        runDay: false,
        skyTurn: 110,
        skyStrength: 0.92,
        shaded: true,
        skyMode: "always",
        starfield: false,
        fogColor: "#2d1a2e",
        fogDensity: 0.009,
      },
      gravity: {
        gravityScale: 0.85,
        playerGravity: Number((PLAYER_PHYSICS_DEFAULTS.gravity * 0.85).toFixed(2)),
        jumpSpeed: 9.2,
        flySpeed: 76,
        moonGravity: 0.16,
        lowGFlightBoost: true,
      },
      physics: {
        gravityScale: 0.85,
        knockbackScale: 1.8,
        rayGunSplashScale: 1.65,
        dismemberForceThreshold: 0.55,
        pistolShakeCapDeg: 1.2,
        zombieCrawlSpeedCap: 0.45,
      },
      movement: {
        slideEnabled: true,
        frostWalker: true,
        wallJumpEnabled: true,
        survivalNoFly: false,
        superSpeed: true,
        timeSlowEnabled: true,
        timeSlowRadius: 14,
        timeSlowScale: 0.25,
        waterRunEnabled: true,
        verletRopeEnabled: true,
        landingMode: "plough",
        flightMode: "walk",
      },
      pixelGore: {
        weaponShape: "blast",
        torsoVoxelCarving: true,
        corpseDragging: true,
        corpseDecay: true,
        decayMinutes: 5,
        scavenging: true,
        gutToLoot: false,
        bleedOut: true,
        fireAndWater: true,
      },
      combat: {
        sndEnabled: false,
        sndMap: "nuketown",
        defenseMap: "arena",
        defenseLimited: false,
        destructionPreset: "real_game_guided",
        blockDestruction: DESTRUCTION_PRESETS.real_game_guided.blockDestruction,
        skillPreset: "agility",
        bulletsToKillBody: 6,
        fireMode: "Auto",
        rpm: 840,
        bulletMm: 14.5,
        gunPower: 4.8,
        chipScale: 2.4,
        kickScale: 1.25,
      },
      mobs: {
        zombiesMode: false,
        zombieStartRound: 3,
        zombieGameSpeed: 1.25,
        nightEggs: ["Zombie", "Skeleton", "Enderman"],
        anatomyTargets: [],
        boss: {
          enabled: true,
          name: "Doctor Doom · Iron Sovereign",
          scale: 2.8,
          maxHp: 1000,
          wingman: true,
          waveAllies: 2,
        },
      },
      loadout: {
        primarySlot: 0,
        items: [
          gunItem("boss_heavy_cannon", "Heavy Anti-Boss Rifle · 14.5mm", "A"),
          labRingItem("Green Will"),
          { ...POWERS[0]! },
          { ...DOOM_EXTRA[0]! },
          { ...DOOM_EXTRA[1]! },
          { ...POWERS[2]! },
          byId("dark_lantern_L1"),
        ],
        ringCorps: "Green Will",
        ringPower: "Beam",
      },
    }),
  },
});

export const MOD_HUB_PRESET_LIST: readonly ModHubSandboxPreset[] = Object.freeze(
  MOD_HUB_PRESET_IDS.map((id) => MOD_HUB_PRESETS[id]),
);

export function isModHubPresetId(value: unknown): value is ModHubPresetId {
  return typeof value === "string" && Object.hasOwn(MOD_HUB_PRESETS, value);
}

/** Returns a fresh deep clone of the preset definition (or null if unknown). */
export function getModHubPreset(id: string | null | undefined): ModHubSandboxPreset | null {
  if (!isModHubPresetId(id)) return null;
  return deepClone(MOD_HUB_PRESETS[id]);
}

/* ─────────────────────────── Pure Deterministic Config Operations ─────────────────────────── */

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** The player's own gravity (blocks a second squared) for a world gravity of `scale`. */
export const playerGravityFor = (scale: number) => Number(clamp(PLAYER_PHYSICS_DEFAULTS.gravity * scale, 2, 64).toFixed(2));
const finiteNum = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) ? clamp(v, min, max) : fallback;

const VALID_FIRE_MODES: readonly FireMode[] = ["Semi", "Burst", "Auto"];
const VALID_DESTRUCTION: readonly DestructionPreset[] = ["map_safe", "tactical", "real_game_guided"];
const VALID_LANDING: readonly LandingMode[] = ["dissolve", "plough", "stop"];
const VALID_SKILL_PRESETS = Object.keys(SKILL_PRESETS) as SkillPresetId[];
const VALID_EGG_NAMES = new Set<string>(NIGHT_MOB_SPAWN_EGGS.map((e) => e.name));
const VALID_ANATOMY_TARGETS: readonly AnatomyTargetKind[] = ["villager", "cow", "zombie"];
const VALID_DEFENSE_MAPS = ["nuketown", "hijacked", "arena", "moon_crater"] as const;

export type ModHubConfigPatch = {
  activePresetId?: ModHubPresetId | null;
  terrain?: Partial<ModHubTerrainConfig>;
  lighting?: Partial<ModHubLightingConfig>;
  gravity?: Partial<ModHubGravityConfig>;
  physics?: Partial<PhysicsSettings>;
  movement?: Partial<ModHubMovementConfig>;
  pixelGore?: Partial<PixelGoreSettings>;
  combat?: Partial<ModHubCombatConfig>;
  mobs?: Partial<Omit<ModHubMobsConfig, "boss">> & { boss?: Partial<ModHubMobsConfig["boss"]> };
  loadout?: Partial<ModHubLoadoutConfig>;
};

/** Pure factory: returns a fresh validated ModHubSandboxConfig without touching any global store. */
export function createModHubConfig(initial?: ModHubConfigPatch | null): ModHubSandboxConfig {
  const base = deepClone(BASE_DEFAULTS);
  if (!initial || typeof initial !== "object") return base;
  return patchModHubConfig(base, initial);
}

/** Pure preset switch: returns a fresh config for `presetId` without mutating input or global state. */
export function applyPresetToConfig(
  _current: Readonly<ModHubSandboxConfig>,
  presetId: ModHubPresetId,
): ModHubSandboxConfig {
  if (!isModHubPresetId(presetId)) {
    throw new RangeError(`Unknown Mod Hub preset: ${String(presetId)}`);
  }
  return deepClone(MOD_HUB_PRESETS[presetId].config);
}

/** Pure reset: returns a fresh deep copy of DEFAULT_SANDBOX_CONFIG with zero side effects. */
export function resetModHubConfig(): ModHubSandboxConfig {
  return deepClone(BASE_DEFAULTS);
}

/** Pure validated patch: clamps every field cleanly and never mutates the input config. */
export function patchModHubConfig(
  current: Readonly<ModHubSandboxConfig>,
  patch: ModHubConfigPatch,
): ModHubSandboxConfig {
  const next = deepClone(current) as ModHubSandboxConfig;

  if (patch.activePresetId === null || isModHubPresetId(patch.activePresetId)) {
    next.activePresetId = patch.activePresetId;
  }

  if (patch.terrain) {
    const t = patch.terrain;
    if (t.mode === "generated" || MOD_HUB_PRESET_LIST.some(p => p.config.terrain.mode === t.mode)) next.terrain.mode = t.mode!;
    if (t.placeId !== undefined) next.terrain.placeId = typeof t.placeId === "string" && t.placeId.trim() ? t.placeId.trim() : null;
    if (typeof t.seed === "string" && t.seed.trim()) next.terrain.seed = t.seed.trim();
    next.terrain.size = Math.round(finiteNum(t.size, next.terrain.size, 32, 256));
    next.terrain.worldRadius = Math.round(finiteNum(t.worldRadius, next.terrain.worldRadius, 1, 12));
    if (typeof t.clearWater === "boolean") next.terrain.clearWater = t.clearWater;
    if (t.enclosure !== undefined) {
      next.terrain.enclosure = t.enclosure
        ? {
            roofY: finiteNum(t.enclosure.roofY, 16, 4, 64),
            lightLevel: finiteNum(t.enclosure.lightLevel, 0.3, 0.05, 1),
            ambientHex: typeof t.enclosure.ambientHex === "string" ? t.enclosure.ambientHex : "#1c2030",
          }
        : null;
    }
  }

  if (patch.lighting) {
    const l = patch.lighting;
    next.lighting.hour = finiteNum(l.hour, next.lighting.hour, 0, 23.95);
    if (typeof l.runDay === "boolean") next.lighting.runDay = l.runDay;
    next.lighting.skyTurn = finiteNum(l.skyTurn, next.lighting.skyTurn, -180, 180);
    next.lighting.skyStrength = finiteNum(l.skyStrength, next.lighting.skyStrength, 0.05, 2.5);
    if (typeof l.shaded === "boolean") next.lighting.shaded = l.shaded;
    if (l.skyMode === "always" || l.skyMode === "play" || l.skyMode === "never") next.lighting.skyMode = l.skyMode;
    if (typeof l.starfield === "boolean") next.lighting.starfield = l.starfield;
    if (typeof l.fogColor === "string" && /^#[0-9a-f]{6}$/i.test(l.fogColor)) next.lighting.fogColor = l.fogColor;
    next.lighting.fogDensity = finiteNum(l.fogDensity, next.lighting.fogDensity, 0, 0.12);
  }

  if (patch.physics) {
    next.physics = validPhysics(patch.physics, next.physics);
  }
  if (typeof patch.physics?.gravityScale === "number" && Number.isFinite(patch.physics.gravityScale)) {
    next.gravity.gravityScale = next.physics.gravityScale;
    next.gravity.playerGravity = playerGravityFor(next.physics.gravityScale);
  }

  if (patch.gravity) {
    const g = patch.gravity;
    if (typeof g.gravityScale === "number" && Number.isFinite(g.gravityScale)) {
      const gs = clamp(g.gravityScale, PHYSICS_FIELDS.gravityScale.min, PHYSICS_FIELDS.gravityScale.max);
      next.gravity.gravityScale = gs;
      next.physics.gravityScale = gs;
      if (!Number.isFinite(g.playerGravity)) {
        next.gravity.playerGravity = playerGravityFor(gs);
      }
    }
    if (typeof g.playerGravity === "number" && Number.isFinite(g.playerGravity)) {
      next.gravity.playerGravity = clamp(g.playerGravity, 2, 64);
    }
    next.gravity.jumpSpeed = finiteNum(g.jumpSpeed, next.gravity.jumpSpeed, 2, 20);
    next.gravity.flySpeed = finiteNum(g.flySpeed, next.gravity.flySpeed, 5, 150);
    next.gravity.moonGravity = finiteNum(g.moonGravity, next.gravity.moonGravity, 0.05, 1);
    if (typeof g.lowGFlightBoost === "boolean") next.gravity.lowGFlightBoost = g.lowGFlightBoost;
  }

  if (patch.movement) {
    const m = patch.movement;
    for (const key of [
      "slideEnabled",
      "frostWalker",
      "wallJumpEnabled",
      "survivalNoFly",
      "superSpeed",
      "timeSlowEnabled",
      "waterRunEnabled",
      "verletRopeEnabled",
    ] as const) {
      if (typeof m[key] === "boolean") next.movement[key] = m[key];
    }
    next.movement.slideSpeed = finiteNum(m.slideSpeed, next.movement.slideSpeed, 5.8, 12);
    next.movement.frostSlideSpeed = finiteNum(m.frostSlideSpeed, next.movement.frostSlideSpeed, 6, 16);
    next.movement.timeSlowRadius = Math.round(finiteNum(m.timeSlowRadius, next.movement.timeSlowRadius, 4, 24));
    next.movement.timeSlowScale = finiteNum(m.timeSlowScale, next.movement.timeSlowScale, 0.1, 0.6);
    if (m.wallJumpCameraMode === "quick_whip" || m.wallJumpCameraMode === "full_flip" || m.wallJumpCameraMode === "gun_only") {
      next.movement.wallJumpCameraMode = m.wallJumpCameraMode;
    }
    if (m.wallJumpGunStyle === "invert" || m.wallJumpGunStyle === "barrel360" || m.wallJumpGunStyle === "whip") {
      next.movement.wallJumpGunStyle = m.wallJumpGunStyle;
    }
    if (m.landingMode && VALID_LANDING.includes(m.landingMode)) next.movement.landingMode = m.landingMode;
    if (m.flightMode === "walk" || m.flightMode === "fly") next.movement.flightMode = m.flightMode;
  }

  if (patch.pixelGore) {
    next.pixelGore = validPixelGore(patch.pixelGore, next.pixelGore);
  }

  if (patch.combat) {
    const c = patch.combat;
    if (typeof c.sndEnabled === "boolean") next.combat.sndEnabled = c.sndEnabled;
    if (c.sndMap === "nuketown" || c.sndMap === "hijacked") next.combat.sndMap = c.sndMap;
    if (c.sndRules && typeof c.sndRules === "object") {
      const rules = { ...DEFAULT_SND_RULES, ...next.combat.sndRules, ...c.sndRules };
      if (!sndConfigError(SND_MAPS[next.combat.sndMap], rules) &&
          [rules.lockIn, rules.allowLeave, rules.requireWeapon].every(v => typeof v === "boolean") &&
          ["forfeit", "lose_stake"].includes(rules.leavePenalty)) next.combat.sndRules = rules;
    }
    if (c.defenseMap === null || (typeof c.defenseMap === "string" && (VALID_DEFENSE_MAPS as readonly string[]).includes(c.defenseMap))) {
      next.combat.defenseMap = c.defenseMap;
    }
    if (typeof c.defenseLimited === "boolean") next.combat.defenseLimited = c.defenseLimited;
    if (c.destructionPreset && VALID_DESTRUCTION.includes(c.destructionPreset)) {
      next.combat.destructionPreset = c.destructionPreset;
      if (c.blockDestruction === undefined) {
        next.combat.blockDestruction = DESTRUCTION_PRESETS[c.destructionPreset].blockDestruction;
      }
    }
    next.combat.blockDestruction = finiteNum(c.blockDestruction, next.combat.blockDestruction, 0, 1);
    if (c.skillPreset && VALID_SKILL_PRESETS.includes(c.skillPreset)) next.combat.skillPreset = c.skillPreset;
    next.combat.bulletsToKillBody = Math.round(finiteNum(c.bulletsToKillBody, next.combat.bulletsToKillBody, 2, 12));
    if (c.fireMode && VALID_FIRE_MODES.includes(c.fireMode)) next.combat.fireMode = c.fireMode;
    next.combat.rpm = Math.round(finiteNum(c.rpm, next.combat.rpm, 60, 1200));
    next.combat.bulletMm = finiteNum(c.bulletMm, next.combat.bulletMm, 4, 25);
    next.combat.gunPower = finiteNum(c.gunPower, next.combat.gunPower, 0.5, 6);
    next.combat.chipScale = finiteNum(c.chipScale, next.combat.chipScale, 0.2, 3);
    next.combat.kickScale = finiteNum(c.kickScale, next.combat.kickScale, 0.2, 3);
  }

  if (patch.mobs) {
    const mb = patch.mobs;
    if (typeof mb.zombiesMode === "boolean") next.mobs.zombiesMode = mb.zombiesMode;
    next.mobs.zombieStartRound = Math.round(finiteNum(mb.zombieStartRound, next.mobs.zombieStartRound, 1, 50));
    next.mobs.zombieGameSpeed = finiteNum(mb.zombieGameSpeed, next.mobs.zombieGameSpeed, 0.25, 4);
    if (Array.isArray(mb.nightEggs)) {
      next.mobs.nightEggs = mb.nightEggs.filter((name): name is NightEggName => VALID_EGG_NAMES.has(name));
    }
    if (Array.isArray(mb.anatomyTargets)) {
      next.mobs.anatomyTargets = mb.anatomyTargets.filter((k): k is AnatomyTargetKind => VALID_ANATOMY_TARGETS.includes(k));
    }
    if (mb.boss) {
      if (typeof mb.boss.enabled === "boolean") next.mobs.boss.enabled = mb.boss.enabled;
      if (typeof mb.boss.name === "string" && mb.boss.name.trim()) next.mobs.boss.name = mb.boss.name.trim();
      next.mobs.boss.scale = finiteNum(mb.boss.scale, next.mobs.boss.scale, 0.5, 5);
      next.mobs.boss.maxHp = Math.round(finiteNum(mb.boss.maxHp, next.mobs.boss.maxHp, 100, 10000));
      if (typeof mb.boss.wingman === "boolean") next.mobs.boss.wingman = mb.boss.wingman;
      next.mobs.boss.waveAllies = Math.round(finiteNum(mb.boss.waveAllies, next.mobs.boss.waveAllies, 0, 6));
    }
  }

  if (patch.loadout) {
    const lo = patch.loadout;
    if (Array.isArray(lo.items) && lo.items.length > 0) {
      const items = lo.items.slice(0, 9);
      if (items.every(item => item && typeof item.id === "string" && item.id.trim() &&
          typeof item.label === "string" && item.label.trim() &&
          ["lantern", "block", "gun", "hand", "glove", "ring", "thing", "power"].includes(item.kind) &&
          [item.url, item.take, item.colour, item.top].every(v => v === undefined || typeof v === "string"))) {
        next.loadout.items = deepClone(items);
      }
    }
    next.loadout.primarySlot = Math.round(
      finiteNum(lo.primarySlot, Math.min(next.loadout.primarySlot, next.loadout.items.length - 1), 0, Math.max(0, next.loadout.items.length - 1)),
    );
    if (typeof lo.ringCorps === "string" && Object.hasOwn(corps, lo.ringCorps)) next.loadout.ringCorps = lo.ringCorps;
    if (lo.ringPower && powers.includes(lo.ringPower)) next.loadout.ringPower = lo.ringPower;
  }

  return next;
}

/** Pure combat rules preview derived from a ModHubSandboxConfig (wired to mpCombatRules.ts). */
export function deriveCombatPreview(config: Readonly<ModHubSandboxConfig>, gunId: "M4" | "M1911" | "AWM" = "M4") {
  const rules: MpCombatRules = {
    ...DEFAULT_COMBAT,
    bulletsToKillBody: config.combat.bulletsToKillBody,
    skill: { ...SKILL_PRESETS[config.combat.skillPreset] },
  };
  const body = bulletDamage(rules, gunId, "upper_chest");
  const head = bulletDamage(rules, gunId, "head");
  const destruction = makeDestructionConfig(config.combat.destructionPreset, {
    blockDestruction: config.combat.blockDestruction,
  });
  const defenseCap = config.combat.defenseMap ? createDefenseBuild(config.combat.defenseMap).cap : 0;
  return { rules, body, head, destruction, defenseCap };
}

/** Pure serialization round-trip for saving/restoring Mod Hub configs cleanly. */
export function serializeModHubConfig(config: Readonly<ModHubSandboxConfig>): string {
  return JSON.stringify(config);
}

export function deserializeModHubConfig(json: string): ModHubSandboxConfig {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return resetModHubConfig();
    return createModHubConfig(parsed as ModHubConfigPatch);
  } catch {
    return resetModHubConfig();
  }
}

/* ─────────────────────────── Deterministic Procedural Voxel PlaceFile Builders ─────────────────────────── */

export type ModHubPlace = GenPlace & { presetId: ModHubPresetId; seed: number };

/**
 * Builds a real, playable voxel `PlaceFile` (compatible with `ModelStage.loadPlace` & `PlaceWorld`)
 * for each of the 5 Mod Hub sandboxes. 100% deterministic, headless-safe, zero network/DOM.
 */
export function buildPresetPlace(presetId: ModHubPresetId, seedOverride?: string | number): ModHubPlace {
  const preset = MOD_HUB_PRESETS[presetId];
  const seed = seedOf(seedOverride ?? preset.config.terrain.seed);
  const W = 64;
  const D = 64;
  const H = 36;
  const y0 = SEA - 6;
  const G = new Grid(W, D, H, y0);
  const cx = W >> 1;
  const cz = D >> 1;
  const mobs: ModHubPlace["mobs"] = [];
  const features: string[] = [];

  const fillColumn = (i: number, k: number, topY: number, topBlock: string, subBlock: string) => {
    for (let y = y0; y <= topY; y++) {
      G.set(i, y, k, y === topY ? topBlock : y >= topY - 2 ? subBlock : "stone");
    }
  };

  if (presetId === "nuketown_match") {
    // Cul-de-sac asphalt road + lawns + Green House & Yellow House walls + Bus & Truck cover
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const dx = i - cx;
        const dz = k - cz;
        const dist = Math.hypot(dx, dz);
        const onRoad = Math.abs(dz) <= 7 || dist <= 13;
        fillColumn(i, k, SEA - 1, onRoad ? "deepslate" : "grass_block", onRoad ? "gravel" : "dirt");
        // Perimeter fence
        if (i === 1 || i === W - 2 || k === 1 || k === D - 2) {
          G.set(i, SEA, k, "oak_planks");
          G.set(i, SEA + 1, k, "oak_planks");
        }
      }
    }
    // Green House (West) & Yellow House (East) facing cul-de-sac with doorway + upstairs window
    const buildHouse = (x0: number, z0: number, wallBlock: string) => {
      for (let k = z0; k < z0 + 12; k++) {
        for (let i = x0; i < x0 + 10; i++) {
          const edge = i === x0 || i === x0 + 9 || k === z0 || k === z0 + 11;
          G.set(i, SEA - 1, k, "oak_planks");
          for (let y = SEA; y <= SEA + 6; y++) {
            const door = Math.abs(k - (z0 + 6)) <= 1 && y <= SEA + 2;
            const win = y === SEA + 4 && (k === z0 + 3 || k === z0 + 8);
            if (y === SEA + 6) G.set(i, y, k, "spruce_planks");
            else if (edge && !door) G.set(i, y, k, win ? "glass_pane" : wallBlock);
          }
        }
      }
    };
    buildHouse(8, cz - 6, "moss_block");
    buildHouse(W - 18, cz - 6, "cut_sandstone");
    // Center Bus (North of center) & Moving Truck (South of center) cover
    for (let i = cx - 6; i <= cx + 4; i++) {
      for (let k = cz - 10; k <= cz - 7; k++) {
        G.set(i, SEA, k, "iron_ore");
        G.set(i, SEA + 1, k, k === cz - 10 || k === cz - 7 ? "blue_ice" : "iron_ore");
        G.set(i, SEA + 2, k, "diorite");
      }
    }
    for (let i = cx - 4; i <= cx + 6; i++) {
      for (let k = cz + 7; k <= cz + 10; k++) {
        G.set(i, SEA, k, "oak_planks");
        G.set(i, SEA + 1, k, "oak_planks");
        G.set(i, SEA + 2, k, "birch_planks");
      }
    }
    features.push("nuketown_cul_de_sac", "green_house", "yellow_house", "bus_cover", "moving_truck");
  } else if (presetId === "hostile_cave_arena") {
    // Subterranean stone/deepslate cavern with vaulted perimeter roof, stalactites, glowing ore/lanterns, and central skylight
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const dx = i - cx;
        const dz = k - cz;
        const r = Math.hypot(dx, dz);
        const bump = Math.round((hash(seed, i, k, 1) - 0.5) * 1.4);
        const floorY = r < 7 ? SEA - 1 : SEA - 1 + Math.max(0, Math.floor((r - 18) * 0.25)) + (r > 10 ? bump : 0);
        const floorMat = hash(seed, i, k, 2) < 0.35 ? "deepslate" : hash(seed, i, k, 3) < 0.18 ? "tuff" : "stone";
        fillColumn(i, k, floorY, floorMat, "deepslate");

        // Enclosing outer cavern wall
        if (r >= 24) {
          for (let y = floorY + 1; y <= SEA + 16; y++) {
            const ore = hash(seed, i + y * 3, k, 4) < 0.08 ? "deepslate_iron_ore" : "deepslate";
            G.set(i, y, k, ore);
          }
        }
        // Vaulted rock ceiling around arena (leaving central sinkhole r < 10 open so Place.groundAt lands on cave floor!)
        if (r >= 10 && r < 25) {
          const archH = Math.round(SEA + 12 + Math.min(5, (25 - r) * 0.3));
          for (let y = archH; y <= Math.min(y0 + H - 1, archH + 3); y++) {
            G.set(i, y, k, y === archH ? "dripstone_block" : "deepslate");
          }
          // Stalactites hanging from vault
          if (hash(seed, i, k, 5) < 0.045 && r > 12) {
            const len = 1 + Math.floor(hash(seed, i, k, 6) * 3);
            for (let s = 1; s <= len; s++) G.set(i, archH - s, k, s === len ? "pointed_dripstone" : "dripstone_block");
          }
        }
        // Glowing shroomlight / magma cavern light pockets along walls
        if (r >= 17 && r <= 23 && hash(seed, i, k, 7) < 0.025) {
          G.set(i, floorY + 1, k, hash(seed, i, k, 8) < 0.5 ? "shroomlight" : "glowstone");
        }
      }
    }
    // 4 cavern rock pillars for wall-jumping & cover
    for (const [px, pz] of [[-11, -11], [11, -11], [-11, 11], [11, 11]] as const) {
      for (let y = SEA; y <= SEA + 12; y++) {
        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            if (Math.abs(ox) + Math.abs(oz) <= 1) G.set(cx + px + ox, y, cz + pz + oz, y % 5 === 0 ? "glowstone" : "deepslate");
          }
        }
      }
    }
    /* Two ways to go (J: "within a cave as doom so i can get out or go deeper"). `top`: the block walked on; three clear over it. */
    const carve = (x: number, z: number, top: number, clearTo = top + 3) => {
      for (let y = top + 1; y <= clearTo; y++) G.set(cx + x, y, cz + z, "air");
    };
    /* Out: level through the west wall to a ledge under the open sky, a two-block lip at the world's edge. */
    for (let x = -28; x <= -22; x++) for (let z = -1; z <= 1; z++) {
      G.set(cx + x, SEA - 1, cz + z, "stone");
      carve(x, z, SEA - 1);
    }
    for (let x = -31; x <= -29; x++) for (let z = -2; z <= 2; z++) carve(x, z, SEA - 1, y0 + H - 1);
    for (let z = -2; z <= 2; z++) carve(-32, z, SEA + 1, y0 + H - 1);
    /* Deeper: a ramp down inside the south-east wall, one block a step, to a room on the lowest floor there is. */
    for (let x = 15; x <= 20; x++) for (let z = 16; z <= 18; z++) {
      const top = SEA - 1 - (x - 15);
      G.set(cx + x, top, cz + z, "stone");
      carve(x, z, top, top + 4);
    }
    for (let x = 21; x <= 28; x++) for (let z = 13; z <= 20; z++) carve(x, z, y0);
    G.set(cx - 25, SEA + 3, cz, "glowstone");
    G.set(cx + 24, y0 + 4, cz + 17, "glowstone");
    mobs.push(
      { kind: "creeper", x: -8.5, z: 6.5, biome: "cave" },
      { kind: "creeper", x: 9.5, z: -7.5, biome: "cave" },
    );
    features.push("vaulted_cavern", "stalactites", "glow_pockets", "cavern_pillars", "way_out", "lower_room");
  } else if (presetId === "moon_crater_low_g") {
    // Multi-ring lunar regolith impact crater + north lunar monolith
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const dx = i - cx;
        const dz = k - cz;
        const r = Math.hypot(dx, dz);
        let h = SEA - 1;
        if (r < 14) {
          // Gentle crater bowl
          h = SEA - 1 - Math.round((1 - (r / 14) ** 2) * 2);
        } else if (r <= 25) {
          // Raised impact rim peaking around r = 20
          const rim = Math.exp(-(((r - 20) / 4.2) ** 2));
          h = SEA - 1 + Math.round(rim * 7);
        } else {
          h = SEA + Math.round((hash(seed, i, k, 9) - 0.5) * 2);
        }
        // Keep central spawn flat at SEA - 1 for crisp footing
        if (r < 4) h = SEA - 1;
        const n = hash(seed, i, k, 10);
        const top = n < 0.45 ? "andesite" : n < 0.72 ? "smooth_basalt" : n < 0.88 ? "tuff" : "diorite";
        fillColumn(i, k, h, top, "basalt");
      }
    }
    // Lunar Monolith spire on the north rim
    for (let y = SEA + 5; y <= SEA + 16; y++) {
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 0; oz++) {
          G.set(cx + ox, y, cz - 20 + oz, y === SEA + 11 || y === SEA + 15 ? "sea_lantern" : "obsidian");
        }
      }
    }
    features.push("lunar_crater_basin", "crater_rim", "lunar_monolith");
  } else if (presetId === "pixelgore_wound_lab") {
    // High-visibility anatomical test floor + distance lanes + water wash trough + fire cauterize pit
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const dx = i - cx;
        const dz = k - cz;
        const line = Math.abs(dz) === 8 || Math.abs(dz) === 16 || Math.abs(dz) === 24;
        const lane = Math.abs(dx) === 0 || Math.abs(dx) === 8;
        const top = line ? "red_wool" : lane ? "smooth_sandstone" : (i + k) % 2 === 0 ? "calcite" : "diorite";
        fillColumn(i, k, SEA - 1, top, "stone");
        // Water wash station on west side (-14..-10, -4..4)
        if (dx >= -14 && dx <= -10 && dz >= -4 && dz <= 4) {
          G.set(i, SEA - 1, k, "water");
        }
        // Fire/magma cauterize pad on east side (10..14, -4..4)
        if (dx >= 10 && dx <= 14 && dz >= -4 && dz <= 4) {
          G.set(i, SEA - 1, k, "magma_block");
        }
      }
    }
    // Brick & plank backstop wall at z = -18
    for (let i = cx - 16; i <= cx + 16; i++) {
      for (let y = SEA; y <= SEA + 5; y++) {
        G.set(i, y, cz - 18, y === SEA + 5 ? "oak_planks" : "bricks");
      }
    }
    mobs.push(
      { kind: "villager", x: -3.5, z: -8.5, biome: "plains" },
      { kind: "villager", x: 3.5, z: -8.5, biome: "plains" },
    );
    features.push("anatomy_range", "water_wash_trough", "magma_cauterize_pad", "backstop_wall");
  } else {
    // coop_boss_arena: octagonal basalt colosseum with stepped stadium walls, magma braziers & iron cover pillars
    for (let k = 0; k < D; k++) {
      for (let i = 0; i < W; i++) {
        const dx = Math.abs(i - cx);
        const dz = Math.abs(k - cz);
        const oct = Math.max(dx, dz, (dx + dz) * 0.72);
        let h = SEA - 1;
        if (oct > 22) h = SEA - 1 + Math.min(10, Math.floor((oct - 22) * 1.4));
        const mat = oct > 22 ? "blackstone" : (i + k) % 4 === 0 ? "deepslate" : "smooth_basalt";
        fillColumn(i, k, h, mat, "deepslate");
      }
    }
    // 6 destructible iron & brick cover pillars around the boss arena
    const pillars: readonly [number, number][] = [
      [-10, -10], [10, -10], [-14, 0], [14, 0], [-10, 10], [10, 10],
    ];
    for (const [px, pz] of pillars) {
      for (let y = SEA; y <= SEA + 4; y++) {
        for (let ox = -1; ox <= 1; ox++) {
          G.set(cx + px + ox, y, cz + pz, y === SEA + 4 ? "obsidian" : y >= SEA + 2 ? "iron_ore" : "bricks");
        }
      }
      G.set(cx + px, SEA + 5, cz + pz, "shroomlight");
    }
    mobs.push({ kind: "creeper", x: 0.5, z: -12.5, biome: "arena" });
    features.push("boss_colosseum", "iron_cover_pillars", "dusk_braziers");
  }

  let solid = 0;
  for (let idx = 0; idx < G.cells.length; idx++) if (G.cells[idx] !== 0) solid++;

  const biomes = new Array(W * D).fill(presetId === "hostile_cave_arena" ? "mountains" : "plains");
  return {
    v: 1,
    id: preset.config.terrain.placeId ?? `modhub_${presetId}`,
    presetId,
    seed,
    name: preset.name,
    biome: presetId === "hostile_cave_arena" ? "cave" : presetId === "moon_crater_low_g" ? "moon" : "arena",
    note: preset.tagline,
    x: -cx,
    z: -cz,
    w: W,
    d: D,
    y0,
    h: H,
    sea: SEA,
    solid,
    palette: G.pal,
    data: "",
    cells: G.cells,
    biomes,
    mobs,
    features,
  };
}

/* ─────────────────────────── Headless-Safe THREE.DataTexture Swatches ─────────────────────────── */

const SWATCH_PALETTES: Record<ModHubPresetId | "default", [number, number, number, number, number, number]> = {
  default: [95, 159, 53, 122, 86, 54],
  nuketown_match: [56, 189, 248, 224, 194, 96],
  hostile_cave_arena: [77, 77, 82, 245, 158, 11],
  moon_crater_low_g: [18, 24, 48, 74, 222, 128],
  pixelgore_wound_lab: [220, 220, 224, 225, 45, 72],
  coop_boss_arena: [44, 40, 48, 168, 85, 247],
};

/**
 * Pure 16×16 pixel-art THREE.DataTexture swatch (NearestFilter, zero DOM canvas).
 * Safe in headless Node tests and Three.js shaders/materials.
 */
export function buildModHubSwatchTexture(presetId: ModHubPresetId | "default"): THREE.DataTexture {
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  const [r1, g1, b1, r2, g2, b2] = SWATCH_PALETTES[presetId];
  const seed = seedOf(presetId);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const accent = ((x + y) % 5 === 0) || (x >= 5 && x <= 10 && y >= 5 && y <= 10 && (x === 5 || x === 10 || y === 5 || y === 10));
      const jitter = Math.round((hash(seed, x, y, 1) - 0.5) * 18);
      const baseR = accent ? r2 : r1;
      const baseG = accent ? g2 : g1;
      const baseB = accent ? b2 : b1;
      const k = border ? 0.65 : 1;
      const idx = (y * size + x) * 4;
      data[idx] = clamp(Math.round(baseR * k + jitter), 0, 255);
      data[idx + 1] = clamp(Math.round(baseG * k + jitter), 0, 255);
      data[idx + 2] = clamp(Math.round(baseB * k + jitter), 0, 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/* ─────────────────────────── Live Unified Builder Sandbox Integration ─────────────────────────── */

export type LiveStageLike = {
  gen?: object | null;
  loadPlace?: (file: PlaceFile | null, kinds?: string[]) => boolean;
  setShaders?: (on: boolean) => void;
  setClearWater?: (on: boolean) => void;
  setWorldSize?: (r: number) => void;
  carryView?: () => unknown;
  applyView?: (v: unknown) => void;
  wakeFights?: () => void;
  isDirty?: boolean;
  setSize?: (scale: number) => void;
  sizeNow?: () => number;
  setViewAt?: (p: readonly number[], t: readonly number[]) => void;
  groundAt?: (x: number, z: number) => number | null;
  oneWorld?: () => {
    heightAt: (x: number, z: number) => number;
    solid: (x: number, y: number, z: number) => boolean;
    waterAt?: (x: number, z: number) => number | null;
  };
  mainRadius?: () => number;
  mainIsItem?: () => boolean;
  root?: unknown;
  follow?: unknown;
  scene?: THREE.Object3D;
  camera?: { position: { x: number; y: number; z: number } };
  flyer?: {
    on?: boolean;
    /** Play (your hand and hotbar), not the free flight. */
    play?: boolean;
    edits?: LiveKitLike["edits"] | null;
    player?: {
      x?: number;
      y?: number;
      z?: number;
      yaw?: number;
      pitch?: number;
      place?: (x: number, y: number, z: number, yaw?: number, pitch?: number) => void;
      superSpeed: boolean;
      speed: number;
      mode: "walk" | "fly";
      setMode: (mode: "walk" | "fly") => void;
    };
  } | null;
  playKit?: () => LiveKitLike | null;
};

export type LiveKitLike = {
  hotbar: {
    slots: (HeldItem | null)[];
    selected: number;
    stowed: boolean;
  };
  ring: Ring;
  loadout: (items: readonly HeldItem[], selected?: number) => void;
  queueNight: (eggs: readonly Egg[]) => void;
  night?: { dispose: () => void };
  edits?: {
    setDefenseBudget: (b?: ReturnType<typeof createDefenseBuild>) => void;
    clearAll?: () => void;
  };
};

export type LiveSandboxAdapters = {
  stage?: LiveStageLike | null;
  kit?: LiveKitLike | null;
  setDay?: (patch: { hour?: number; run?: boolean }) => void;
  setZombies?: (patch: { on: boolean; startRound?: number; gameSpeed?: number }) => void;
  /** Reset: J's own time and zombie sliders come back. Without these the defaults are set. */
  clearDay?: () => void;
  clearZombies?: () => void;
  preserveCamera?: boolean;
  /** When false, skips writing to global zustand stores (used for isolated dry-runs). Defaults to true. */
  syncStores?: boolean;
};

export type ApplySandboxResult = {
  presetId: ModHubPresetId | null;
  config: ModHubSandboxConfig;
  place: ModHubPlace | null;
  cameraPreserved: boolean;
  appliedSystems: string[];
};

function applyConfigToStores(config: Readonly<ModHubSandboxConfig>) {
  // 1. Global physics settings (gravity, knockback, splash, dismember, shake, crawl): for this session, never saved as J's own
  overridePhysicsSettings({ ...config.physics, gravityScale: config.gravity.gravityScale });

  // 2. Live player physics tuning (TUNE used by playtest/physics.ts & world/player.ts)
  PLAYER_PHYSICS_TUNE.gravity = config.gravity.playerGravity;
  PLAYER_PHYSICS_TUNE.jump = config.gravity.jumpSpeed;
  PLAYER_PHYSICS_TUNE.flySpeed = config.gravity.flySpeed;
  PLAYER_PHYSICS_TUNE.moonGravity = config.gravity.moonGravity;

  // 3. Movement / Slide / Speedster / Verlet Rope (3, 4 and 6 lie over J's own settings for this session, like 1)
  useModPhysics.getState().override({
    slideEnabled: config.movement.slideEnabled,
    frostWalker: config.movement.frostWalker,
    slideSpeed: config.movement.slideSpeed,
    frostSlideSpeed: config.movement.frostSlideSpeed,
    timeSlowEnabled: config.movement.timeSlowEnabled,
    timeSlowRadius: config.movement.timeSlowRadius,
    timeSlowScale: config.movement.timeSlowScale,
    waterRunEnabled: config.movement.waterRunEnabled,
    verletRopeEnabled: config.movement.verletRopeEnabled,
  });

  // 4. Wall-jump & Survival No-Fly
  useWallJump.getState().override({
    enabled: config.movement.wallJumpEnabled,
    cameraMode: config.movement.wallJumpCameraMode,
    gunStyle: config.movement.wallJumpGunStyle,
    survivalNoFly: config.movement.survivalNoFly,
  });

  // 5. Power Slam Landing mode
  usePowerSlam.getState().setMode(config.movement.landingMode);

  // 6. PixelGore+ wounds & corpses
  overridePixelGoreSettings(config.pixelGore);

  // 7. Sky lighting angle/strength
  SKYSET.turn = config.lighting.skyTurn;
  SKYSET.sky = config.lighting.skyStrength;
  LOOK.sky = config.lighting.skyMode;
}

/* ── Guns ── */

const gunKey = (item: HeldItem) => item.url ?? item.id;

/** The preset's own gun: the one in the first hand, else the first gun on the bar. */
export function primaryGun(config: Readonly<ModHubSandboxConfig>): HeldItem | null {
  const { items, primarySlot } = config.loadout;
  const held = items[primarySlot];
  return held?.kind === "gun" ? held : items.find((item) => item.kind === "gun") ?? null;
}

/** The preset's tuning lies over J's own settings for its primary gun, for this session. Whatever the last preset laid down
 *  goes first, so one sandbox's tuning never leaks into the next; every other gun fires as J set it. */
function syncPresetGuns(config: Readonly<ModHubSandboxConfig>) {
  const { clearOverrides, override } = useBallistics.getState();
  clearOverrides();
  const primary = primaryGun(config);
  if (!primary) return false;
  /* A sandbox's rifle may be drawn with a stock 1911's file: J's own settings there are the 1911's, not a rifle's. */
  const stock = GUNS.find((gun) => gun.url === primary.url) ?? primary;
  /* How a burst fires belongs to the preset's own gun; outside Burst, J's own values stay. */
  const { burstCount, gapMs } = defaultsFor(primary.label);
  override(gunKey(primary), stock.label, {
    mode: config.combat.fireMode,
    rpm: config.combat.rpm,
    bulletMm: config.combat.bulletMm,
    power: config.combat.gunPower,
    chipScale: config.combat.chipScale,
    kickScale: config.combat.kickScale,
    ...(config.combat.fireMode === "Burst" ? { burstCount, gapMs } : {}),
  });
  return true;
}

/* ── The boss's size ── */

const bossBase = new WeakMap<object, { root: unknown; size: number }>();

/** The sandbox's main creature at `scale` times the size it had; null gives that size back. An item is never a boss. */
export function setBossScale(stage: LiveStageLike | null | undefined, scale: number | null): boolean {
  if (!stage?.setSize) return false;
  const kept = bossBase.get(stage);
  const base = kept && kept.root === stage.root ? kept.size : null;
  if (scale === null) {
    bossBase.delete(stage);
    if (base === null) return false;
    stage.setSize(base);
    return true;
  }
  if (!Number.isFinite(scale) || scale <= 0 || stage.mainIsItem?.()) return false;
  const size = base ?? stage.sizeNow?.() ?? 1;
  if (!Number.isFinite(size) || size <= 0) return false;
  bossBase.set(stage, { root: stage.root, size });
  stage.setSize(size * scale);
  return true;
}

/* ── Where you stand and what you see after the ground changed ── */

const EYE_HEIGHT = 1.62;

/** The nearest spot to (x, z) with room for a whole body, on dry ground; `level` keeps it off walls, roofs and cover. */
function standingSpot(stage: LiveStageLike, x: number, z: number, level?: number): [number, number, number] {
  const world = stage.oneWorld?.();
  const height = (a: number, b: number) => world?.heightAt(a, b) ?? stage.groundAt?.(a, b) ?? 0;
  for (let r = 0; r <= 24; r++) {
    for (let n = 0, count = r ? 16 : 1; n < count; n++) {
      const a = x + Math.sin((n / 16) * Math.PI * 2) * r;
      const b = z + Math.cos((n / 16) * Math.PI * 2) * r;
      const y = height(a, b);
      if (!Number.isFinite(y) || (level !== undefined && Math.abs(y - level) > 1.5)) continue;
      const water = world?.waterAt?.(a, b);
      if (water !== null && water !== undefined && water > y) continue;
      const blocked = world && [-0.3, 0.3].some((dx) => [-0.3, 0.3].some((dz) =>
        [0.05, 0.9, 1.75].some((dy) => world.solid(a + dx, y + dy, b + dz))));
      if (!blocked) return [a, y, b];
    }
  }
  const y = height(x, z);
  return [x, Number.isFinite(y) ? y : 0, z];
}

/** Puts a player who is already out walking or flying on the new ground, looking the same way. */
function placePlayer(stage: LiveStageLike, arena: boolean): boolean {
  const player = stage.flyer?.on ? stage.flyer.player : null;
  if (!player?.place) return false;
  const finite = (v?: number) => typeof v === "number" && Number.isFinite(v) ? v : 0;
  /* In an arena: the flat middle, clear of the creature standing there. Back in the open world: where you were. */
  const middle = stage.oneWorld?.().heightAt(0, 0) ?? stage.groundAt?.(0, 0) ?? 0;
  const [x, y, z] = arena
    ? standingSpot(stage, 0, Math.max(5, Math.min(9, finite(stage.mainRadius?.()) + 2)), middle)
    : standingSpot(stage, finite(player.x), finite(player.z));
  player.place(x, y + EYE_HEIGHT, z, finite(player.yaw), finite(player.pitch));
  return true;
}

/** The orbit view of a roofed arena starts outside the rock: bring it in under the skylight, from the same side. */
function viewInside(stage: LiveStageLike): boolean {
  const at = stage.camera?.position;
  if (!at || !stage.setViewAt || stage.follow || stage.flyer?.on) return false;
  if (![at.x, at.y, at.z].every(Number.isFinite)) {
    stage.setViewAt([0, 6, 8], [0, 1, 0]);
    return true;
  }
  const r = Math.hypot(at.x, at.z);
  if (r <= 9 && at.y <= 11 && at.y > 1) return false;
  const k = r > 0.01 ? 8.5 / Math.max(r, 8.5) : 1;
  stage.setViewAt([at.x * k, Math.min(9, Math.max(3, at.y)), at.z * k], [0, 1, 0]);
  return true;
}

/* ── What waits for Play ── */

type PendingPlay = { id: symbol; config: ModHubSandboxConfig; kit: boolean; spawn: boolean; terrain: boolean; world?: object | null };
let currentLaunch: symbol | undefined;
const pendingPlay = new WeakMap<object, PendingPlay>();

function configurePlayer(stage: LiveStageLike, config: Readonly<ModHubSandboxConfig>): boolean {
  const player = stage.flyer?.player;
  if (!player) return false;
  player.superSpeed = config.movement.superSpeed;
  player.speed = config.gravity.lowGFlightBoost ? Math.max(18, config.gravity.flySpeed * 0.25) : 10.92;
  /* The free flight (no hand) is a camera, not the player: it keeps flying. */
  if (stage.flyer?.play !== false) {
    const mode = config.movement.survivalNoFly ? "walk" : config.movement.flightMode;
    if (player.mode !== mode) player.setMode(mode);
  }
  return true;
}

function configureKit(kit: LiveKitLike, config: Readonly<ModHubSandboxConfig>, deferSpawn = false) {
  kit.edits?.setDefenseBudget(
    config.combat.defenseLimited && config.combat.defenseMap ? createDefenseBuild(config.combat.defenseMap) : undefined,
  );
  kit.ring = { ...kit.ring, corps: config.loadout.ringCorps, power: config.loadout.ringPower };
  kit.night?.dispose();
  kit.loadout(config.loadout.items.map((item) => ({ ...item })), config.loadout.primarySlot);
  if (deferSpawn) kit.queueNight([]);
  else queuePack(kit, config);
}

function queuePack(kit: LiveKitLike, config: Readonly<ModHubSandboxConfig>) {
  kit.queueNight(
    config.mobs.nightEggs
      .map((name) => NIGHT_MOB_SPAWN_EGGS.find((egg) => egg.name === name))
      .filter((egg): egg is Egg => !!egg),
  );
}

/** A preset launched from the orbit view: its hotbar, mobs and movement go on when Play starts (PlayBar asks each frame). */
export function applyPendingPlay(stage: LiveStageLike | null | undefined): boolean {
  const pending = stage && pendingPlay.get(stage);
  if (!pending || !stage.flyer?.on || stage.flyer.play === false) return false;
  const kit = stage.playKit?.();
  if (!kit) return false;
  pendingPlay.delete(stage);
  if (pending.world !== stage.gen) return false;
  /* Changes made in the hub since the launch count too. */
  const hub = useModHub.getState();
  const current = currentLaunch === pending.id && hub.activePresetId === pending.config.activePresetId;
  const config = current ? hub.config : pending.config;
  // Flyer.begin starts at the orbit camera, possibly outside the arena.
  if (pending.terrain) placePlayer(stage, true);
  if (pending.kit) configureKit(kit, config);
  else if (pending.spawn) queuePack(kit, config);
  configurePlayer(stage, config);
  const preset = config.activePresetId && MOD_HUB_PRESETS[config.activePresetId];
  if (current && preset) useModHub.setState({ statusNote: `${preset.name} active in shared sandbox` });
  return true;
}

/**
 * Applies one of the 5 dedicated Sandbox Presets cleanly to the shared Unified Builder sandbox
 * (preserving camera pose, floating tabs, and ratings while configuring terrain, lighting,
 * gravity, physics, PixelGore+, defense blocks, hostile mobs, and hotbar loadout).
 */
export function applyPresetToLiveSandbox(
  presetId: ModHubPresetId,
  adapters: LiveSandboxAdapters = {},
): ApplySandboxResult {
  const config = applyPresetToConfig(useModHub.getState().config, presetId);
  const appliedSystems: string[] = [];
  const preserveCamera = adapters.preserveCamera !== false;
  const syncStores = adapters.syncStores !== false;
  const stage = adapters.stage ?? null;
  const kit = adapters.kit ?? stage?.playKit?.() ?? null;

  const deferSpawn = stage?.flyer?.play === false;
  const launch: PendingPlay = { id: Symbol(), config, kit: !kit, spawn: deferSpawn, terrain: false };

  // Build deterministic voxel terrain & load into shared stage while preserving camera!
  const place = buildPresetPlace(presetId);
  let cameraPreserved = false;
  if (stage) {
    /* Before the ground changes: the creature is set down with room for its new size. */
    const previousBoss = bossBase.get(stage);
    const previousSize = stage.sizeNow?.();
    setBossScale(stage, null);
    if (config.mobs.boss.enabled && setBossScale(stage, config.mobs.boss.scale)) appliedSystems.push("bossScale");
    const savedCam = preserveCamera && !stage.flyer?.on ? stage.carryView?.() : null;
    if (stage.loadPlace && !stage.loadPlace(place)) {
      setBossScale(stage, null);
      if (previousBoss && previousBoss.root === stage.root && previousSize) {
        bossBase.set(stage, previousBoss);
        stage.setSize?.(previousSize);
      }
      if (syncStores) useModHub.setState({ statusNote: "Stage still loading. Launch again when the model appears." });
      return { presetId: null, config, place: null, cameraPreserved: false, appliedSystems: [] };
    }
    stage.setShaders?.(config.lighting.shaded);
    stage.setClearWater?.(config.terrain.clearWater);
    if (stage.loadPlace) {
      launch.terrain = true;
      appliedSystems.push("terrain");
      if (savedCam && stage.applyView) {
        stage.applyView(savedCam);
        cameraPreserved = true;
      }
      (kit?.edits ?? stage.flyer?.edits)?.clearAll?.();
      if (placePlayer(stage, true)) cameraPreserved = true;
      if (config.terrain.enclosure && viewInside(stage)) cameraPreserved = false;
      if (stage.scene && config.mobs.anatomyTargets.includes("cow")) {
        preyFieldOf(stage.scene).put("cow", 0.5, stage.groundAt?.(0.5, -11.5) ?? 0, -11.5);
      }
    }
    if (configurePlayer(stage, config)) appliedSystems.push("player");
    if (stage.flyer?.on && stage.flyer.play !== false && kit) pendingPlay.delete(stage);
    else {
      launch.world = stage.gen;
      pendingPlay.set(stage, launch);
      appliedSystems.push("pendingPlay");
    }
    stage.isDirty = true;
    stage.wakeFights?.();
  }

  if (syncStores) {
    currentLaunch = launch.id;
    applyConfigToStores(config);
    appliedSystems.push("physics", "movement", "wallJump", "powerSlam", "pixelGore", "sky");
    if (syncPresetGuns(config)) appliedSystems.push("ballistics");
  }
  if (adapters.setDay) {
    adapters.setDay({ hour: config.lighting.hour, run: config.lighting.runDay });
    appliedSystems.push("daylight");
  }

  // Configure live PlayKit (loadout, defense blocks, ring, hostile mobs)
  if (kit) {
    configureKit(kit, config, deferSpawn);
    appliedSystems.push("defenseBudget", "loadout");
    if (config.mobs.nightEggs.length) appliedSystems.push("nightMobs");
  }

  if (adapters.setZombies) {
    adapters.setZombies({
      on: config.mobs.zombiesMode,
      startRound: config.mobs.zombieStartRound,
      gameSpeed: config.mobs.zombieGameSpeed,
    });
    appliedSystems.push("zombies");
  }

  if (syncStores) {
    useModHub.getState().recordApplied(presetId, config, `${MOD_HUB_PRESETS[presetId].name} ${stage && pendingPlay.has(stage) ? "ready: press Play for its hotbar and mobs" : "active in shared sandbox"}`);
  }

  return { presetId, config, place, cameraPreserved, appliedSystems };
}

/**
 * Leaves the sandbox: J's own physics, movement, wall-jump and PixelGore+ settings come back, and daylight, defense budget, mobs, and terrain go
 * cleanly back to the Default Sandbox while preserving camera, open tabs, and ratings.
 */
export function resetLiveSandbox(adapters: LiveSandboxAdapters = {}): ApplySandboxResult {
  let config = resetModHubConfig();
  const appliedSystems: string[] = [];
  const preserveCamera = adapters.preserveCamera !== false;
  const syncStores = adapters.syncStores !== false;
  const stage = adapters.stage ?? null;
  const kit = adapters.kit ?? stage?.playKit?.() ?? null;

  const savedCam = preserveCamera && !stage?.flyer?.on ? stage?.carryView?.() : null;
  if (stage?.loadPlace) {
    const boss = bossBase.get(stage);
    const size = stage.sizeNow?.();
    setBossScale(stage, null);
    if (!stage.loadPlace(null)) {
      if (boss && boss.root === stage.root && size) {
        bossBase.set(stage, boss);
        stage.setSize?.(size);
      }
      if (syncStores) useModHub.setState({ statusNote: "Stage still loading. Reset again when the model appears." });
      return { presetId: null, config, place: null, cameraPreserved: false, appliedSystems: [] };
    }
    appliedSystems.push("terrain");
  }

  if (syncStores) {
    currentLaunch = undefined;
    /* J's own settings come back; each panel's own Reset is what puts them to the defaults. */
    clearPixelGoreOverride();
    PLAYER_PHYSICS_TUNE.gravity = playerGravityFor(clearPhysicsOverride().gravityScale);
    PLAYER_PHYSICS_TUNE.jump = PLAYER_PHYSICS_DEFAULTS.jump;
    PLAYER_PHYSICS_TUNE.flySpeed = PLAYER_PHYSICS_DEFAULTS.flySpeed;
    PLAYER_PHYSICS_TUNE.moonGravity = PLAYER_PHYSICS_DEFAULTS.moonGravity;
    useModPhysics.getState().clearOverride();
    useWallJump.getState().clearOverride();
    usePowerSlam.getState().setMode("dissolve");
    config = snapshotLiveSettings(config);
    SKYSET.turn = 0;
    SKYSET.sky = 1;
    LOOK.sky = "always";
    useBallistics.getState().clearOverrides();
    appliedSystems.push("physics", "movement", "wallJump", "powerSlam", "pixelGore", "sky", "ballistics");
  }

  if (adapters.clearDay || adapters.setDay) {
    if (adapters.clearDay) adapters.clearDay();
    else adapters.setDay?.({ hour: START_HOUR, run: false });
    appliedSystems.push("daylight");
  }

  let cameraPreserved = false;
  /* Before the player is set down: a block built in the old arena is not ground here. */
  (kit?.edits ?? stage?.flyer?.edits)?.clearAll?.();
  if (stage) {
    pendingPlay.delete(stage);
    if (!stage.loadPlace) setBossScale(stage, null);
    if (stage.setShaders) stage.setShaders(true);
    if (stage.setClearWater) stage.setClearWater(false);
    if (stage.loadPlace) {
      if (savedCam && stage.applyView) {
        stage.applyView(savedCam);
        cameraPreserved = true;
      }
      if (placePlayer(stage, false)) cameraPreserved = true;
    }
    const player = stage.flyer?.player;
    if (player) {
      configurePlayer(stage, config);
      appliedSystems.push("player");
    }
    stage.isDirty = true;
    stage.wakeFights?.();
  }

  if (kit) {
    kit.edits?.setDefenseBudget(undefined);
    kit.night?.dispose();
    kit.ring = { ...initialRing };
    kit.queueNight([]);
    kit.loadout(config.loadout.items.map((item) => ({ ...item })), 0);
    appliedSystems.push("defenseBudget", "nightMobs", "loadout");
  }

  if (adapters.clearZombies || adapters.setZombies) {
    if (adapters.clearZombies) adapters.clearZombies();
    else adapters.setZombies?.({ on: false, startRound: 1, gameSpeed: 1 });
    appliedSystems.push("zombies");
  }

  if (syncStores) {
    useModHub.getState().recordApplied(null, config, "Reset to Default Sandbox");
  }

  return { presetId: null, config, place: null, cameraPreserved, appliedSystems };
}

/* ─────────────────────────── Zustand Store (Persistent UI & Config State) ─────────────────────────── */

export const MOD_HUB_STORAGE_KEY = "polio.modhub.v1";
export type ModHubTabId = "presets" | ModHubSettingGroupId;
export type ModHubHostId = "viewbar" | "playbar" | "labs";

type ModHubStore = {
  open: boolean;
  host: ModHubHostId | null;
  /** Which bar opened it (several views can be open at once): only that one draws the panel. */
  owner: string | null;
  activeTab: ModHubTabId;
  activePresetId: ModHubPresetId | null;
  config: ModHubSandboxConfig;
  lastAppliedAt: number | null;
  statusNote: string;
  toggleOpen: (host: ModHubHostId, owner?: string) => void;
  setOpen: (open: boolean, host?: ModHubHostId) => void;
  setTab: (tab: ModHubTabId) => void;
  patchConfig: (patch: ModHubConfigPatch) => ModHubSandboxConfig;
  recordApplied: (presetId: ModHubPresetId | null, config: ModHubSandboxConfig, note: string) => void;
  resetStore: () => ModHubSandboxConfig;
};

function readStoredConfig(): ModHubSandboxConfig {
  try {
    const raw = localStorage.getItem(MOD_HUB_STORAGE_KEY);
    if (!raw) return resetModHubConfig();
    return deserializeModHubConfig(raw);
  } catch {
    return resetModHubConfig();
  }
}

/** What a full browser refused, and what was stored then (null: `config` is a whole choice of J's, a launch or a reset). */
let unsaved: { over: ModHubSandboxConfig | null; config: ModHubSandboxConfig } | null = null;

function writeStoredConfig(config: ModHubSandboxConfig, over: ModHubSandboxConfig | null = null) {
  try {
    localStorage.setItem(MOD_HUB_STORAGE_KEY, serializeModHubConfig(config));
    unsaved = null;
  } catch {
    unsaved = { over, config }; /* this session, and the next save there is room for */
  }
}

/** `rebase`, down to the single number. */
function rebaseDeep(base: unknown, mine: unknown, saved: unknown): unknown {
  if (!isPlain(base) || !isPlain(mine) || !isPlain(saved)) return rebase({ v: base }, { v: mine }, { v: saved }).v;
  const out = rebase(base, mine, saved);
  for (const key of Object.keys(out)) if (key in base && key in mine && key in saved) out[key] = rebaseDeep(base[key], mine[key], saved[key]);
  return out;
}

/** Saves one change over what the browser holds now, which another tab may have saved. `live`: this tab's config before it. */
function savePatch(patch: ModHubConfigPatch, live: ModHubSandboxConfig) {
  let stored: ModHubSandboxConfig | undefined;
  try {
    const raw = localStorage.getItem(MOD_HUB_STORAGE_KEY);
    /* Nothing there: never saved, or reset. Not readable: this tab's own settings are what is left. */
    if (raw === null) stored = resetModHubConfig();
    else if (isPlain(parsed(raw))) stored = deserializeModHubConfig(raw);
  } catch {
    /* no storage */
  }
  const from = !unsaved ? stored ?? live
    : unsaved.over && stored ? (rebaseDeep(unsaved.over, unsaved.config, stored) as ModHubSandboxConfig)
    : unsaved.config;
  writeStoredConfig(patchModHubConfig(from, patch), unsaved && !unsaved.over ? null : stored ?? null);
}

export const useModHub = create<ModHubStore>((set, get) => {
  /* The last used config is kept, but its world and hotbar went with the page: nothing is active until it is launched again. */
  const initial = { ...readStoredConfig(), activePresetId: null };
  /* The world's gravity is saved, the player's is not: both start from the saved number. */
  PLAYER_PHYSICS_TUNE.gravity = playerGravityFor(getPhysicsSettings().gravityScale);
  return {
    open: false,
    host: null,
    owner: null,
    activeTab: "presets",
    activePresetId: null,
    config: initial,
    lastAppliedAt: null,
    statusNote: "Unified Builder sandbox ready",
    toggleOpen(host, owner) {
      set((s) => (s.open ? { open: false, host: null, owner: null } : { open: true, host, owner: owner ?? host }));
    },
    setOpen(open, host) {
      set((s) => ({ open, host: open ? (host ?? s.host ?? "viewbar") : null, owner: open ? s.owner : null }));
    },
    setTab(activeTab) {
      set({ activeTab });
    },
    patchConfig(patch) {
      const live = get().config, next = patchModHubConfig(live, patch);
      set({ config: next, activePresetId: next.activePresetId });
      savePatch(patch, live);
      return next;
    },
    recordApplied(presetId, config, note) {
      const next = deepClone(config);
      next.activePresetId = presetId;
      set({
        activePresetId: presetId,
        config: next,
        lastAppliedAt: Date.now(),
        statusNote: note,
      });
      writeStoredConfig(next);
    },
    resetStore() {
      const fresh = resetModHubConfig();
      set({
        activePresetId: null,
        config: fresh,
        lastAppliedAt: Date.now(),
        statusNote: "Reset to Default Sandbox",
      });
      try {
        localStorage.removeItem(MOD_HUB_STORAGE_KEY);
        unsaved = null;
      } catch {
        unsaved = { over: null, config: fresh }; /* session-only */
      }
      return fresh;
    },
  };
});

/** One bar's hold on the shared hub: whether the panel is this bar's to draw, and it closes when the bar goes away. */
export function useModHubHost(host: ModHubHostId) {
  const owner = useId();
  const open = useModHub((s) => s.open);
  const here = useModHub((s) => s.open && s.owner === owner);
  useEffect(() => () => {
    const s = useModHub.getState();
    if (s.open && s.owner === owner) s.setOpen(false);
  }, [owner]);
  return { open, here, toggle: () => useModHub.getState().toggleOpen(host, owner), close: () => useModHub.getState().setOpen(false) };
}

/** Convenience snapshot helper that reads live stores into a unified ModHub snapshot. */
export function snapshotLiveSettings(base: Readonly<ModHubSandboxConfig> = useModHub.getState().config): ModHubSandboxConfig {
  const phys = getPhysicsSettings();
  const gore = getPixelGoreSettings();
  const mp = useModPhysics.getState();
  const wj = useWallJump.getState();
  const slam = usePowerSlam.getState();
  return patchModHubConfig(base, {
    physics: phys,
    pixelGore: gore,
    gravity: {
      gravityScale: phys.gravityScale,
      playerGravity: PLAYER_PHYSICS_TUNE.gravity,
      jumpSpeed: PLAYER_PHYSICS_TUNE.jump,
      flySpeed: PLAYER_PHYSICS_TUNE.flySpeed,
      moonGravity: PLAYER_PHYSICS_TUNE.moonGravity,
    },
    movement: {
      slideEnabled: mp.slideEnabled,
      frostWalker: mp.frostWalker,
      slideSpeed: mp.slideSpeed,
      frostSlideSpeed: mp.frostSlideSpeed,
      wallJumpEnabled: wj.enabled,
      wallJumpCameraMode: wj.cameraMode,
      wallJumpGunStyle: wj.gunStyle,
      survivalNoFly: wj.survivalNoFly,
      timeSlowEnabled: mp.timeSlowEnabled,
      timeSlowRadius: mp.timeSlowRadius,
      timeSlowScale: mp.timeSlowScale,
      waterRunEnabled: mp.waterRunEnabled,
      verletRopeEnabled: mp.verletRopeEnabled,
      landingMode: slam.mode,
    },
  });
}

export {
  DESTRUCTION_PRESETS,
  NIGHT_MOB_SPAWN_EGGS,
  PHYSICS_DEFAULTS,
  PHYSICS_FIELDS,
  PIXELGORE_DEFAULTS,
  PIXELGORE_FIELDS,
  SKILL_PRESETS,
  WEAPON_SHAPES,
  type WeaponShape,
};
