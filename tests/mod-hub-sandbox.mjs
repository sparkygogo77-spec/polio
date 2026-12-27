// Covers: src/features/play/modHubPresets.ts, src/features/play/ModHubPanel.tsx, src/features/play/PlayBar.tsx, src/features/models/ViewBar.tsx, src/features/play/SandboxLabs.tsx
/**
 * 🏠 MOD HUB SANDBOX Automated Proof Suite (headless Node, zero server/DOM required).
 *   node tests/mod-hub-sandbox.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";
import "./lib/node-ts.mjs";

const disk = new Map();
const storage = {
  getItem: (k) => disk.get(k) ?? null,
  setItem: (k, v) => { disk.set(k, String(v)); },
  removeItem: (k) => { disk.delete(k); },
};
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });

const {
  DEFAULT_SANDBOX_CONFIG,
  MOD_HUB_PRESETS,
  MOD_HUB_PRESET_IDS,
  MOD_HUB_PRESET_LIST,
  MOD_HUB_SETTING_GROUPS,
  MOD_HUB_SETTING_GROUP_IDS,
  MOD_HUB_STORAGE_KEY,
  applyPendingPlay,
  applyPresetToConfig,
  applyPresetToLiveSandbox,
  buildModHubSwatchTexture,
  buildPresetPlace,
  createModHubConfig,
  deriveCombatPreview,
  deserializeModHubConfig,
  getModHubPreset,
  isModHubPresetId,
  patchModHubConfig,
  primaryGun,
  resetLiveSandbox,
  resetModHubConfig,
  serializeModHubConfig,
  setBossScale,
  snapshotLiveSettings,
  useModHub,
} = await import("../src/features/play/modHubPresets.ts");

const {
  PHYSICS_DEFAULTS,
  PIXELGORE_DEFAULTS,
  getPhysicsSettings,
  getPixelGoreSettings,
  resetPhysicsSettings,
  resetPixelGoreSettings,
} = await import("../src/features/play/physicsSettings.ts");

const { useModPhysics } = await import("../src/features/play/modPhysics.ts");
const { WALL_JUMP_DEFAULTS, useWallJump } = await import("../src/features/play/wallJump.ts");
const { usePowerSlam } = await import("../src/features/play/powerSlam.ts");
const { defaultsFor, useBallistics } = await import("../src/features/play/ballistics.ts");
const { SKYSET, START_HOUR } = await import("../src/features/models/engine/daylight.ts");
const { DEFAULTS: PLAYER_DEFAULTS, TUNE: PLAYER_TUNE } = await import("../src/features/playtest/physics.ts");
const { Place } = await import("../src/features/creatures/place.ts");
const { GUNS, Hotbar } = await import("../src/features/play/hotbar.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { NightPack, NIGHT_MOB_SPAWN_EGGS } = await import("../src/features/play/nightMobs.ts");
const { Player } = await import("../src/features/world/player.ts");
const { placeWorld } = await import("../src/features/world/world.ts");
const { LOOK } = await import("../src/features/models/gameLook.ts");
const { preyFieldOf } = await import("../src/features/creatures/prey.ts");
const { initialRing } = await import("../src/features/play/ringLab.ts");

/* ─────────────────────────── 1. Catalog & 5 Dedicated Presets ─────────────────────────── */

test("Catalog exposes all 5 setting groups and all 5 dedicated sandbox presets", () => {
  assert.deepEqual(MOD_HUB_SETTING_GROUP_IDS, ["gunplay", "movement", "pixelgore", "combat", "mobs"]);
  assert.equal(MOD_HUB_SETTING_GROUPS.length, 5);
  assert.deepEqual(MOD_HUB_PRESET_IDS, [
    "nuketown_match",
    "hostile_cave_arena",
    "moon_crater_low_g",
    "pixelgore_wound_lab",
    "coop_boss_arena",
  ]);
  assert.equal(MOD_HUB_PRESET_LIST.length, 5);

  for (const id of MOD_HUB_PRESET_IDS) {
    assert.equal(isModHubPresetId(id), true);
    const preset = getModHubPreset(id);
    assert.ok(preset, `preset ${id} exists`);
    assert.equal(preset.id, id);
    assert.equal(preset.config.activePresetId, id);
    assert.ok(preset.config.loadout.items.length >= 4, `${id} has a full loadout`);
    assert.ok(preset.badges.length >= 3, `${id} has summary badges`);
  }
  assert.equal(isModHubPresetId("nonexistent"), false);
  assert.equal(getModHubPreset("nonexistent"), null);
  assert.equal(getModHubPreset(null), null);
});

