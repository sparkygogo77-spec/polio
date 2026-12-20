#!/usr/bin/env node
/**
 * 🌋 DOOM_MOUNTAIN_SIM: the Doom Mountain Lift engine on a blocky test mountain, headless:
 *   - strength scales the gripped cap (radius 4 → 22, blocks, raw iron / dirt underbelly);
 *   - right-click #1 grips (green shell), right-click #2 implodes (hundreds of flying blocks, the mobs on it die);
 *   - hold left rips it up (bared dirt + raw iron below and under it), carries it, let go places it;
 *   - right-click while carrying throws it: it lands, craters the ground, blocks fly, mobs under it are crushed;
 *   - the pixel textures are DataTextures (NearestFilter) and the view builds with no DOM.
 *   node --import ./tests/lib/ts-resolve.mjs tests/doom-mountain-lift.mjs
 */
import * as THREE from "three";
import {
  MountainLift, MountainLiftView, VoxelMountain, blockTexture, radiusFor, maxMassFor, KINDS, GRIP_GREEN, LIFT_DEFAULTS, LIFT_RANGES, clampSetting,
} from "../src/features/play/mountainLift.ts";

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
globalThis.performance ??= { now: () => Date.now() };

/** A fresh mountain, mobs on top and round it, an engine aimed down at the peak from above. */
function rig(strength = 5, extra = {}) {
  const m = new VoxelMountain(128, 56, 8);
  const peak = [64, m.heightAt(64, 64), 64];
  m.mobs.push({ id: "top", pos: [64.5, peak[1] + 0.1, 64.5], alive: true });
  m.mobs.push({ id: "slope", pos: [66.5, m.heightAt(66, 64) + 0.1, 64.5], alive: true });
  m.mobs.push({ id: "far", pos: [10.5, m.heightAt(10, 10) + 0.1, 10.5], alive: true });
  const e = new MountainLift(m, m, () => m.mobs, { ...LIFT_DEFAULTS, strength, ...extra });
  e.aim = { eye: [64.5, 120, 60.5], dir: [0, -1, 0.06] };
  return { m, e, peak };
}
const run = (e, s, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) e.step(dt); };
const kinds = (list) => list.reduce((a, c) => ((a[c.kind] = (a[c.kind] ?? 0) + 1), a), {});

/* — settings — */
ok(radiusFor(1) === 4 && radiusFor(10) === 22, "strength 1 grips radius 4, strength 10 radius 22", `${radiusFor(1)} ${radiusFor(10)}`);
ok(Object.keys(LIFT_RANGES).length === 14 && LIFT_DEFAULTS.strength === 5, "fourteen dials, strength defaults to 5");
ok(clampSetting("strength", 14) === 10 && clampSetting("strength", -3) === 1, "strength clamps to 1..10");
{ const { e } = rig(5); e.scroll(1); ok(e.settings.strength === 6, "the wheel steps strength up"); e.scroll(-1); e.scroll(-1); ok(e.settings.strength === 4, "and down"); }

/* — strength scales the cap — */
const sizes = [1, 5, 10].map((s) => { const { e } = rig(s); e.rightDown(); return { s, n: e.chunk.length, r: e.tel.radius, iron: e.tel.ironInChunk, dirt: e.tel.dirtInChunk, mass: maxMassFor(s) }; });
ok(sizes[0].n < sizes[1].n && sizes[1].n < sizes[2].n, "a stronger grip holds more blocks", JSON.stringify(sizes));
ok(sizes[0].r === 4 && sizes[2].r === 22, "the telemetry radius follows strength");
ok(sizes.every((z) => z.n <= z.mass), "never more than strength can hold", JSON.stringify(sizes));
ok(sizes[0].iron < sizes[2].iron && sizes[0].dirt < sizes[2].dirt, "more raw iron and dirt in a bigger cap", JSON.stringify(sizes));
console.log("   caps:", sizes.map((z) => `S${z.s}: ${z.n} blocks, r${z.r}, iron ${z.iron}, dirt ${z.dirt}`).join(" · "));

