// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw1-play-systems.mjs
// Covers: src/features/play/gunRules.ts, src/features/play/ballistics.ts, src/features/play/physicsSettings.ts, src/features/play/modHubPresets.ts, src/features/play/blockDensity.ts, src/features/play/gun.ts, src/features/play/gunSettings/rules.ts, src/features/play/sndMatch.ts, src/features/play/ModHubPanel.tsx, src/features/play/ModPhysicsPanel.tsx, src/features/play/AdsViewmodelPanel.tsx
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";

/* the site's own config, and a portal that draws in place (the server renderer has none) */
const PORTAL = "data:text/javascript,export const createPortal=(c)=>c;export const flushSync=(f)=>f();export default {createPortal,flushSync};";
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
  if (spec === "react-dom" && ctx.parentURL?.includes("/src/features/play/")) return { url: PORTAL, shortCircuit: true };
  return next(spec, ctx);
} });

const disk = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: {
  getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => void disk.set(k, String(v)), removeItem: (k) => void disk.delete(k) } });
/* what the browser holds as the page loads: the moon sandbox was the last one used, and J's own gravity is 0.5 */
disk.set("polio.modhub.v1", JSON.stringify({ activePresetId: "moon_crater_low_g", gravity: { gravityScale: 0.16, jumpSpeed: 12 } }));
disk.set("polio.physics.v1", JSON.stringify({ gravityScale: 0.5 }));

const { GunState, GUN_1911 } = await import("../src/features/play/gunRules.ts");
const { FireControl, defaultsFor, useBallistics } = await import("../src/features/play/ballistics.ts");
const P = await import("../src/features/play/physicsSettings.ts");
const { TUNE, DEFAULTS } = await import("../src/features/playtest/physics.ts");
const H = await import("../src/features/play/modHubPresets.ts");
const atLoad = { active: H.useModHub.getState().activePresetId, jump: H.useModHub.getState().config.gravity.jumpSpeed, world: P.getPhysicsSettings().gravityScale, player: TUNE.gravity };
const { resolvePenetration } = await import("../src/features/play/blockDensity.ts");
const { createSndMatch, stepSnd } = await import("../src/features/play/sndMatch.ts");

/* ---- 1. fire rate */
const BIG = { ...GUN_1911, magazine: 1e6, rpm_max: 1200 };
/** Shots in `seconds` with the trigger held, a frame at a time, through the same fire control Play uses. */
function shotsIn(rpm, fps, seconds = 10, clip = 0) {
  const gun = new GunState(BIG), fire = new FireControl(), b = { ...defaultsFor("M4"), mode: "Auto", rpm };
  if (clip) gun.len.g_fire = clip;
  fire.tick(gun, b, true);
  for (let i = 0; i < seconds * fps; i++) { gun.step(1 / fps); fire.tick(gun, b); }
  return gun.shots - 1;
}
test("a held trigger fires at the set rate at any frame rate", () => {
  for (const [rpm, rates] of [[450, [30, 60, 144]], [750, [30, 60, 144]], [900, [30, 60, 144]], [1100, [60, 144]]]) for (const fps of rates) {
    const want = Math.min(rpm, fps * 60), got = shotsIn(rpm, fps) * 6;
    assert.ok(Math.abs(got / want - 1) <= 0.03, `${rpm} at ${fps} fps gave ${got}`);
  }
});
test("a pause banks no shot, whether it was many frames or one long one", () => {
  for (const [steps, dt] of [[300, 1 / 60], [1, 5]]) {
    const gun = new GunState(BIG);
    assert.equal(gun.pull(600), "shot");
    for (let i = 0; i < steps; i++) gun.step(dt);
    assert.equal(gun.pull(600), "shot");
    assert.equal(gun.pull(600), "wait");
    gun.step(1 / 60);
    assert.equal(gun.pull(600), "wait", `${steps} steps of ${dt}`);
  }
});
test("one press of a semi gun is one shot, and a bolt gun is no faster than its clip", () => {
  const gun = new GunState(BIG), fire = new FireControl(), b = { ...defaultsFor("M4"), mode: "Semi", rpm: 900 };
  fire.tick(gun, b, true);
  for (let i = 0; i < 120; i++) { gun.step(1 / 60); fire.tick(gun, b); }
  assert.equal(gun.shots, 1);
  for (const fps of [30, 60, 144]) assert.ok(shotsIn(900, fps, 12, 1.2) <= 10, `${fps} fps`);
});
test("a refill forgets the late frame", () => {
  const gun = new GunState(BIG);
  gun.pull(600); gun.step(0.11); gun.refill();
  assert.equal(gun.pull(600), "shot");
  gun.step(0.095);
  assert.equal(gun.pull(600), "wait");
});