test("Each of the 5 presets configures its exact signature gameplay mechanics", () => {
  // 1. Nuketown Match: S&D rules, defense blocks, BO2 loadout, Map-Safe destruction
  const nt = MOD_HUB_PRESETS.nuketown_match.config;
  assert.equal(nt.terrain.mode, "nuketown_yard");
  assert.equal(nt.combat.sndEnabled, true);
  assert.equal(nt.combat.sndMap, "nuketown");
  assert.equal(nt.combat.defenseMap, "nuketown");
  assert.equal(nt.combat.defenseLimited, true);
  assert.equal(nt.combat.destructionPreset, "map_safe");
  assert.ok(nt.combat.blockDestruction <= 0.15, "Map-Safe destruction keeps map geometry intact");
  assert.equal(nt.combat.fireMode, "Burst");
  assert.equal(nt.movement.survivalNoFly, true);
  assert.ok(nt.loadout.items.some((i) => i.kind === "gun" && /BO2/i.test(i.label)));
  assert.equal(deriveCombatPreview(nt).defenseCap, 16);

  // 2. Hostile Cave Arena: generated cavern lighting/enclosure, real hostile zombies/mobs, melee + rifle loadout
  const cave = MOD_HUB_PRESETS.hostile_cave_arena.config;
  assert.equal(cave.terrain.mode, "cave_arena");
  assert.ok(cave.terrain.enclosure && cave.terrain.enclosure.roofY >= 12 && cave.terrain.enclosure.lightLevel < 0.5);
  assert.ok(cave.lighting.skyStrength < 0.35 && cave.lighting.fogDensity > 0.02);
  assert.equal(cave.mobs.zombiesMode, true);
  assert.ok(cave.mobs.nightEggs.includes("Zombie") && cave.mobs.nightEggs.includes("Skeleton") && cave.mobs.nightEggs.includes("Spider"));
  assert.ok(cave.loadout.items.some((i) => i.kind === "gun"));
  assert.ok(cave.loadout.items.some((i) => i.kind === "lantern"));

  // 3. Moon Crater & Low-G: lunar gravity multiplier, low-G jump/flight boost, dark starfield sky, crater terrain + Lantern/energy
  const moon = MOD_HUB_PRESETS.moon_crater_low_g.config;
  assert.equal(moon.terrain.mode, "moon_crater");
  assert.ok(moon.gravity.gravityScale <= 0.25 && moon.gravity.playerGravity < 10);
  assert.equal(moon.gravity.lowGFlightBoost, true);
  assert.ok(moon.gravity.jumpSpeed > PLAYER_DEFAULTS.jump);
  assert.ok(moon.gravity.flySpeed > PLAYER_DEFAULTS.flySpeed);
  assert.equal(moon.lighting.starfield, true);
  assert.ok(moon.lighting.hour <= 2 || moon.lighting.hour >= 22);
  assert.ok(moon.loadout.items.some((i) => i.kind === "ring"));
  assert.ok(moon.loadout.items.some((i) => i.kind === "lantern"));
  assert.ok(moon.loadout.items.some((i) => i.kind === "power"));

  // 4. PixelGore+ Wound Lab: villager/cow/zombie anatomy targets, torso voxel carving + weapon wound shapes + corpse drag/decay
  const gore = MOD_HUB_PRESETS.pixelgore_wound_lab.config;
  assert.equal(gore.terrain.mode, "wound_lab");
  assert.deepEqual([...gore.mobs.anatomyTargets], ["villager", "cow", "zombie"]);
  assert.equal(gore.pixelGore.torsoVoxelCarving, true);
  assert.equal(gore.pixelGore.corpseDragging, true);
  assert.equal(gore.pixelGore.corpseDecay, true);
  assert.equal(gore.pixelGore.scavenging, true);
  assert.equal(gore.pixelGore.gutToLoot, true);
  assert.equal(gore.pixelGore.bleedOut, true);
  assert.equal(gore.pixelGore.fireAndWater, true);
  assert.equal(gore.pixelGore.weaponShape, "blast");
  assert.ok(gore.pixelGore.decayMinutes > 0 && gore.pixelGore.decayMinutes <= 5);

  // 5. Co-Op Boss Arena: giant scaled boss target + wave allies/mobs, full destruction, heavy weapon + Lantern power loadout
  const boss = MOD_HUB_PRESETS.coop_boss_arena.config;
  assert.equal(boss.terrain.mode, "boss_arena");
  assert.equal(boss.mobs.boss.enabled, true);
  assert.ok(boss.mobs.boss.scale >= 2.5);
  assert.equal(boss.mobs.boss.wingman, true);
  assert.ok(boss.mobs.boss.waveAllies >= 2);
  assert.equal(boss.combat.destructionPreset, "real_game_guided");
  assert.equal(boss.combat.blockDestruction, 1);
  assert.ok(boss.combat.bulletMm >= 12.7 && boss.combat.gunPower >= 4);
  assert.ok(boss.loadout.items.some((i) => i.kind === "ring"));
  assert.ok(boss.loadout.items.some((i) => i.kind === "power"));
});

/* ─────────────────────────── 2. Deterministic Voxel PlaceFile Builders ─────────────────────────── */

test("buildPresetPlace generates deterministic, valid PlaceWorld voxel worlds for all 5 presets", () => {
  for (const id of MOD_HUB_PRESET_IDS) {
    const a = buildPresetPlace(id);
    const b = buildPresetPlace(id);
    assert.equal(a.id, b.id);
    assert.equal(a.solid, b.solid);
    assert.ok(a.solid > 2000, `${id} has substantial voxel terrain (${a.solid} solid cells)`);
    assert.deepEqual(a.palette, b.palette);
    assert.deepEqual(a.features, b.features);
    assert.ok(a.cells.length === a.w * a.d * a.h);
    assert.equal(Buffer.compare(Buffer.from(a.cells.buffer), Buffer.from(b.cells.buffer)), 0, `${id} is deterministic`);

    // Must decode cleanly with the real Place class
    const decoded = new Place(a, a.cells);
    const centerGround = decoded.groundAt(0, 0);
    assert.ok(Number.isFinite(centerGround), `${id} center ground is finite (${centerGround})`);
    assert.ok(centerGround >= -4 && centerGround <= 4, `${id} center spawn lands on floor, not high roof (${centerGround})`);

    if (id === "hostile_cave_arena") {
      // Perimeter has vaulted rock ceiling and glowing cavern pockets, while center skylight lands on cave floor
      assert.ok(a.palette.some((p) => p.includes("deepslate")));
      assert.ok(a.palette.some((p) => p.includes("dripstone")));
      assert.ok(a.palette.some((p) => p.includes("shroomlight") || p.includes("glowstone")));
      assert.ok(decoded.groundAt(18, 0) > centerGround + 8, "vaulted cavern ceiling arches over outer ring");
      assert.ok(a.mobs.some((m) => m.kind === "creeper"));
    }
    if (id === "moon_crater_low_g") {
      assert.ok(decoded.groundAt(20, 0) > decoded.groundAt(0, 0) + 2, "crater rim rises above central basin");
      assert.ok(a.palette.some((p) => p.includes("obsidian")));
      assert.ok(a.palette.some((p) => p.includes("sea_lantern")));
    }
    if (id === "pixelgore_wound_lab") {
      assert.ok(a.palette.some((p) => p.includes("water")), "water wash trough present");
      assert.ok(a.palette.some((p) => p.includes("magma_block")), "fire cauterize station present");
      assert.ok(a.mobs.some((m) => m.kind === "villager"), "villager anatomy target present");
    }
    if (id === "coop_boss_arena") {
      assert.ok(a.palette.some((p) => p.includes("blackstone")));
      assert.ok(a.palette.some((p) => p.includes("iron_ore")));
    }
  }
});

/* ─────────────────────────── 3. Setting Round-Trips & Validation ─────────────────────────── */

