// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw3-gun-in-hand.mjs
// Covers: src/features/play/gun.ts, src/features/play/wounds.ts, src/features/play/castNearest.ts, src/features/play/InHandPartRateOverlay.tsx, src/features/play/HandPanel.tsx, src/features/play/lookOver.ts, src/features/play/handMoves.ts, src/features/play/handRules.ts, src/features/play/adsViewmodelRules.ts, src/features/models/held/fit.ts, src/features/models/held/item.ts
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { createJiti } = await import("jiti");
const { fileURLToPath } = await import("node:url");
const root = fileURLToPath(new URL("../", import.meta.url));
const jiti = createJiti(import.meta.url, { jsx: { runtime: "automatic" }, interopDefault: true, alias: { "@/": root + "src/", "@site": root + "site.config.ts" } });
const G = await import("../src/features/play/gun.ts");
const L = await import("../src/features/play/lookOver.ts");
const H = await import("../src/features/play/handMoves.ts");
const { hotbarLift, triesFor } = await import("../src/features/play/handRules.ts");
const { stoppedShare } = await import("../src/features/play/wounds.ts");
const { hideOf } = await import("../src/features/play/woundRules.ts");
const { castNearest, ShotBodies } = await import("../src/features/play/castNearest.ts");
const A = await import("../src/features/play/adsViewmodelRules.ts");
const { muzzleNow } = await import("../src/features/models/held/fit.ts");
const { shownBoxes } = await import("../src/features/models/held/item.ts");
const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const tick = () => new Promise((r) => setTimeout(r));

function newGun() {
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  try { return new G.GunPlay(); } finally { delete globalThis.document; delete globalThis.ImageData; }
}
const context = (o = {}) => ({ dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 }, ...o });
const box = (name, x0, x1, y0, y1, z0, z1, to) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial()); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.name = name; to.add(m); return m; };
async function hold(gun, url, scene, clips = [new THREE.AnimationClip("idle", 1, []), new THREE.AnimationClip("fire", .3, [])], name = "M1911") {
  gun.cache.set(url, Promise.resolve({ scene, clips })); gun.show(true); gun.setTake(name, url); await tick(); assert.ok(gun.info().modelLoaded);
}
const pistol = () => { const s = new THREE.Group(); box("slide", -.1, .1, .02, .06, -.01, .01, s); box("grip", -.08, -.04, -.08, .02, -.01, .01, s); return s; };