/* ---- 2 and 3. J's settings and the sandboxes */
test("after a reload no sandbox is active, and the world and the player share J's own gravity", () => {
  assert.equal(atLoad.active, null);
  assert.equal(atLoad.jump, 12, "the last used config is still there");
  assert.equal(atLoad.world, 0.5);
  assert.equal(atLoad.player, DEFAULTS.gravity * 0.5);
  H.useModHub.getState().patchConfig({ gravity: { jumpSpeed: 9 } });
  assert.equal(H.useModHub.getState().activePresetId, null, "a slider does not bring the old sandbox back");
});
test("the moon's gravity is live but never saved as J's own", () => {
  const before = disk.get(P.PHYSICS_STORAGE_KEY);
  H.applyPresetToLiveSandbox("moon_crater_low_g");
  assert.equal(P.getPhysicsSettings().gravityScale, 0.16);
  assert.ok(TUNE.gravity < 6);
  assert.equal(disk.get(P.PHYSICS_STORAGE_KEY), before);
  P.updatePhysicsSettings({ knockbackScale: 2 });
  assert.equal(P.getPhysicsSettings().gravityScale, 0.16, "still on the moon");
  assert.deepEqual(P.readPhysics(), { ...P.PHYSICS_DEFAULTS, gravityScale: 0.5, knockbackScale: 2 }, "only his change was added");
  H.resetLiveSandbox();
  assert.deepEqual(P.getPhysicsSettings(), { ...P.PHYSICS_DEFAULTS, gravityScale: 0.5, knockbackScale: 2 }, "J's own values are back, not the defaults");
  assert.deepEqual(P.readPhysics(), P.getPhysicsSettings());
  assert.equal(TUNE.gravity, DEFAULTS.gravity * 0.5);
});
const primary = H.primaryGun(H.MOD_HUB_PRESETS.coop_boss_arena.config), id = primary.url ?? primary.id, key = "polio.ballistics.v1." + id;
const store = () => useBallistics.getState();
test("a sandbox and Reset leave J's gun settings as they were", () => {
  store().update(id, primary.label, { power: 3, handX: 0.05 });
  const mine = store().guns[id], text = disk.get(key), tune = H.MOD_HUB_PRESETS.coop_boss_arena.config.combat;
  H.applyPresetToLiveSandbox("coop_boss_arena");
  assert.equal(store().guns[id].power, tune.gunPower);
  assert.equal(store().load(id, primary.label), store().guns[id], "every reader sees the preset");
  assert.equal(store().guns[id].handX, 0.05, "his place in the hand stays");
  assert.equal(disk.get(key), text);
  H.applyPresetToLiveSandbox("moon_crater_low_g");
  H.applyPresetToLiveSandbox("coop_boss_arena");
  H.resetLiveSandbox();
  assert.deepEqual(store().guns[id], mine);
  assert.equal(disk.get(key), text);
});
test("a slider moved in a sandbox wins at once and is the only thing saved", () => {
  const saved = JSON.parse(disk.get(key));
  H.applyPresetToLiveSandbox("coop_boss_arena");
  const live = store().guns[id];
  store().update(id, primary.label, { rpm: 333 });
  assert.deepEqual(store().guns[id], { ...live, rpm: 333 });
  assert.deepEqual(JSON.parse(disk.get(key)), { ...saved, rpm: 333 });
  store().update(id, primary.label, { power: 2 });
  assert.equal(store().guns[id].power, 2, "over the preset's own value too");
  H.resetLiveSandbox();
  assert.deepEqual(store().guns[id], { ...saved, rpm: 333, power: 2 });
});
test("a burst sandbox fires its own gun's burst, and only a burst sandbox touches it", () => {
  const gunOf = (preset) => { const gun = H.primaryGun(H.MOD_HUB_PRESETS[preset].config); return { id: gun.url ?? gun.id, label: gun.label }; };
  const burst = () => { const { mode, burstCount, gapMs } = store().guns[gunOf("nuketown_match").id]; return { mode, burstCount, gapMs }; };
  const nuke = gunOf("nuketown_match"), cave = gunOf("hostile_cave_arena");
  H.applyPresetToLiveSandbox("nuketown_match");
  assert.deepEqual(burst(), { mode: "Burst", burstCount: 2, gapMs: 100 });
  H.resetLiveSandbox();
  for (const gun of [nuke, cave]) store().update(gun.id, gun.label, { burstCount: 4 });
  const guns = () => [...disk].filter(([k]) => k.startsWith("polio.ballistics."));
  const before = guns();
  H.applyPresetToLiveSandbox("nuketown_match");
  assert.deepEqual(burst(), { mode: "Burst", burstCount: 2, gapMs: 100 }, "over J's own 4");
  assert.deepEqual(guns(), before);
  H.resetLiveSandbox();
  assert.equal(store().guns[nuke.id].burstCount, 4, "J's own is back");
  H.applyPresetToLiveSandbox("hostile_cave_arena");
  assert.notEqual(store().guns[cave.id].mode, "Burst");
  assert.equal(store().guns[cave.id].burstCount, 4, "his own stays under a sandbox that is not Burst");
  H.resetLiveSandbox();
  assert.deepEqual(guns(), before);
});

