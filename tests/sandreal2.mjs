#!/usr/bin/env node
/**
 * 🌫 SANDREAL2 (coordinator 82, 10 Dec 2026; J on croc_r3_t1 in the sandbox: "the duckbill is way too big have it hunt
 * actual chicken or cow mobs that exist"; "i expect real mob spawns and EVERYTHING"). No page: the sandbox's own prey
 * code in Node, 30 frames a second.
 *
 *   node tests/sandreal2.mjs
 *
 * A. No duckbill or made-up fish: the croc's and the T-rex's food are the game's mobs, and only those are set out.
 * B. The mobs are the game's size (cow 1.4 blocks tall, sheep 1.3, pig 0.9, chicken 0.7; horns and a chicken's head over
 *    the hitbox as in the game), not scaled to the hunter
 *    (base: a duckbill 0.75 of the hunter's radius, "way too big" next to the croc).
 * C. They come the game's way: packs of four in about one chunk in ten round a creature, the same chunk the same each
 *    time, never in water.
 * D. They act like the game's: a cow stands by a hunter without running; hit, it panics for 5 s at 2 blocks a second.
 * E. Killed off, more come back after 20 s, 24 to 64 blocks from a creature (the game's natural spawns).
 *
 * Covers: src/features/creatures/prey.ts, src/features/creatures/behave.ts, src/features/creatures/standins.ts
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
const P = await import("../src/features/creatures/prey.ts");
const B = await import("../src/features/creatures/behave.ts");

/* A land with a lake: ground 0, water 3 deep for x < -40. */
const world = { ground: () => 0, water: (x) => (x < -40 ? 3 : null), onMap: () => true };
const croc = { id: "c", name: "croc_r3_t1 croc_r3_t1.glb", at: new THREE.Vector3(0, 0, 0), radius: 6, dead: false };
const trex = { id: "t", name: "trex_r1_t1", at: new THREE.Vector3(300, 0, 0), radius: 3, dead: false };

/* A */
{
  const f = new P.PreyField();
  f.sync([croc, trex], world);
  const c = f.census(), kinds = Object.keys(c), foods = [...B.sheetOf(croc.name).food, ...B.sheetOf(trex.name).food];
  check("A. no duckbill or made-up fish; the croc and T-rex eat the game's mobs, and only those are set out",
    !kinds.includes("duckbill") && !kinds.includes("fish") && foods.every((k) => P.MOBS[k]) && kinds.every((k) => P.MOBS[k]) && foods.includes("cow") && foods.includes("chicken"),
    `croc+trex eat ${[...new Set(foods)].join(", ")} · out: ${JSON.stringify(c)}`);
}

/* B */
{
  const size = (k) => { const p = new P.PreyAnimal("x", k, null, 0.5, "w", 0, 0, 0); p.mesh.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p.mesh); return { h: b.max.y - b.min.y, w: b.max.x - b.min.x }; };
  const want = { cow: 1.4, sheep: 1.3, pig: 0.9, chicken: 0.7 }, got = Object.fromEntries(Object.keys(want).map((k) => [k, size(k)]));
  const f = new P.PreyField(); f.sync([croc], world);
  const radii = [...new Set(f.list.map((p) => `${p.kind} ${p.radius.toFixed(2)}`))];
  check("B. the mobs are the game's size, not scaled to the hunter",
    Object.entries(want).every(([k, h]) => got[k].h > h - 0.1 && got[k].h < h + 0.26) && f.list.every((p) => p.radius < 0.7),
    Object.entries(got).map(([k, v]) => `${k} ${v.h.toFixed(2)} tall ${v.w.toFixed(2)} wide`).join(" · ") + ` · radii ${radii.join(", ")} (croc radius ${croc.radius})`);
}

/* C */
{
  const run = () => { const f = new P.PreyField(); f.sync([croc], world); return f; };
  const a = run(), b = run();
  const land = a.list.filter((p) => p.mob?.habitat === "land"), wet = land.filter((p) => world.water(p.at.x, p.at.z) !== null);
  const byKind = {}; for (const p of land) byKind[p.kind] = (byKind[p.kind] ?? 0) + 1;
  const packs = Object.values(byKind).every((n) => n % 4 === 0);
  const same = JSON.stringify(a.list.map((p) => [p.kind, p.at.x.toFixed(1)])) === JSON.stringify(b.list.map((p) => [p.kind, p.at.x.toFixed(1)]));
  const fish = a.list.filter((p) => p.mob?.habitat === "water");
  check("C. packs of four in about one chunk in ten, the same each time, land mobs never in water, fish only in it",
    land.length >= 8 && land.length <= 48 && packs && same && wet.length === 0 && fish.every((p) => world.water(p.at.x, p.at.z) !== null),
    `${land.length} land (${JSON.stringify(byKind)}) over 81 chunks · ${fish.length} in the water · ${wet.length} land ones in water · same twice ${same}`);
}