test("Setting patch, serialization round-trip, clamping, and default reset are exact", () => {
  const start = createModHubConfig();
  assert.deepEqual(start, DEFAULT_SANDBOX_CONFIG);

  const tuned = patchModHubConfig(start, {
    activePresetId: "moon_crater_low_g",
    gravity: { gravityScale: 0.2, jumpSpeed: 12.5, flySpeed: 110, lowGFlightBoost: true },
    lighting: { hour: 23.5, starfield: true, skyStrength: 0.3 },
    movement: { frostWalker: true, superSpeed: true, landingMode: "plough", survivalNoFly: false },
    pixelGore: { weaponShape: "cleave", corpseDragging: true, decayMinutes: 8.5, gutToLoot: true },
    combat: { skillPreset: "agility", bulletsToKillBody: 7, destructionPreset: "real_game_guided", fireMode: "Auto", rpm: 950, bulletMm: 12.7, gunPower: 4.2 },
    mobs: { zombiesMode: true, zombieStartRound: 12, nightEggs: ["Zombie", "Phantom"], boss: { enabled: true, scale: 3.2, wingman: true } },
  });

  // Round-trip through JSON serialization
  const raw = serializeModHubConfig(tuned);
  const restored = deserializeModHubConfig(raw);
  assert.deepEqual(restored, tuned);

  // Out-of-bounds & invalid inputs clamp cleanly without NaN or throwing
  const clamped = patchModHubConfig(start, {
    gravity: { gravityScale: 999, jumpSpeed: -50, flySpeed: Number.NaN },
    lighting: { hour: 99, skyStrength: -4, fogColor: "not-a-color" },
    pixelGore: { weaponShape: "laser_sword", decayMinutes: 999 },
    combat: { bulletsToKillBody: 100, rpm: 99999, bulletMm: 0.1, gunPower: 99, destructionPreset: "nuke" },
    mobs: { zombieStartRound: -5, nightEggs: ["Zombie", "FakeMob"], boss: { scale: 99, maxHp: -10 } },
  });
  assert.equal(clamped.gravity.gravityScale, 2.5);
  assert.equal(clamped.gravity.jumpSpeed, 2);
  assert.equal(clamped.gravity.flySpeed, DEFAULT_SANDBOX_CONFIG.gravity.flySpeed);
  assert.equal(clamped.lighting.hour, 23.95);
  assert.equal(clamped.lighting.skyStrength, 0.05);
  assert.equal(clamped.lighting.fogColor, DEFAULT_SANDBOX_CONFIG.lighting.fogColor);
  assert.equal(clamped.pixelGore.weaponShape, PIXELGORE_DEFAULTS.weaponShape);
  assert.equal(clamped.pixelGore.decayMinutes, 30);
  assert.equal(clamped.combat.bulletsToKillBody, 12);
  assert.equal(clamped.combat.rpm, 1200);
  assert.equal(clamped.combat.bulletMm, 4);
  assert.equal(clamped.combat.gunPower, 6);
  assert.equal(clamped.mobs.zombieStartRound, 1);
  assert.deepEqual(clamped.mobs.nightEggs, ["Zombie"]);
  assert.equal(clamped.mobs.boss.scale, 5);
  assert.equal(clamped.mobs.boss.maxHp, 100);

  // Broken JSON falls back cleanly to defaults
  assert.deepEqual(deserializeModHubConfig("{not-json"), DEFAULT_SANDBOX_CONFIG);
  assert.deepEqual(deserializeModHubConfig("[]"), DEFAULT_SANDBOX_CONFIG);

  // Reset produces exact default snapshot
  assert.deepEqual(resetModHubConfig(), DEFAULT_SANDBOX_CONFIG);
});

/* ─────────────────────────── 4. Zero Side-Effect Safety ─────────────────────────── */

test("Pure functions and dry-run preset transitions cause ZERO mutations or store side effects", () => {
  resetPhysicsSettings();
  resetPixelGoreSettings();
  useWallJump.getState().reset();
  usePowerSlam.getState().setMode("dissolve");
  PLAYER_TUNE.gravity = PLAYER_DEFAULTS.gravity;
  PLAYER_TUNE.jump = PLAYER_DEFAULTS.jump;
  PLAYER_TUNE.flySpeed = PLAYER_DEFAULTS.flySpeed;
  SKYSET.turn = 0;
  SKYSET.sky = 1;
  useModHub.getState().resetStore();
  disk.clear();

  const beforePhys = { ...getPhysicsSettings() };
  const beforeGore = { ...getPixelGoreSettings() };
  const beforeHub = serializeModHubConfig(useModHub.getState().config);
  const input = createModHubConfig();
  const inputSnapshot = serializeModHubConfig(input);

  // Run every pure operation across all 5 presets
  for (const id of MOD_HUB_PRESET_IDS) {
    const next = applyPresetToConfig(input, id);
    assert.notEqual(next, input);
    assert.equal(next.activePresetId, id);
    const patched = patchModHubConfig(next, { gravity: { gravityScale: 0.5 }, pixelGore: { weaponShape: "crush" } });
    assert.notEqual(patched, next);
    assert.equal(next.gravity.gravityScale, MOD_HUB_PRESETS[id].config.gravity.gravityScale);
    buildPresetPlace(id);
    deriveCombatPreview(next);

    // Dry-run live applier with syncStores: false must not mutate any global stores!
    const dry = applyPresetToLiveSandbox(id, { syncStores: false });
    assert.equal(dry.presetId, id);
    assert.ok(dry.place && dry.place.presetId === id);
  }

  // Input & all global stores & localStorage remain completely untouched!
  assert.equal(serializeModHubConfig(input), inputSnapshot, "input config never mutated");
  assert.deepEqual(getPhysicsSettings(), beforePhys, "physics store untouched");
  assert.deepEqual(getPixelGoreSettings(), beforeGore, "pixelGore store untouched");
  assert.equal(PLAYER_TUNE.gravity, PLAYER_DEFAULTS.gravity, "PLAYER_TUNE untouched");
  assert.equal(SKYSET.turn, 0);
  assert.equal(SKYSET.sky, 1);
  assert.equal(serializeModHubConfig(useModHub.getState().config), beforeHub, "ModHub store untouched");
  assert.equal(disk.size, 0, "localStorage untouched during pure calls");
  assert.throws(() => applyPresetToConfig(input, "invalid_preset"), RangeError);
});