/* — right-click #1: grip, green — */
{
  const { e, peak } = rig(5);
  ok(e.state === "idle", "starts idle");
  ok(e.rightDown() && e.state === "gripped", "right-click grips the mountain top");
  ok(e.peak[0] === peak[0] && e.peak[2] === peak[2], "it finds the peak under the crosshair", JSON.stringify([e.peak, peak]));
  ok(e.chunk.every((c) => c.o[1] < e.peak[1]) && e.chunk.some((c) => c.surface), "the cap is the top of the mountain, with a shell");
  const view = new MountainLiftView();
  run(e, 0.2); view.update(e, 0.2);
  const vs = view.stats();
  ok(view.shell.visible && vs.shell === e.tel.surface && vs.shell > 50, "the grip shell wraps the cap's surface", JSON.stringify(vs));
  ok(view.shellMat.color.getHex() === GRIP_GREEN && view.shellMat.blending === THREE.AdditiveBlending, "the shell glows emerald green");
  ok(view.veins.visible && vs.veins > 10, "green veins crackle over it", JSON.stringify(vs));
  ok(e.particles.some((p) => p.kind === "energy"), "green sparks rise off it");
  ok(view.light.intensity > 0 && view.light.color.getHex() === GRIP_GREEN, "a green light at the core");
  /* scroll while gripped: the same peak, gripped bigger */
  const n0 = e.chunk.length; e.scroll(2);
  ok(e.state === "gripped" && e.chunk.length > n0, "scrolling while gripped grows the grip", `${n0} → ${e.chunk.length}`);
  view.dispose();
}

/* — right-click #2: the internal implosion — */
{
  const { m, e } = rig(6);
  e.rightDown();
  const cap = e.chunk.map((c) => c.o), n = cap.length;
  ok(e.rightDown() && e.state === "imploding", "right-click again starts the implosion");
  const view = new MountainLiftView();
  run(e, 0.1); view.update(e, 0.1);
  ok(e.state === "imploding" && e.particles.some((p) => p.kind === "energy" && p.v[0] !== 0), "a short inward green pull first");
  run(e, 0.25);
  ok(e.state === "impacted", "then it bursts", e.state);
  ok(cap.every(([x, y, z]) => !m.solid(x, y, z)), `every block of the cap is gone (${n})`);
  const rocks = e.particles.filter((p) => p.kind !== "energy");
  ok(rocks.length >= 150, `hundreds of blocks fly (${rocks.length})`);
  const core = [64.5, e.pivot[1], 64.5];
  const outward = rocks.filter((p) => (p.p[0] - core[0]) * p.v[0] + (p.p[2] - core[2]) * p.v[2] > 0).length;
  ok(outward / rocks.length > 0.8, `they fly outward from within (${Math.round((outward / rocks.length) * 100)}%)`);
  const k = kinds(rocks);
  ok(k.stone > 0 && k.dirt > 0 && (k.raw_iron ?? 0) + (k.iron_ore ?? 0) > 0 && (k.grass_block ?? 0) + (k.snow ?? 0) > 0, "stone, dirt, raw iron and grass all fly", JSON.stringify(k));
  ok(rocks.some((p) => p.v[1] > 5) && rocks.some((p) => Math.hypot(p.spin[0], p.spin[1], p.spin[2]) > 1), "in arcs, tumbling");
  ok(e.waves.length === 1 && e.particles.filter((p) => p.kind === "energy").length > 200, "an emerald shockwave and a burst of green energy");
  const top = m.mobs.find((q) => q.id === "top"), slope = m.mobs.find((q) => q.id === "slope"), far = m.mobs.find((q) => q.id === "far");
  ok(!top.alive && !slope.alive && far.alive, "the mobs on the mountain die, the far one lives", JSON.stringify(m.mobs));
  ok(e.tel.killed === 2 && e.tel.launched >= 2 && m.hurts.every((h) => Math.hypot(...h.dir) > 0.99), "kill and launch telemetry", JSON.stringify(e.tel));
  ok(e.tel.ironExposed > 0, `the crater below shows raw iron (${e.tel.ironExposed})`);
  view.update(e, 0.016);
  ok(view.stats().debris > 150 && view.stats().ring > 20, "the view draws the flying blocks and the ring", JSON.stringify(view.stats()));
  /* they land and settle on the ground */
  run(e, 2.5);
  const left = e.particles.filter((p) => p.kind !== "energy");
  ok(left.some((p) => p.settled) && left.every((p) => p.p[1] >= e.groundAt(p.p[0], p.p[2]) - 0.01), "the blocks bounce and settle on the ground, never under it");
  view.dispose();
}

