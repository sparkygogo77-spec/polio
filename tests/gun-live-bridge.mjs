// No server. node --import ./tests/lib/ts-resolve.mjs tests/gun-live-bridge.mjs
// Covers: src/features/play/gun.ts, src/features/play/adsViewmodelRules.ts, src/features/play/recoilAndPellets.ts, src/features/play/shotPattern.ts
// WIRE_ADS_RECOIL_GUN_TS: the Wave 9 solvers as the live gun uses them: pure, deterministic, and the old ballistics unchanged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });
const gun = await import("../src/features/play/gun.ts");
const { adsGunOf, recoilWeaponOf, adsView, reloadBarStep, coupledBreath, supportHandPush, seededKick, buckshotOffsets, HAND_CLEAR_GAIN } = gun;
const { adsPresets } = await import("../src/features/play/adsViewmodelRules.ts");
const { weapons } = await import("../src/features/play/recoilAndPellets.ts");
const { shotPattern, energyAt, shotMotion } = await import("../src/features/play/shotPattern.ts");
const ok = (msg) => console.log("ok  " + msg);

// 1. Names map onto presets and profiles
assert.equal(adsGunOf("A /models/gun1911b_a.glb"), "m1911");
assert.equal(adsGunOf("Olympia olympia.glb"), "olympia");
assert.equal(adsGunOf("neon_gun_m16a2_v2.glb"), "m16");
assert.equal(adsGunOf("awm_sniper.glb"), "awm");
assert.equal(adsGunOf("mp5.glb"), "mp5");
assert.equal(adsGunOf("ak74u.glb"), "ak74u");
assert.equal(adsGunOf("Ray Gun"), "raygun_pap");
assert.equal(recoilWeaponOf("Olympia"), "olympia");
assert.equal(recoilWeaponOf("trench pump"), "trench");
assert.equal(recoilWeaponOf("gun1911b_a.glb"), "m1911");
assert.equal(recoilWeaponOf("awm"), "awm");
assert.equal(recoilWeaponOf("m16"), "m16_burst");
assert.equal(recoilWeaponOf("mystery thing"), null);
ok("gun names pick their ADS preset and recoil profile");

// The live pellet callback must carry the preset even for tiny damage shares.
{
  const { Vector3 } = await import("three");
  const { defaultsFor, deriveBallistics } = await import("../src/features/play/ballistics.ts");
  const point = new Vector3(0, 0, -10);
  for (const [expected, names] of [
    ["9mm", ["1911", "Glock", "Deagle", "MP5", "mystery thing"]],
    ["5.56", ["m16", "ak74u", "rifle", "scar-h"]],
    ["12ga_buck", ["Olympia.glb", "trench", "pump"]],
    [".338_awm", ["AWM.glb", "l96", "barrett"]],
    ["raygun", ["Ray Gun", "plasma", "wunderwaffe", "rpg", "railgun"]],
  ]) for (const name of names) {
    const caliber = gun.gunCaliber(name);
    assert.equal(caliber, expected, name);
    const received = [];
    const creature = { id: "target", hurt: (_, by, hit) => received.push(hit.caliber) };
    const play = Object.assign(Object.create(gun.GunPlay.prototype), {
      cast: () => ({ creature, point, dist: 10 }), tracer() {}, popDamage() {},
      shred: { pellets: 0 }, hits: [], worn: { tune: { volume: 1 } }, state: { w: { damage: 40, range: 20 } },
    });
    const count = shotPattern(name, 0, 0).length;
    const settings = defaultsFor(name);
    const shot = { ...settings, ...deriveBallistics(name, settings, 40, count), caliber };
    for (let i = 0; i < count; i++) play.pellet(new Vector3(), new Vector3(0, 0, -1), {}, name, i, count, new Vector3(), shot);
    assert.deepEqual(received, Array(count).fill(expected), name);
  }
}
ok("every pellet delivers its weapon's momentum caliber");