/* ─────────────────────────── 5. Live Shared Sandbox Wiring & Camera Preservation ─────────────────────────── */

test("applyPresetToLiveSandbox & resetLiveSandbox wire all stores, terrain, mobs, loadout & preserve camera", () => {
  const cameraSentinel = { p: [12, 8, -14], t: [0, 1, 0], fov: 70 };
  let appliedCamera = null;
  let loadedPlace = null;
  let shadersOn = true;
  let clearWater = false;
  let wakes = 0;
  let defenseBudget = undefined;
  let nightDisposals = 0;
  const spawnedPacks = [];
  const dayLog = [];
  const zombiesLog = [];

  const hotbar = new Hotbar();
  const player = {
    superSpeed: false,
    speed: 10.92,
    mode: "walk",
    setMode(m) { this.mode = m; },
  };
  const kit = {
    hotbar,
    ring: { ...initialRing },
    loadout(items, i) { hotbar.load(items, i); },
    queueNight(eggs) { spawnedPacks.push(eggs.map((e) => e.name)); },
    night: { dispose() { nightDisposals++; } },
    edits: {
      setDefenseBudget(b) { defenseBudget = b; },
    },
  };
  const stage = {
    flyer: { on: false, player },
    playKit: () => kit,
    carryView: () => cameraSentinel,
    applyView: (v) => { appliedCamera = v; },
    loadPlace: (p) => { loadedPlace = p; return true; },
    setShaders: (on) => { shadersOn = on; },
    setClearWater: (on) => { clearWater = on; },
    wakeFights: () => { wakes++; },
    isDirty: false,
  };
  const adapters = {
    stage,
    kit,
    preserveCamera: true,
    setDay: (d) => dayLog.push(d),
    setZombies: (z) => zombiesLog.push(z),
  };

  // 1. Apply Nuketown Match
  const rNt = applyPresetToLiveSandbox("nuketown_match", adapters);
  assert.equal(rNt.presetId, "nuketown_match");
  assert.equal(rNt.cameraPreserved, true, "camera preserved when switching to Nuketown");
  assert.equal(appliedCamera, cameraSentinel);
  assert.equal(loadedPlace.id, "modhub_nuketown_match");
  assert.ok(defenseBudget && defenseBudget.cap === 16, "Nuketown loads 16-block defense budget");
  assert.equal(useWallJump.getState().survivalNoFly, true);
  assert.equal(useBallistics.getState().guns[hotbar.held.url].mode, "Burst");
  assert.equal(zombiesLog.at(-1).on, false);
  assert.equal(hotbar.held.kind, "gun");

  // 2. Apply Hostile Cave Arena
  appliedCamera = null;
  const rCave = applyPresetToLiveSandbox("hostile_cave_arena", adapters);
  assert.equal(rCave.cameraPreserved, true, "camera preserved when switching to Hostile Cave Arena");
  assert.equal(loadedPlace.id, "modhub_hostile_cave_arena");
  assert.equal(defenseBudget, undefined, "Cave arena unlocks free defense building");
  assert.equal(zombiesLog.at(-1).on, true, "Cave arena turns Zombies wave mode on");
  assert.ok(spawnedPacks.at(-1).includes("Zombie") && spawnedPacks.at(-1).includes("Spider"));
  assert.equal(dayLog.at(-1).hour, 23);

  // 3. Apply Moon Crater & Low-G
  const rMoon = applyPresetToLiveSandbox("moon_crater_low_g", adapters);
  assert.equal(rMoon.cameraPreserved, true);
  assert.equal(getPhysicsSettings().gravityScale, 0.16);
  assert.ok(PLAYER_TUNE.gravity < 6, "live player gravity drops to lunar gravity");
  assert.equal(player.superSpeed, true);
  assert.ok(player.speed > 15, "low-G flight boost increases flight speed");
  assert.equal(useModPhysics.getState().frostWalker, true);
  assert.equal(dayLog.at(-1).hour, 0.5);
  assert.equal(hotbar.held.id, "lab-ring");

  // 4. Apply PixelGore+ Wound Lab
  const rGore = applyPresetToLiveSandbox("pixelgore_wound_lab", adapters);
  assert.equal(rGore.cameraPreserved, true);
  assert.equal(clearWater, true);
  assert.equal(getPixelGoreSettings().weaponShape, "blast");
  assert.equal(getPixelGoreSettings().torsoVoxelCarving, true);
  assert.equal(getPixelGoreSettings().corpseDragging, true);
  assert.equal(getPixelGoreSettings().corpseDecay, true);
  assert.equal(getPixelGoreSettings().gutToLoot, true);
  assert.equal(getPixelGoreSettings().decayMinutes, 2.5);

  // 5. Apply Co-Op Boss Arena
  const rBoss = applyPresetToLiveSandbox("coop_boss_arena", adapters);
  assert.equal(rBoss.cameraPreserved, true);
  assert.equal(usePowerSlam.getState().mode, "plough");
  assert.equal(useModHub.getState().activePresetId, "coop_boss_arena");
  assert.equal(useModHub.getState().config.mobs.boss.scale, 2.8);
  assert.equal(useModHub.getState().config.combat.destructionPreset, "real_game_guided");
  assert.ok(disk.has(MOD_HUB_STORAGE_KEY), "active Mod Hub config persisted to localStorage");
  assert.ok(snapshotLiveSettings().mobs.boss.enabled === true);

  // 6. Reset to Default Sandbox restores every touched knob & preserves camera
  appliedCamera = null;
  const rReset = resetLiveSandbox(adapters);
  assert.equal(rReset.presetId, null);
  assert.equal(rReset.cameraPreserved, true, "camera preserved on Reset to Default Sandbox");
  assert.equal(appliedCamera, cameraSentinel);
  assert.equal(loadedPlace, null, "terrain reset to default generated world");
  assert.equal(shadersOn, true);
  assert.equal(clearWater, false);
  assert.equal(defenseBudget, undefined);
  assert.equal(player.superSpeed, false);
  assert.equal(player.speed, 10.92);
  assert.deepEqual(getPhysicsSettings(), PHYSICS_DEFAULTS);
  assert.deepEqual(getPixelGoreSettings(), PIXELGORE_DEFAULTS);
  assert.equal(PLAYER_TUNE.gravity, PLAYER_DEFAULTS.gravity);
  assert.equal(PLAYER_TUNE.jump, PLAYER_DEFAULTS.jump);
  assert.equal(PLAYER_TUNE.flySpeed, PLAYER_DEFAULTS.flySpeed);
  assert.equal(useWallJump.getState().survivalNoFly, WALL_JUMP_DEFAULTS.survivalNoFly);
  assert.equal(usePowerSlam.getState().mode, "dissolve");
  assert.equal(SKYSET.turn, 0);
  assert.equal(SKYSET.sky, 1);
  assert.equal(dayLog.at(-1).hour, START_HOUR);
  assert.equal(zombiesLog.at(-1).on, false);
  assert.equal(useModHub.getState().activePresetId, null);
  assert.ok(nightDisposals >= 6, "old spawned night mobs disposed on every switch and reset");
  assert.ok(wakes >= 6);
});

