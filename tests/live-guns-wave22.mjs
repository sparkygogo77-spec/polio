// No server. node tests/live-guns-wave22.mjs
// Covers: src/features/play/gun.ts, src/features/play/wounds.ts, src/features/play/hotbar.ts
// WAVE22_LIVE_GUNS (J, 21 Dec 2026): custom ADS sights live on the held gun, Ray Gun splash + limb blasting live,
// calmer pistol camera shake, test-centre ammo comes back, clicking another gun swaps the one in hand.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

await import("./lib/ts-resolve.mjs");
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });

const gun = await import("../src/features/play/gun.ts");
const { sightPresets, SIGHT_STORAGE_KEY, normalizeSight } = await import("../src/features/play/adsViewmodelRules.ts");
const { GunState, GUN_1911, Recoil } = await import("../src/features/play/gunRules.ts");
const { Hotbar, GUNS, ITEMS, heldKey } = await import("../src/features/play/hotbar.ts");
const wounds = await import("../src/features/play/wounds.ts");
const THREE = await import("three");

let passed = 0;
const check = async (name, fn) => { await fn(); passed++; console.log("ok  " + name); };
const src = (p) => readFileSync(new URL(`../src/features/play/${p}`, import.meta.url), "utf8");
const gunSrc = src("gun.ts"), hotbarSrc = src("hotbar.ts"), woundsSrc = src("wounds.ts");