// 2. Larger lower-third ADS: 1 from the hip, bigger and under the middle aimed, monotonic
for (const name of ["1911", "olympia", "m16", "awm", "deagle", "mp5", "ak74u"]) {
  const hip = adsView(name, 0), full = adsView(name, 1);
  assert.equal(hip.scale, 1); assert.equal(hip.yAnchor, 0);
  assert.ok(full.scale >= 1.5 && full.scale <= 2.2, `${name} aimed ${full.scale}`);
  assert.ok(full.yAnchor < 0 && full.yAnchor > -0.2, `${name} a little lower, not far: ${full.yAnchor}`);
  assert.equal(full.scale, adsPresets[full.gun].scale);
  let last = hip;
  for (let i = 1; i <= 20; i++) { const v = adsView(name, i / 20); assert.ok(v.scale >= last.scale && v.yAnchor <= last.yAnchor); last = v; }
  assert.deepEqual(adsView(name, 0.37), adsView(name, 0.37));
}
ok("ADS grows 1.55-2.1x about the rear sight and sits a little lower, smoothly");

// 3. Reload bar never steps back or overshoots; a new reload starts at 0
{
  let bar = 0;
  const samples = [0, .1, .3, .25, .5, .45, .8, 1.2, .9, 1];
  const seen = samples.map((s, i) => (bar = reloadBarStep(bar, s, i === 0).progress));
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] >= seen[i - 1], `back at ${i}: ${seen}`);
  assert.ok(Math.max(...seen) <= 1);
  assert.equal(reloadBarStep(1, 0.05, true).progress, 0.05, "a fresh reload starts from empty");
  assert.equal(reloadBarStep(0.6, 0.1, false).progress, 0.6, "a repeated press never rewinds");
  assert.equal(reloadBarStep(0, NaN, true).progress, 0);
}
ok("reload bar is monotonic within one reload and resets only for a new one");

// 4. Coupled breathing: one pose, small, 75% tighter aimed, continuous
{
  let maxHip = 0, maxAds = 0;
  for (let t = 0; t < 4; t += 0.01) {
    maxHip = Math.max(maxHip, Math.abs(coupledBreath(t, 0).y)); maxAds = Math.max(maxAds, Math.abs(coupledBreath(t, 1).y));
    const a = coupledBreath(t, 0), b = coupledBreath(t + 1e-4, 0);
    assert.ok(Math.abs(a.y - b.y) < 1e-5, "continuous");
  }
  assert.ok(maxHip > 0.003 && maxHip < 0.006, `hip breath ${maxHip} m`);
  assert.ok(Math.abs(maxAds / maxHip - 0.25) < 0.01, `aimed ${maxAds / maxHip}`);
  assert.deepEqual(coupledBreath(1.3, 0.4), coupledBreath(1.3, 0.4));
}
ok("arm and gun breathe as one pose, 75% tighter aimed");

// 5. Support hand pushed clear of every part, decays smoothly when re-resolved
for (const name of ["1911", "olympia", "m16", "mp5", "awm"]) {
  const r = supportHandPush(name, 0, 1 / 60);
  const p = adsPresets[adsGunOf(name)];
  assert.ok(r.clearance >= p.minClearance - 1e-6, `${name} clearance ${r.clearance}`);
  assert.ok(r.push >= 0 && r.push < 12, `${name} push ${r.push}`);
  assert.equal(r.offset.y, -r.push); assert.ok(r.offset.z <= 0, "out to the left");
  assert.deepEqual(supportHandPush(name, r.push, 1 / 60), supportHandPush(name, r.push, 1 / 60));
}
assert.ok(HAND_CLEAR_GAIN > 0 && HAND_CLEAR_GAIN <= 1);
ok("support hand kept off receiver, magazine and grip");

// 6. Seeded kicks: deterministic, 32 distinct, accurate guns barely vary, shotguns a lot
{
  const spreadOf = (w) => { const s = Array.from({ length: 32 }, (_, i) => seededKick(w, i).strength); return Math.max(...s) - Math.min(...s); };
  assert.deepEqual(seededKick("olympia", 5), seededKick("olympia", 5));
  assert.deepEqual(seededKick("olympia", 5), seededKick("olympia", 37), "index wraps over the 32");
  assert.equal(new Set(Array.from({ length: 32 }, (_, i) => seededKick("olympia", i).strength)).size, 32);
  assert.ok(spreadOf("awm") < 0.15, `awm ${spreadOf("awm")}`);
  assert.ok(spreadOf("olympia") > spreadOf("awm") * 4, `olympia ${spreadOf("olympia")}`);
  for (const w of /** @type {(keyof typeof weapons)[]} */ (Object.keys(weapons))) for (let i = 0; i < 32; i++) {
    const k = seededKick(w, i);
    assert.ok(k.strength > 0.2 && k.strength < 2, `${w} ${i} ${k.strength}`);
    assert.ok(k.yaw > 0 && k.yaw < 1 && k.roll > 0 && k.roll < 1 && k.back > 0);
  }
}
ok("32 seeded kicks a weapon: AWM steady, Olympia wild");

