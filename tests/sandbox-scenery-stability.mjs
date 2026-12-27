#!/usr/bin/env node
/**
 * Sandbox Scenery & Rigging Stability Proof Gate (NX-61)
 * Covers:
 *   src/features/creatures/behave.ts
 *   src/features/creatures/brain.ts
 *   src/features/creatures/guest.ts
 *   src/features/creatures/CreatureStage.ts
 *   src/features/models/anvil/items.ts
 *   src/features/models/stage/anvil.ts
 *   src/features/models/stage/guests.ts
 *   src/features/models/stage/fights.ts
 *   src/features/models/stage/senses.ts
 *   src/features/models/stage/smart.ts
 *   src/features/models/stage/places.ts
 *   src/features/sandrounds/stand.ts
 *   src/features/models/held/fit.ts
 *   src/features/play/sniperAds.ts
 *
 * Run:
 *   node tests/sandbox-scenery-stability.mjs
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { registerHooks } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";

globalThis.self = globalThis;
globalThis.window ??= {
  location: { search: "" },
  setTimeout,
  clearTimeout,
  addEventListener() {},
  removeEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
};
globalThis.localStorage ??= globalThis.window.localStorage;
globalThis.requestAnimationFrame ??= () => 0;

registerHooks({
  resolve(spec, ctx, next) {
    return next(
      spec === "@site" ? new URL("../site.config.ts", import.meta.url).href : /^next\/[a-z]+$/.test(spec) ? spec + ".js" : spec,
      ctx,
    );
  },
  load(url, ctx, next) {
    if (/\.json$/.test(url)) {
      return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")}`, shortCircuit: true };
    }
    return next(url, ctx);
  },
});

const { check, done } = checker();
const src = (p) => import(new URL(`../src/features/${p}`, import.meta.url).href);

const B = await src("creatures/behave.ts");
const BR = await src("creatures/brain.ts");
const G = await src("creatures/guest.ts");
const P = await src("creatures/prey.ts");
const T = await src("creatures/terrain.ts");
const A = await src("models/anvil/items.ts");
const AN = await src("models/stage/anvil.ts");
const fights = await src("models/stage/fights.ts");
const GS = await src("models/stage/guests.ts");
const SN = await src("models/stage/senses.ts");
const SM = await src("models/stage/smart.ts");
const FIT = await src("models/held/fit.ts");
const ADS = await src("play/sniperAds.ts");

const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const helper = (rel) => H + encodeURIComponent(rel);

/* ============================================================================
 * 1. EXHAUSTIVE CLASSIFICATION OF ALL OVERNIGHT MAPS, LANDMARKS, MACHINES,
 *    ITEMS, WEAPONS, CONSTRUCTS, ATTACHMENTS, KILLSTREAKS, BOSSES & MOBS
 * ============================================================================ */

const SCENERY_MODELS = [
  "gemini_hh_landmark_doom_ravine_v1",
  "gemini_hh_moon_base_interior_v1",
  "gemini_hh_moon_monolith_arena_v1",
  "gemini_nx_map_doom_fortress_v1",
  "gemini_nx_map_firing_range_bo1_v1",
  "gemini_nx_map_hijacked_bo2_v1",
  "gemini_nx_map_hostile_cave_arena_v1",
  "gemini_nx_map_kino_stage_bo1_v1",
  "gemini_nx_map_lunar_temple_v1",
  "gemini_nx_map_nuketown_bo1_v1",
  "gemini_nx_map_oa_citadel_v1",
  "gemini_nx_map_raid_bo2_v1",
  "gemini_nx_map_standoff_bo2_v1",
  "gemini_nx_machine_doubletap_v1",
  "gemini_nx_machine_juggernog_v1",
  "gemini_nx_machine_mysterybox_v1",
  "gemini_nx_machine_packapunch_v1",
  "gemini_nx_machine_quickrevive_v1",
  "gemini_nx_machine_speedcola_v1",
  "gemini_nx_construct_forge_anvil_v1",
  "gemini_nx_lantern_batteries_6corps_v1",
  "gemini_nx_moon_lander_pod_v1",
  "gemini_nx_moon_rover_v1",
  "neon_map_nuketown_bo1_v1",
  "neon_arch_nuketown_bo1_v2",
  "map_hijacked_bo2_true_v3",
  "arch_hijacked_helium_xhigh",
  "neon_moon_lander_v1",
  "neon_moon_monolith_crater_v1",
  "courtyard_estate_theater_v1",
  "proving_grounds_altar_pedestal_v1",
];

