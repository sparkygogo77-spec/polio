/**
 * LIVE-20R: a held model pushed out of the open eight is freed only when its last copy goes, once however often a copy is
 * let go of; and a frame's questions about a gun cost one update of its matrices, with the same answers.
 *
 *   node --import ./tests/lib/ts-resolve.mjs tests/held-item-refcount.mjs
 *
 * Covers: src/features/models/held/item.ts, src/features/models/held/hands.ts, src/features/models/held/man.ts, src/features/play/gun.ts,
 *   src/features/models/held/view.ts, src/features/play/chargeRig.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Follow, HeldCopy, loadHeld } from "../src/features/models/held/item.ts";
import { FpHands, gunArms, scaleWorldGun } from "../src/features/models/held/hands.ts";
import { setOneHanded } from "../src/features/models/held/handling.ts";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { HeldMan } = await import("../src/features/models/held/man.ts");
const { GunPlay } = await import("../src/features/play/gun.ts");

globalThis.ImageData ??= class {};
globalThis.document ??= { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
setOneHanded(false);

/* ---- eviction ---- */
const freed = new Map();
GLTFLoader.prototype.loadAsync = async (url) => {
  const seen = { geometry: 0, material: 0, map: 0 }; freed.set(url, seen);
  const map = new THREE.Texture(), material = new THREE.MeshStandardMaterial({ map }), geometry = new THREE.BoxGeometry();
  for (const [k, o] of Object.entries({ geometry, material, map })) o.addEventListener("dispose", () => seen[k]++);
  const scene = new THREE.Group(); scene.add(new THREE.Mesh(geometry, material));
  return { scene, animations: [] };
};
const NONE = { geometry: 0, material: 0, map: 0 }, ONCE = { geometry: 1, material: 1, map: 1 };
const settle = () => new Promise((r) => setTimeout(r, 0));
let n = 0;
/** Opens eight others, so everything opened before is pushed out. */
const pushOut = async () => { for (let i = 0; i < 8; i++) await loadHeld(`/other-${n++}.glb`, "thing"); await settle(); };

test("a model in use is pushed out but freed only with its last copy, once", async () => {
  const m = await loadHeld("/used.glb", "thing"), seen = freed.get("/used.glb"), a = new HeldCopy(m), b = new HeldCopy(m);
  assert.equal(m.refs, 2);
  await pushOut();
  assert.equal(m.evicted, true);
  assert.deepEqual(seen, NONE);
  a.dispose(); a.dispose(); a.dispose();
  assert.equal(m.refs, 1, "letting go of one copy again does not count for the other");
  assert.deepEqual(seen, NONE);
  b.dispose();
  assert.equal(m.refs, 0);
  assert.deepEqual(seen, ONCE);
  a.dispose(); b.dispose();
  assert.equal(m.refs, 0);
  assert.deepEqual(seen, ONCE);
});

test("a model nobody holds: kept while open, freed when pushed out", async () => {
  const m = await loadHeld("/idle.glb", "thing"), seen = freed.get("/idle.glb"), c = new HeldCopy(m);
  c.dispose();
  assert.deepEqual(seen, NONE);
  assert.equal(await loadHeld("/idle.glb", "thing"), m);
  await pushOut();
  assert.deepEqual(seen, ONCE);
});

/* ---- one matrix update ---- */
const FIT = { long: false, scale: 1, grip: [0, -0.05, 0], off: [0.1, 0, 0], sight: [0, 0.1, 0], muzzle: [0.4, 0.05, 0] };
const clip = (name) => new THREE.AnimationClip(name, 1, []);
/** A gun whose body, magazine and bolt have all moved, under a parent that has too. */
function moved(root) {
  const at = (name) => root.getObjectByName(name);
  at("g_root").position.set(0.02, 0.03, -0.01); at("g_root").rotation.z = 0.2;
  at("g_mag").position.y -= 0.2; at("g_bolt").position.x -= 0.05;
}
function gunScene() {
  const scene = new THREE.Group(), body = new THREE.Group(); body.name = "g_root"; scene.add(body);
  const add = (name, size, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial()); m.name = name; m.position.set(x, y, 0); body.add(m); };
  add("g_mag", [0.05, 0.2, 0.05], 0, -0.1); add("g_bolt", [0.1, 0.04, 0.03], 0.1, 0.08);
  return scene;
}
const model = (clips = [clip("g_reload"), clip("g_inspect")]) => ({ url: "/gun.glb", kind: "gun", scene: gunScene(), clips, all: new THREE.Box3(), gun: FIT, wrist: 0 });
/** Counts the updates that go down through all of the gun's parts. */
function spy(root) {
  const was = root.updateWorldMatrix, c = { n: 0 };
  root.updateWorldMatrix = function (up, down, ...rest) { if (down) c.n++; return was.call(this, up, down, ...rest); };
  return c;
}
const near = (a, b, what) => assert.ok(a.distanceTo(b) < 1e-9, `${what}: ${a.toArray()} is not ${b.toArray()}`);