/* ─────────────────────────── 5b. Regressions: the real hotbar, blocks, player and worlds ─────────────────────────── */

/** A stage with real parts: loadPlace swaps a real voxel world, the player and the block edits are the Builder's own. */
function liveRig({ playing = true, kitMade = true } = {}) {
  const flat = { heightAt: () => 0, solid: (_x, y) => y < 0, waterAt: () => null };
  const hotbar = new Hotbar(), player = new Player(), edits = new BlockEdits(), sizes = [];
  const kit = {
    hotbar, edits, ring: { ...initialRing }, queued: [],
    loadout(items, i) { hotbar.load(items, i); },
    queueNight(eggs) { this.queued = eggs.map((e) => e.name); },
    night: { dispose() {} },
  };
  player.setMode("walk");
  const stage = {
    world: flat, size: 1, root: {}, scene: new THREE.Scene(),
    flyer: { on: playing, play: playing, player },
    camera: { position: { x: 24, y: 22, z: 34 } },
    playKit: () => (kitMade ? kit : null),
    makeKit() { kitMade = true; },
    oneWorld() { return this.world; },
    groundAt(x, z) { return this.world.heightAt(x, z); },
    loadPlace(p) { this.world = p ? placeWorld(new Place(p, p.cells), p.seed) : flat; preyFieldOf(this.scene).reset(); return true; },
    setSize(k) { this.size = k; sizes.push(k); },
    sizeNow() { return this.size; },
    carryView: () => ({}), applyView() {},
    setViewAt(p) { [this.camera.position.x, this.camera.position.y, this.camera.position.z] = p; },
  };
  return { stage, kit, hotbar, player, edits, sizes, flat };
}
const bodyFree = (w, p) => [-0.3, 0.3].every((dx) => [-0.3, 0.3].every((dz) => [0.05, 0.9, 1.75].every((dy) => !w.solid(p.x + dx, p.y - 1.62 + dy, p.z + dz))));

test("Invalid saved gear, match rules and terrain fall back safely, and physics edits preserve custom gravity", () => {
  const base = resetModHubConfig();
  const bad = deserializeModHubConfig(JSON.stringify({
    terrain: { mode: "old" }, combat: { sndRules: { teamSize: 4, roundMs: null } },
    loadout: { items: [null, { kind: "gun" }], ringPower: "removed" },
  }));
  assert.deepEqual(bad.loadout, base.loadout);
  assert.equal(createModHubConfig({loadout: {ringCorps: ["Red Rage"]}}).loadout.ringCorps, base.loadout.ringCorps);
  assert.deepEqual(bad.combat.sndRules, base.combat.sndRules);
  assert.equal(bad.terrain.mode, base.terrain.mode);
  const custom = createModHubConfig({ gravity: { playerGravity: 12 }, loadout: { primarySlot: 2 } });
  const next = patchModHubConfig(custom, { physics: { gravityScale: NaN }, loadout: { items: [GUNS[0]] } });
  assert.equal(next.gravity.playerGravity, 12);
  assert.equal(next.loadout.primarySlot, 0);
  assert.equal(patchModHubConfig(base, { gravity: { gravityScale: 0.5, playerGravity: null } }).gravity.playerGravity, PLAYER_DEFAULTS.gravity / 2);
});

test("An unready stage cannot apply half a launch or overwrite the current kit", () => {
  const { stage, hotbar } = liveRig();
  const before = useModHub.getState().config, held = hotbar.held;
  stage.loadPlace = () => false;
  assert.deepEqual(applyPresetToLiveSandbox("coop_boss_arena", { stage }).appliedSystems, []);
  assert.equal(stage.size, 1);
  assert.equal(useModHub.getState().config, before);
  assert.equal(hotbar.held, held);
  const rig = liveRig();
  applyPresetToLiveSandbox("coop_boss_arena", { stage: rig.stage });
  rig.stage.loadPlace = () => false;
  applyPresetToLiveSandbox("moon_crater_low_g", { stage: rig.stage });
  assert.equal(rig.stage.size, 2.8);
});

test("A failed reset leaves the previous world, loadout, boss and settings intact", () => {
  const {stage, hotbar, kit} = liveRig();
  applyPresetToLiveSandbox("coop_boss_arena", {stage});
  const before = useModHub.getState().config, held = hotbar.held, queued = kit.queued;
  stage.loadPlace = () => false;
  kit.edits.clearAll = () => assert.fail("cleared the active world's edits");
  assert.deepEqual(resetLiveSandbox({stage, setDay: () => assert.fail("reset daylight")}).appliedSystems, []);
  assert.equal(stage.size, 2.8);
  assert.equal(hotbar.held, held);
  assert.equal(kit.queued, queued);
  assert.equal(useModHub.getState().config, before);
  assert.match(useModHub.getState().statusNote, /loading/);
});

test("Walk presets and Reset stop player flight but leave the free camera flying", () => {
  const {stage, player} = liveRig();
  for (const play of [true, false]) {
    stage.flyer.play = play;
    for (const action of [() => applyPresetToLiveSandbox("moon_crater_low_g", {stage}), () => resetLiveSandbox({stage})]) {
      player.setMode("fly");
      action();
      assert.equal(player.mode, play ? "walk" : "fly");
    }
  }
});