/* ---- 1. float it */
test("U is on the gun's list of keys, and only a gun's", () => {
  assert.equal(triesFor("gun").find((t) => t.key === "U")?.id, "parts");
  assert.ok(!triesFor("ring").some((t) => t.key === "U"));
});
test("one drag and one wheel for every view that turns what you hold", () => {
  const kit = { lookOver: null }, back = L.floatHeld(kit);
  assert.deepEqual(kit.lookOver, { yaw: 0, pitch: 0, zoom: 1 });
  const h = L.overDrag({ current: null }, () => kit.lookOver, (o) => { kit.lookOver = o; }), e = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, stopPropagation() {}, currentTarget: { setPointerCapture() {} } });
  h.onPointerMove(e(50, 50)); assert.equal(kit.lookOver.yaw, 0, "nothing turns until it is held");
  h.onPointerDown(e(0, 0)); h.onPointerMove(e(20, 10)); h.onPointerMove(e(40, 1000));
  assert.deepEqual(kit.lookOver, { yaw: 20, pitch: 89, zoom: 1 });
  h.onPointerUp(); h.onPointerMove(e(400, 0)); assert.equal(kit.lookOver.yaw, 20);
  h.onWheel({ deltaY: -1e5, stopPropagation() {} }); assert.equal(kit.lookOver.zoom, 3);
  h.onWheel({ deltaY: 1e5, stopPropagation() {} }); assert.equal(kit.lookOver.zoom, .6);
  back(); assert.equal(kit.lookOver, null);
  h.onPointerDown(e(0, 0)); h.onPointerMove(e(20, 10)); assert.equal(kit.lookOver, null, "a late drag never lifts it again");
  assert.deepEqual(L.OVER_START, { yaw: 0, pitch: 0, zoom: 1 });
});
test("the gun floats before you, even frozen, and is back as it was", async () => {
  const gun = newGun(), ctx = context(); await hold(gun, "/float.glb", pistol());
  for (let i = 0; i < 120; i++) gun.frame(ctx);
  const at = () => [...gun.holder.position.toArray(), ...gun.holder.scale.toArray()], was = at(), ammo = [gun.state.mag, gun.state.chambered, gun.state.reserve];
  ctx.dt = 0; const kit = { lookOver: null }, back = L.floatHeld(kit); gun.over = kit.lookOver;
  for (let i = 0; i < 120; i++) gun.frame(ctx);
  assert.equal(gun.info().over, 1); assert.ok(gun.holder.position.z > -1.2 && Math.abs(gun.holder.position.x) < .3);
  gun.pull(true, ctx); gun.pull(false, ctx); assert.equal(gun.state.shots, 0, "no shot while it is looked at");
  back(); gun.over = kit.lookOver; for (let i = 0; i < 200; i++) gun.frame(ctx);
  assert.equal(gun.info().over, 0); at().forEach((v, i) => near(v, was[i], 2e-3));
  assert.deepEqual([gun.state.mag, gun.state.chambered, gun.state.reserve], ammo); gun.dispose();
});
test("the picked part is lit on the gun, and nothing is left on it after", async () => {
  const { heldParts, lightPart } = await jiti.import("../src/features/play/InHandPartRateOverlay.tsx");
  const T = (await jiti.import("three")), s = new T.Group(), add = (n) => { const g = new T.Group(), m = new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()); g.name = n; m.name = "Mesh"; g.add(m); s.add(g); return m; };
  const mag = add("a_mag"), barrel = add("g_barrel"), mats = [mag.material, barrel.material], ids = heldParts(s).map((p) => p.id), sigs = heldParts(s).map((p) => p.sig);
  const out = lightPart(s, "mag");
  assert.deepEqual([mag.children.length, barrel.children.length], [1, 0]);
  assert.deepEqual(heldParts(s).map((p) => p.id), ids); assert.deepEqual(heldParts(s).map((p) => p.sig), sigs, "the light is no part, and ratings keep their part");
  const ray = new T.Raycaster(new T.Vector3(0, 0, 5), new T.Vector3(0, 0, -1)); assert.ok(ray.intersectObject(s, true).every((h) => h.object.name === "Mesh"));
  out(); assert.deepEqual([mag.children.length, mag.material, barrel.material], [0, ...mats]);
});

/* ---- 2. the hotbar */
test("the hotbar stays put under the clear sheet and still clears a real panel", () => {
  const host = { tagName: "DIV", closest: () => null, matches: () => false }, canvas = { ...host, tagName: "CANVAS" };
  const sheet = { ...host, matches: (q) => q.includes("[data-inhand-parts]"), closest: (q) => (q.includes("[data-inhand-parts]") ? sheet : null) };
  const panel = { ...host, closest: (q) => (q.includes("[data-inhand-parts]") ? sheet : null) }, bar = { ...host };
  const view = { bottom: 600, height: 600 }, lift = (at) => hotbarLift(view, host, at, "[data-small-wheel]", (e) => e === bar), shut = lift(() => [canvas, host]);
  assert.equal(shut, 6); assert.equal(lift(() => [bar, canvas]), 6);
  assert.equal(lift(() => [sheet, canvas, host]), shut, "open: it does not jump");
  assert.equal(lift((y) => (y > 540 ? [panel, sheet, canvas] : [sheet, canvas])), 600 - 542 + 6, "a panel on the sheet still counts");
  assert.equal(lift(() => [{ ...host, closest: (q) => (q.includes("[data-small-wheel]") ? {} : null) }, canvas]), 6);
  assert.equal(lift((y) => (y > 560 ? [panel] : [canvas])), 600 - 562 + 6);
  assert.equal(lift((y) => (y < 380 ? [panel] : [canvas])), 6, "far above it: left alone");
});