test("one refresh serves every question, with the answers each would give by itself", () => {
  const parent = new THREE.Group(), root = gunScene(); parent.add(root);
  const f = new Follow(root, () => "g_reload");
  moved(root); parent.position.set(3, 2, 1); parent.rotation.y = 0.7;
  const c = spy(root);
  const ask = (dirty) => [f.now(FIT.grip, dirty), f.now(FIT.off, dirty), f.magazinePalm(dirty), f.boltHandle(dirty), f.boltWork(0.5, dirty).point, f.magOut(dirty)];
  f.refresh(); const batch = ask(false);
  assert.equal(c.n, 1);
  const alone = ask(true);
  assert.ok(c.n > 2, "asked one by one, each updates");
  batch.forEach((v, i) => near(v, alone[i], `question ${i}`));
});

const arm = () => ({ group: new THREE.Group(), reach(v) { this.at = v.clone(); } });
test("gunArms by itself (as Play calls it): one update, the same hands as a gun that updates each time", () => {
  const root = gunScene(), f = new Follow(root, () => "g_reload"); moved(root);
  const run = (on) => { const r = arm(), l = arm(); gunArms(r, l, new THREE.Group(), FIT, on, 0, 0.6, 0, undefined, null, 0.85); return [r.at, l.at]; };
  const c = spy(root), one = run(f);
  assert.equal(c.n, 1);
  const each = run({ now: (p) => f.now(p), magazinePalm: () => f.magazinePalm(), boltHandle: () => f.boltHandle() });
  assert.ok(c.n > 3);
  one.forEach((v, i) => near(v, each[i], i ? "left" : "right"));
});

test("FpHands.pose: one update a frame, the hands on the gun as it is drawn", () => {
  const hands = new FpHands(), copy = new HeldCopy(model()); hands.hold(copy);
  const c = spy(copy.root);
  for (const name of ["g_reload", "g_inspect"]) {
    copy.shot.play(name, true); copy.shot.step(0.5); moved(copy.root);
    let right; const was = hands.right.reach; hands.right.reach = function (v, ...rest) { right = v.clone(); return was.call(this, v, ...rest); };
    c.n = 0; hands.pose({ dt: 1 / 60, aim: 0 });
    assert.equal(c.n, 1, name);
    /* the inspect puts the body back after the clip: an update made before that would leave the hand behind */
    if (!copy.follow.boltWork(0.5)) near(right, copy.follow.now(FIT.grip).applyMatrix4(hands.holder.matrix), name);
    hands.right.reach = was;
  }
  const at = copy.root.getObjectByName("g_root").position; assert.equal(at.length(), 0, "the inspect did put the body back");
  hands.dispose();
});

test("scaleWorldGun: one update, still good for the muzzle after the gun is resized", () => {
  const item = new HeldCopy(model()), pivot = new THREE.Group(), upper = new THREE.Group(); upper.add(pivot); pivot.add(item.root);
  item.shot.play("g_reload", true); moved(item.root);
  const left = { root: new THREE.Group(), reach(v) { this.at = v.clone(); }, miss: () => 0 }, man = { item, body: { left, upper }, miss: {} };
  const c = spy(item.root);
  scaleWorldGun(man, 1, 0.5, 1.4);
  assert.equal(c.n, 1);
  assert.ok(left.at, "the support hand was sent");
  const muzzle = item.follow.now(FIT.muzzle, false);
  assert.equal(c.n, 1);
  near(muzzle, item.follow.now(FIT.muzzle), "muzzle");
});