const ITEM_MODELS = [
  // Rings, gauntlets, constructs
  "gemini_nx_lantern_rings_corps_v1",
  "gemini_nx_lantern_construct_arsenal_v1",
  "gemini_hh_gauntlets_doom_v1",
  "gemini_nx_construct_jet_v1",
  "gemini_nx_construct_minigun_v1",
  // Attachments
  "gemini_nx_attach_acog_4x_v1",
  "gemini_nx_attach_reflex_holo_v1",
  "gemini_nx_attach_tactical_kit_v1",
  "attach_muzzle_suppressor_osprey_v2",
  "attach_laser_peq15_v2",
  "attach_foregrip_angled_v1",
  "attach_optic_acog_v2",
  // Killstreaks
  "gemini_nx_killstreak_camera_v1",
  "gemini_nx_killstreak_cruise_v2",
  "gemini_nx_killstreak_drone_v1",
  "gemini_nx_killstreak_rcxd_v1",
  "gemini_nx_killstreak_sentry_v1",
  "gemini_nx_killstreak_tablet_v1",
  // Melee & shields
  "gun_nx_assault_shield_bo2_v1",
  "gun_nx_ballistic_knife_bo2_v1",
  "gun_nx_tactical_knife_tomahawk_v1",
  "doom_chainsaw_v1",
  "royal_greatsword_v1",
  "sentinel_halberd_v1",
  // Guns & wonder weapons
  "gun_nx_ak47_bo2_v1",
  "gun_nx_an94_bo2_v1",
  "gun_nx_aug_bo1_v1",
  "gun_nx_b23r_hero_v1",
  "gun_nx_ballista_bo2_v1",
  "gun_nx_blundergat_bo2_v1",
  "gun_nx_chicom_bo2_v1",
  "gun_nx_commando_bo1_v1",
  "gun_nx_crossbow_bo2_v1",
  "gun_nx_cz75_bo1_v1",
  "gun_nx_deagle50_v1",
  "gun_nx_dsr50_bo2_v1",
  "gun_nx_executioner_bo2_v1",
  "gun_nx_fal_osw_bo2_v1",
  "gun_nx_famas_bo1_v1",
  "gun_nx_fiveseven_bo2_v1",
  "gun_nx_galil_bo1_v1",
  "gun_nx_hamr_bo2_v1",
  "gun_nx_kap40_bo2_v1",
  "gun_nx_ksg_bo2_v1",
  "gun_nx_lsat_bo2_v1",
  "gun_nx_m1_garand_v1",
  "gun_nx_m14_bo1_v1",
  "gun_nx_m16a2_bo1_v1",
  "gun_nx_m1911_bo1_v1",
  "gun_nx_m27_bo2_v1",
  "gun_nx_m8a1_bo2_v1",
  "gun_nx_mg42_waw_v1",
  "gun_nx_mp5_bo1_v1",
  "gun_nx_mp7_bo2_v1",
  "gun_nx_msmc_bo2_v1",
  "gun_nx_mtar_bo2_v1",
  "gun_nx_olympia_bo1_v1",
  "gun_nx_paralyzer_bo2_v1",
  "gun_nx_pdw57_bo2_v1",
  "gun_nx_peacekeeper_bo2_v1",
  "gun_nx_ppsh41_waw_v1",
  "gun_nx_python_357_v1",
  "gun_nx_r870_bo2_v1",
  "gun_nx_raygun_mk2_v1",
  "gun_nx_raygun_pap_v2",
  "gun_nx_rpg7_bo1_v1",
  "gun_nx_s12_bo2_v1",
  "gun_nx_scarh_bo2_v1",
  "gun_nx_scavenger_bo1_v1",
  "gun_nx_skorpion_evo_bo2_v1",
  "gun_nx_spas12_bo1_v1",
  "gun_nx_stakeout_bo1_v1",
  "gun_nx_stoner63_bo1_v1",
  "gun_nx_swat556_bo2_v1",
  "gun_nx_tac45_bo2_v1",
  "gun_nx_thompson_m1928_v1",
  "gun_nx_thundergun_bo1_v1",
  "gun_nx_type25_bo2_v1",
  "gun_nx_vector_k10_bo2_v1",
  "gun_nx_wavegun_bo1_v1",
  "gun_nx_winters_howl_bo1_v1",
  "gun_nx_wunderwaffe_dg2_v1",
  "gun_nx_xpr50_bo2_v1",
];