test("Changing worlds outside the hub cancels a queued Orbit launch", () => {
  const { stage, hotbar, kit } = liveRig({ playing: false, kitMade: false });
  stage.gen = {};
  applyPresetToLiveSandbox("hostile_cave_arena", { stage });
  stage.gen = {};
  stage.makeKit();
  stage.flyer.on = stage.flyer.play = true;
  assert.equal(applyPendingPlay(stage), false);
  assert.equal(hotbar.held.id, "dark_lantern");
  assert.deepEqual(kit.queued, []);
});

test("Bad poses and scale readings never reach the camera, player or model", () => {
  const { stage, player } = liveRig();
  for (const scale of [NaN, Infinity, 0, -1]) assert.equal(setBossScale(stage, scale), false);
  stage.mainRadius = () => NaN;
  player.pitch = Infinity; player.yaw = NaN;
  applyPresetToLiveSandbox("moon_crater_low_g", { stage });
  assert.ok([player.x, player.y, player.z, player.yaw, player.pitch].every(Number.isFinite));
  stage.flyer.on = false;
  stage.camera.position.x = NaN;
  applyPresetToLiveSandbox("hostile_cave_arena", { stage });
  assert.ok(Object.values(stage.camera.position).every(Number.isFinite));
});

test("Orbit launches place new and reused kits inside before spawning, independently across views", () => {
  for (const kitMade of [false, true]) {
    const a = liveRig({ playing: false, kitMade }), b = liveRig({ playing: false, kitMade });
    for (const rig of [a, b]) applyPresetToLiveSandbox("moon_crater_low_g", { stage: rig.stage });
    useModHub.getState().patchConfig({ movement: { superSpeed: false } });
    for (const rig of [a, b]) {
      const { stage, player, kit } = rig;
      assert.deepEqual(kit.queued, []);
      player.place(150, 80, -60, 1, -0.4);
      stage.flyer.on = stage.flyer.play = true;
      stage.makeKit();
      assert.ok(applyPendingPlay(stage));
      assert.equal(player.superSpeed, rig === a);
      assert.ok(Math.hypot(player.x, player.z) < 15 && bodyFree(stage.world, player));
      assert.deepEqual([player.yaw, player.pitch], [1, -0.4]);
      assert.deepEqual(kit.queued, ["Enderman", "Phantom"]);
      if (rig === a) assert.match(useModHub.getState().statusNote, /press Play/);
    }
  }
});

test("Whatever slot was in hand, a preset fills the bar from slot 1 and holds its primary item", () => {
  for (const id of MOD_HUB_PRESET_IDS) {
    const { stage, hotbar } = liveRig();
    hotbar.press(3);
    hotbar.stowed = true;
    applyPresetToLiveSandbox(id, { stage });
    const items = MOD_HUB_PRESETS[id].config.loadout.items;
    assert.deepEqual(hotbar.slots.map((x) => x?.id ?? null), Array.from({ length: hotbar.slots.length }, (_, i) => items[i]?.id ?? null), id);
    assert.equal(hotbar.selected, 0);
    assert.equal(hotbar.held.id, items[0].id);
    hotbar.press(3);
    resetLiveSandbox({ stage });
    assert.equal(hotbar.held.id, "dark_lantern");
    assert.equal(hotbar.slots[1].url, GUNS[0].url);
  }
});

test("A preset launched during Play sets the player on the arena floor, clear of every wall, looking the same way", () => {
  for (const id of MOD_HUB_PRESET_IDS) for (const [x, y, z] of [[20, 1.62, 0], [300, 40, -500], [0, 1.62, 0]]) {
    const { stage, player } = liveRig();
    player.place(x, y, z, 1.1, -0.3);
    const r = applyPresetToLiveSandbox(id, { stage });
    assert.equal(r.cameraPreserved, true);
    assert.deepEqual([player.yaw, player.pitch], [1.1, -0.3], id);
    assert.ok(Math.abs(player.x) <= 26 && Math.abs(player.z) <= 26, `${id} inside the arena`);
    assert.ok(bodyFree(stage.world, player), `${id} body is in open air`);
    assert.ok(Math.abs(player.y - 1.62 - stage.world.heightAt(0, 0)) <= 1.5, `${id} on the floor, not a roof or cover`);
    assert.deepEqual(player.body.pos.map((n) => Math.round(n * 100)), [player.x, player.y - 1.62, player.z].map((n) => Math.round(n * 100)), "the walking body moved too");
  }
});

test("A preset launched from the orbit view reaches the kit when Play starts, once", () => {
  const { stage, kit, hotbar, player } = liveRig({ playing: false, kitMade: false });
  const r = applyPresetToLiveSandbox("moon_crater_low_g", { stage });
  assert.ok(r.appliedSystems.includes("pendingPlay") && !r.appliedSystems.includes("loadout"));
  assert.match(useModHub.getState().statusNote, /press Play/);
  assert.equal(applyPendingPlay(stage), false, "still in orbit");
  /* Play starts: the flyer resets the player's own speed, then the kit is made. */
  player.speed = 10.92; player.superSpeed = false;
  stage.flyer.on = stage.flyer.play = true;
  assert.equal(applyPendingPlay(stage), false, "no kit yet");
  stage.makeKit();
  assert.equal(applyPendingPlay(stage), true);
  assert.doesNotMatch(useModHub.getState().statusNote, /press Play/);
  assert.equal(hotbar.held.id, "lab-ring");
  assert.equal(player.superSpeed, true);
  assert.ok(player.speed > 15);
  assert.equal(applyPendingPlay(stage), false, "only once");

  const cave = liveRig({ playing: false, kitMade: false });
  applyPresetToLiveSandbox("hostile_cave_arena", { stage: cave.stage });
  const at = cave.stage.camera.position;
  assert.ok(Math.hypot(at.x, at.z) <= 9 && at.y <= 11, "the orbit view is inside the cave");
  assert.ok(!cave.stage.world.solid(at.x, at.y, at.z));
  cave.stage.makeKit(); cave.stage.flyer.on = cave.stage.flyer.play = true;
  applyPendingPlay(cave.stage);
  assert.ok(cave.kit.queued.includes("Zombie") && cave.kit.queued.includes("Spider"));

  const gone = liveRig({ playing: false, kitMade: false });
  applyPresetToLiveSandbox("nuketown_match", { stage: gone.stage });
  resetLiveSandbox({ stage: gone.stage });
  gone.stage.makeKit(); gone.stage.flyer.on = gone.stage.flyer.play = true;
  assert.equal(applyPendingPlay(gone.stage), false, "Reset cancels what waited");
  assert.equal(kit.hotbar, hotbar);
});