/* ---- 3. hands */
const MARKS = { mag_release: .2, mag_out: .3, mag_in: 1, slide_release: 1.9, slide_home: 2.1 };
test("a bolt that stands open does not hold the hand; it comes to close it", () => {
  const work = { side: "right", amount: 1, point: "open" }, hand = (at, timed = true, marks = MARKS, side = "right") => H.boltHand(side, timed, at, marks, work, "knob");
  for (const at of [0, .5, .99]) assert.equal(hand(at), null);
  assert.deepEqual([hand(1.95).side, hand(1.95).point], ["right", "knob"]); near(hand(1.95).amount, 1); assert.equal(hand(2.5), null);
  assert.equal(hand(.8, false), work, "after a shot the bolt's own place decides");
  assert.equal(hand(.8, true, { mag_in: 1 }), work, "a reload that never says its bolt goes home keeps what it had");
  assert.equal(hand(.8, true, { mag_in: 1 }, "left"), null); assert.equal(H.boltHand("right", true, 1.95, MARKS, work, null), null);
});
test("taking it out: up in a quarter second, no shot held up, never left low", async () => {
  assert.ok(H.drawPose(0, true).y < -.2 && H.drawPose(0, false).pitch < 0); assert.deepEqual(H.drawPose(H.DRAW_S, true), H.NO_POSE); assert.ok(H.DRAW_S <= .25);
  for (const t of [-1, 0, H.SWITCH_S, 9]) assert.deepEqual(H.switchPose(t), H.NO_POSE); assert.ok(H.switchPose(H.SWITCH_S / 2).roll > 2);
  const gun = newGun(), ctx = context(); await hold(gun, "/draw.glb", pistol());
  const y = () => { gun.frame(ctx); return gun.holder.position.y; }, low = y(); for (let i = 0; i < 90; i++) y(); const up = y(); assert.ok(up - low > .15, `${low} to ${up}`);
  for (let i = 0; i < 9; i++) { gun.show(false); gun.show(true); y(); } assert.ok(y() < up - .1);
  gun.pull(true, ctx); gun.pull(false, ctx); assert.equal(gun.state.shots, 1, "the shot goes at once"); assert.ok(gun.drawn >= H.DRAW_S);
  for (let i = 0; i < 90; i++) y(); near(y(), up, .01);
  const { useBallistics } = await import("../src/features/play/ballistics.ts"), id = gun.gunId(), was = gun.settings();
  useBallistics.setState((b) => ({ guns: { ...b.guns, [id]: { ...was, mode: was.mode === "Auto" ? "Semi" : "Auto" } } }));
  const turn = gun.holder.quaternion.clone(); let most = 0; for (let i = 0; i < 40; i++) { y(); most = Math.max(most, turn.angleTo(gun.holder.quaternion)); }
  assert.ok(most > .06, `the fire switch tips the gun, ${most}`); assert.ok(turn.angleTo(gun.holder.quaternion) < .02, "and it comes back");
  gun.show(false); gun.show(true); ctx.dt = 0; y(); y(); const held = y(); near(held, up, .01); gun.dispose();
});

