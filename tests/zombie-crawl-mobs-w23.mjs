#!/usr/bin/env node
/**
 * 🧟 WAVE23 ZOMBIE CRAWL & MOBS (J, 21 Dec 2026: "powerful enough to take legs off zombies or villagers and force them
 * to crawl or die from leg loss as a villager"; "why are my floating cities acting like animals"; "my cities are stil
 * walking around"; "when swimming it needs to be placed in water, we need this 1 to 1"). No page, no server:
 *   1. the structure/prop guard: cities, citadels, Nuketown, cruise ships, houses, towers, bridges, walls, props, gun_
 *      files, weapons, rings, gauntlets, masks are things; real animals and villagers are not;
 *   2. aquatic mobs: sharks, krakens, whales, leviathans, fish, eels, water stalkers always; a crab only when it swims;
 *      never a structure (a cruise ship floats, it does not swim);
 *   3. swim placement 1 to 1: the whole body under the water's top and over the bed; dry land is left as it is;
 *   4. the crawl: 35% pace, torso low at the ground, tipped forward flat, arms pulling in turn, the stroke's mean surge 1;
 *   5. leg loss: a villager dies (fatal_leg_loss, severed legs), a zombie crawls (crawling, severed), only a kill ends it;
 *   6. the sandbox wiring: zombies.ts crawls on a Ray Gun leg hit and poses the stroke; life.ts keeps structures lifeless,
 *      puts sea creatures in water, and kills a legless villager.
 *
 *   node tests/zombie-crawl-mobs-w23.mjs
 *
 * Covers: src/features/creatures/brain.ts, src/features/models/stage/zombies.ts, src/features/models/stage/life.ts
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

let B = null;
try { B = await import("../src/features/creatures/brain.ts"); } catch (e) { check("0. brain.ts loads", false, String(e).slice(0, 300)); }

if (B) {
  /* 1 */
  {
    const things = ["floating_city", "NeonCity2", "skyCitadel_B", "neighborhood_test", "nuketown_map", "cruise_ship", "CruiseLiner", "house_small", "office_building",
      "clock tower", "stone_bridge", "castle_wall", "barrel_prop", "neon_gun_m16a2_v2.glb", "gun_1911", "weapon_rack", "lantern ring", "ringten", "gauntlet_gold", "skull_mask"];
    const alive = ["zombie", "villager", "megalodon", "kraken_v3", "wolf", "spider", "reef_crab", "Godzilla", "warden", "bowling_ball", "earring_shop_owner", "wallaby", "towering_titan_beast", "propeller_fish"];
    const wrongThings = things.filter((t) => !B.isStaticPropOrStructure(t));
    const wrongAlive = alive.filter((t) => B.isStaticPropOrStructure(t));
    check("1. structures, props and items are things; animals and villagers are not", wrongThings.length === 0 && wrongAlive.length === 0 && B.isStaticPropOrStructure("") === false,
      `missed ${JSON.stringify(wrongThings)} · wrongly static ${JSON.stringify(wrongAlive)}`);
  }
  /* 2 */
  {
    const sea = ["megalodon", "kraken_v3", "great_white_shark", "BlueWhale", "leviathan", "fish_school", "water_stalker", "moray_eel"];
    const land = ["wolf", "villager", "zombie", "stalker", "reef_crab", "cruise_ship", "shark_tower", "fishing_house"];
    const missed = sea.filter((n) => !B.isAquaticMob(n));
    const wrong = land.filter((n) => B.isAquaticMob(n));
    const crab = B.isAquaticMob("reef_crab", true) && !B.isAquaticMob("reef_crab", false);
    check("2. aquatic mobs (a crab only when it swims, never a structure)", missed.length === 0 && wrong.length === 0 && crab, `missed ${JSON.stringify(missed)} · wrong ${JSON.stringify(wrong)} · crab ${crab}`);
  }
  /* 3 */
  {
    const top = 10, bed = 2, tall = 3;
    const hover = B.swimDepthY(14, top, bed, tall);      /* over the water: pulled in */
    const deep = B.swimDepthY(4, top, bed, tall);        /* already in it: left there */
    const under = B.swimDepthY(0, top, bed, tall);       /* under the bed: up onto it */
    const shallow = B.swimDepthY(9, 3, 2, 5);            /* water shallower than the body: on the bed */
    const dry = B.swimDepthY(7, null, 5, 3);             /* dry land: as it is */
    const inWater = (y) => y + tall <= top + 1e-9 && y >= bed - 1e-9;
    check("3. swim placement 1 to 1: under the top, over the bed", hover === 7 && inWater(hover) && deep === 4 && under === bed && shallow === 2 && dry === 7,
      JSON.stringify({ hover, deep, under, shallow, dry }));
  }
  /* 4 */
  {
    const pace = B.crawlSpeed(2) / 2;
    let mean = 0, lowest = 9, highest = -9, alternates = 0;
    const N = 720;
    for (let i = 0; i < N; i++) {
      const s = B.crawlStroke((i / N) * Math.PI * 2);
      mean += s.surge / N; lowest = Math.min(lowest, s.torsoY); highest = Math.max(highest, s.torsoY);
      if (Math.sign(s.armL - (Math.PI - 0.5)) === -Math.sign(s.armR - (Math.PI - 0.5)) && Math.abs(s.armL - s.armR) > 0.2) alternates++;
    }
    const s0 = B.crawlStroke(0.7);
    const flat = Math.abs(s0.tilt - (Math.PI / 2 - 0.12)) < 1e-9 && s0.tilt > 1.3;
    check("4. crawl: 35% pace, torso at the ground, tipped flat, arms pulling in turn", Math.abs(pace - 0.35) < 1e-9 && B.CRAWL_PACE === 0.35 && highest <= 0.3 && lowest >= 0.2 && flat && Math.abs(mean - 1) < 0.02 && alternates > N * 0.8,
      `pace ${pace.toFixed(2)} · torso ${lowest.toFixed(2)}–${highest.toFixed(2)} · tilt ${s0.tilt.toFixed(2)} · mean surge ${mean.toFixed(3)} · alternating ${alternates}/${N}`);
  }
  /* 5 */
  {
    const v = [B.villagerLegLoss("fatal_leg_loss"), B.villagerLegLoss("crawling"), B.villagerLegLoss("staggered", true), B.villagerLegLoss("staggered"), B.villagerLegLoss("standing")];
    const z = [B.zombieLegLoss("crawling", true), B.zombieLegLoss("fatal_leg_loss"), B.zombieLegLoss("staggered", true), B.zombieLegLoss("killed"), B.zombieLegLoss("staggered")];
    check("5. leg loss: a villager dies, a zombie crawls", v.join() === "die,die,die,stand,stand" && z.join() === "crawl,crawl,crawl,die,stand", `villager ${v.join()} · zombie ${z.join()}`);
  }
}

