#!/usr/bin/env node
/**
 * ⚡ SPECIAL_WEAPONS_FX: the ray gun's plasma rings and splash and the Wunderwaffe's chain lightning, headless:
 *   - the right effect is picked from the model's id / name / file (J's neon_gun_raygun_pap_v1 and neon_gun_wunderwaffe_v1);
 *   - the plasma rings grow as they fly and the splash hurts only mobs inside its radius, less at the edge;
 *   - the chain jumps to at most 5 more mobs within 6.5 blocks, never the same one twice, weaker each hop;
 *   - the sounds are built as descriptors in Node (no sound engine) and playing one there quietly does nothing;
 *   - the sandbox driver sees the gun's shot count rise and fires: bolt → impact → splash hurts, arc → chain hurts.
 *   node tests/special-weapons-fx.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);
globalThis.performance ??= { now: () => Date.now() };

const THREE = await import("three");
const { detectSpecialWeapon, ringsAt, splashRingAt, splashHits, chainLightning, boltPath, RAYGUN, WUNDER, SpecialWeaponsFx } = await import("../src/features/play/specialWeaponsFx.ts");
const { raygunPew, plasmaSplash, wunderCrack, chainBuzz, playSound } = await import("../src/features/play/specialWeaponsAudio.ts");

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };

/* ───────── which weapon ───────── */
{
  const r = detectSpecialWeapon("neon_gun_raygun_pap_v1"), w = detectSpecialWeapon("neon_gun_wunderwaffe_v1");
  ok(r?.kind === "raygun" && r.upgraded, "neon_gun_raygun_pap_v1 → Porter's X2 (upgraded ray gun)", JSON.stringify(r));
  ok(w?.kind === "wunderwaffe", "neon_gun_wunderwaffe_v1 → Wunderwaffe DG-2", JSON.stringify(w));
  ok(detectSpecialWeapon("Porter's X2 Ray Gun")?.upgraded === true, "\"Porter's X2\" by name is the upgraded ray gun");
  ok(detectSpecialWeapon("/models/neon_gun_raygun_v1.glb")?.upgraded === false, "a plain ray gun file is the plain ray gun");
  ok(detectSpecialWeapon("Wunderwaffe DG-2")?.kind === "wunderwaffe", "\"Wunderwaffe DG-2\" by name");
  ok(["gun1911b_D 1911 · D", "neon_gun_m16a2_v2", "", null].every((s) => detectSpecialWeapon(s) === null), "ordinary guns get no special effect");
}

/* ───────── ray gun: rings and splash ───────── */
{
  const from = [0, 1.5, 0], dir = [0, 0, -1], dist = 20;
  const early = ringsAt(from, dir, dist, 0.05), late = ringsAt(from, dir, dist, 0.25);
  ok(early.rings.length === RAYGUN.ringCount && !early.arrived, `${RAYGUN.ringCount} rings in flight, not there yet`, JSON.stringify(early.rings.length));
  ok(late.rings[0].radius > early.rings[0].radius, `the rings grow as they fly (${early.rings[0].radius.toFixed(2)} → ${late.rings[0].radius.toFixed(2)})`);
  ok(early.rings.every((r, i) => i === 0 || r.at[2] > early.rings[i - 1].at[2]), "each ring trails the one before it");
  ok(Math.abs(early.head[2] + RAYGUN.speed * 0.05) < 1e-6, `the head travels ${RAYGUN.speed} blocks a second`);
  const there = ringsAt(from, dir, dist, dist / RAYGUN.speed + 0.001);
  ok(there.arrived && Math.abs(there.head[2] + dist) < 1e-6, "it arrives at the impact and stops there");
  ok(splashRingAt(0).radius === 0 && Math.abs(splashRingAt(0.28).radius - RAYGUN.splashRadius) < 1e-9 && splashRingAt(0.14).radius > splashRingAt(0.05).radius, "the splash ring grows out to the splash radius");
  const c = [0, 0, -20];
  const mobs = [
    { id: "hit", at: [0, 0, -20] }, { id: "near", at: [1, 0, -20] }, { id: "edge", at: [0, 0, -17.1] },
    { id: "out", at: [0, 0, -16.5] }, { id: "far", at: [10, 0, -20] }, { id: "dead", at: [0.5, 0, -20], alive: false },
  ];
  const hits = splashHits(c, mobs, RAYGUN, "hit"), ids = hits.map((h) => h.id);
  ok(ids.join(",") === "near,edge", `the splash hurts mobs inside ${RAYGUN.splashRadius} blocks only, nearest first (${ids.join(", ")})`);
  ok(hits[0].damage > hits[1].damage && hits[1].damage >= Math.round(RAYGUN.splashDamage * RAYGUN.edgeShare), `less at the edge (${hits.map((h) => h.damage).join(" > ")})`);
  ok(!ids.includes("hit") && !ids.includes("dead"), "not the mob the round already hit, not the dead");
  ok(splashHits(c, [{ id: "big", at: [0, 0, -23.5], size: 0.6 }])[0]?.id === "big", "a big mob's skin inside the radius counts");
}