/* ---- 4 and 5. rounds that count */
test("a stopped round does a share, a quarter at most; iron and stone feel nothing", () => {
  near(stoppedShare(1, 2, "bull"), .125); assert.ok(stoppedShare(1.999, 2, "bull") < .25 && stoppedShare(1.999, 2, "bull") > .249);
  for (const [f, h] of [[2, 2], [3, 2], [0, 2], [-1, 2], [NaN, 2], [1, NaN], [1, 0]]) assert.equal(stoppedShare(f, h, "bull"), 0);
  for (const n of ["iron golem", "stone_giant", "iron_titan", "statue"]) assert.equal(stoppedShare(1, 4, n), 0, n);
  assert.ok(stoppedShare(1, hideOf(6, "flesh"), "giant") > 0);
});
const flat = () => new THREE.MeshStandardMaterial();
function body(id, z, tall, name = id, deep = .3) {
  const g = new THREE.Group(); g.name = name; g.position.set(0, 0, z);
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, tall, deep), flat()); m.name = "torso"; g.add(m); g.updateMatrixWorld(true);
  const took = []; return { id, name, root: g, alive: () => true, took, hurt: (dir, by, hit) => took.push({ dir, by, ...hit }) };
}
async function firing(name, list, extra = {}) {
  const gun = newGun(), ctx = context({ creatures: () => list, ...extra }); await hold(gun, `/${name}.glb`, pistol(), undefined, name);
  const pops = []; gun.popDamage = (n, zone, row) => pops.push([n, zone, row]);
  const shot = { impact: 1, damage: 40, bulletMm: 9, power: 1, canBurst: false, canBreakTusk: false, chipScale: 1, caliber: "9mm" };
  const fire = (o = {}, count = 1) => { gun.bodies = new ShotBodies(); gun.pellet(new THREE.Vector3(), new THREE.Vector3(0, 0, -1), ctx, name, 0, count, new THREE.Vector3(), { ...shot, ...o }); gun.bodies = null; };
  return { gun, fire, pops };
}
test("a 1911 hurts a tall flesh mob a little, a golem not at all", async () => {
  const bull = body("bull", -5, 5), s = await firing("M1911", [bull]); s.fire();
  const share = .25 / hideOf(5, "flesh"); assert.equal(bull.took.length, 1); assert.equal(bull.took[0].damage, Math.round(40 * share)); near(bull.took[0].by, bull.took[0].damage / 40);
  assert.ok(bull.took[0].damage > 0 && bull.took[0].damage <= 10 && !bull.took[0].burst); assert.deepEqual(s.pops, [[bull.took[0].damage, "Hide stopped round", 0]]); s.gun.dispose();
  const golem = body("golem", -5, 5, "iron golem"), t = await firing("M1911", [golem]); t.fire(); assert.equal(golem.took.length, 0); assert.deepEqual(t.pops, [[0, "Hide stopped round", 0]]); t.gun.dispose();
});
test("a round goes on through bodies with less, three at most, each once", async () => {
  const line = [1, 2, 3, 4].map((n) => body("p" + n, -2 * n, 1.8)), s = await firing("AWM", line); s.fire({ impact: 6, damage: 100 });
  assert.deepEqual(line.map((b) => b.took.length), [1, 1, 1, 0]); const d = line.slice(0, 3).map((b) => b.took[0].damage); assert.ok(d[0] > d[1] && d[1] > d[2] && d[2] > 0, d.join());
  assert.deepEqual(s.gun.hits.map((h) => h.id), ["p1", "p2", "p3"]); assert.deepEqual(s.pops.map((p) => p[2]), [0, 1, 2]); assert.deepEqual(s.pops.map((p) => p[0]), d); s.gun.dispose();
});
test("weak rounds stay in the first body; a shotgun's pellets and a stopped round stop as before", async () => {
  for (const [o, count, tall] of [[{ impact: .1 }, 1, 1.8], [{ impact: 6 }, 10, 1.8], [{ impact: 1 }, 1, 6]]) {
    const two = [body("a", -2, tall), body("b", -4, 1.8)], s = await firing("M1911", two); s.fire(o, count); assert.equal(two[1].took.length, 0, JSON.stringify([o, count, tall])); assert.equal(s.gun.hits.length, 1); s.gun.dispose();
  }
  assert.ok(G.powerPast("villager", 1, .3) > G.powerPast("villager", 1, .6)); assert.equal(G.powerPast("villager", 1, 4), 0); assert.equal(G.powerPast("x", NaN, 1), 0);
  near(G.pathThrough(new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1)), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)), 2);
});