/* ── 1. Custom ADS sights, live ── */
await check("with nothing saved, each gun wears its editor default (Ray Gun True Inline, Desert Eagle Custom Tactical)", () => {
  assert.equal(gun.liveSightFor("Ray Gun raygun.glb", null).id, "raygun_inline");
  assert.equal(gun.liveSightFor("D /models/deagle.glb", null).id, "deagle_tactical");
  assert.equal(gun.liveSightFor("A /models/gun1911b_A.glb", "{broken json").id, "m1911_post");
});
await check("a sight J saved in the editor is the one the gun aims through (custom and preset picks)", () => {
  const custom = normalizeSight({ id: "my_deagle", label: "Hot Deagle", front: { style: "fiber_u_notch" }, elevation: 0.4, windage: -0.25, glow: { color: "#ff00aa", intensity: 0.9 } });
  const store = JSON.stringify({ custom: [custom], worn: { deagle: "my_deagle", raygun_pap: "holo_ring" } });
  const d = gun.liveSightFor("Desert Eagle", store);
  assert.equal(d.id, "my_deagle");
  const off = gun.sightEyeOffset(d);
  assert.equal(off.y, 0.004); assert.equal(off.z, -0.0025);
  assert.equal(off.glow.color, "#ff00aa"); assert.equal(off.glow.intensity, 0.9);
  assert.equal(off.onAxis, false);
  assert.equal(gun.liveSightFor("ray gun", store).id, "holo_ring");
  assert.equal(SIGHT_STORAGE_KEY, "polio:ads-sights:v1");
});
await check("the presets stay true inline: zero eye shift, glow accent carried (Ray Gun green, Deagle orange)", () => {
  const r = gun.sightEyeOffset(sightPresets.raygun_inline), d = gun.sightEyeOffset(sightPresets.deagle_tactical);
  assert.deepEqual([r.y, r.z, r.onAxis], [0, 0, true]);
  assert.deepEqual([d.y, d.z, d.onAxis], [0, 0, true]);
  assert.equal(r.glow.color, "#4dff7a"); assert.ok(r.glow.intensity > 0.5);
  assert.equal(d.glow.color, "#ff7a1a"); assert.ok(d.glow.intensity > 0.5);
});
await check("gun.ts applies the sight live: re-read when the sights come up, shifts the eye point, draws the glow pip", () => {
  assert.match(gunSrc, /aimDown\(on: boolean\) \{\s*if \(on && !this\.aimWant\) this\.applySight\(\);/);
  assert.match(gunSrc, /liveSightFor\(this\.gunName\(\), readSightStore\(\)\)/);
  assert.match(gunSrc, /this\.eyeAt\.y \+= this\.sight\.y; this\.eyeAt\.z \+= this\.sight\.z;/);
  assert.match(gunSrc, /data-gun-sight-glow/);
});

/* ── 2. Ray Gun splash + limb blasting ── */
await check("the Ray Gun (and Wunderwaffe) is told apart from rockets that share its caliber", () => {
  assert.equal(gun.isRayGunName("Ray Gun PaP"), true);
  assert.equal(gun.isRayGunName("wunderwaffe dg-2"), true);
  assert.equal(gun.isRayGunName("rpg launcher", "raygun"), false);
  assert.equal(gun.isRayGunName("A gun1911b_A.glb", "9mm"), false);
  assert.equal(gun.gunCaliber("Ray Gun"), "raygun");
});
await check("world kinds map to the splash's fragile skins (glass, snow, leaves, plants), solid ground stays solid", () => {
  assert.equal(gun.splashSurfaceKind("glass"), "thin_glass");
  assert.equal(gun.splashSurfaceKind("snow"), "snow_layer");
  assert.equal(gun.splashSurfaceKind("oak_leaves"), "foliage");
  assert.equal(gun.splashSurfaceKind("plant"), "grass_tuft");
  assert.equal(gun.splashSurfaceKind("stone"), "stone");
});
const mobs = [
  { id: "z1", kind: "zombie", at: [0.3, 1, 0] },
  { id: "v1", kind: "villager", at: [-0.3, 1, 0.2] },
  { id: "far", kind: "villager", at: [9, 1, 9] },
];
await check("splash: snow on top blows away, a shallow scorch (never a quarry), zombie crawls, villager dies of leg loss", () => {
  const surface = [];
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { surface.push({ at: [x, -1, z], kind: "stone" }); surface.push({ at: [x, 0, z], kind: gun.splashSurfaceKind("snow") }); }
  const plan = gun.rayGunSplashPlan([0.2, 0.9, 0.1], [0, -0.5, -1], surface, mobs, 2, 7);
  assert.ok(plan.splash.cleared.length >= 9, `cleared ${plan.splash.cleared.length}`);
  assert.ok(plan.splash.cleared.every(b => b.kind === "snow_layer"));
  assert.ok(plan.splash.scorched.length > 0 && plan.splash.maxDepth <= 1);
  const z = plan.mobs.affected.find(o => o.id === "z1"), v = plan.mobs.affected.find(o => o.id === "v1");
  assert.ok(z && v); assert.equal(plan.mobs.affected.some(o => o.id === "far"), false);
  assert.equal(z.legsSevered, true); assert.equal(z.state, "crawling"); assert.equal(z.alive, true);
  assert.equal(v.legsSevered, true); assert.equal(v.state, "fatal_leg_loss"); assert.equal(v.alive, false);
  assert.deepEqual(z.detached.map(d => d.part).sort(), ["left_leg", "right_leg"]);
});
await check("body shot: blasted back along the bolt, both arms off, flying forward with its momentum in separate directions", () => {
  const dir = [0, 0, -1];
  const plan = gun.rayGunBodyPlan([0, 1.1, 6], dir, [{ id: "v", kind: "villager", at: [0, 1, 0] }, { id: "z", kind: "zombie", at: [0.1, 1, -0.8] }], "v", 3);
  const hit = plan.affected[0];
  assert.equal(hit.id, "v"); assert.equal(hit.armsSevered, true); assert.equal(hit.state, "killed");
  assert.ok(hit.knockbackImpulse[2] < -10, "pushed along the bolt");
  const [a, b] = hit.detached;
  assert.deepEqual([a.part, b.part].sort(), ["left_arm", "right_arm"]);
  for (const l of hit.detached) assert.ok(l.velocity[2] < 0, `${l.part} never flies back at the shooter`);
  assert.ok(Math.sign(a.velocity[0]) !== Math.sign(b.velocity[0]), "arms split apart sideways");
  assert.equal(plan.affected[1]?.id, "z"); assert.equal(plan.affected[1].state, "staggered");
  const again = gun.rayGunBodyPlan([0, 1.1, 6], dir, [{ id: "v", kind: "villager", at: [0, 1, 0] }, { id: "z", kind: "zombie", at: [0.1, 1, -0.8] }], "v", 3);
  assert.deepEqual(again.affected[0].detached, hit.detached, "seeded: same shot, same arms");
});
await check("wounds: limbs found by the model's own names, launched at a world-sized speed in the bolt's direction", () => {
  const la = wounds.limbNameTest("left_arm"), rl = wounds.limbNameTest("right_leg");
  for (const n of ["LeftArm", "left_arm", "arm_L", "Arm.L", "armLeft", "leftUpperArm"]) assert.ok(la(n), n);
  for (const n of ["RightArm", "leftLeg", "body", "LeftForeArm"]) assert.ok(!la(n), n);
  for (const n of ["RightLeg", "leg_r", "rightThigh"]) assert.ok(rl(n), n);
  const v = wounds.limbLaunch([3, 6, -60]);
  assert.ok(Math.hypot(...v) <= 9 + 1e-9);
  assert.ok(Math.abs(v[2] / v[1] - (-60 / 6)) < 1e-9, "direction kept");
});
await check("wounds.blastLimbs: the real arm parts come off, fly on their velocity and spin, and land", () => {
  const w = new wounds.Wounds();
  const root = new THREE.Group(); root.name = "villager";
  const mat = new THREE.MeshLambertMaterial();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), mat); body.name = "body"; body.position.y = 1.1;
  const arm = (name, x) => { const g = new THREE.Group(); g.name = name; g.position.set(x, 1.4, 0); const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), mat); m.position.y = -0.35; g.add(m); return g; };
  const L = arm("LeftArm", -0.35), R = arm("RightArm", 0.35);
  root.add(body, L, R);
  const scene = new THREE.Scene(); scene.add(root, w.group); scene.updateMatrixWorld(true);
  let alive = true;
  const n = w.blastLimbs({ id: "v", root, name: "villager", alive: () => alive }, [
    { part: "left_arm", velocity: [-6, 7, -40], spin: [10, 4, -8] },
    { part: "right_arm", velocity: [6, 5, -45], spin: [-9, 2, 7] },
  ]);
  assert.equal(n, 2);
  assert.equal(L.visible, false); assert.equal(R.visible, false);
  const flying = w.group.children.filter(o => o.name === "severed_limb");
  assert.equal(flying.length, 2);
  const start = flying.map(f => f.position.clone()), rot = flying.map(f => f.rotation.x);
  for (let i = 0; i < 6; i++) w.step(1 / 30, () => 0);
  flying.forEach((f, i) => {
    assert.ok(f.position.z < start[i].z - 0.5, "carried forward along the bolt");
    assert.notEqual(f.rotation.x, rot[i], "spinning");
  });
  assert.ok(flying[0].position.x < start[0].x && flying[1].position.x > start[1].x, "left one goes left, right one right");
  for (let i = 0; i < 120; i++) w.step(1 / 30, () => 0);
  for (const f of flying) assert.ok(new THREE.Box3().setFromObject(f).min.y >= -0.01, "lands on the ground, not through it");
  /* a plain model with no named arms still throws a block */
  const plain = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.8, 0.6), mat); plain.name = "zombie"; scene.add(plain); scene.updateMatrixWorld(true);
  assert.equal(w.blastLimbs({ id: "p", root: plain, name: "zombie" }, [{ part: "left_leg", velocity: [0, 3, -10], spin: [1, 1, 1] }]), 1);
  w.dispose?.();
});
await check("gun.ts routes Ray Gun impacts: surfaces to the splash, mobs to the limb rules, both through wounds", () => {
  assert.match(gunSrc, /isRayGunName\(name, shot\.caliber\)\) this\.rayGunBody\(/);
  assert.match(gunSrc, /isRayGunName\(name, shot\.caliber\)\) \{ this\.rayGunSplash\(at, normal, dir, ctx\); break; \}/);
  assert.match(gunSrc, /computeRayGunSplash\(cell, radius, surface\)/);
  assert.match(gunSrc, /resolveRayGunImpact\(\{ mode: "body"/);
  assert.match(gunSrc, /this\.wounds\.blastLimbs\(t, o\.detached\)/);
  assert.match(woundsSrc, /blastLimbs\(c: Struck, limbs: readonly DetachedLimb\[\]\): number/);
});

/* ── 3. Pistol camera shake ── */
const shakeRun = (name, shots, rate, calmed) => {
  const r = new Recoil(); let quick = 0, peak = 0, sum = 0, frames = 0;
  const dt = 1 / 60, every = Math.round(60 / rate);
  for (let f = 0; f < shots * every + 60; f++) {
    quick = Math.max(0, quick - dt * 2.5);
    if (f % every === 0 && f < shots * every) { r.kick(0, () => 0.5, 1); quick = Math.min(6, quick + 1); }
    r.step(dt);
    let tilt;
    if (calmed) { const s = gun.cameraShake(name, 0, quick); tilt = Math.max(-s.capDeg, Math.min(s.capDeg, r.pitch * s.gain)); }
    else tilt = r.pitch * r.cameraGain(0, quick);
    peak = Math.max(peak, Math.abs(tilt)); sum += Math.abs(tilt); frames++;
  }
  return { peak, mean: sum / frames };
};
await check("pistol rapid fire: the camera barely moves now (peak and average far under the old shake), capped at 0.9°", () => {
  for (const name of ["A /models/gun1911b_A.glb", "Desert Eagle", "glock pistol"]) assert.equal(gun.isPistolName(name), true, name);
  assert.equal(gun.isPistolName("m16"), false);
  const old = shakeRun("A /models/gun1911b_A.glb", 12, 10, false), now = shakeRun("A /models/gun1911b_A.glb", 12, 10, true);
  assert.ok(now.peak <= 0.9 + 1e-9, `peak ${now.peak}`);
  assert.ok(now.mean < old.mean * 0.4, `mean ${now.mean} vs old ${old.mean}`);
  /* the first shot still lands (punchy), a long string decays exponentially */
  const one = gun.cameraShake("1911", 0, 1), six = gun.cameraShake("1911", 0, 6);
  assert.ok(one.gain > 0.1); assert.ok(six.gain < one.gain * 0.15);
  assert.ok(six.feel < one.feel * 0.15);
  /* rifles keep their own feel */
  const rifle = gun.cameraShake("m16", 0, 1);
  assert.ok(Math.abs(rifle.gain - new Recoil().cameraGain(0, 1)) < 1e-12);
  assert.match(gunSrc, /cam\.rotateX\(D\(this\.camKick\)\)/);
});

/* ── 4. Test-centre ammo ── */
await check("run completely dry: ~1.5 s later the mag and reserve are full again", () => {
  const s = new GunState({ ...GUN_1911 });
  s.mag = 0; s.reserve = 0;
  assert.equal(s.pull(), "last");
  for (let i = 0; i < 30; i++) s.step(1 / 30);
  assert.equal(s.loaded, 0);
  let t = 0; while (s.loaded === 0 && t < 3) { s.stepSandboxAmmo(0.05); t += 0.05; }
  assert.ok(Math.abs(t - gun.SANDBOX_REFILL_S) < 0.06, `refilled after ${t}s`);
  assert.equal(s.mag, GUN_1911.magazine); assert.equal(s.reserve, GUN_1911.reserve); assert.equal(s.chambered, true);
  assert.equal(s.pull(), "shot");
});
await check("dry with rounds still in reserve: the trigger reloads instead of clicking forever", () => {
  const s = new GunState({ ...GUN_1911 });
  s.mag = 0; s.chambered = false; s.reserve = 14;
  assert.equal(gun.autoReloadOnDry(s), true);
  assert.equal(gun.autoReloadOnDry({ loaded: 3, reserve: 14, busy: () => false }), false);
  assert.equal(gun.autoReloadOnDry({ loaded: 0, reserve: 0, busy: () => false }), false);
  assert.match(gunSrc, /if \(autoReloadOnDry\(this\.state\)\) this\.reload\(\);/);
  assert.match(gunSrc, /this\.state\.stepSandboxAmmo\(dt\);/);
});

/* ── 5. Clicking another gun swaps the one in hand ── */
await check("hotbar: clicking another gun puts it in the hand now, the old one keeps its slot (1-9 swap back)", () => {
  const bar = new Hotbar([ITEMS[0], GUNS[0]]);
  bar.press(1); assert.equal(bar.held.id, GUNS[0].id);
  bar.equip(GUNS[3]);
  assert.equal(bar.held.id, GUNS[3].id, "new gun in hand");
  assert.ok(bar.slots.some(x => x?.id === GUNS[0].id), "old gun still on the bar");
  bar.press(1); assert.equal(bar.held.id, GUNS[0].id, "number key swaps back");
  assert.equal(bar.nextGun()?.id, GUNS[3].id);
  assert.equal(bar.nextGun()?.id, GUNS[0].id);
});
await check("hotbar: a shelf gun can be picked by id, and a new take of the same file replaces the stale copy in its slot", () => {
  const bar = new Hotbar([ITEMS[0]]);
  const take1 = { id: "neon_gun_m16_A", label: "M16 · A", kind: "gun", url: "/models/neon_gun_m16a2_v2.glb", take: "A" };
  bar.syncShelf([take1]);
  assert.equal(bar.pick("neon_gun_m16_A")?.id, "neon_gun_m16_A");
  assert.equal(bar.held.url, take1.url);
  const before = bar.held;
  const take2 = { ...take1, id: "neon_gun_m16_B", label: "M16 · B", take: "B" };
  bar.syncShelf([take2]);
  assert.notEqual(bar.held, before, "the hand sees a different thing (Kit re-equips it)");
  assert.equal(bar.held.take, "B");
  assert.notEqual(heldKey(take1), heldKey(take2));
  /* Q (drop) still sticks: re-reading the shelf does not bring it back */
  bar.drop(); bar.syncShelf([take2]);
  assert.equal(bar.slots.filter(x => x?.url === take1.url).length, 0);
});
await check("gun.ts: a different gun puts the old model away at once, and a late load never lands in the new gun's hand", () => {
  assert.match(gunSrc, /if \(url !== this\.url\) this\.dropModel\(\);/);
  assert.match(gunSrc, /if \(this\.take !== t \|\| this\.url !== url \|\| this\.cache\.get\(url\) !== p\) return;/);
  assert.match(hotbarSrc, /export function heldKey/);
});

console.log(`\n${passed} checks passed`);