/* ───────── wunderwaffe: the chain ───────── */
{
  const line = Array.from({ length: 9 }, (_, i) => ({ id: `z${i}`, at: [i * 4, 0, 0] }));
  const hops = chainLightning([0, 1.5, 6], "z0", line);
  ok(hops.length === 1 + WUNDER.maxChain, `it strikes the first mob and chains to ${WUNDER.maxChain} more (no more)`, `${hops.length}`);
  ok(new Set(hops.map((h) => h.id)).size === hops.length, "never the same mob twice");
  ok(hops.every((h, i) => i === 0 || Math.hypot(h.to[0] - h.from[0], h.to[1] - h.from[1], h.to[2] - h.from[2]) <= WUNDER.range), `every jump is within ${WUNDER.range} blocks`);
  ok(hops.every((h, i) => i === 0 || (h.intensity < hops[i - 1].intensity && h.damage <= hops[i - 1].damage && h.stun < hops[i - 1].stun)), `each arc is weaker (${hops.map((h) => h.damage).join(" → ")})`);
  ok(hops.every((h) => h.stun > 0), "every struck mob is stunned");
  const gap = chainLightning([0, 0, 0], "a", [{ id: "a", at: [0, 0, 0] }, { id: "b", at: [5, 0, 0] }, { id: "far", at: [12, 0, 0] }, { id: "dead", at: [2, 0, 0], alive: false }]);
  ok(gap.map((h) => h.id).join(",") === "a,b", `out of range and dead mobs are skipped (${gap.map((h) => h.id).join(", ")})`);
  const back = chainLightning([0, 0, 0], "a", [{ id: "a", at: [0, 0, 0] }, { id: "b", at: [3, 0, 0] }]);
  ok(back.length === 2, "two mobs side by side: it does not bounce back to the first");
  ok(chainLightning([0, 0, 0], null, line).length === 0 && chainLightning([0, 0, 0], "nobody", line).length === 0, "a miss chains to nobody");
  const near = chainLightning([0, 0, 0], "a", [{ id: "a", at: [0, 0, 0] }, { id: "far", at: [6, 0, 0] }, { id: "close", at: [2, 0, 0] }]);
  ok(near[1]?.id === "close" && near[2]?.id === "far", "it jumps to the nearest first");
  const p1 = boltPath([0, 0, 0], [10, 0, 0], 7), p2 = boltPath([0, 0, 0], [10, 0, 0], 7), p3 = boltPath([0, 0, 0], [10, 0, 0], 8);
  ok(JSON.stringify(p1) === JSON.stringify(p2) && JSON.stringify(p1) !== JSON.stringify(p3), "the zigzag is the same for a seed, different for another");
  ok(p1[0].join() === "0,0,0" && p1[p1.length - 1].join() === "10,0,0" && p1.slice(1, -1).some((p) => Math.hypot(p[1], p[2]) > 0.2), "it starts and ends exactly, jagged between");
}