test("Placed and broken blocks, the boss's size and gun tuning never leak into the next sandbox", () => {
  const { stage, edits, sizes, flat } = liveRig();
  const dirty = () => {
    edits.own.set("1,1,1", { x: 1, y: 1, z: 1, kind: "planks", colour: "#888888", placed: true });
    edits.broken.add("0,-1,0");
    edits.dropCrater(flat, [4, -1, 4], { radius: 2, depth: 1, rim: true, layers: true, debris: 4 });
  };
  const clean = (when) => {
    assert.equal(edits.own.size, 0, `${when}: placed blocks gone`);
    assert.equal(edits.broken.size, 0, `${when}: holes gone`);
    assert.equal(edits.group.children.filter((o) => o.name === "play_drop").length, 0, `${when}: drops gone`);
    edits.resetTerrain();
    assert.equal(edits.own.size + edits.broken.size, 0, `${when}: no old crater undo left`);
  };
  const gun = () => useBallistics.getState().guns[GUNS[0].url];
  const stock = defaultsFor(GUNS[0].label);
  stage.size = 1.5;
  dirty();
  applyPresetToLiveSandbox("coop_boss_arena", { stage });
  clean("switch");
  assert.ok(Math.abs(stage.size - 1.5 * 2.8) < 1e-9, "the boss is 2.8 times the creature's own size");
  assert.deepEqual([gun().mode, gun().bulletMm], ["Auto", 14.5]);
  setBossScale(stage, 4);
  assert.equal(stage.size, 6, "the slider scales from the creature's own size, not on top");

  applyPresetToLiveSandbox("nuketown_match", { stage });
  assert.equal(stage.size, 1.5, "size back on a switch");
  assert.deepEqual(gun(), stock, "the stock 1911 is no cannon in Nuketown");

  applyPresetToLiveSandbox("coop_boss_arena", { stage });
  dirty();
  LOOK.sky = "never";
  resetLiveSandbox({ stage });
  clean("reset");
  assert.equal(stage.size, 1.5);
  assert.equal(sizes.at(-1), 1.5);
  assert.equal(LOOK.sky, "always");
  for (const g of GUNS) assert.deepEqual(useBallistics.getState().load(g.url, g.label), defaultsFor(g.label), g.label);
  /* 26 Dec 2026: this used to want factory values written over every stock gun. Sandboxes no longer write J's gun settings at all. */
  assert.equal(disk.has("polio.ballistics.v1." + GUNS[0].url), false, "and nothing was saved over his own");

  const plain = liveRig();
  applyPresetToLiveSandbox("coop_boss_arena", { stage: plain.stage });
  resetLiveSandbox({ stage: plain.stage });
  assert.equal(plain.stage.size, 1);
});

test("Night mobs keep finite feet when a terrain sample is missing and recover on valid ground", () => {
  const pack = new NightPack();
  let height = NaN;
  const ctx = { dt:.05, camera:new THREE.PerspectiveCamera(), scene:new THREE.Scene(),
    eye:new THREE.Vector3(0,3.62,0), world:{heightAt:()=>height, solid:()=>false} };
  try {
    pack.spawn(ctx, NIGHT_MOB_SPAWN_EGGS);
    const check = y => pack.targets.forEach(m => assert.equal(m.root.position.y, y + (m.name === "Phantom" ? 2 : 0)));
    check(2);
    for (height of [Infinity, -Infinity, null, NaN]) { pack.step(ctx); check(2); }
    height = 1;
    pack.step(ctx);
    check(1);
  } finally { pack.dispose(); }
});

test("The Wound Lab has its cow, and cave mobs stand on the cave's floor, not its roof", () => {
  const gore = liveRig();
  applyPresetToLiveSandbox("pixelgore_wound_lab", { stage: gore.stage });
  assert.deepEqual(preyFieldOf(gore.stage.scene).list.map((p) => p.kind), ["cow"]);
  resetLiveSandbox({ stage: gore.stage });
  assert.equal(preyFieldOf(gore.stage.scene).list.length, 0);

  const { stage, player } = liveRig();
  applyPresetToLiveSandbox("hostile_cave_arena", { stage });
  const camera = new THREE.PerspectiveCamera(), pack = new NightPack();
  camera.rotation.y = Math.PI; // from the spawn pad toward the roofed edge
  camera.updateMatrixWorld();
  const ctx = { dt: 0.05, camera, scene: stage.scene, world: stage.world, eye: new THREE.Vector3(player.x, player.y, player.z) };
  pack.spawn(ctx, NIGHT_MOB_SPAWN_EGGS);
  const low = () => pack.targets.every((m) => m.root.position.y < 6);
  assert.ok(low(), "spawned under the roof");
  ctx.eye.set(16, 1.62, 0);
  for (let i = 0; i < 200; i++) pack.step(ctx);
  assert.ok(low(), "followed the player under the roof");
  pack.dispose();
});

/* ─────────────────────────── 6. Headless DataTexture & Unified Builder Chrome Safety ─────────────────────────── */