/** Makes every question update for itself, as before: what the hands are checked against. */
function eachTime(f) {
  for (const [k, at] of [["now", 1], ["magazinePalm", 0], ["boltHandle", 0], ["boltWork", 1], ["magOut", 0]]) {
    const was = f[k]; f[k] = function (...a) { a[at] = true; return was.apply(this, a); };
  }
  f.refresh = () => {};
}

test("HeldMan.pose: one update a frame, his hands where they were", () => {
  const run = (old) => {
    const man = new HeldMan(), copy = new HeldCopy(model()); man.hold(copy); if (old) eachTime(copy.follow);
    const c = spy(copy.root), out = [];
    /* a reload with its magazine out, then none: the left hand asks for the magazine, then for the barrel */
    for (const name of ["g_reload", "g_inspect"]) {
      copy.shot.play(name, true); copy.shot.step(0.5); moved(copy.root); c.n = 0;
      const was = [man.body.right.reach, man.body.left.reach];
      man.body.right.reach = function (v, ...r) { out.push(v.clone()); return was[0].call(this, v, ...r); };
      man.body.left.reach = function (v, ...r) { out.push(v.clone()); return was[1].call(this, v, ...r); };
      man.pose({ dt: 1 / 60, speed: 0, aim: 1 });
      [man.body.right.reach, man.body.left.reach] = was;
      out.push(c.n);
    }
    man.dispose(); return out;
  };
  const now = run(false), before = run(true);
  assert.equal(now.length, 6, "both hands were sent, both times");
  assert.deepEqual([now[2], now[5]], [1, 1]);
  assert.ok(before[2] > 1 && before[5] > 1);
  for (const i of [0, 1, 3, 4]) near(now[i], before[i], `hand ${i}`);
});

/** A frame of the real Play with this gun: its updates and where both hands went, frame by frame. */
async function play(name, tracks, move, old) {
  const gun = new GunPlay(), url = `/models/${name}.glb`, scene = gunScene();
  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.04), new THREE.MeshStandardMaterial()); pump.name = "g_pump"; pump.position.set(0.25, 0, 0);
  if (name === "shotgun") scene.children[0].add(pump);
  const clips = [clip("g_idle"), new THREE.AnimationClip(move, 2, tracks)];
  gun.cache.set(url, Promise.resolve({ scene, clips })); gun.show(true); gun.setTake(name, url);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(gun.model && gun.follow);
  if (old) eachTime(gun.follow);
  const ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, 0.01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
  const c = spy(gun.model), counts = [], hands = [], played = new Set();
  gun.playMove(move);
  for (let i = 0; i < 100; i++) { c.n = 0; gun.frame(ctx); counts.push(c.n); played.add(gun.playing); hands.push(gun.right.group.position.clone(), gun.left.group.position.clone()); }
  const out = { counts, hands, pump: !!gun.pumpRest, timed: gun.marks[move]?.mag_in !== undefined, played };
  gun.dispose(); return out;
}
const slideTo = (name, times, xs, [y, z] = [0, 0]) => new THREE.VectorKeyframeTrack(`${name}.position`, times, xs.flatMap((x) => [x, y, z]));
const magDrop = () => new THREE.VectorKeyframeTrack("g_mag.position", [0, 0.4, 0.8, 1.2, 2], [0, -0.1, 0, 0, -0.1, 0, 0, -0.4, 0, 0, -0.1, 0, 0, -0.1, 0]);
for (const [what, name, move, tracks] of [
  ["a timed reload", "pistol", "g_reload", () => [magDrop(), slideTo("g_bolt", [0, 1.4, 1.6, 1.8, 2], [0.1, 0.1, 0.04, 0.1, 0.1], [0.08, 0])]],
  ["a pump shotgun", "shotgun", "g_fire", () => [slideTo("g_pump", [0, 0.5, 1, 2], [0.25, 0.15, 0.25, 0.25])]],
]) test(`Play, ${what}: one update a frame, the hands where they were`, async () => {
  const now = await play(name, tracks(), move, false), before = await play(name, tracks(), move, true);
  assert.ok(now.played.has(move), [...now.played].join());
  assert.equal(name === "shotgun" ? now.pump : now.timed, true, "the path meant to be tested is the one that ran");
  assert.deepEqual([...new Set(now.counts)], [1]);
  assert.ok(Math.min(...before.counts) > 1, `before: ${[...new Set(before.counts)]}`);
  now.hands.forEach((v, i) => near(v, before.hands[i], `frame ${i >> 1}`));
});