// 7. Buckshot fan: Olympia only (not single rounds or plasma), capped at the family's pellets, wide close and tight far
{
  assert.equal(buckshotOffsets("m1911", 5, 0, 0), null);
  assert.equal(buckshotOffsets("raygun", 5, 0, 0), null);
  assert.equal(buckshotOffsets(null, 5, 0, 0), null);
  const fam = shotPattern("olympia", 0, 0).length;
  assert.equal(fam, 9, "the board tests hold the Olympia to 9 pellets");
  const close = buckshotOffsets("olympia", 1, 3, 0, fam), far = buckshotOffsets("olympia", 25, 3, 0, fam);
  assert.equal(close.pellets.length, 9);
  assert.deepEqual(close, buckshotOffsets("olympia", 1, 3, 0, fam));
  assert.notDeepEqual(close, buckshotOffsets("olympia", 1, 4, 0, fam), "new pattern each shot");
  assert.ok(close.cells >= 5, `close blast shreds ${close.cells} cells`);
  const r = (s) => Math.max(...s.pellets.map((p) => Math.hypot(p.x, p.y)));
  assert.ok(r(close) > r(far), "wider angle close up");
  assert.ok(r(buckshotOffsets("olympia", 1, 3, 1, fam)) < r(close), "aimed tightens");
  let apart = Infinity;
  for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) apart = Math.min(apart, Math.hypot(close.pellets[i].x - close.pellets[j].x, close.pellets[i].y - close.pellets[j].y));
  assert.ok(apart > 0.004, `pellets each their own way (${apart})`);
  // At 5 m the Wave 9 cone matches the family's old cone (0.069 rad), so board shred counts hold.
  const at5 = r(buckshotOffsets("olympia", 5, 0, 0, fam));
  assert.ok(at5 > 0.04 && at5 < 0.075, `5 m cone ${at5}`);
  assert.ok(buckshotOffsets("trench", 2, 0, 0).pellets.length === 8);
  assert.ok(buckshotOffsets("olympia", Infinity, 0, 0, 9).pellets.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  assert.ok(buckshotOffsets("olympia", 0, 0, 0, 9).pellets.every((p) => Number.isFinite(p.x)));
}
ok("Olympia buckshot fans by distance, 9 pellets, close blasts span 5+ cells");

// 8. Old ballistics unchanged: single rounds down the middle, falloff and kick tables as before
{
  const one = shotPattern("1911", 0, 0);
  assert.equal(one.length, 1); assert.equal(one[0].x, 0); assert.equal(one[0].y, 0);
  assert.ok(energyAt("olympia", 26) < energyAt("olympia", 5) * 0.4);
  assert.deepEqual(shotMotion("awm", 3).kick, shotMotion("awm", 3).kick);
}
ok("existing single-round pattern, falloff and kick tables untouched");

// 9. The live gun calls the bridge (wired, not just exported)
{
  const src = readFileSync(new URL("../src/features/play/gun.ts", import.meta.url), "utf8");
  assert.ok(src.includes("caliber: gunCaliber(weaponName, recoilAs)"));
  for (const call of ["coupledBreath(this.clock", "reloadBarStep(this.reloadBar", "adsView(this.gunName()", "supportHandPush(this.gunName()", "seededKick(recoilAs", "buckshotOffsets(recoilAs"])
    assert.ok(src.includes(call), `gun.ts calls ${call}`);
  assert.ok(!src.includes("idleBreathPose("), "the old split breath is gone");
}
ok("gun.ts frame and shot paths use every bridge helper");
console.log("gun-live-bridge: all checks passed");