const LIVING_MODELS = [
  // Bosses
  "gemini_nx_boss_brood_queen_v1",
  "gemini_nx_boss_dark_archon_v1",
  "gemini_nx_boss_eldritch_colossus_v1",
  "gemini_nx_boss_leviathan_v1",
  "gemini_nx_boss_magma_behemoth_v1",
  "gemini_nx_boss_moon_sentinel_v1",
  "gemini_nx_boss_void_warden_v1",
  // Scary mobs
  "gemini_nx_mob_cave_howler_v2",
  "gemini_nx_mob_crypt_wraith_v1",
  "gemini_nx_mob_hollow_crawler_v1",
  "gemini_nx_mob_lunar_stalker_v2",
  "gemini_nx_mob_tube_borer_v1",
  "gemini_nx_mob_void_hound_v1",
  // Layered anatomy
  "gemini_nx_layered_cow_anatomy_v1",
  "gemini_nx_layered_creeper_anatomy_v1",
  "gemini_nx_layered_golem_anatomy_v1",
  "gemini_nx_layered_pig_anatomy_v1",
  "gemini_nx_layered_villager_anatomy_v1",
  "gemini_nx_layered_zombie_anatomy_v1",
  // Suits & heroes
  "gemini_nx_exosuit_combat_v2",
  "gemini_nx_hero_crimson_berserker_v1",
  "gemini_nx_hero_emerald_sentinel_v1",
  "gemini_nx_hero_yellow_dread_v1",
  "gemini_nx_ironman_mk3_v1",
  "gemini_nx_moon_spacesuit_v1",
  "gemini_nx_sovereign_suit_cape_v1",
  // Existing creatures & edge traps
  "spider_cave_crystal",
  "spiderlegs_cave_huntsman",
  "trex_r1_t1",
  "godzilla_d02_t1",
  "kraken_a100",
  "mammoth_r1_t1",
  "croc_r1_t1",
  "city_guard",
  "kitten",
  "wallaby",
  "Gundam",
  "mobredo_dragon_construct_A",
];

{
  const badScenery = SCENERY_MODELS.filter((n) => {
    const u = helper(`gemini-overnight-v1/${n}.glb`);
    return !(B.isScenery(n, u) && B.thingOf(n, u) === "scenery" && B.isItem(n, u) && !B.isBlock(n, u) && A.itemKind(n, u) === null && !A.onAnvil(n, u) && BR.isStaticPropOrStructure(n));
  });
  check(
    `1a. all ${SCENERY_MODELS.length} maps/landmarks/arenas/bases/machines/forges/batteries/rovers classify as scenery`,
    badScenery.length === 0,
    badScenery.length ? `failed: ${badScenery.join(", ")}` : `${SCENERY_MODELS.length}/${SCENERY_MODELS.length} scenery`,
  );

  const badItems = ITEM_MODELS.filter((n) => {
    const u = helper(`gemini-overnight-v1/${n}.glb`);
    return !(B.thingOf(n, u) === "item" && !B.isScenery(n, u) && B.isItem(n, u) && A.itemKind(n, u) !== null && BR.isStaticPropOrStructure(n));
  });
  check(
    `1b. all ${ITEM_MODELS.length} rings/gauntlets/constructs/attachments/killstreaks/melee/guns classify as item`,
    badItems.length === 0,
    badItems.length ? `failed: ${badItems.join(", ")}` : `${ITEM_MODELS.length}/${ITEM_MODELS.length} item`,
  );

  const badLiving = LIVING_MODELS.filter((n) => {
    const u = helper(`gemini-overnight-v1/${n}.glb`);
    return B.thingOf(n, u) !== null || B.isScenery(n, u) || B.isItem(n, u);
  });
  check(
    `1c. all ${LIVING_MODELS.length} bosses/mobs/layered-anatomy/suits/heroes/creatures stay living creatures`,
    badLiving.length === 0,
    badLiving.length ? `wrongly static: ${badLiving.join(", ")}` : `${LIVING_MODELS.length}/${LIVING_MODELS.length} living`,
  );

  // A place named after a creature: the last word says what it is
  const places = ["titan_city", "zombie_house", "spider_lair", "wolf_den", "knight_castle", "crab_shack", "dragon_statue", "shark_cage", "titan_city_v2", "wolf_farm", "kraken_temple", "zombie_base", "giant_bridge"];
  const alive = ["city_guard", "tower_guard", "castle_knight", "house_spider", "mob_cave_howler", "den_wolf", "temple_guard_v2"];
  const wrong = [
    ...places.filter((n) => !B.isScenery(n) || !B.isScenery("Model", helper(`x/${n}.glb`)) || B.classifyLoaded(n, "", [20, 8, 20]) !== "scenery"),
    ...alive.filter((n) => B.isScenery(n) || B.isScenery("Model", helper(`x/${n}.glb`)) || B.classifyLoaded(n, "", [20, 8, 20]) !== null),
  ];
  check("1e. places named after a creature (titan_city, wolf_den) are scenery; creatures named after a place are not", wrong.length === 0, wrong.join(", "));

  // Label + Helper URL interactions (e.g. "Zombies Perk Machine" with machine file, "Hero Lantern Ring Showcase" with ring file)
  const zMachineUrl = helper("gemini-overnight-v1/zombies-machines/gemini_nx_machine_juggernog_v1.glb");
  const ringLabelUrl = helper("gemini-overnight-v1/lantern-corps/gemini_nx_lantern_rings_corps_v1.glb");
  check(
    "1d. human labels with creature words ('Zombie Perk Machine', 'Hero Lantern Ring Showcase') stay scenery/item via filename",
    B.thingOf("Zombie Perk Machine: Juggernog", zMachineUrl) === "scenery" &&
      B.thingOf("C · 4-Corps Hero Lantern Ring Showcase", ringLabelUrl) === "item",
  );
}

