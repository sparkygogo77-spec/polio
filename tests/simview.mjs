#!/usr/bin/env node
/**
 * 🌊 SIMVIEW (J, 1 Dec 2026: "I need my simulated environment for everything with the behaviours and animations within
 * it, that will be the standard view"): the life rules and the worlds, no server.
 *   node tests/simview.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { isLimb, kindOf, rng, sortClips, turnTo, wanderTo } from "../src/features/creatures/life.ts";
import { sceneOf, simFor } from "../src/features/hub/hubData.ts";
import { CHUNK, chunksAround, columnDepth, heightAt, plantsOf, SEA_FLOOR } from "../src/features/creatures/terrain.ts";
import { advanceSimulation } from "../src/features/models/engine/simulation.ts";
import { withParts } from "./stagesplit-src.mjs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { check, done } = checker();
const v = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), bar = src("src/features/models/ViewBar.tsx");
const c = (name, travel = [0, 0, 0], duration = 4) => ({ name, duration, travel });

/* The kraken_t2 file's clips (travel of kraken_motion, glTF y up). */
const kraken = sortClips([c("kraken_idle"), c("kraken_hide_deep"), c("kraken_crawl", [0, 0, -9]), c("kraken_swim_jet", [0, 2, -20]), c("kraken_hunt", [0, 0, -3]), c("kraken_strangle_shark", [0, 0, -4]),
  c("kraken_sink_rowboat"), c("kraken_sink_fishing_boat"), c("kraken_sink_ship"), c("kraken_feed"), c("kraken_ink_retreat", [0, 0, 12]), c("kraken_hatchling_drift", [0, 0, -2]), c("kraken_juvenile_crawl", [0, 0, -2]), c("kraken_subadult_jet", [0, 0, -6])]);
check("1. Kraken: crawl and jet carry it, idle is its rest, the boats, the shark, feeding and ink are acts", kraken.moves.join() === "kraken_crawl,kraken_swim_jet" && kraken.rests.join() === "kraken_idle" && ["kraken_sink_ship", "kraken_strangle_shark", "kraken_feed", "kraken_ink_retreat", "kraken_hunt", "kraken_hide_deep"].every((n) => kraken.acts.includes(n)), JSON.stringify(kraken));
check("2. Life-stage clips (hatchling, juvenile, subadult) never play on their own on the adult", !/hatchling|juvenile|subadult/.test([...kraken.moves, ...kraken.rests, ...kraken.acts].join()));
check("3. Its front is where its walk goes (-z here: heading π)", Math.abs(Math.abs(kraken.forward) - Math.PI) < 0.3 && kraken.speed.kraken_crawl > 2 && kraken.speed.kraken_crawl < kraken.speed.kraken_swim_jet);
const crab = sortClips([c("crab_tear_fish"), c("crab_walk", [4, 0, 0]), c("crab_threat", [0.2, 0, 0]), c("crab_dormant")]);
check("4. Crab: walks, rests dormant, tears a fish and threatens as acts", crab.moves.join() === "crab_walk" && crab.rests.join() === "crab_dormant" && crab.acts.join() === "crab_tear_fish,crab_threat");
const spider = sortClips([c("spider_walk", [0, 0, 5]), c("spider_run", [0, 0, 12]), c("spider_floor_to_wall", [0, 4, 3]), c("spider_ceiling_walk", [0, 0, 5]), c("spider_bite_a"), c("spider_idle"), c("spider_death"), c("spider_sleep_hall"), c("spider_turn_left")]);
check("5. Spider: no wall or ceiling moves on open ground, never dies on its own; sleeps and idles as rests", spider.moves.join() === "spider_walk,spider_run" && !/wall|ceiling|death/.test([...spider.moves, ...spider.rests, ...spider.acts].join()) && spider.rests.includes("spider_sleep_hall") && spider.acts.includes("spider_bite_a"));
check("6. Breathing is a rest, not eating", kindOf(c("x_breathe")) === "rest" && kindOf(c("x_eat")) === "act" && kindOf(c("x_feed")) === "act");
check("7. A creature with only moves rests in its slowest", sortClips([c("a_swim", [0, 0, 8]), c("a_swim_fast", [0, 0, 30])]).rests.join() === "a_swim");
const r = rng(5), box = { min: [-100, -30, -100], max: [100, 30, 100] };
const tos = Array.from({ length: 20 }, () => wanderTo(r, [0, 0, 0], [0, 0, 0], box, 3, 20));
check("8. Wander spots stay within reach of home and are never all the same", tos.every(([x, z]) => Math.abs(x) <= 20 && Math.abs(z) <= 20) && new Set(tos.map((t) => t.join())).size === 20);
check("9. Wander spots stay inside a small scene's walls", Array.from({ length: 20 }, () => wanderTo(r, [0, 0, 0], [0, 0, 0], { min: [-10, 0, -10], max: [10, 5, 10] }, 3, 40)).every(([x, z]) => Math.abs(x) <= 7 && Math.abs(z) <= 7));
check("10. Same seed, same life; turns take the short way", rng(9)() === rng(9)() && Math.abs(turnTo(3, -3) - (2 * Math.PI - 6)) < 1e-9);
check("11. Legs, fins and a kraken's arms carry it; claws, fangs and the beak are free to act while it walks", isLimb("spider_legL1_femur") && isLimb("crab_L2_up") && isLimb("kraken_L1_03") && !isLimb("crab_AL_finger") && !isLimb("spider_fang+1") && !isLimb("kraken_beak_up"));