/* — hold left: rip up, carry; let go: place — */
{
  const { m, e } = rig(5);
  e.rightDown();
  const cap = e.chunk.map((c) => ({ ...c })), n = cap.length;
  const under = cap.filter((c) => c.bottom);
  const uk = kinds(under);
  ok(e.leftDown() && e.state === "lifting", "hold left rips the cap out");
  ok(cap.every((c) => !m.solid(...c.o)), "the mountain loses the cap");
  ok((uk.raw_iron ?? 0) > under.length * 0.2 && ((uk.dirt ?? 0) + (uk.stone ?? 0) + (uk.iron_ore ?? 0)) > 0, "its underside is raw iron, dirt and stone", JSON.stringify(uk));
  const bared = kinds(e.cavity);
  ok(e.cavity.length > 20 && (bared.raw_iron ?? 0) + (bared.iron_ore ?? 0) > 5 && (bared.dirt ?? 0) + (bared.stone ?? 0) > 0, "the crater below shows dirt, stone and raw iron", JSON.stringify(bared));
  ok(e.cavity.every((b) => m.skins.get(b.at.join(",")) === b.kind), "and the terrain is reskinned to match");
  ok(e.particles.filter((p) => p.kind !== "energy" && p.v[1] > 0).length > 50, "dirt and iron chunks burst up off the seam");
  const view = new MountainLiftView();
  view.update(e, 0.016);
  ok(view.stats().cap === n && view.stats().kinds.includes("raw_iron") && view.stats().kinds.includes("dirt"), "the lifted cap is drawn block by block", JSON.stringify(view.stats()));
  run(e, 3);
  ok(e.state === "carrying" && e.off[1] >= e.settings.hoverHeight - 1, "it rises, then is carried", `${e.state} ${e.off}`);
  /* swing the aim: it follows with weight */
  e.aim = { eye: [64.5, 80, 30.5], dir: [0.6, -0.2, 0.77] };
  e.step(1 / 60);
  const lag = Math.abs(e.off[0]);
  run(e, 3);
  ok(lag < 2 && Math.abs(e.off[0]) > 5, "it follows the aim with inertia", `${lag} → ${e.off[0]}`);
  const at = [...e.off];
  ok(e.leftUp() && e.state === "placed", "letting go places it");
  ok(e.off.every((v) => Number.isInteger(v)) && Math.abs(e.off[0] - at[0]) < 1 && Math.abs(e.off[2] - at[2]) < 1, "on the block grid where it was aimed", JSON.stringify([at, e.off]));
  ok(m.placed.size === n && e.tel.placed === n, `every block is set down (${m.placed.size}/${n})`);
  let floating = 0;
  for (const c of cap.filter((c) => c.bottom)) { const x = c.o[0] + e.off[0], y = c.o[1] + e.off[1], z = c.o[2] + e.off[2]; if (!m.solid(x, y - 1, z) && !m.placed.has(`${x},${y - 1},${z}`)) floating++; }
  ok(floating < cap.filter((c) => c.bottom).length, "it sits on the ground (snapped, not floating)", `${floating}`);
  ok(e.particles.some((p) => p.kind === "dirt" || p.kind === "gravel"), "a dust puff where it settles");
  /* it can be gripped again */
  e.aim = { eye: [64.5 + e.off[0], 140, 60.5 + e.off[2]], dir: [0, -1, 0.06] };
  ok(e.rightDown() && e.state === "gripped", "the placed mountain top can be gripped again");
  view.dispose();
}