/* ============================================================================
 * 2. RUNTIME GEOMETRY SAFETY NET (>= 5.5m HORIZONTAL FOOTPRINT)
 * ============================================================================ */

{
  check(
    "2a. unknown oversized GLB (12m x 4m x 12m) auto-promotes to scenery; small unknown (1.5m) stays creature",
    B.isOversizedScenery("brand_new_custom_diorama_v1", "", 12, 12) === true &&
      B.classifyLoaded("brand_new_custom_diorama_v1", "", [12, 4, 12]) === "scenery" &&
      B.classifyLoaded("brand_new_custom_diorama_v1", "", [5.5, 2, 3.0]) === "scenery" &&
      B.classifyLoaded("mystery_small_critter_v1", "", [1.5, 1.8, 1.2]) === null,
  );

  check(
    "2b. oversized living bosses/giants (18m Leviathan, 12m T-Rex, 25m Godzilla, 10m Kraken) stay living creatures",
    B.classifyLoaded("gemini_nx_boss_leviathan_v1", "", [18, 8, 18]) === null &&
      B.classifyLoaded("trex_r1_t1", "", [12, 5, 4]) === null &&
      B.classifyLoaded("godzilla_d02_t1", "", [25, 45, 25]) === null &&
      B.classifyLoaded("kraken_a100", "", [20, 18, 20]) === null &&
      B.classifyLoaded("gemini_nx_boss_eldritch_colossus_v1", "", [14, 16, 14]) === null,
  );

  check("2d. missing metadata and invalid dimensions cannot promote an unknown model",
    B.classifyLoaded(null, null, [NaN, 1, 12]) === null && B.classifyLoaded("", "", [-1, 1, 12]) === null &&
    !B.isOversizedScenery("", "", 1, 1, NaN) && B.classifyLoaded(null, helper("map_raid.glb"), null) === "scenery");

  // Main-model runtime safety net (stage/anvil.ts)
  const bigUnknownRoot = new THREE.Group();
  bigUnknownRoot.add(new THREE.Mesh(new THREE.BoxGeometry(12, 4, 12), new THREE.MeshStandardMaterial()));
  const bigBossRoot = new THREE.Group();
  bigBossRoot.add(new THREE.Mesh(new THREE.BoxGeometry(18, 8, 18), new THREE.MeshStandardMaterial()));
  const mainUnknownStage = { name: "future_mystery_platoon_v1", src: "models/future_mystery_platoon_v1.glb", root: bigUnknownRoot };
  const mainBossStage = { name: "gemini_nx_boss_leviathan_v1", src: "models/gemini_nx_boss_leviathan_v1.glb", root: bigBossRoot };
  check(
    "2c. ModelStage mainIsScenery/mainIsItem promotes oversized unknown 12m x 12m root, spares 18m boss",
    AN.mainIsScenery.call(mainUnknownStage) === true &&
      AN.mainIsItem.call(mainUnknownStage) === true &&
      AN.mainIsScenery.call(mainBossStage) === false &&
      AN.mainIsItem.call(mainBossStage) === false,
  );
}

/* ============================================================================
 * 3. LIVE SANDBOX SIMULATION PROOF (ZERO AI, ZERO EATING SHEEP, ZERO MOVEMENT,
 *    ZERO MADE_* CLIPS, ZERO HIDDEN SCENERY MESHES, ZERO SENSES/COLLISION CHURN)
 * ============================================================================ */

function makeTestModel(name, dims = [2, 2, 2], clipNames = ["idle"], extraParts = []) {
  const root = new THREE.Group();
  root.name = `${name}_root`;
  const [w, h, d] = dims;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
  body.name = `${name}_body`;
  body.position.y = h / 2;
  root.add(body);
  for (const partName of extraParts) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
    p.name = partName;
    p.position.set(1, 0.5, 0);
    root.add(p);
  }
  const clips = clipNames.map((cn) => {
    const track =
      cn === "walk"
        ? new THREE.VectorKeyframeTrack(`${body.name}.position`, [0, 0.5, 1], [0, h / 2, 0, 0, h / 2, 1.5, 0, h / 2, 3])
        : new THREE.QuaternionKeyframeTrack(`${body.name}.quaternion`, [0, 0.5, 1], [0, 0, 0, 1, 0, 0.05, 0, 0.9987, 0, 0, 0, 1]);
    return new THREE.AnimationClip(cn, 1, [track]);
  });
  return { root, clips };
}