/* ---- 5. blocks */
test("ground, wood and snow stop bullets like what they are", () => {
  const of = (name) => resolvePenetration(name, 2);
  for (const name of ["grass", "minecraft:grass_block", "podzol", "mycelium", "farmland", "dirt_path", "coarse_dirt", "rooted_dirt", "mud", "clay", "gravel", "snow_block"]) assert.deepEqual(of(name), of("dirt"), name);
  for (const name of ["oak_wood", "crimson_stem", "warped_hyphae"]) assert.deepEqual(of(name), of("log"), name);
  assert.deepEqual(of("snow"), of("wool"));
  assert.equal(of("grass").stopsBullet, false);
  assert.equal(of("oak_planks").density * 4, of("log").density);
  assert.ok(of("iron").embedBullet && of("iron").stopsBullet);
  assert.equal(of("moon_cheese").material, "stone");
});

/* ---- 6. a gun put away straight after a shot */
test("put away after a shot and taken out again, the gun is still", async () => {
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  const { GunPlay } = await import("../src/features/play/gun.ts"), gun = new GunPlay();
  delete globalThis.document; delete globalThis.ImageData;
  const scene = new THREE.Group(), slide = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, .02), new THREE.MeshStandardMaterial());
  slide.name = "slide"; scene.add(slide);
  gun.cache.set("/m1911.glb", Promise.resolve({ scene, clips: [new THREE.AnimationClip("idle", 1, []), new THREE.AnimationClip("fire", .3, [])] }));
  const ctx = { dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
  gun.show(true); gun.setTake("M1911", "/m1911.glb"); await new Promise((r) => setTimeout(r));
  assert.ok(gun.info().modelLoaded);
  for (let i = 0; i < 60; i++) gun.frame(ctx);
  const rest = gun.info().handPush; // the support hand always stands a little clear
  const seen = () => { gun.show(false); const cases = gun.info().cases; gun.show(true); gun.frame(ctx); return { ...gun.info(), more: gun.info().cases - cases }; };
  gun.pull(true, ctx); gun.pull(false, ctx); gun.brassDue = [gun.clock];
  assert.ok(gun.recoil.moving() && gun.quick > 0 && gun.heat > 0);
  const now = seen();
  assert.deepEqual([now.kick, now.camKick, now.handPush, now.flash, now.light, now.more], [0, 0, rest, false, 0, 0]);
  assert.ok(!gun.recoil.moving() && gun.quick === 0 && gun.heat === 0 && gun.brassDue.length === 0);
  assert.ok(gun.info().modelLoaded, "the model stays");
  /* seen from outside show(false) runs every frame: a kick under way is left alone */
  gun.show(false); gun.recoil.pitch = 3; gun.quick = 2; gun.show(false);
  assert.deepEqual([gun.recoil.pitch, gun.quick], [3, 2]);
  gun.dispose();
});