/* ---- LIVE-20R2: the pose and the resize together, as the held view and the over-the-shoulder view run them ---- */
const { HeldStage } = await import("../src/features/models/held/view.ts");
const { ChargeRig } = await import("../src/features/play/chargeRig.ts");
const { HandMotion } = await import("../src/features/play/hand.ts");
const { Recoil } = await import("../src/features/play/gunRules.ts");
const { setValue } = await import("../src/features/models/anvil/tune.ts");
const { computeThirdPersonSlidePose } = await import("../src/features/play/slidePose.ts");

/** Counts every full pass that reaches the gun's parts, whoever starts it (the gun, the man, the world) and either way. */
function passes(copy) {
  const leaf = copy.root.getObjectByName("g_bolt"), c = { n: 0 }, { updateMatrixWorld, updateWorldMatrix } = leaf;
  leaf.updateMatrixWorld = function (...a) { c.n++; return updateMatrixWorld.apply(this, a); };
  leaf.updateWorldMatrix = function (up, down, ...a) { if (down) c.n++; return updateWorldMatrix.call(this, up, down, ...a); };
  return c;
}
const SIZES = [[1, 1], [0.5, 1], [1, 1.4], [1.5, 0.8]];
/** Where everything ended up: both arms, the gun, and how far each fist is from its place. */
const stance = (man) => [man.body.left, man.body.right].flatMap((a) => [...a.root.quaternion.toArray(), ...a.fore.quaternion.toArray()])
  .concat(man.item.root.position.toArray(), man.item.root.scale.toArray(), man.miss.right, man.miss.left);
const same = (a, b, what) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${what}, number ${i}: ${v} is not ${b[i]}`));

test("pose and resize together: one pass, everything where pose then scaleWorldGun put it", () => {
  assert.ok(computeThirdPersonSlidePose(1, true).blend > 0, "the slide does move the arms");
  for (const [tpScale, tpWidth] of SIZES) for (const long of [false, true]) {
    const run = (together) => {
      const man = new HeldMan(), m = model(); m.gun = { ...FIT, long, off: long ? [0.45, 0, 0] : FIT.off };
      const copy = new HeldCopy(m), out = []; man.hold(copy);
      const c = passes(copy);
      for (const [name, aim, slide] of [["", 0, 0], ["", 0.2, 0], ["", 1, 0], ["g_reload", 1, 0], ["g_reload", 0, 0], ["g_inspect", 0.6, 0], ["", 0, 1], ["", 1, 1], ["", 0, 0]]) for (let i = 0; i < 3; i++) {
        if (name) { copy.shot.play(name, true); moved(copy.root); } else copy.shot.rest();
        const frame = { dt: 1 / 60, speed: 2, aim, slide, pitch: 0.2 };
        c.n = 0;
        if (together) man.pose({ ...frame, tpScale, tpWidth }); else { man.pose(frame); scaleWorldGun(man, aim, tpScale, tpWidth); }
        out.push({ n: c.n, at: stance(man), what: `${tpScale} x ${tpWidth} ${long ? "rifle" : "pistol"} ${name || "rest"} aim ${aim} slide ${slide} #${i}` });
      }
      man.dispose(); return out;
    };
    const now = run(true), before = run(false);
    now.forEach((f, i) => { assert.equal(f.n, 1, f.what); same(f.at, before[i].at, f.what); });
    if (tpScale !== 1 || tpWidth !== 1) assert.ok(before.every((f) => f.n > 1), "apart, they pass over the gun twice");
  }
});