test("buildModHubSwatchTexture uses NearestFilter DataTexture with zero DOM canvas", () => {
  for (const id of ["default", ...MOD_HUB_PRESET_IDS]) {
    const tex = buildModHubSwatchTexture(id);
    assert.ok(tex instanceof THREE.DataTexture);
    assert.equal(tex.magFilter, THREE.NearestFilter);
    assert.equal(tex.minFilter, THREE.NearestFilter);
    assert.equal(tex.image.width, 16);
    assert.equal(tex.image.height, 16);
    assert.equal(tex.image.data.length, 16 * 16 * 4);
    tex.dispose();
  }

  const presetSrc = readFileSync(new URL("../src/features/play/modHubPresets.ts", import.meta.url), "utf8");
  assert.doesNotMatch(presetSrc, /document\.createElement\(\s*["']canvas["']\s*\)/, "zero bare canvas in pure simulation module");
});

test("ModHubPanel is wired cleanly into unified Builder chrome without standalone test servers", () => {
  const panelSrc = readFileSync(new URL("../src/features/play/ModHubPanel.tsx", import.meta.url), "utf8");
  const playBarSrc = readFileSync(new URL("../src/features/play/PlayBar.tsx", import.meta.url), "utf8");
  const viewBarSrc = readFileSync(new URL("../src/features/models/ViewBar.tsx", import.meta.url), "utf8");
  const labsSrc = readFileSync(new URL("../src/features/play/SandboxLabs.tsx", import.meta.url), "utf8");

  assert.match(panelSrc, /data-mod-hub-panel/);
  assert.equal(createModHubConfig({ gravity: { gravityScale: 2.5 } }).gravity.playerGravity, 64);
  assert.match(panelSrc, /PLAYER_TUNE.gravity = gravity.playerGravity/);
  for (const label of ["Gravity Multiplier", "Jump Launch Speed", "Flight Speed"]) {
    const slider = panelSrc.split('aria-label="' + label + '"')[1].split("/>")[0];
    assert.match(slider, /if \(!Number.isFinite\(v\)\) return;/);
  }
  assert.match(panelSrc, /zIndex: behindLab \? 55 : 165/);
  assert.match(panelSrc, /setBehindLab\(true\)/);
  assert.match(panelSrc, /addEventListener\("resize", resize\)/);
  assert.match(panelSrc, /removeEventListener\("resize", resize\)/);
  assert.match(panelSrc, /candidate\?\.playKit\(\) !== kit/);
  assert.match(panelSrc, /if \(!liveStage\)[^}]+Open Mod Hub from the model/);
  assert.match(panelSrc, /disabled=\{!liveKit \|\| !liveStage\?\.flyer\?\.play\}/);
  assert.match(panelSrc, /survivalNoFly && liveStage\?\.flyer\?\.play/);
  assert.match(panelSrc, /primaryGun\(hub.config\)/);
  assert.equal(primaryGun(MOD_HUB_PRESETS.moon_crater_low_g.config).id, "lunar_energy_pistol");
  assert.match(panelSrc, /Reset to Default Sandbox/);
  assert.match(panelSrc, /data-mod-hub-section="gunplay"/);
  assert.match(panelSrc, /data-mod-hub-section="movement"/);
  assert.match(panelSrc, /data-mod-hub-section="pixelgore"/);
  assert.match(panelSrc, /data-mod-hub-section="combat"/);
  assert.match(panelSrc, /data-mod-hub-section="mobs"/);
  assert.match(playBarSrc, /data-mod-hub-toggle/);
  assert.match(viewBarSrc, /data-model-modhub/);
  assert.match(labsSrc, /data-mod-hub-lab/);

  /* The hotbar looks through the panel, or it jumps up the screen. */
  assert.match(playBarSrc, /LOOK_THROUGH = "[^"]*\[data-mod-hub-panel\]/);
  assert.match(playBarSrc, /hotbarLift\([^;]*LOOK_THROUGH/);
  assert.match(playBarSrc, /applyPendingPlay\(/);
  /* Play and its chevron stay one split button; the hub comes after them. */
  const at = (k) => viewBarSrc.indexOf(k);
  assert.ok(at("data-model-game=") < at("data-model-play-more=") && at("data-model-play-open=") < at("data-model-modhub="));
  /* One shared hub: every bar goes through the same owner check, which also closes it when the bar goes away. */
  for (const [src, host] of [[playBarSrc, "playbar"], [viewBarSrc, "viewbar"], [labsSrc, "labs"]]) {
    assert.match(src, new RegExp(`useModHubHost\\("${host}"\\)`));
    assert.match(src, /modHub\.here/);
  }
  /* Esc: Fly steps aside while the hub is open, and the hub closes itself. */
  const flySrc = readFileSync(new URL("../src/features/models/fly.ts", import.meta.url), "utf8");
  assert.match(flySrc, /e\.code === "Escape"\) \{[^}]*?\[data-mod-hub-panel\][^}]*?return;/);
  assert.match(panelSrc, /addEventListener\("keydown", down, true\)/);
});

test("Only the bar that opened the hub owns it", () => {
  const hub = useModHub.getState();
  hub.setOpen(false);
  hub.toggleOpen("labs", "a");
  assert.deepEqual([useModHub.getState().host, useModHub.getState().owner], ["labs", "a"]);
  hub.toggleOpen("viewbar", "b");
  assert.deepEqual([useModHub.getState().open, useModHub.getState().owner], [false, null]);
});

/* ─────────────────────────── 7. The real PlayKit ─────────────────────────── */

test("The real PlayKit takes a whole bar at once and builds only the item in hand", async () => {
  registerHooks({ resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (spec.startsWith("next/")) spec += ".js";
    return next(spec, ctx);
  }, load(url, ctx, next) {
    if (!/\.json$/.test(url)) return next(url, ctx);
    return { format: "module", source: "export default " + readFileSync(new URL(url), "utf8"), shortCircuit: true };
  } });
  /* The arm paints its texture on a canvas; everything else is real. */
  globalThis.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
  globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({ data: [] }) }) }) };
  const { PlayKit } = await import("../src/features/play/kit.ts");
  const kit = new PlayKit(), built = [], own = kit.setItem.bind(kit);
  kit.setItem = (item) => { built.push(item.id); own(item); };
  kit.slot(2);
  kit.gun.as = "old preview";
  kit.ctx = { world: {} }; kit.recordAt = 30;
  let disposed = 0;
  kit.blast = { mesh: { dispose: () => disposed++ } };
  kit.hits.push({ id: "old", at: 0 });
  kit.death = {};
  kit.hiddenKiller = new THREE.Group();
  const killer = kit.hiddenKiller;
  killer.visible = false;
  built.length = 0;
  applyPresetToLiveSandbox("moon_crater_low_g", { kit });
  assert.deepEqual(built, ["lab-ring"]);
  assert.equal(kit.gun.as, null);
  assert.equal(kit.ctx, null);
  assert.equal(kit.recordAt, 0);
  assert.ok(kit.nightQueue.length);
  kit.loadout([kit.hotbar.held]);
  assert.deepEqual(kit.nightQueue, []);
  assert.equal(disposed, 1);
  assert.equal(kit.hits.length, 0);
  assert.equal(killer.visible, true);
  assert.equal(kit.death, undefined);
  assert.equal(kit.hotbar.held.id, "lab-ring");
  assert.equal(kit.night.targets.length, 0, "mobs wait for the next Play frame, in the new world");
  kit.dispose();
  delete globalThis.document;
});