/* — right-click while carrying: throw, land, crater — */
{
  /* the engine is deterministic: a dry run finds where it lands, then a mob stands there */
  const dry = rig(5);
  dry.e.rightDown(); dry.e.leftDown(); run(dry.e, 2);
  dry.e.aim = { eye: [64.5, dry.e.pivot[1] + dry.e.off[1] + 4, 64.5], dir: [0, -0.15, -1] }; dry.e.rightDown();
  for (let t = 0; dry.e.state === "thrown" && t < 15; t += 1 / 60) dry.e.step(1 / 60);
  const spot = dry.e.tel.lastImpact.at;
  const { m, e } = rig(5);
  const victim = { id: "victim", pos: [spot[0] + 1.5, m.heightAt(spot[0] + 1, spot[2]) + 0.1, spot[2] + 0.5], alive: true };
  m.mobs.push(victim);
  e.rightDown(); e.leftDown();
  run(e, 2);
  ok(e.state === "carrying", "carrying before the throw", e.state);
  e.aim = { eye: [64.5, e.pivot[1] + e.off[1] + 4, 64.5], dir: [0, -0.15, -1] };
  ok(e.rightDown() && e.state === "thrown", "right-click while carrying throws it");
  ok(Math.hypot(...e.vel) > 15 && e.vel[2] < 0, "forward at throw velocity", JSON.stringify(e.vel));
  const before = m.broken.size;
  let t = 0;
  while (e.state === "thrown" && t < 15) { e.step(1 / 60); t += 1 / 60; }
  ok(e.state === "impacted" && e.tel.impacts === 1, `it lands (${t.toFixed(2)} s)`, e.state);
  const imp = e.tel.lastImpact;
  ok(imp && imp.at[2] < 50, "down range, away from the mountain", JSON.stringify(imp));
  ok(imp.crater > 10 && m.broken.size > before, `the landing craters the ground (${imp.crater} blocks)`);
  ok(e.particles.filter((p) => p.kind !== "energy").length > 60, "blocks, dirt and iron fly from the landing");
  ok(e.waves.length === 1, "a landing shockwave");
  ok(!victim.alive && imp.crushed >= 1, "the mob it lands on is crushed", JSON.stringify(imp));
  ok(m.placed.size > 0, "what did not shatter settles as rubble");
}

/* — throwing harder digs deeper — */
{
  const crater = (speed) => { const { e } = rig(5, { throwSpeed: speed }); e.rightDown(); e.leftDown(); run(e, 2); e.aim = { eye: [64.5, e.pivot[1] + e.off[1] + 4, 64.5], dir: [0, -0.2, -1] }; e.rightDown(); let t = 0; while (e.state === "thrown" && t < 15) { e.step(1 / 60); t += 1 / 60; } return e.tel.lastImpact?.crater ?? 0; };
  const soft = crater(10), hard = crater(70);
  ok(hard > soft, `a harder throw makes a bigger crater (${soft} → ${hard})`);
}

/* — textures: DataTextures, square pixels, no DOM — */
ok(typeof document === "undefined", "no DOM in this run");
for (const k of KINDS) {
  const t = blockTexture(k);
  if (!(t instanceof THREE.DataTexture) || t.magFilter !== THREE.NearestFilter || t.minFilter !== THREE.NearestFilter || t.image.width !== 16) { ok(false, `texture ${k}`); }
}
ok(true, `${KINDS.length} pixel textures are 16×16 NearestFilter DataTextures`);
{
  const px = (k) => { const d = blockTexture(k).image.data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; };
  const iron = px("raw_iron"), avg = iron.reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]).map((v) => v / iron.length);
  ok(avg[0] > avg[2] + 30 && avg[0] > 150, "raw iron is tan / peach", JSON.stringify(avg.map(Math.round)));
  ok(new Set(iron.map((c) => c.join())).size > 6, "with blotches, not flat");
  const dirt = px("dirt"), d = dirt.reduce((a, c) => a + c[0] - c[2], 0) / dirt.length;
  ok(d > 40, "dirt is brown");
}

/* — reset — */
{ const { e } = rig(5); e.rightDown(); e.reset(); ok(e.state === "idle" && !e.chunk.length && !e.particles.length, "reset lets go of everything"); }

console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);