/* D */
{
  const f = new P.PreyField();
  const cow = new P.PreyAnimal("prey:cow:1", "cow", null, 0.56, "world", 3, 0, 0);
  f.list.push(cow);
  const near = { ...croc, at: new THREE.Vector3(0, 0, 0) };
  let ranBefore = false;
  for (let i = 0; i < 90; i++) { f.step(1 / 30, world, [near]); ranBefore ||= cow.fleeing; }
  cow.hurt(2);
  const from = cow.at.clone(); let t = 0, path = 0, last = cow.at.clone();
  while (cow.fleeing && t < 8) { f.step(1 / 30, world, [near]); t += 1 / 30; path += cow.at.distanceTo(last); last.copy(cow.at); }
  const speed = path / Math.max(0.1, t);
  check("D. a cow by a hunter does not run until hit; hit, it panics 5 s at the game's 2 blocks a second",
    !ranBefore && Math.abs(t - 5) < 0.2 && speed > 1.5 && speed <= 2.05 && cow.hp === 8,
    `ran before the hit ${ranBefore} · panicked ${t.toFixed(2)} s at ${speed.toFixed(2)} b/s, ${from.distanceTo(cow.at).toFixed(1)} blocks off · hp ${cow.hp}/10`);
}

/* E */
{
  const f = new P.PreyField(); f.sync([trex], world);
  for (const p of f.list) { while (!p.dead) p.hurt(5); p.deadFor = 61; }
  f.sync([trex], world);
  const empty = f.list.length;
  for (let i = 0; i < 21 * 30; i++) f.step(1 / 30, world, [trex]);
  f.sync([trex], world);
  const back = f.list.filter((p) => !p.dead && p.mob?.habitat === "land"), d = back.map((p) => Math.hypot(p.at.x - trex.at.x, p.at.z - trex.at.z));
  check("E. killed off, a pack comes back after 20 s, 24 to 64 blocks off (the game's natural spawns)",
    empty === 0 && back.length >= 4 && d.every((x) => x > 18 && x < 72),
    `after the kill ${empty} · after 21 s ${back.length} back (${[...new Set(back.map((p) => p.kind))].join(", ")}) at ${d.map((x) => x.toFixed(0)).join(", ")} blocks`);
}

/* F, G: terrain 1 to 1 (J on nightbat_r2_tB: "this geography doesnt feel accurately generated enough … make it 1 to 1") */
{
  const T = await import("../src/features/creatures/terrain.ts");
  let at0 = 0, n = 0, shore = 0, shoreHigh = 0;
  for (let x = -200; x < 200; x += 1) for (let z = -200; z < 200; z += 1) {
    const h = T.heightAt("land", x, z); n++; if (h === 0) at0++;
    if (T.waterAt("land", x, z) === null && [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => T.waterAt("land", x + a, z + b) !== null)) { shore++; if (h > 1) shoreHigh++; }
  }
  check("F. the land rolls like the game's plains (base: 46 % of it dead flat at 0) and slopes down to its lakes (base: a sheer step up to 5)",
    at0 / n < 0.2 && shoreHigh / shore < 0.15,
    `${((at0 / n) * 100).toFixed(0)} % at height 0 · of ${shore} shore columns ${shoreHigh} stand over 1 block above the water`);
  const all = [];
  for (let cx = -8; cx < 8; cx++) for (let cz = -8; cz < 8; cz++) all.push(...T.treesOf("land", cx, cz));
  const lone = all.filter((t) => !all.some((o) => o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 12)).length, chunks = 16 * 16 * 4;
  check("G. lone trees as rare as the game's plains (about 0.05 a 16 x 16 chunk; base 13 times that)",
    lone > 0 && lone / chunks < 0.12, `${lone} lone trees in ${chunks} chunks of 16 x 16: ${(lone / chunks).toFixed(3)} a chunk (${all.length} trees in all, most in woods)`);
}

/* H: fog from J's shader values, measured from what the camera looks at */
{
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.performance ??= { now: () => Date.now() };
  const S = await import("../src/features/playtest/shaders.ts");
  const L = await import("../src/features/models/gameLook.ts");
  const look = new L.GameLook(new THREE.Scene());
  look.setReach(176, 0); const close = [look.haze.near, look.haze.far];
  look.setReach(176, 120); const zoomed = [look.haze.near, look.haze.far];
  S.SHADE.val.ATM_FOG_DISTANCE = 200; look.setReach(176, 0); const further = look.haze.far;
  S.SHADE.val.ATM_FOG_DISTANCE = 100;
  check("H. the haze follows J's shader fog values and starts from what the camera looks at, not the camera",
    zoomed[0] - close[0] === 120 && further > close[1] * 1.9 && close[0] > 100,
    `near/far at the creature ${close.map((v) => v.toFixed(0)).join("/")} · zoomed out 120 blocks ${zoomed.map((v) => v.toFixed(0)).join("/")} · fog distance 200 % → far ${further.toFixed(0)}`);
}

process.exit(done());