/* ---- 6. one posed skin a shell */
function skinned(tris = 4000) {
  const g = new THREE.CylinderGeometry(.4, .4, 2, tris / 2 / 10, 10, true), n = g.attributes.position.count, si = [], sw = [];
  for (let i = 0; i < n; i++) { const w = THREE.MathUtils.clamp(g.attributes.position.getY(i) + .5, 0, 1); si.push(0, 1, 0, 0); sw.push(1 - w, w, 0, 0); }
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  const a = new THREE.Bone(), b = new THREE.Bone(); a.add(b); const m = new THREE.SkinnedMesh(g, flat()); m.name = "skin"; m.add(a); const top = new THREE.Group(); top.add(m); top.position.z = -4; top.updateMatrixWorld(true); m.bind(new THREE.Skeleton([a, b]));
  return { top, m, b };
}
test("the posed copy answers exactly as the old way, still and moving", () => {
  const { top, m, b } = skinned(), bodies = new ShotBodies(), any = () => true, plain = m.getVertexPosition; let met = 0;
  for (let pose = 0; pose < 4; pose++) {
    b.rotation.set(pose * .3, 0, pose * .4); bodies.touched(); const got = bodies.box(top);
    const old = new THREE.Box3(); m.computeBoundingBox(); m.computeBoundingSphere(); old.setFromObject(top); assert.ok(old.equals(got));
    for (let i = 0; i < 12; i++) {
      const ray = new THREE.Raycaster(new THREE.Vector3((i % 4 - 1.5) * .2, (i / 12 - .5) * 2, 0), new THREE.Vector3(0, 0, -1), .05, 150), one = castNearest(ray, [top], any), two = bodies.cast(ray, top, any);
      assert.equal(!!one, !!two); if (!one) continue; met++;
      assert.deepEqual([two.distance, two.point.toArray(), two.object, two.faceIndex, two.face.normal.toArray(), two.uv.toArray()], [one.distance, one.point.toArray(), one.object, one.faceIndex, one.face.normal.toArray(), one.uv.toArray()]);
    }
  }
  assert.ok(met > 20); assert.equal(m.getVertexPosition, plain); assert.ok(!Object.hasOwn(m, "getVertexPosition"));
});
test("ten pellets pose the skin once; a changed shape or bone is posed again", () => {
  const { top, m, b } = skinned(), bodies = new ShotBodies(), ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, 0, -1)), n = m.geometry.attributes.position.count;
  let asked = 0; const real = THREE.SkinnedMesh.prototype.applyBoneTransform; THREE.SkinnedMesh.prototype.applyBoneTransform = function (...a) { asked++; return real.apply(this, a); };
  try {
    bodies.box(top); for (let i = 0; i < 10; i++) { bodies.cast(ray, top, () => true); bodies.touched(); bodies.box(top); } assert.equal(asked, n);
    b.position.x = .1; b.updateMatrixWorld(true); bodies.cast(ray, top, () => true); assert.equal(asked, 2 * n);
    const p = m.geometry.attributes.position; p.setX(0, p.getX(0) + .01); p.needsUpdate = true; bodies.cast(ray, top, () => true); assert.equal(asked, 3 * n);
  } finally { THREE.SkinnedMesh.prototype.applyBoneTransform = real; }
  const time = (f) => { const t = performance.now(); for (let i = 0; i < 10; i++) f(); return performance.now() - t; }, was = time(() => castNearest(ray, [top], () => true)), fresh = new ShotBodies(), now = time(() => fresh.cast(ray, top, () => true));
  console.log(`# ten pellets at a 4,000 triangle skin: ${was.toFixed(1)} ms before, ${now.toFixed(1)} ms now`);
});

/* ---- 7. the preview's sights */
test("an untouched gun previews with Play's rear shrink; a tuned one keeps its look", () => {
  for (const n of ["M1911", "M16A2", "Ballista"]) assert.equal(A.previewAdsPersp({}, n), A.defaultAdsPersp(n));
  assert.equal(A.previewAdsPersp({}, "M16A2", true), 0); assert.equal(A.previewAdsPersp({ fpScale: 1.2 }, "M16A2"), .74);
  assert.equal(A.previewAdsPersp({ adsPersp: .3 }, "M16A2"), .3); assert.equal(A.previewAdsPersp({ adsPersp: 0 }, "M16A2"), 0); assert.equal(A.previewAdsPersp({ adsSize: .8 }, "M16A2"), 0);
});