test("the held view's own frame: one pass over his gun, also as it fires with its flash at the muzzle", () => {
  for (const [i, [tpScale, tpWidth]] of SIZES.entries()) {
    const m = { ...model([clip("g_fire")]), url: `/view-size-${i}.glb` }, man = new HeldMan(), hands = new FpHands(), copy = new HeldCopy(m);
    setValue(m.url, "gun", "tpScale", tpScale); setValue(m.url, "gun", "tpWidth", tpWidth);
    man.hold(copy); hands.hold(new HeldCopy(m));
    const fire = { id: "fire", clip: "g_fire", loop: true, aim: true };
    const st = Object.assign(Object.create(HeldStage.prototype), {
      model: m, now: fire, queue: [fire], at: 0, clock: 0, t: 0, worn: null, aim: 1, walk: 0, slow: 0, gone: 0, gate: 0, yaw: 0, pitch: 0, swing: -1, previewPose: null, shells: [],
      drive: { on: false, walk: 0, side: 0, aim: false }, push: { at: 1, by: 0 }, me: { x: 0, y: 0, z: 0 }, lavaMat: null, sunDisc: null, alone: null, place() {},
      copies: () => [copy], board: { step() {} }, recoil: new Recoil(), motion: new HandMotion(), man, hands, flash: new THREE.PointLight(), glow: new THREE.PointLight(), fistLight: new THREE.PointLight(),
    });
    const c = passes(copy);
    for (let f = 0; f < 4; f++) { moved(copy.root); c.n = 0; st.step(1 / 60); assert.equal(c.n, 1, `${tpScale} x ${tpWidth}, frame ${f}`); }
    assert.ok(st.flash.intensity > 0, "it is firing");
    near(copy.root.scale, new THREE.Vector3(tpScale, tpScale * tpWidth, tpScale * tpWidth), "size");
    if (tpScale !== 1 || tpWidth !== 1) near(st.flash.position, copy.root.localToWorld(copy.follow.now(FIT.muzzle)), "flash");
    man.dispose(); hands.dispose();
  }
});

test("over the shoulder: one pass a frame with the muzzle and the port asked for, and the answers right", () => {
  for (const [i, [tpScale, tpWidth]] of SIZES.entries()) {
    const url = `/rig-size-${i}.glb`, man = new HeldMan(), scene = new THREE.Scene(), hold = () => { const h = new HeldCopy({ ...model(), url }); man.hold(h); return h; };
    setValue(url, "gun", "tpScale", tpScale); setValue(url, "gun", "tpWidth", tpWidth);
    let copy = hold(), c = passes(copy); scene.add(man.root);
    const rig = Object.assign(Object.create(ChargeRig.prototype), { host: { scene3: scene, player: { pos: [3, 1, -2] } }, man, manUrl: url, manStarts: -1, manClip: "", manAt: new THREE.Vector3(NaN, 0, 0), manLast: 0, manSpeed: 0, wake() {} });
    const kit = { frozen: false, slideBlend: 0, pose: null, gun: { outside: null }, mirror: () => ({ url, name: "gun", clip: "", loop: false, starts: 0, aim: 1, swing: 0 }) };
    const flyer = { dir: () => new THREE.Vector3(0.6, 0.1, -0.8).normalize() };
    const points = [FIT.muzzle, [0.05, 0.08, 0.02], FIT.muzzle];
    /** What asking the whole man to update each time gives, as it was done before. */
    const slow = (p) => { man.root.updateMatrixWorld(true); return copy.root.localToWorld(copy.follow.now([...p])); };
    for (let f = 0; f < 3; f++) {
      moved(copy.root); rig.host.player.pos[0] += 0.1; c.n = 0;
      rig.manFrame(kit, flyer);
      const got = points.map((p) => kit.gun.outside(p));
      assert.equal(c.n, 1, `${tpScale} x ${tpWidth}, frame ${f}`);
      got.forEach((v, k) => near(v, slow(points[k]), `point ${k}`));
    }
    /* a gun that came into his hands after the pose: brought up to date once, on the first question */
    copy = hold(); moved(copy.root); c = passes(copy);
    const got = points.map((p) => kit.gun.outside(p));
    assert.equal(c.n, 1);
    got.forEach((v, k) => near(v, slow(points[k]), `new gun, point ${k}`));
    man.hold(null);
    assert.equal(kit.gun.outside(FIT.muzzle), null);
    man.dispose();
  }
});