{
  const scene = new THREE.Scene();
  const gen = {
    ground: "land",
    seed: 5,
    groundAt: (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z)),
    waterAt: (x, z) => T.waterAt("land", x, z),
    nearestWater: (x, z, d) => T.nearestWater("land", x, z, d),
    onMap: (x, z) => Math.abs(x) < 120 && Math.abs(z) < 120,
    extent: () => ({ minX: -120, maxX: 120, minZ: -120, maxZ: 120 }),
  };
  const ground = (x, z) => gen.groundAt(x, z);
  const prey = P.preyFieldOf(scene);
  const st = {
    scene,
    camera: new THREE.PerspectiveCamera(),
    controls: { target: new THREE.Vector3() },
    guests: [],
    senseOver: {},
    shapes: new Map(),
    senseClock: 0,
    life: null,
    zombieMode: null,
    person: null,
    world: { base: new THREE.Vector3(), person: null, water: false, look: new THREE.Object3D(), props: [] },
    gen,
    anvil: null,
    followId: "main",
    mainR: 1,
    sized: 1,
    mainKnock: [0, 0],
    hunterOf: new Map(),
    othersNow: [],
    status: { dead: false, hp: 20, maxHp: 20, mood: "calm" },
    mainIsItem: () => true,
    mainIsScenery: () => true,
    groundAt: ground,
    wakeFights() {},
    fightEvent() {},
    stepTeams() {},
    freeLook() {},
    record() {},
    gazeOf: () => null,
    guest(id) { return this.guests.find((x) => x.id === id) ?? null; },
    sandboxOthers() { return GS.sandboxOthers.call(this); },
    creatureOf(id) { return SN.creatureOf.call(this, id); },
    shapeNow(id, fresh) { return SN.shapeNow.call(this, id, fresh); },
    perceivedBy(id) { return SN.perceivedBy.call(this, id); },
    sightBlock(id, sh, ex) { return SN.sightBlock.call(this, id, sh, ex); },
    bodyNow(id) { return SN.bodyNow.call(this, id); },
    apartR(id, r) { return SN.apartR.call(this, id, r); },
    touchApart() { return SN.touchApart.call(this); },
    feedShapes() { return SN.feedShapes.call(this); },
    foe(id) {
      const g = this.guest(id);
      return g
        ? { id, at: () => g.base.clone(), radius: () => g.radius, hurt: (by, blow) => g.hurt(by, blow?.part, blow), dead: () => g.status.dead, fighter: () => g.fighter, parts: () => g.parts(), dodge: (f) => g.dodge(f) }
        : prey.foe?.(id) ?? null;
    },
  };

  st.root = new THREE.Group(); st.world.clips = []; st.world.hurtAt = -1;
  st.flashHurt = () => {}; st.hurt = fights.hurt;
  const blow = { hit: { dir: [1, 0], at: [0, 0], knock: 5 } };
  check("3d. main scenery cannot fight, flash or take knockback", !st.hurt(1) && !fights.hurtMain.call(st, 1, blow) &&
    st.world.hurtAt === -1 && st.mainKnock[0] === 0 && fights.mainFighter.call(st) === null);
  st.mainKnock = [3, 2]; st.paused = true;
  check("3e. a refused move leaves pause intact", !GS.walkTo.call(st, "main", 9, 9) && st.paused);

  // Spawn sheep prey so any wrongly-living map would immediately try to hunt/eat sheep!
  for (let i = 0; i < 4; i++) {
    const m = P.MOBS.sheep;
    const sh = new P.PreyAnimal(`prey:sheep:${i}`, "sheep", null, Math.max(m.w, m.long) / 2, "world", 4 + i * 2, ground(4 + i * 2, 4), 4, false);
    prey.group.add(sh.mesh);
    prey.list.push(sh);
  }

  // Spawn all Screenshot 2 models + oversized unknown 12m x 12m GLB + living bosses/mobs
  const specs = [
    { id: "ravine", name: "gemini_hh_landmark_doom_ravine_v1", dims: [20, 8, 20], clips: ["idle", "lava_pulse"], extras: ["cave_wall", "stage_floor", "lantern_post"], expect: "scenery" },
    { id: "nuketown", name: "gemini_nx_map_nuketown_bo1_v1", dims: [28, 7, 18], clips: ["idle"], extras: ["bus_static", "house_green"], expect: "scenery" },
    { id: "hijacked", name: "gemini_nx_map_hijacked_bo2_v1", dims: [32, 9, 14], clips: ["idle"], extras: ["deck_boat", "stage_bridge"], expect: "scenery" },
    { id: "moonbase", name: "gemini_hh_moon_base_interior_v1", dims: [16, 6, 16], clips: ["idle"], extras: ["airlock_door"], expect: "scenery" },
    { id: "monolith", name: "gemini_hh_moon_monolith_arena_v1", dims: [24, 12, 24], clips: ["idle"], extras: ["monolith_pillar"], expect: "scenery" },
    { id: "packapunch", name: "gemini_nx_machine_packapunch_v1", dims: [1.8, 2.6, 1.4], clips: ["idle", "upgrade_cycle"], extras: [], expect: "scenery" },
    { id: "unknown12m", name: "future_brand_new_citadel_less_zone_v1", dims: [12, 5, 12], clips: ["idle"], extras: ["tower_block"], expect: "scenery" },
    { id: "rings", name: "gemini_nx_lantern_rings_corps_v1", dims: [1.2, 0.6, 1.2], clips: ["idle"], extras: [], expect: "item" },
    { id: "arsenal", name: "gemini_nx_lantern_construct_arsenal_v1", dims: [1.8, 1.4, 1.2], clips: ["idle"], extras: [], expect: "item" },
    { id: "leviathan", name: "gemini_nx_boss_leviathan_v1", dims: [14, 7, 14], clips: ["idle", "walk"], extras: [], expect: "living" },
    { id: "crawler", name: "gemini_nx_mob_hollow_crawler_v1", dims: [1.6, 1.2, 2.2], clips: ["idle", "walk"], extras: [], expect: "living" },
  ];

  const starts = new Map();
  for (let i = 0; i < specs.length; i++) {
    const sp = specs[i];
    const { root, clips } = makeTestModel(sp.name, sp.dims, sp.clips, sp.extras);
    const url = helper(`gemini-overnight-v1/${sp.name}.glb`);
    const g = new G.Guest(sp.id, sp.name, url, root, clips, true, 0, 17 + i, false);
    if (g.isCityScenery && clips[0]) g.hold(clips[0].name);
    else if (!g.item) g.restNow(1);
    if (sp.expect === "item") g.hold("idle");
    GS.keepStatic(g);
    g.mixer.update(0);
    g.wet = { water: gen.waterAt, nearest: gen.nearestWater };
    g.place(-20 + i * 5, -10 + (i % 3) * 4, ground);
    scene.add(g.root);
    st.guests.push(g);
    starts.set(sp.id, g.base.clone());
  }

  // Step 10 seconds (200 ticks) of full SmartField + Guest stepping + separation + touchApart
  for (let tick = 0; tick < 200; tick++) {
    SM.stepSmart.call(st, 0.05);
    GS.stepGuests.call(st, 0.05);
    prey.step(0.05, { ground, water: gen.waterAt, onMap: gen.onMap }, []);
  }

  const smartMobs = new Set((SM.smartState.call(st)?.mobs ?? []).map((m) => m.id));
  const staticSpecs = specs.filter((s) => s.expect !== "living");
  const livingSpecs = specs.filter((s) => s.expect === "living");

  const staticBad = [];
  for (const sp of staticSpecs) {
    const g = st.guest(sp.id);
    const moved = g.base.distanceTo(starts.get(sp.id));
    const thinks = g.thinks();
    const inSmart = smartMobs.has(sp.id);
    const walkOk = g.walkTo(50, 50);
    const hurtOk = g.hurt(25);
    const sensedByCreatureOf = SN.creatureOf.call(st, sp.id) !== null;
    const expectedScenery = sp.expect === "scenery";
    const anyHidden = sp.extras.some((en) => {
      let vis = true;
      g.root.traverse((o) => { if (o.name === en) vis = o.visible; });
      return !vis;
    });
    const madeClips = g.clips.filter((c) => /^made_/i.test(c.name));
    if (
      g.isCityScenery !== expectedScenery ||
      !g.item ||
      g.auto ||
      moved > 1e-6 ||
      thinks !== "" ||
      inSmart ||
      walkOk ||
      hurtOk ||
      sensedByCreatureOf ||
      anyHidden ||
      madeClips.length > 0
    ) {
      staticBad.push({ id: sp.id, isCityScenery: g.isCityScenery, item: g.item, auto: g.auto, moved, thinks, inSmart, walkOk, hurtOk, sensedByCreatureOf, anyHidden, madeClips: madeClips.length });
    }
  }

  check(
    "3a. all scenery & item guests (incl. 12m unknown GLB) never move, think, enter SmartField, eat sheep, hide parts, or take hits",
    staticBad.length === 0,
    staticBad.length ? JSON.stringify(staticBad) : `${staticSpecs.length}/${staticSpecs.length} completely anchored & lifeless`,
  );

  // Scenery ambient idle clip ran while living mobs entered SmartField
  const ravine = st.guest("ravine");
  const livingOk = livingSpecs.every((sp) => {
    const g = st.guest(sp.id);
    return !g.isCityScenery && !g.item && g.auto && smartMobs.has(sp.id);
  });
  check(
    "3b. scenery keeps playing its authored ambient idle clip; bosses & mobs still live in SmartField",
    ravine.holding === "idle" && ravine.mixer.time > 5 && livingOk,
    `ravine holding=${ravine.holding} t=${ravine.mixer.time.toFixed(1)}s · smartMobs=[${[...smartMobs].join(", ")}]`,
  );

  check("3f. a swap clears old impulses and preserves an item idle clip", st.world.base.length() === 0 && st.mainKnock.every(x => x === 0) && st.guest("rings").mixer._actions.some(a => a.isRunning()));
  const ring = st.guest("rings");
  for (const value of [null, NaN, Infinity, 0, -1]) ring.setSize(value);
  check("3g. bad sizes cannot corrupt the model or camera spacing", ring.size === 1 && Number.isFinite(ring.radius));
  const fx = makeTestModel("fx", [10, 1, 10]).root;
  check("3h. effect-only bounds do not freeze a creature", G.measureFootprint(fx)[0] === 0);
  check("3i. guard stays alive through the legacy check", !GS.guestIsStatic("city_guard", helper("city_guard.glb")) && !BR.isStaticPropOrStructure("city_guard"));
  const places = readFileSync(new URL("../src/features/models/stage/places.ts", import.meta.url), "utf8");
  check("3j. main and guest scenery skip creature prop and skin changes", places.includes("if (!item) blockProps(") && places.includes("if (!item) wearJSpider(") && places.includes("this.mainHead = item ? null") && readFileSync(new URL("../src/features/models/stage/guests.ts", import.meta.url), "utf8").includes("if (!g.item && this.spiderPick"));
  const old = st.guest("crawler"); st.shapes.set(old.id, {}); st.hunterOf.set(old.id + old.url, true); st.sun = {};
  await GS.applyGuests.call(st, []);
  check("3k. removed guests release their cached shape and hunter status", !st.shapes.has(old.id) && !st.hunterOf.has(old.id + old.url));

  // Verify Guest.load source guard skips fillClips on classifyLoaded !== null (scenery, item, block, oversized)
  const guestSrc = readFileSync(new URL("../src/features/creatures/guest.ts", import.meta.url), "utf8");
  check(
    "3c. Guest.load measures footprint and skips fillClips (ZERO made_eat/made_sleep/made_walk) for scenery/items/oversized",
    /const dims = measureFootprint\(gltf\.scene\);/.test(guestSrc) &&
      /const loadedKind = classifyLoaded\(name, url, dims, gltf\.scene\);/.test(guestSrc) &&
      /const clips = skipFill \? ownClips : await fillClips/.test(guestSrc),
  );
}