/* The worlds. */
const H = "http://127.0.0.1:7777/projects/model?project=lanterns&path=";
const k = simFor(H + encodeURIComponent("creatures/kraken/kraken_t2.glb")), sp = simFor(H + encodeURIComponent("creatures/spider/clips/spider_clips.glb")), cr = simFor(H + encodeURIComponent("creatures/spidercrab/takes_r3/crab3r2_stilt.glb")), tg = simFor(H + encodeURIComponent("creatures/tiger/tiger_t1.glb"));
check("12. Every creature opens in a world: kraken on the ocean floor, spider and any new one on the steppe, the crab on the ocean floor", /env_ocean/.test(k?.world.envUrl ?? "") && k?.world.floor && /env_steppe/.test(sp?.world.envUrl ?? "") && sp?.world.floor && /env_ocean/.test(cr?.world.envUrl ?? "") && /env_steppe/.test(tg?.world.envUrl ?? ""), JSON.stringify({ k, sp }));
check("13. Items and scene files still open alone; the spider keeps its cave course in the Creatures room", simFor(H + encodeURIComponent("models_glb/yellow_lantern.glb")) === null && simFor(H + encodeURIComponent("creatures/shark/ocean/env_ocean_newworld5.glb")) === null && sceneOf("creature:spider").course === "tunnel");