/* ---- 7. As made */
test("As made gives the gun its own rear shrink back", async () => {
  const R = await import("../src/features/play/gunSettings/rules.ts"), { partValues } = await import("../src/features/models/anvil/tune.ts");
  const { defaultAdsPersp, defaultAdsSize } = await import("../src/features/play/adsViewmodelRules.ts");
  const look = (x) => R.AIM_LOOKS.find((l) => l.id === x);
  for (const [name, persp] of [["1911", 0.42], ["M16A2", 0.74], ["AWP", 0.82]]) {
    const url = `/${name}.glb`;
    const now = () => { const v = partValues(url, "gun"); return { persp: v.adsPersp ?? defaultAdsPersp(name), size: v.adsSize ?? defaultAdsSize(name) }; };
    const on = () => R.AIM_LOOKS.filter((l) => R.isLook(l, name, false, now())).map((l) => l.id);
    assert.deepEqual(on(), ["made"], `${name} starts as made`);
    R.wearLook(look("small"), url, name);
    assert.deepEqual([now().persp, on()], [1, ["small"]]);
    R.wearLook(look("made"), url, name);
    assert.deepEqual(now(), { persp, size: defaultAdsSize(name) });
    assert.deepEqual(on(), ["made"]);
    assert.ok(!("adsPersp" in partValues(url, "gun")) && !("adsSize" in partValues(url, "gun")));
  }
});

/* ---- 8. leaving after the deciding round */
function decided(rules) {
  const size = rules.teamSize, roster = ["A", "B"].flatMap((team) => Array.from({ length: size }, (_, i) => ({ id: team + i, team, currency: 50, wagerWeaponId: "w" + team + i,
    inventory: [{ instanceId: "w" + team + i, gunId: "M4", camoId: "gold", attachments: [] }] })));
  let m = stepSnd(createSndMatch(undefined, { currencyPerPlayer: 10, requireWeapon: true, ...rules }, roster), { type: "start" });
  const go = (a) => { m = stepSnd(m, a); };
  for (;;) {
    while (m.phase !== "live") go({ type: "tick", ms: m.remainingMs });
    for (let i = 0; i < size; i++) go({ type: "eliminate", id: "B" + i });
    if (m.score.A === m.rules.roundsToWin) return m;
  }
}
const leave = (m, id) => stepSnd(m, { type: "disconnect", id });
test("a winner who drops out after the deciding round still wins, stakes paid once", () => {
  for (const leavePenalty of ["forfeit", "lose_stake"]) {
    const m = leave(decided({ teamSize: 1, leavePenalty }), "A0");
    assert.deepEqual([m.phase, m.winner, m.forfeitedBy], ["match_end", "A", null]);
    assert.deepEqual(m.players.map((p) => [p.id, p.currency, p.inventory.length]), [["A0", 60, 2], ["B0", 40, 0]]);
    assert.equal(m.escrow.length, 0);
    assert.equal(leave(m, "B0"), m, "nothing is paid twice");
  }
  const three = leave(decided({ teamSize: 3 }), "A1");
  assert.equal(three.winner, "A");
  assert.deepEqual(three.players.filter((p) => p.team === "A").map((p) => p.currency), [70, 40, 70], "those still there share it");
  assert.equal(leave(decided({ teamSize: 1 }), "B0").winner, "A");
});
test("leaving before it is decided is still a forfeit", () => {
  let m = stepSnd(createSndMatch(undefined, { teamSize: 1 }, ["A", "B"].map((team) => ({ id: team, team, currency: 0, inventory: [] }))), { type: "start" });
  m = leave(stepSnd(m, { type: "tick", ms: m.remainingMs }), "A");
  assert.deepEqual([m.winner, m.forfeitedBy], ["B", "A"]);
});