/* ============================================================================
 * 4. BONUS SURGICAL BUILDER RIGGING FIXES (SHIELD SCALING + SNIPER ADS ZOOM)
 * ============================================================================ */

{
  // Tall vertical assault shield (0.225m deep x 1.12m tall x 0.56m wide)
  const shieldBox = { min: [-0.1125, -0.56, -0.28], max: [0.1125, 0.56, 0.28] };
  const shieldFit = FIT.gunFit(shieldBox, {});
  const pistolBox = { min: [-0.017, -0.005, -0.016], max: [0.197, 0.136, 0.016] };
  const pistolFit = FIT.gunFit(pistolBox, {});

  let realShieldScale = null;
  const realShieldPath = join(homedir(), "Documents", "LanternLive", "gemini-overnight-v1", "guns-heavy", "gun_nx_assault_shield_bo2_v1.glb");
  if (existsSync(realShieldPath)) {
    const gl = await loadGlb(realShieldPath);
    const b3 = new THREE.Box3().setFromObject(gl.scene);
    realShieldScale = FIT.gunFit({ min: b3.min.toArray(), max: b3.max.toArray() }, {}).scale;
  }

  check(
    "4a. tall vertical assault shield scales at ~1.0x (not 3.11x); 1911 pistol keeps 3.2x",
    shieldFit.scale >= 1 && shieldFit.scale <= 1.15 && pistolFit.scale === 3.2 && (realShieldScale === null || (realShieldScale >= 1 && realShieldScale <= 1.2)),
    `synthetic shield=${shieldFit.scale}x · real shield=${realShieldScale ?? "n/a"}x · 1911=${pistolFit.scale}x`,
  );

  check(
    "4b. XPR-50, Scavenger, SVU, and Locus trigger automatic sniper scope ADS zoom",
    ADS.sniperSight("gun_nx_xpr50_bo2_v1", "", false) === "sniper_scope" &&
      ADS.sniperSight("gun_nx_scavenger_bo1_v1", "", false) === "sniper_scope" &&
      ADS.sniperSight("svu_as", "", false) === "sniper_scope" &&
      ADS.sniperSight("locus_bo3", "", false) === "sniper_scope" &&
      ADS.sniperSight("gun_nx_xpr50_bo2_v1", "ACOG", false) === "acog" &&
      ADS.sniperSight("gun_nx_xpr50_bo2_v1", "off", false) === "iron" &&
      ADS.sniperSight("gun_nx_m1911_bo1_v1", "scope", false) === null,
  );
}