/* ───────── sounds, in Node ───────── */
{
  const all = [raygunPew(true), raygunPew(false), plasmaSplash(1), wunderCrack(), chainBuzz([{ hop: 1, intensity: 0.8 }, { hop: 2, intensity: 0.6 }])];
  ok(all.every((d) => d.voices.length > 0 && d.dur > 0 && d.voices.every((v) => v.gain > 0 && v.dur > 0 && Number.isFinite(v.from))), `five sounds described (${all.map((d) => `${d.name} ${d.dur}s`).join(", ")})`);
  const pew = raygunPew(true);
  ok(pew.voices[0].from > pew.voices[0].to * 4, "the pew sweeps down fast");
  ok(plasmaSplash().voices.some((v) => v.wave === "sine" && v.to < 60), "the splash has a deep thump");
  ok(wunderCrack().voices[0].wave === "noise" && wunderCrack().voices[0].dur < 0.1, "the wunderwaffe opens with a sharp crack");
  const buzz = chainBuzz([{ hop: 1, intensity: 0.8 }, { hop: 3, intensity: 0.4 }]);
  ok(buzz.voices[2].at > buzz.voices[0].at && buzz.voices[2].gain < buzz.voices[0].gain, "later arcs sizzle later and quieter");
  let threw = false, played; try { played = playSound(pew); } catch { threw = true; }
  ok(!threw && played === false && typeof AudioContext === "undefined", "with no sound engine (Node) playing is a quiet no-op");
}

/* ───────── the sandbox driver ───────── */
{
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.05, 500);
  camera.position.set(0, 1.6, 0); camera.lookAt(0, 1.6, -10); camera.updateMatrixWorld();
  const hurt = [];
  const mob = (id, x, z) => { const root = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 0.8)); root.position.set(x, 0.9, z); scene.add(root); return { id, root, alive: () => true, hurt: (dir, by, hit) => hurt.push({ id, damage: hit?.damage }) }; };
  const ray = [mob("front", 0, -10), mob("beside", 1.5, -10), mob("away", 8, -10)];
  const fx = new SpecialWeaponsFx();
  fx.arm("neon_gun_raygun_pap_v1 Porter's X2 /models/neon_gun_raygun_pap_v1.glb");
  const run = (n, shots, creatures) => { let busy = false; for (let i = 0; i < n; i++) busy = fx.frame({ dt: 1 / 60, camera, scene, roots: [], creatures: () => creatures, shots, firstPerson: true }); return busy; };
  run(2, 4, ray);
  ok(fx.info().shots === 0, "arming syncs to the gun's shot count (no shot on equip)");
  run(1, 5, ray);
  ok(fx.info().bolts === 1, "a shot of the ray gun launches a plasma bolt");
  run(30, 5, ray);
  const ids = hurt.map((h) => h.id);
  ok(ids.includes("beside") && !ids.includes("front") && !ids.includes("away"), `on impact the splash hurts the mob beside, not the one hit (the gun hurt it) nor the far one (${ids.join(", ")})`);
  ok(fx.info().scorches === 1 && fx.info().bolts === 0, "and leaves a scorch mark");
  ok(fx.group.parent === scene, "its effects are drawn in the sandbox's own scene");

  hurt.length = 0;
  const pack = [mob("w0", 0, -12), mob("w1", 3, -12), mob("w2", 6, -12), mob("w3", 9, -12), mob("w4", 12, -12), mob("w5", 15, -12), mob("w6", 18, -12), mob("lone", -30, -12)];
  fx.arm("neon_gun_wunderwaffe_v1");
  run(1, 9, pack); run(1, 10, pack);
  const chain = fx.info().lastChain ?? [];
  ok(chain.length === 6 && chain[0].id === "w0", `one Wunderwaffe shot chains through ${chain.length} mobs (${chain.map((h) => h.id).join(" → ")})`);
  ok(new Set(hurt.map((h) => h.id)).size === hurt.length && !hurt.some((h) => h.id === "lone" || h.id === "w6"), "each hurt once; the lone mob and the 7th are spared");
  ok(fx.info().stunned.length === 6, "every struck mob is stunned (crackles)");
  fx.arm("gun1911b_D 1911");
  ok(fx.info().special === null, "an ordinary gun switches the effects off");
  fx.dispose();
}

console.log(bad ? `\n${bad} FAILED` : "\nall ok");
process.exit(bad ? 1 : 0);
