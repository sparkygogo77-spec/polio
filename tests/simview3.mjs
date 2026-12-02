#!/usr/bin/env node
/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:16-03:28): the import-free parts, no server.
 *   - lakes in the land world (J: "when swimming it needs to be placed in water"), water found near any spot;
 *   - fish schools by the water there is, never out of it, scattering from a big swimmer (J: "realistically populated fish");
 *   - scenario buttons pick the creature's own clips, never a wall or climbing one; fall damage as in Minecraft;
 *   - J's spider recolour for every spider material (J: "what happened to my spider recolor?");
 *   - one size per model file (J: "size needs to be saved").
 *
 *   node tests/simview3.mjs
 *
 * Red on base: terrain has no lakes and fish.ts, scenes.ts, looks.ts, sizes.ts do not exist.
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const load = async (p) => { try { return await import(p); } catch (e) { return { __err: e.message }; } };
const T = await load("../src/features/creatures/terrain.ts");
const F = await load("../src/features/creatures/fish.ts");
const S = await load("../src/features/creatures/scenes.ts");
const L = await load("../src/features/creatures/looks.ts");
const Z = await load("../src/features/creatures/sizes.ts");
const { rng } = await import("../src/features/creatures/life.ts");

const ok = !T.__err && typeof T.waterAt === "function" && !F.__err && !S.__err && !L.__err && !Z.__err;
check("1. The modules are there (lakes, fish, scenes, looks, sizes)", ok, [T, F, S, L, Z].map((m) => m.__err ?? "ok").join(" | "));
if (!ok) done();

/* Lakes */
const [lx, lz] = T.LAKE_AT;
const lakeH = T.heightAt("land", lx, lz);
check("2. The land world has a lake beside the middle: water over its bed, several blocks deep", T.waterAt("land", lx, lz) !== null && T.LAND_WATER - lakeH >= 4, `bed ${lakeH}, surface ${T.LAND_WATER}`);
const dry = T.waterAt("land", 0, 0);
check("3. The middle itself is dry land (a land creature stands there), at or above the water", dry === null && T.heightAt("land", 0, 0) >= 0, `h ${T.heightAt("land", 0, 0)}`);
const near = T.nearestWater("land", 0, 0, 3);
check("4. From the middle the nearest water 3 deep is found within ~30 blocks", !!near && Math.hypot(near[0], near[1]) < 34 && T.LAND_WATER - T.heightAt("land", Math.floor(near[0]), Math.floor(near[1])) >= 3, JSON.stringify(near));
const far = Array.from({ length: 60 }, (_, i) => [i * 37 - 900, i * 53 - 1200]);
check("5. Land stays within 8 of y 0 everywhere (old rule kept), the sea is water everywhere out from its shore (BIOMES: a beach east of x 60)", far.every(([x, z]) => Math.abs(T.heightAt("land", x, z)) < 8) && far.every(([x, z]) => T.shoreAt(x, z) > -64 || T.waterAt("sea", x, z) === 0));

/* Fish */
const w = { water: (x, z) => T.waterAt("sea", x, z), ground: (x, z) => T.heightAt("sea", Math.floor(x), Math.floor(z)) };
const r = rng(3);
const { fish, schools } = F.makeSchools(w, 0, 0, r, 64);
check("6. The sea round a spot holds schools of fish by its water (hundreds, several schools)", fish.length >= 150 && schools.length >= 6, `${fish.length} fish, ${schools.length} schools`);
const lw = { water: (x, z) => T.waterAt("land", x, z), ground: (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z)) };
const lake = F.makeSchools(lw, 0, 0, rng(4), 64);
check("7. A lake holds fewer (by its water) and dry land none", lake.fish.length > 0 && lake.fish.length < fish.length && F.makeSchools({ water: () => null, ground: () => 0 }, 0, 0, rng(5)).fish.length === 0, `${lake.fish.length} in the lake`);
let out = 0;
for (let k = 0; k < 300; k++) { F.stepFish(fish, schools, w, [], 0.05, r); F.stepFish(lake.fish, lake.schools, lw, [], 0.05, r); }
for (const f of [...fish, ...lake.fish]) { const wo = (fish.includes(f) ? w : lw); const top = wo.water(f.p[0], f.p[2]); if (top === null || f.p[1] > top || f.p[1] < wo.ground(f.p[0], f.p[2])) out++; }
check("8. After 15 s of schooling no fish is out of the water or under the bed", out === 0, `${out} out`);
const s0 = schools[0].home, members = fish.filter((f) => f.school === 0);
const spread = Math.max(...members.map((f) => Math.hypot(f.p[0] - s0[0], f.p[2] - s0[2])));
check("9. A school keeps together (every fish within 12 blocks of its middle)", spread < 12, spread.toFixed(1));
const before = members.map((f) => Math.hypot(f.p[0] - s0[0], f.p[2] - s0[2]));
const shark = { x: s0[0], y: s0[1], z: s0[2], r: 4 };
let fled = 0;
for (let k = 0; k < 20; k++) fled = Math.max(fled, F.stepFish(fish, schools, w, [shark], 0.05, r));
const after = members.map((f) => Math.hypot(f.p[0] - shark.x, f.p[2] - shark.z));
check("10. A big swimmer in the middle of a school scatters it: they flee and end further from it", fled >= members.length * 0.8 && after.reduce((a, b) => a + b, 0) > before.reduce((a, b) => a + b, 0) * 1.3, `fled ${fled}/${members.length}`);