check("5a. sniper files enter the gun path even with a generic label", ["barrett_m82", "svd", "awp", "xpr50"].every(n => A.itemKind("take", helper(n + ".glb")) === "gun") && A.itemKind("gun", "100%/gun.glb") === "gun");
check("5b. ignore sniper folders and unrelated substrings", ADS.sniperSight("1911 " + helper("snipers/locus/gun_1911.glb"), "", false) === null && ADS.sniperSight("express rifle", "", false) === null && ADS.sniperSight("take " + helper("guns/xpr50.glb"), "", false) === "sniper_scope");
check("5c. zombie maps and perk machines are scenery", B.isScenery("zombie_map_kino") && B.isScenery("zombie_perk_machine") && B.isScenery("shark_tower") && !B.isScenery("arena_guard"));
check("5d. Generic takes get the gun grip and stay out of creature AI", ["barrett_m82", "svd", "awp", "xpr50", "m240b", "m249", "scavenger"].every(n => FIT.heldKind("take", helper(n + ".glb")) === "gun" && B.isItem("take",helper(n + ".glb"))));

{
  // 5e. Opus Low real-model-file regressions: vehicles, power batteries, killstreaks, scary mobs & SCAR-H
  const vehicles = [
    ["Humvee", "gemini-overnight-v1/vehicles-cod/gemini_nx_vehicle_humvee_turret_v1.glb"],
    ["Stryker", "gemini-overnight-v1/vehicles-cod-c/gemini_nx_vehicle_stryker_apc_v1.glb"],
    ["Bradley", "gemini-overnight-v1/vehicles-cod-d/gemini_nx_vehicle_bradley_ifv_v1.glb"],
    ["Lunar Crawler", "gemini-overnight-v1/vehicles-lunar-b/gemini_nx_vehicle_lunar_crawler_v1.glb"],
    ["Hind Gunship", "gemini-overnight-v1/vehicles-cod-d/gemini_nx_vehicle_hind_gunship_v1.glb"],
    ["Sovereign Gunship", "gemini-overnight-v1/vehicles-lunar-c/gemini_nx_vehicle_sovereign_gunship_v1.glb"],
  ];
  const badVeh = vehicles.filter(([n, rel]) => B.thingOf(n, helper(rel)) !== "scenery" || FIT.heldKind(n, helper(rel)) !== null);
  check("5e. vehicles (incl. Lunar Crawler & gunships) classify as scenery and never heldKind gun", badVeh.length === 0, badVeh.map(([n]) => n).join(", "));

  const batteries = [
    ["Crimson Rage Battery", "gemini-overnight-v1/batteries-corps-a/gemini_nx_battery_crimson_rage_v1.glb"],
    ["Blue Hope Battery", "gemini-overnight-v1/batteries-corps-b/gemini_nx_battery_blue_hope_v1.glb"],
  ];
  const badBat = batteries.filter(([n, rel]) => B.thingOf(n, helper(rel)) !== "scenery");
  check("5f. power batteries classify as scenery", badBat.length === 0, badBat.map(([n]) => n).join(", "));

  const streaks = [
    ["Claw Walker", "gemini-overnight-v1/killstreaks-d/gemini_nx_streak_claw_walker_bo2_v1.glb"],
    ["Dragonfire", "gemini-overnight-v1/killstreaks-d/gemini_nx_streak_dragonfire_bo2_v1.glb"],
    ["Lodestar", "gemini-overnight-v1/killstreaks-d/gemini_nx_streak_lodestar_bo2_v1.glb"],
  ];
  const badStreak = streaks.filter(([n, rel]) => B.thingOf(n, helper(rel)) !== "item");
  check("5g. killstreaks-d classify as item (never alive)", badStreak.length === 0, badStreak.map(([n]) => n).join(", "));

  const scaryMobs = [
    ["Cave Howler", "gemini-overnight-v1/mobs-scary/gemini_nx_mob_cave_howler_v2.glb"],
    ["Hollow Crawler", "gemini-overnight-v1/mobs-scary-b/gemini_nx_mob_hollow_crawler_v1.glb"],
  ];
  const badMob = scaryMobs.filter(([n, rel]) => FIT.heldKind(n, helper(rel)) !== null || B.thingOf(n, helper(rel)) !== null);
  check("5h. mobs-scary stay creatures and never match heldKind gun via 'scar'", badMob.length === 0, badMob.map(([n]) => n).join(", "));

  check("5i. real SCAR-H still matches heldKind gun", FIT.heldKind("SCAR-H", helper("gemini-overnight-v1/guns-v/gun_nx_scarh_bo2_v1.glb")) === "gun");
}
process.exit(done());