/* ---- 8. the muzzle */
function canned() {
  const s = new THREE.Group(); box("g_barrel", 0, .4, .02, .04, -.01, .01, s); box("g_receiver", -.3, .1, -.02, .05, -.02, .02, s); box("g_trigger", -.05, -.03, -.03, -.01, -.005, .005, s); const can = new THREE.Group(); can.name = "a_muzzle"; s.add(can); box("tube", .4, .6, .01, .05, -.02, .02, can); return { s, can };
}
test("the muzzle is the end of what is on the gun now", () => {
  const { s, can } = canned(), at = () => { const b = shownBoxes(s); return muzzleNow(b.all, b.parts, b.can); };
  near(at()[0], .6, 1e-6); can.visible = false; near(at()[0], .4, 1e-6); can.visible = true; near(at()[0], .6, 1e-6); assert.equal(shownBoxes(pistol()), null);
});
test("taking the silencer off in Play moves the flash, not the grip or the sights", async () => {
  const { setOff } = await import("../src/features/models/anvil/tune.ts"), { s } = canned(), gun = newGun(), url = "/canned.glb"; await hold(gun, url, s, undefined, "M16A2");
  const on = gun.info().fit; near(on.muzzle[0], .6, 1e-6); setOff(url, "muzzle", true); const off = gun.info().fit; near(off.muzzle[0], .4, 1e-6); near(gun.flash.position.x, .4, 1e-6);
  for (const k of ["grip", "off", "sight", "port", "scale"]) assert.deepEqual(off[k], on[k], k); setOff(url, "muzzle", false); near(gun.info().fit.muzzle[0], .6, 1e-6); gun.dispose();
});

/* ---- a real sniper, when J's library is here (read only) */
const lib = process.env.LANTERN_LIVE ?? "C:/Users/Josh/Documents/LanternLive", awm = ["1_1", "1_2", "1_3", "2_1"].map((n) => `${lib}/creatures/arsenal/arsenal_awm_${n}.glb`).filter(existsSync);
test("a real AWM's empty reload leaves the hand on the grip until the magazine is in", { skip: !awm.length && "no AWM here" }, async () => {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js"); globalThis.self = globalThis; globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
  for (const file of awm) {
    const { scene, animations } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, ""), gun = newGun(), ctx = context(), url = "/" + file.split("/").pop(); await hold(gun, url, scene, animations, "AWM");
    /* where the right fist is really sent, against the knob */
    let sent = null; const reach = gun.right.reach.bind(gun.right); gun.right.reach = (at, ...a) => { sent = at.clone(); return reach(at, ...a); };
    for (let i = 0; i < 60; i++) gun.frame(ctx);
    gun.state.mag = 0; gun.state.chambered = false; gun.state.slideLocked = true; assert.ok(gun.reload()); const m = gun.marks.g_reload_empty, gaps = [];
    for (let t = 0; gun.state.busy() && t < 600; t++) { gun.frame(ctx); gaps.push([gun.actions.get(gun.playing)?.time ?? 0, sent.distanceTo(gun.follow.boltHandle(false).applyMatrix4(gun.holder.matrix))]); }
    const close = Math.min(...gaps.map((g) => g[1])), far = Math.max(...gaps.map((g) => g[1])), held = gaps.filter((g) => g[1] < close + (far - close) * .2).map((g) => g[0]);
    console.log(`# ${file.split("/").pop()}: ${gun.follow.boltSide} bolt, magazine in ${m.mag_in.toFixed(2)}, home ${m.slide_home.toFixed(2)}, fist at the knob ${held[0].toFixed(2)} to ${held.at(-1).toFixed(2)} s (${(close * 100).toFixed(1)} cm, else up to ${(far * 100).toFixed(1)} cm)`);
    assert.ok(held.length && held[0] >= m.mag_in && held.at(-1) <= m.slide_home + .25); gun.dispose();
  }
});