/* Scenarios */
const spider = ["spider_walk", "spider_run", "spider_floor_to_wall", "spider_ceiling_walk", "spider_pounce", "spider_drop_from_ceiling", "spider_dragline_strike", "spider_strike", "spider_hurt", "spider_bite_a", "spider_sleep_hall", "spider_sleep_tunnel", "spider_idle", "spider_death"];
check("11. Eight scenario buttons, the ones J named", S.SCENES.map((x) => x.scene).join() === "die,hurt,fall,fight,chase,flee,eat,sleep");
check("12. The spider's own clips: death to Dying, hurt to Hurt, a strike to Fight, its bite to Eat", S.clipFor("die", spider) === "spider_death" && S.clipFor("hurt", spider) === "spider_hurt" && S.clipFor("fight", spider) === "spider_strike" && S.clipFor("eat", spider) === "spider_bite_a", [S.clipFor("die", spider), S.clipFor("hurt", spider), S.clipFor("fight", spider), S.clipFor("eat", spider)].join());
check("13. Sleep never picks a hammock clip that climbs the walls (it lies down where it is)", S.clipFor("sleep", spider) === "spider_idle", S.clipFor("sleep", spider));
check("14. Falling 24 blocks does 21 damage (Minecraft: a point a block past 3), so 20 health dies", S.fallDamage(24) === 21 && S.fallDamage(3) === 0);
const parts = S.bodyParts(["spider_root", "spider_head", "spider_abdomen_pivot", "spider_legL1_femur", "spider_legR3_tibia", "spider_fang+1"]);
check("15. A hit can land on a part: head, body, left legs, right legs", ["Head", "Body", "Left legs", "Right legs"].every((p) => parts.includes(p)) && S.inPart("spider_legL1_femur", "Left legs") && !S.inPart("spider_legL1_femur", "Right legs") && S.inPart("spider_legR3_tibia", "Right legs"), parts.join());

/* J's spider colours */
const mats = ["spider dark", "spider red", "spider tip", "spider orb_weaver:band", "spider knee", "cow_brown"].map((name) => ({ name, hex: "", color: { set(h) { this.owner.hex = h; } } }));
mats.forEach((m) => { m.color.owner = m; });
const node = { material: mats, traverse(f) { f(this); } };
const n = L.wearJSpider(node);
const by = Object.fromEntries(mats.map((m) => [m.name, m.hex]));
check("16. Every spider material wears J's colours (dark #545a5f, red #610505, knee #b21f1f); tan tips and leg bands no longer show; a cow stays a cow", n === 5 && by["spider dark"] === "#545a5f" && by["spider red"] === "#610505" && by["spider knee"] === "#b21f1f" && by["spider tip"] === "#000000" && by["spider orb_weaver:band"] === "#b21f1f" && by["cow_brown"] === "", JSON.stringify(by));

/* Sizes */
const u1 = "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/titanoboa/titanoboa_r1_t1.glb");
check("17. One size per model file, whichever sandbox it is in; the line for the modelling lane names it", Z.sizeKey(u1) === "titanoboa_r1_t1" && /^size: titanoboa_r1_t1 1\.40×/.test(Z.sizeLine("Titanoboa", u1, 1.4)), Z.sizeKey(u1));

done();