/* The viewer. */
const lifeSteps = [];
const liveStage = {
  world: {}, work: { steps: 0 }, life: {}, guests: [],
  stepSmart() {}, stepLife(dt) { lifeSteps.push(dt); }, stepMainTask() {}, stepMainFall() {},
};
advanceSimulation(liveStage, 0.04, false);
advanceSimulation(liveStage, 0.02, true);
check("14. In a world the creature lives (startLife), never the file's clips heaped together", /this\.startLife\(w\.floor\)/.test(v) && /function startLife\(this: ModelStage, floor: boolean\)[^]{0,2600}?this\.mixer\.stopAllAction\(\)/.test(src("src/features/models/stage/life.ts")) && /advanceSimulation\(this, real, held/.test(v) && lifeSteps.length === 1 && lifeSteps[0] === 0.04);
check("15. A pressed clip goes through the life (layered or made the base), Hurt too", /playOnly\(name: string\) \{[^]{0,200}?if \(this\.life\) \{ this\.doClip\(name\); return; \}/.test(v) && /if \(clip && this\.life\) this\.layerClip\(clip\.name\);/.test(v));
check("16. Layers blend from the base's pose (saveOriginalState each frame), never the T-pose", /_bindings[^]{0,80}?saveOriginalState\(\)/.test(v));
check("17. ☀ toggles shaders and no longer turns the camera to the sun", /data-model-shaders=/.test(bar) && /st\?\.setShaders\(on\)/.test(bar) && !/onClick=\{\(\) => \{ stage\(\)\?\.lookAtSun\(\)/.test(bar) && /setShaders\(on: boolean\) \{[^]{0,500}?castShadow = on/.test(v) && !/setShaders\(on: boolean\) \{[^]{0,700}?setView/.test(v));
/* The real kraken_t2 file (J's PC; skipped where it is not): its clips' travel read off kraken_motion as the viewer reads it. */
const KRAKEN = "C:/Users/Josh/Documents/LanternLive/creatures/kraken/kraken_t2.glb";
if (existsSync(KRAKEN)) {
  const b = readFileSync(KRAKEN), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const binAt = 20 + b.readUInt32LE(12) + 8;
  const vec3 = (ai) => { const a = j.accessors[ai], bv = j.bufferViews[a.bufferView], off = binAt + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0), st = bv.byteStride ?? 12; return Array.from({ length: a.count }, (_, i) => [0, 1, 2].map((k) => b.readFloatLE(off + i * st + k * 4))); };
  const motion = j.nodes.findIndex((n) => n.name === "kraken_motion");
  const facts = j.animations.map((a) => {
    const ch = a.channels.find((c) => c.target.node === motion && c.target.path === "translation");
    const times = j.accessors[a.samplers[(ch ?? a.channels[0]).sampler].input];
    const v = ch ? vec3(a.samplers[ch.sampler].output) : null;
    return { name: a.name, duration: times.max[0], travel: v && v.length > 1 ? [0, 1, 2].map((k) => v.at(-1)[k] - v[0][k]) : [0, 0, 0] };
  });
  const real = sortClips(facts);
  check("19. The real kraken_t2: it travels by crawl/jet, rests idle, and the boats, shark, feed and ink are acts (never all at once at the origin)", real.moves.includes("kraken_crawl") && real.rests.includes("kraken_idle") && ["kraken_sink_ship", "kraken_sink_rowboat", "kraken_sink_fishing_boat", "kraken_strangle_shark", "kraken_feed"].every((n) => real.acts.includes(n)) && !/hatchling|juvenile|subadult/.test([...real.moves, ...real.rests, ...real.acts].join()), JSON.stringify({ moves: real.moves, rests: real.rests, acts: real.acts, speed: real.speed, forward: real.forward }));
} else console.log("  skip 19. kraken_t2.glb is not on this PC");

/* Part 2 (J: "they were walking off the generated area … an entire optimally generated sea"). */
const far = [[0, 0], [-5000, -3000], [-12345, 777], [-1e6, 1e6]]; /* 🌳 BIOMES: the sea has a shore and beach east of x 60; out to sea it is endless */
check("20. The sea floor is everywhere (no edge to walk off), round 21 under the surface, never above it; land round y 0", far.every(([x, z]) => { const h = heightAt("sea", x, z); return h < -8 && h > SEA_FLOOR - 16; }) && far.every(([x, z]) => Math.abs(heightAt("land", x, z)) < 8), JSON.stringify(far.map(([x, z]) => heightAt("sea", x, z))));
check("21. Same spot, same ground (a chunk built again matches); the ground rolls (not flat)", heightAt("sea", 40, 41) === heightAt("sea", 40, 41) && new Set(Array.from({ length: 40 }, (_, i) => heightAt("sea", i * 5, 0))).size > 3);
const kelp = plantsOf("sea", 0, 0).filter((p) => p.kind === "kelp"), grass = plantsOf("sea", 0, 0).filter((p) => p.kind === "seagrass");
check("22. A chunk has seagrass, kelp stays under the surface", grass.length > 10 && plantsOf("sea", -3, -2).concat(kelp).every((p) => p.y + p.tall < 0), JSON.stringify({ kelp: kelp.length, grass: grass.length }));
check("23. 5 × 5 chunks round the camera; steps are filled down to the lowest neighbour (no holes)", chunksAround(10, 10).length === 25 && CHUNK === 32 && columnDepth("sea", 7, 9) >= 1);
const g = src("src/features/models/genWorld.ts");
check("24. Cheap: one block mesh and one plant mesh per chunk (instanced), far chunks freed, blocks cast no shadow", g.includes("new THREE.InstancedMesh(BLOCK") && g.includes("new THREE.InstancedMesh(CROSS") && g.includes("im.dispose()") && g.includes("blocks.castShadow = false") && v.includes("this.gen.follow(t.x, t.z)"));
check("25. Speed scales with the model's size; Swap shows only the loaded animal's takes", v.includes("strideCadence(this.sized, L.speed).speed") && src("src/features/hub/BehaviourPane.tsx").includes("const creatures = mine ? onlyKept(mine) : all;"));

/* J, 1 Dec (the Play sandbox picture): "these views and all views should remain in the workspace, make it optimal". */
const play = src("src/features/playtest/Playtest.tsx");
check("18. Play stays in the workspace box, its menu docked on the right (not over the middle), buttons wrapping, no sideways scroll", /data-playtest=""[^]{0,200}?left: box\.left, top: box\.top, width: box\.width, height: box\.height/.test(play) && /data-playtest-menu="" data-docked="" className="absolute" style=\{\{ right: 8, top: 72,[^]{0,200}?overflowX: "hidden"/.test(play) && !/data-playtest-menu="" className="absolute left-1\/2 top-1\/2"/.test(play) && /data-playtest-menu=[^]{0,500}?flex flex-wrap items-center gap-1/.test(play));
done();