/* ---- 4 and 9. the panels say what works */
test("the panels offer only what works, and say what is a preview", async () => {
  const { createElement } = await import("react"), { renderToStaticMarkup } = await import("react-dom/server");
  const { ModHubPanel } = await import("../src/features/play/ModHubPanel.tsx"), { PixelGoreControls } = await import("../src/features/play/ModPhysicsPanel.tsx");
  const { SightEditor } = await import("../src/features/play/AdsViewmodelPanel.tsx");
  const hub = (tab, kit = null) => {
    /* the server renderer reads a store's first state */
    H.useModHub.getInitialState().activeTab = tab;
    globalThis.document = { body: {} };
    try { return renderToStaticMarkup(createElement(ModHubPanel, { stage: kit && { playKit: () => kit }, kit, onClose() {} })); } finally { delete globalThis.document; }
  };
  const switches = (html) => P.PIXELGORE_KEYS.filter((k) => html.includes(`aria-label="${P.PIXELGORE_FIELDS[k].label.replace("&", "&amp;")}"`) && P.PIXELGORE_FIELDS[k].kind === "toggle");
  for (const html of [hub("pixelgore"), renderToStaticMarkup(createElement(PixelGoreControls, {}))]) assert.deepEqual(switches(html), [...P.PIXELGORE_SWITCHES]);
  for (const k of ["scavenging", "gutToLoot", "bleedOut"]) assert.ok(k in P.getPixelGoreSettings() && !P.PIXELGORE_SWITCHES.includes(k), k);
  const combat = hub("combat");
  for (const label of ["Skill Ceiling &amp; TTK Profile", "Body Bullets to Kill", "Destruction Mode"]) assert.ok(combat.includes(`${label} · S&amp;D preview<`), label);
  const button = (html) => html.match(/<button(?:(?!<button).)*?Gun Settings \(B\)/s)[0];
  assert.match(button(hub("gunplay")), /disabled=""/);
  assert.match(button(hub("gunplay")), /title="Hold a gun first"/);
  const kit = { hotbar: { held: { kind: "gun", id: "x", label: "M4" } }, gun: { gunId: () => "x", gunName: () => "M4" } };
  assert.doesNotMatch(button(hub("gunplay", kit)), /disabled=""|Hold a gun first/);
  const sight = renderToStaticMarkup(createElement(SightEditor, { gun: "m1911", name: "M1911" }));
  const at = (text) => { const i = sight.indexOf(text); assert.ok(i >= 0, text); return i; };
  assert.ok(at("style · preview only") < at('"Front style"'));
  for (const label of ["Front width", "Front height", "Ring", "Dot", "Rear width", "Rear height", "Rear gap"]) assert.ok(at("Shape · preview only") < at(`"${label}"`) && at(`"${label}"`) < at("Aim and glow"), label);
  for (const label of ["Elevation", "Windage", "Glow"]) assert.ok(at("Aim and glow") < at(`"${label}"`), label);
});
