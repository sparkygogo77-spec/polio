#!/usr/bin/env node
/**
 * ⚔ FIGHTS (J, 2 Dec: "give me good fights"; 1 Dec: camera shake + rings for how far each mob sees, hears and is heard,
 * slow HEAVY physical movement). Runs the fight engine (`src/features/creatures/fight.ts`, import-free) in Node, and
 * reads the sandbox's wiring from source.
 *
 *   node tests/fights.mjs
 *
 * Red on base: there is no fight engine (the old fight hurt the foe 0.8 blocks away, through air, with no knockback).
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
let F = null;
try { F = await import(new URL("src/features/creatures/fight.ts", ROOT).href); } catch (e) { console.log("no fight engine:", e.message.split("\n")[0]); }
check("1. The fight engine exists", !!F);
if (!F) { done(); process.exit(1); }
const { makeFighter, duel, knockOf, takeHit, shakeAt, ringsOf, massOf, CONTACT, windUpOf, turnRateOf } = F;

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
/* Pairs from J's sandbox (radius on the ground, top walk speed). */
const KIND = { spider: { r: 0.5, walk: 2.2 }, crab: { r: 0.6, walk: 1.4 }, mammoth: { r: 3, walk: 2.4 }, orangutan: { r: 0.9, walk: 2 }, shark: { r: 2.2, walk: 3 }, kraken: { r: 3.5, walk: 1.6 } };
const PAIRS = [["spider", "crab"], ["mammoth", "orangutan"], ["shark", "kraken"]];
const fight = (a, b, seed) => duel(makeFighter({ id: a, x: 0, z: 0, ...KIND[a] }, rng(seed)), makeFighter({ id: b, x: 9, z: 1, heading: Math.PI, ...KIND[b] }, rng(seed + 1)), { seconds: 90, rand: rng(seed + 2) });

const runs = PAIRS.flatMap(([a, b]) => [1, 2, 3].map((s) => ({ a, b, s, ...fight(a, b, s) })));
const hits = runs.flatMap((r) => r.events.filter((e) => e.kind === "hit"));
const worst = Math.max(...hits.map((e) => e.gap));
check("2. Hits land only at contact (every hit's gap < 0.1 blocks)", hits.length > 20 && worst < 0.1 && CONTACT <= 0.1, `${hits.length} hits, widest gap ${worst.toFixed(3)}`);

const kHeavy = knockOf(massOf(3), massOf(1)), kLight = knockOf(massOf(0.6), massOf(1));
const t1 = makeFighter({ id: "t", x: 0, z: 0, r: 1, walk: 2 }), t2 = makeFighter({ id: "t", x: 0, z: 0, r: 1, walk: 2 });
const e = (m) => ({ kind: "hit", from: "s", to: "t", at: [0, 0], gap: 0, damage: 1, knock: F.hitKnock ? F.hitKnock(0, m, t1.mass, 1, 2) : knockOf(m, t1.mass), dir: [1, 0], mass: m, speed: 1, blocked: false });
takeHit(t1, e(massOf(3))); takeHit(t2, e(massOf(0.6)));
const mh = runs.filter((r) => r.a === "mammoth").flatMap((r) => r.events.filter((x) => x.kind === "hit" && !x.blocked));
const byM = mh.filter((x) => x.from === "mammoth").map((x) => x.knock), byO = mh.filter((x) => x.from === "orangutan").map((x) => x.knock);
const avg = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length);
check("3. Knockback is larger for the heavier striker", kHeavy > kLight * 2 && t1.vx > t2.vx * 2 && avg(byM) > avg(byO) * 2, `knock ${kHeavy.toFixed(2)} vs ${kLight.toFixed(2)}; in the mammoth fights ${avg(byM).toFixed(2)} vs ${avg(byO).toFixed(2)}`);

const N = 90; /* ⚔ FIGHTS 2: Minecraft's health (a guardian 30 vs an elder guardian 80) makes fights longer. */
const deaths = runs.map((r) => ({ pair: `${r.a}-${r.b}#${r.s}`, at: r.deadAt, winner: r.winner, hp: r.events.some((x) => x.kind === "hit" && x.damage > 0) }));
check(`4. Health drops and a death happens in every 1v1 within ${N} s`, deaths.every((d) => d.hp && d.at !== null && d.at < N), JSON.stringify(deaths.map((d) => `${d.pair}:${d.at === null ? "none" : d.at.toFixed(1) + "s " + d.winner}`)));
const both = runs.filter((r) => new Set(r.events.filter((x) => x.kind === "hit" || x.kind === "dodge" || x.kind === "whiff").map((x) => x.from)).size === 2).length;
check("5. Both sides act: in most fights each strikes at the other", both >= runs.length - 2, `${both} of ${runs.length}`);
check("6. Heavy is slow: a mammoth winds up longer and turns slower than a spider", windUpOf(massOf(3)) > windUpOf(massOf(0.5)) * 2 && turnRateOf(massOf(3)) < turnRateOf(massOf(0.5)) / 1.8);

const near = shakeAt(27, 3, 2, "hit"), mid = shakeAt(27, 3, 15, "hit"), far = shakeAt(27, 3, 60, "hit");
check("7. Camera shake falls with distance (and is nothing when off)", near > mid && mid > far && far >= 0 && shakeAt(27, 3, 2, "hit", "off") === 0 && shakeAt(27, 3, 2, "hit", "low") < near, `${near.toFixed(3)} > ${mid.toFixed(3)} > ${far.toFixed(3)}`);
check("8. A heavier, faster mover shakes more", shakeAt(27, 3, 10, "step") > shakeAt(0.2, 3, 10, "step") && shakeAt(27, 4, 10, "step") > shakeAt(27, 0.5, 10, "step"));
const rs = ringsOf(0.5, 1), rm = ringsOf(3, 1), rmRun = ringsOf(3, 4);
check("9. Rings from mass: sees, hears, can be heard, shake wave all grow with size; heard grows with speed", rm.sees > rs.sees && rm.hears > rs.hears && rm.heard > rs.heard && rm.wave > rs.wave && rmRun.heard > rm.heard, JSON.stringify({ spider: rs, mammoth: rm }));

/* Wiring in the sandbox (source). */
const guest = src("src/features/creatures/guest.ts"), viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), fm = withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx"), pane = src("src/features/creatures/FightPane.tsx");
check("10. Guests fight with the engine (stepFight / takeHit) and their strikes no longer reach 0.8 blocks", /stepFight\(/.test(guest) && /takeHit\(/.test(guest) && !/foe\.radius\(\) \+ 0\.8/.test(guest));
check("11. The viewer shakes the camera, draws rings and waves, matches fights, brawls, slow motion and replay", ["setShake", "setRings", "matchup", "brawl", "setSlow", "replayLastHit"].every((k) => new RegExp(`\\b${k}\\(`).test(viewer)) && /shakeAt\(/.test(viewer) && /ringsOf\(/.test(viewer));
check("12. The pane has the Fight picker, Brawl, Camera shake (off/low/full), rings, slow motion and replay", /data-fight-pick/.test(pane) && /data-brawl/.test(pane) && /data-shake/.test(pane) && /data-rings/.test(pane) && /data-slowmo/.test(pane) && /data-replay/.test(pane));
check("13. The test hook reaches fights (tests/fights-live)", /matchup:/.test(fm) && /brawl:/.test(fm) && /fightState:/.test(fm));
done();