/* 6: the sandbox's own files use the rules (they import three and the stage, so they are read, not run, here). */
{
  const Z = src("src/features/models/stage/zombies.ts");
  const zOk = {
    imports: /from "@\/features\/creatures\/brain"/.test(Z) && /crawlSpeed/.test(Z) && /crawlStroke/.test(Z),
    toCrawl: /private toCrawl\(z: Z\)[\s\S]{0,400}z\.speed = crawlSpeed\(was\)/.test(Z),
    legsLost: /if \(r\.legsLost\) this\.toCrawl\(z\)/.test(Z),
    raygun: /hit\?\.caliber === "raygun" && hit\.zone === "limb"[\s\S]{0,120}this\.toCrawl\(z\)/.test(Z),
    blownOff: /legGone\(f\.legL\) && legGone\(f\.legR\)\) this\.toCrawl\(z\)/.test(Z),
    pose: /if \(z\.body\.crawling\) crawlPose\(f\)/.test(Z) && /function crawlPose\(f: Figure\)[\s\S]{0,600}f\.rig\.position\.set\(0, c\.torsoY/.test(Z),
    surge: /crawlStroke\(z\.fig\.phase\)\.surge/.test(Z),
  };
  check("6a. zombies.ts: Ray Gun leg loss → crawl at 35%, live arm-pull pose", Object.values(zOk).every(Boolean), JSON.stringify(zOk));

  const L = src("src/features/models/stage/life.ts");
  const lOk = {
    imports: /import \{[^}]*isStaticPropOrStructure[^}]*\} from "@\/features\/creatures\/brain"/.test(L),
    noLife: /this\.mainIsScenery\(\) \|\| mainIsStatic\.call\(this\)\) return;/.test(L),
    noMind: /if \(!L \|\| !w \|\| mainIsStatic\.call\(this\)\) return;/.test(L),
    noFight: /this\.status\.dead \|\| mainIsStatic\.call\(this\)\) return false;/.test(L),
    noBob: /function mainOfWater[\s\S]{0,300}mainIsStatic\.call\(this\)\) return false;/.test(L),
    seaHabitat: /w\.water \|\| mainAquatic\.call\(this\) \? "water"/.test(L),
    placed: /export function placeInWater[\s\S]{0,900}swimDepthY\(/.test(L) && /placeInWater\.call\(this\);/.test(L),
    villager: /if \(villagerLegsGone\.call\(this\)\) \{ villagerWound\.call\(this, "main", "fatal_leg_loss", true\); return; \}/.test(L)
      && /export function villagerWound[\s\S]{0,700}this\.status\.dead = true;[\s\S]{0,200}this\.dieNow\(\);/.test(L),
  };
  check("6b. life.ts: structures never live, sea creatures go in water, legless villagers die", Object.values(lOk).every(Boolean), JSON.stringify(lOk));
}

const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
