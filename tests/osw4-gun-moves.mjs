// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw4-gun-moves.mjs
// Covers: src/features/play/gun.ts, src/features/play/kit.ts, src/features/play/handMoves.ts, src/features/play/lookOver.ts, src/features/play/InHandPartRateOverlay.tsx, src/features/play/PlayBar.tsx, src/features/play/doomBeamLab.ts, src/features/play/debris.ts, src/features/play/chargeRig.ts, src/features/models/fly.ts, src/features/models/ViewBar.tsx, src/features/models/held/hands.ts, src/features/models/held/handPlace.ts, src/features/models/held/man.ts, src/features/models/held/view.ts, src/features/sandrounds/RoundUi.tsx
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const G = await import("../src/features/play/gun.ts");
const L = await import("../src/features/play/lookOver.ts");
const H = await import("../src/features/play/handMoves.ts");
const { PlayKit } = await import("../src/features/play/kit.ts");
const { Flyer, FLY_SPEED } = await import("../src/features/models/fly.ts");
const { SpentCases, ChipVolume } = await import("../src/features/play/debris.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");
const { DoomBeamLab } = await import("../src/features/play/doomBeamLab.ts");
const { materialOf } = await import("../src/features/play/shred.ts");
const { SlideMotion, stepTitanfallSlide } = await import("../src/features/play/modPhysics.ts");
const { setOff } = await import("../src/features/models/anvil/tune.ts");
const { useBallistics } = await import("../src/features/play/ballistics.ts");
const near = (a, b, e = 1e-6, why = "") => assert.ok(Math.abs(a - b) <= e, `${why} ${a} is not ${b}`);
const tick = () => new Promise((r) => setTimeout(r));

/** Canvas painting stubbed while `make` runs. */
function painted(make) {
  const was = [globalThis.ImageData, globalThis.document];
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  try { return make(); } finally { [globalThis.ImageData, globalThis.document] = was; if (!was[0]) delete globalThis.ImageData; if (!was[1]) delete globalThis.document; }
}
const context = (o = {}) => ({ dt: 1 / 120, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 }, ...o });
const box = (name, x0, x1, y0, y1, z0, z1, to) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshStandardMaterial()); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.name = name; to.add(m); return m; };
const clips = () => [new THREE.AnimationClip("idle", 1, []), new THREE.AnimationClip("fire", .3, [])];
function pistol() {
  const s = new THREE.Group(); box("slide", -.1, .1, .02, .06, -.01, .01, s); box("grip", -.08, -.04, -.08, .02, -.01, .01, s);
  for (const [name, x] of [["a_muzzle", .12], ["a_rail", .06]]) { const g = new THREE.Group(); g.name = name; s.add(g); box(name + "_box", x, x + .06, name === "a_rail" ? 0 : .03, name === "a_rail" ? .02 : .05, -.01, .01, g); }
  return s;
}
const give = (gun, url, scene = pistol()) => { gun.cache.set(url, Promise.resolve({ scene, clips: clips() })); return scene; };
async function held(url) { const gun = painted(() => new G.GunPlay()), ctx = context(), scene = give(gun, url); gun.show(true); gun.setTake("M1911", url); await tick(); for (let i = 0; i < 90; i++) gun.frame(ctx); return { gun, ctx, scene }; }

/* ---- 1. the list and the gun */
const over = (a, b) => a.left < b.right - 1e-6 && b.left < a.right - 1e-6 && a.top < b.bottom - 1e-6 && b.top < a.bottom - 1e-6;
const boxes = (p) => ({ list: { left: p.list.left, top: p.list.top, right: p.list.left + p.list.width, bottom: p.list.top + p.list.height }, gun: { left: p.gun.x - p.gun.size / 2, right: p.gun.x + p.gun.size / 2, top: p.gun.y - p.gun.size / 2, bottom: p.gun.y + p.gun.size / 2 } });
test("the parts list never covers the gun, and both stay in the view", () => {
  const edges = [[8, 8, 90, 120], [190, 8, 60, 128], [190, 60, 300, 128], [8, 400, 60, 120], [0, 0, 0, 0]];
  for (const [w, h] of [[1500, 900], [1100, 700], [700, 900]]) for (const [left, right, top, bottom] of edges) {
    const p = L.placeParts({ w, h, left, right, top, bottom }), b = boxes(p), why = JSON.stringify([w, h, left, right, top, bottom, p]);
    assert.ok(!over(b.list, b.gun), why);
    for (const r of [b.list, b.gun]) assert.ok(r.left >= -1e-6 && r.top >= -1e-6 && r.right <= w + 1e-6 && r.bottom <= h + 1e-6, why);
    assert.ok(p.list.width >= 200 && p.list.height >= 199 && p.gun.size > 0, why);
  }
  const at = (w, h, left = 8, right = 8) => L.placeParts({ w, h, left, right, top: 90, bottom: 120 });
  assert.equal(at(1500, 900).side, "left"); assert.equal(at(1500, 900, 300, 8).side, "right", "the side with more room");
  assert.notEqual(at(1100, 700).side, "under"); assert.equal(at(700, 900).side, "under");
  assert.equal(at(1500, 900).spot.fit, 1, "with room for it the gun keeps its size");
  for (const bad of [{ w: 0, h: 0 }, { w: NaN, h: 5, left: -3 }, { w: 300, h: 200, left: 900, right: 900, top: 900, bottom: 900 }])
    for (const n of Object.values(L.placeParts(bad).spot)) assert.ok(Number.isFinite(n));
});
test("the gun really comes to rest inside the square kept for it", async () => {
  const { gun, ctx } = await held("/spot.glb");
  for (const [w, h] of [[1500, 900], [1100, 700], [700, 900]]) {
    const p = L.placeParts({ w, h, left: 8, right: 8, top: 90, bottom: 120 }), kit = { lookOver: null }, back = L.floatHeld(kit);
    kit.lookOver = { ...L.turnOver(kit.lookOver, 0, 0), at: p.spot }; gun.over = kit.lookOver;
    for (let i = 0; i < 400; i++) gun.frame(ctx);
    const cam = new THREE.PerspectiveCamera(70, w / h, .01, 20), b = boxes(p).gun, v = new THREE.Vector3(); gun.handScene.updateMatrixWorld(true);
    gun.model.traverse((o) => { if (!o.isMesh) return; const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      assert.ok(x > b.left - 2 && x < b.right + 2 && y > b.top - 2 && y < b.bottom + 2, `${w}x${h}: ${x},${y} in ${JSON.stringify(b)}`);
    } });
    back(); gun.over = null; for (let i = 0; i < 200; i++) gun.frame(ctx);
  }
  assert.deepEqual(L.zoomOver(L.turnOver({ yaw: 0, pitch: 0, zoom: 1, at: { x: 1, y: 2, fit: .5 } }, 4, 4), 0).at, { x: 1, y: 2, fit: .5 }, "a drag keeps the place");
  gun.dispose();
});

test("the rating panel steps aside for the list, and the hotbar does not lift for it", () => {
  const read = (f) => readFileSync(new URL("../src/features/play/" + f, import.meta.url), "utf8");
  /* the panel is the view's sibling: a rule for what is inside the view would miss it */
  assert.ok(read("InHandPartRateOverlay.tsx").includes("[data-float-model]:has([data-inhand-parts]) ~ [data-rate-corner]{visibility:hidden!important}"));
  assert.match(read("PlayBar.tsx"), /LOOK_THROUGH = "[^"]*\[data-inhand-list\]/);
});

/* ---- 2 and 3. keys and hands */
function flying(kit) {
  globalThis.window = new EventTarget(); globalThis.document = Object.assign(new EventTarget(), { querySelector: () => null });
  const el = new EventTarget(), cam = new THREE.PerspectiveCamera(); cam.position.set(0, 2, 0);
  const f = new Flyer(el, () => {}); f.begin(cam, new THREE.Vector3(), "walk"); f.kit = kit;
  return { f, key: (code, o = {}) => window.dispatchEvent(Object.assign(new Event("keydown"), { code, repeat: false, ...o })), up: (code) => window.dispatchEvent(Object.assign(new Event("keyup"), { code })), wheel: (deltaY) => el.dispatchEvent(Object.assign(new Event("wheel"), { deltaY })), end() { f.end(); delete globalThis.window; delete globalThis.document; } };
}
test("G reaches a gun once a press, and nothing else you hold", () => {
  const got = []; let gun = true; const kit = { holdsGun: () => gun, holdsWorn: () => !gun, holdsPower: () => false, key: (c) => got.push(c), attack() {}, useUp() {} }, s = flying(kit);
  s.key("KeyG"); s.key("KeyG", { repeat: true }); s.key("KeyR"); assert.deepEqual(got, ["KeyG", "KeyR"]);
  gun = false; s.key("KeyG"); assert.deepEqual(got, ["KeyG", "KeyR"]); s.end();
});
test("the wheel changes speed only in the air, and each flight out of Play starts at the normal speed", () => {
  const s = flying(null), tap = () => { s.key("Space"); s.up("Space"); }, fly = () => { tap(); tap(); };
  for (let i = 0; i < 6; i++) s.wheel(-1); assert.equal(s.f.speed, FLY_SPEED);
  fly(); assert.equal(s.f.mode, "fly"); assert.equal(s.f.speed, FLY_SPEED); s.wheel(-1); near(s.f.speed, FLY_SPEED * 1.25);
  fly(); assert.equal(s.f.mode, "walk"); fly(); assert.equal(s.f.mode, "fly"); assert.equal(s.f.speed, FLY_SPEED);
  fly(); s.f.setMode("fly"); assert.ok(!s.f.play); s.wheel(-1); near(s.f.speed, FLY_SPEED * 1.25, 1e-6, "the free camera keeps its wheel"); s.end();
});
test("each hand move starts and ends at rest", () => {
  for (const t of [-1, 0, H.THROW_S, 9]) assert.deepEqual(H.throwHand(t), H.NO_SHIFT);
  assert.ok(H.throwHand(H.THROW_S * .15).z > 0 && H.throwHand(H.THROW_S * .6).z < -.2, "back, then ahead");
  for (const t of [-1, 0, H.PART_S, 9]) assert.equal(H.partReach(t), 0); near(H.partReach(H.PART_S / 2), 1);
  assert.deepEqual(H.awayPose(0), H.NO_POSE); assert.ok(H.awayPose(H.AWAY_S).y < -.5);
  for (let t = 0; t < .4; t += .005) for (const f of [(x) => H.throwHand(x).z, H.partReach, (x) => H.awayPose(x).y]) assert.ok(Math.abs(f(t + .005) - f(t)) < .06, "no jump");
  assert.deepEqual(H.partsMoved(["a", "b"], ["b", "c"]), ["a", "c"]); assert.deepEqual(H.partsMoved(["a"], ["a"]), []);
});
/** The left hand against where it stands on the gun, over `n` frames. */
function swing(gun, ctx, rest, n) { let most = 0; for (let i = 0; i < n; i++) { gun.frame(ctx); most = Math.max(most, gun.left.group.position.distanceTo(rest)); } return most; }
test("a throw moves the left hand and holds up no shot", async () => {
  const { gun, ctx } = await held("/throw.glb"), rest = gun.left.group.position.clone(); assert.ok(gun.throwBlast(ctx));
  assert.ok(swing(gun, ctx, rest, 30) > .15); gun.pull(true, ctx); gun.pull(false, ctx); assert.equal(gun.state.shots, 1);
  swing(gun, ctx, rest, 200); near(gun.left.group.position.distanceTo(rest), 0, .02); gun.dispose();
  const seen = [], kit = { holdsPower: () => false, holdsWorn: () => false, holdsGun: () => true, gunCtx: () => null, lookOver: { ...L.OVER_START }, gun: { throwBlast: () => seen.push(1) } };
  assert.ok(PlayKit.prototype.key.call(kit, "KeyG")); assert.equal(seen.length, 0, "not while it is looked at"); kit.lookOver = null; PlayKit.prototype.key.call(kit, "KeyG"); assert.equal(seen.length, 1);
});
test("a part on or off: the hand goes to it; a light is a thumb; neither on the first load nor while it floats", async () => {
  const url = "/parts.glb", { gun, ctx } = await held(url), rest = gun.left.group.position.clone(), idle = () => [gun.reached >= H.PART_S, gun.switched >= H.SWITCH_S];
  assert.deepEqual(idle(), [true, true], "first load");
  setOff(url, "muzzle", true); assert.deepEqual(idle(), [false, true]); near(gun.partAt.x, .15, 1e-3);
  assert.ok(swing(gun, ctx, rest, 40) > .03); swing(gun, ctx, rest, 40); near(gun.left.group.position.distanceTo(rest), 0, .02);
  setOff(url, "rail", true); assert.deepEqual(idle(), [true, false]); swing(gun, ctx, rest, 60);
  gun.over = { ...L.OVER_START }; gun.frame(ctx); setOff(url, "muzzle", false); setOff(url, "rail", false); assert.deepEqual(idle(), [true, true]);
  gun.over = null; for (let i = 0; i < 300; i++) gun.frame(ctx);
  setOff("/other.glb", "muzzle", true); assert.deepEqual(idle(), [true, true], "another gun's part"); gun.dispose();
});

/* ---- 2b. putting it away */
const shownGuns = (gun, ...scenes) => scenes.filter((s) => { let p = s; while (p.parent) p = p.parent; return p === gun.handScene; }).length;
test("put away it goes down and is gone; taken out again it wins at once", async () => {
  const { gun, ctx, scene } = await held("/away.glb"), y = gun.view.position.y;
  gun.show(false); assert.ok(gun.goingAway); assert.ok(gun.stepAway(.05)); assert.ok(gun.view.position.y < y - .05);
  assert.ok(gun.stepAway(.05)); assert.ok(!gun.stepAway(.06) && !gun.goingAway && !gun.stepAway(.01));
  gun.show(true); for (let i = 0; i < 90; i++) gun.frame(ctx); near(gun.view.position.y, y, .01);
  gun.show(false); gun.stepAway(.05); gun.show(true); assert.ok(!gun.goingAway && gun.shown); gun.frame(ctx); near(gun.view.position.y, y, .01, "not left low");
  assert.equal(shownGuns(gun, scene), 1);
  gun.show(false, true); assert.ok(!gun.goingAway, "Play over: at once"); gun.show(true); gun.frame(ctx);
  gun.show(false); gun.show(false); assert.ok(gun.goingAway); gun.stepAway(0); assert.ok(!gun.goingAway, "time standing still never leaves it half way"); gun.dispose();
});
test("another gun: the old one goes down alone, never two, freed once", async () => {
  const { gun, ctx, scene: a } = await held("/one.glb"); let freed = 0; a.children[0].geometry.addEventListener("dispose", () => freed++);
  let land; const b = pistol(); gun.cache.set("/two.glb", new Promise((r) => { land = () => r({ scene: b, clips: clips() }); }));
  gun.setTake("M1911", "/two.glb"); assert.equal(gun.info().modelLoaded, false); assert.equal(shownGuns(gun, a, b), 1);
  const low = gun.ghost.group.position.y; gun.frame(ctx); gun.frame(ctx); gun.frame(ctx); assert.ok(gun.ghost.group.position.y < low);
  land(); await tick(); assert.equal(gun.ghost, null); assert.deepEqual([shownGuns(gun, a), shownGuns(gun, b)], [0, 1], "the new one wins at once");
  for (let i = 0; i < 60; i++) gun.frame(ctx);
  gun.setTake("M1911", "/one.glb"); gun.frame(ctx); gun.setTake("M1911", "/two.glb"); await tick(); gun.frame(ctx); assert.deepEqual([shownGuns(gun, a), shownGuns(gun, b)], [0, 1], "straight back");
  gun.cache.set("/slow.glb", new Promise(() => {})); gun.setTake("M1911", "/slow.glb"); for (let i = 0; i < 40; i++) gun.frame(ctx); assert.equal(shownGuns(gun, a, b), 0, "nothing left behind while it loads");
  gun.cache.delete("/slow.glb"); gun.dispose(); await tick(); assert.equal(freed, 1);
});

/* ---- 4. a line through a hole */
function wall(cells) {
  const solid = new Set(cells.map(String)), world = { solid: (x, y, z) => solid.has([Math.floor(x), Math.floor(y), Math.floor(z)].join()), blockAt: () => "stone", heightAt: () => -5, waterAt: () => null };
  return { world, blocks: painted(() => new BlockEdits()) };
}
/** A channel right through a block along z, at the middle of its face. */
function cutThrough(gun, cell) { const v = new ChipVolume(), mat = materialOf("stone"); for (let i = 0; i < 12; i++) v.carve(new THREE.Vector3(8, 8, 16), new THREE.Vector3(0, 0, -1), 3, mat.hp, mat); for (let z = 0; z < 16; z++) for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) v.cut[x + y * 16 + z * 256] = 1; for (let z = 0; z < 16; z++) v.cut[15 + 15 * 16 + z * 256] = 0; gun.volumes.set(cell.join(), v); return v; }
test("a line goes through a cut channel to what is behind; a whole wall or a hole beside it stops it", () => {
  const gun = painted(() => new G.GunPlay()), { world, blocks } = wall([[0, 0, -4], [0, 0, -9]]), to = new THREE.Vector3(0, 0, -1), mid = new THREE.Vector3(.5, .5, 0), hit = (from = mid, reach = 60) => gun.lineHit(world, blocks, from, to, reach);
  assert.deepEqual(hit().at, [0, 0, -4]); near(hit().dist, 3);
  cutThrough(gun, [0, 0, -4]); assert.deepEqual(hit().at, [0, 0, -9]); near(hit().dist, 8, 1e-4);
  assert.deepEqual(hit(new THREE.Vector3(.97, .97, 0)).at, [0, 0, -4], "beside the hole"); assert.equal(hit(mid, 6), null);
  assert.deepEqual(blocks.target(world, mid, to, 60).at, [0, 0, -4], "digging by hand still sees the block");
  /* the air-beam asks the same question */
  const beam = (o) => { const lab = new DoomBeamLab(); lab.draw = () => {}; lab.air.set({ angle: 0, side: 0, forward: 1.2 }); const camera = new THREE.PerspectiveCamera(); camera.position.copy(mid); camera.updateMatrixWorld(); lab.use(true);
    const c = { dt: 1 / 60, camera, scene: new THREE.Scene(), eye: mid, world, worldRoot: null, blocks: { target: (...a) => blocks.target(...a), index() {}, kindOf: () => "iron", solid: () => false, breakAt() {} }, creatures: () => [], palms: [mid.clone(), mid.clone()], third: false, mode: "air", ...o };
    for (let i = 0; i < 10; i++) lab.frame(c); return lab.last.at; };
  const shared = { hit: (from, dir, reach) => gun.lineHit(world, blocks, from, dir, reach) };
  assert.deepEqual(beam(shared), [0, 0, -9]); gun.volumes.clear(); assert.deepEqual(beam(shared), [0, 0, -4]); assert.deepEqual(beam({}), [0, 0, -4]);
  gun.dispose(); blocks.dispose();
});

test("a cut block stays drawn when the gun is put away, and is let go of when Play ends", async () => {
  const { gun, ctx } = await held("/cuts.glb"), cut = new THREE.Object3D(); gun.cutGroup.add(cut);
  const seen = () => { let o = cut; while (o.parent) { if (!o.visible) return false; o = o.parent; } return o === ctx.scene; };
  assert.ok(seen()); gun.show(false); assert.ok(seen(), "put away"); gun.show(true); gun.frame(ctx); assert.ok(seen(), "out again");
  let freed = 0; gun.cuts.set("0,0,0", { dispose: () => freed++, intact: () => true }); gun.show(false); gun.tidyCuts({ broken: new Set() }); assert.equal(freed, 0); gun.clearCuts(); assert.equal(freed, 1); gun.dispose();
});

/* ---- 5. out of a slide into a jump */
const input = { sprint: true, crouch: true, grounded: true, speed: .286 }, dir = [0, 0, -1], slide = { ...stepTitanfallSlide(null, input, 0, .05), dir }, carry = { ...stepTitanfallSlide(slide, { ...input, jump: true }, 0, .05), dir };
test("bare hands and the body hop as the gun does, and come back", () => {
  const none = { y: 0, pitch: 0, roll: 0 }, m = new SlideMotion(), body = new H.HopBody(); assert.deepEqual(H.hopHands(undefined), none);
  let low; for (let i = 0; i < 16; i++) body.step(.01, low = m.step(.01, slide, 0), true); assert.deepEqual(H.hopHands(low), none); assert.deepEqual([body.push, body.tuck], [0, 0], "sliding is no jump");
  let up = 0, push = 0, tuck = 0, f; for (let i = 0; i < 60; i++) { f = m.step(.01, carry, 0); up = Math.max(up, H.hopHands(f).y); body.step(.01, f, i < 3); if (i < 9) assert.ok(body.tuck < .1, "it pushes first"); push = Math.max(push, body.push); tuck = Math.max(tuck, body.tuck); }
  assert.ok(up > .03 && push > .9 && tuck > .9); assert.deepEqual(H.hopHands(f), none); assert.ok(body.tuck > .9, "tucked while in the air");
  for (let i = 0; i < 50; i++) body.step(.01, f, true); assert.deepEqual([body.push, body.tuck], [0, 0]);
});
test("in third person the legs move with it, and with none of it he stands as before", async () => {
  const { HeldMan } = await import("../src/features/models/held/man.ts"), pose = (hop) => { const man = painted(() => new HeldMan()); man.pose({ dt: .016, speed: 0, aim: 0, hop }); const a = ["right leg", "left leg"].map((n) => man.root.getObjectByName(n).parent.parent.rotation.x); man.dispose(); return a; };
  const rest = pose(), none = pose({ push: 0, tuck: 0 }), push = pose({ push: 1, tuck: 0 }), tuck = pose({ push: 0, tuck: 1 });
  assert.deepEqual(none, rest); for (const i of [0, 1]) assert.ok(push[i] > rest[i] + .2 && tuck[i] < rest[i] - .4);
});

/* ---- 6. the preview's hand position */
test("the preview places the gun where he set it; nothing set changes nothing", async () => {
  const { FpHands } = await import("../src/features/models/held/hands.ts"), { handPlace } = await import("../src/features/models/held/handPlace.ts"), { gunFit } = await import("../src/features/models/held/fit.ts");
  const fit = gunFit({ min: [-.1, -.08, -.01], max: [.18, .06, .01] }, {});
  const at = (place, aim = 0) => { const hands = painted(() => new FpHands()), V = (p) => new THREE.Vector3(...p);
    hands.item = { kind: "gun", root: new THREE.Group(), dispose() {}, m: { gun: fit, clips: [], url: "/p.glb" }, shot: { now: "", clock: () => null }, follow: { proceduralReload() {}, refresh() {}, boltWork: () => null, now: V, magOut: () => null, magazinePalm: () => null } };
    hands.pose({ dt: 0, aim, place }); const o = [...hands.holder.matrix.elements, ...hands.right.group.position]; hands.item = null; hands.dispose(); return o; };
  const plain = at(undefined); assert.deepEqual(at({ x: 0, y: 0, z: 0 }), plain);
  const out = at({ x: .1, y: -.05, z: -.2 }); near(out[12] - plain[12], .1); near(out[13] - plain[13], -.05); near(out[14] - plain[14], -.2); near(out[18] - plain[18], -.2, .05, "the fist goes with it (the wrist turns a little towards the shoulder, as in Play)");
  at({ x: .1, y: 0, z: 0 }, 1).forEach((v, i) => near(v, at(undefined, 1)[i]));
  const url = "/never-held.glb", before = useBallistics.getState().guns; assert.deepEqual(handPlace(url), { x: 0, y: 0, z: 0 }); assert.equal(useBallistics.getState().guns, before, "looking sets nothing");
  useBallistics.setState((s) => ({ guns: { ...s.guns, [url]: { handX: .1, handY: NaN, handZ: -9 } } })); assert.deepEqual(handPlace(url), { x: .1, y: 0, z: -.25 });
});

/* ---- 7. speed */
test("spent cases: one draw, a fixed limit, the old fall, gone after six seconds, freed", () => {
  const c = new SpentCases(5), v = (...a) => new THREE.Vector3(...a); let rang = 0, freed = 0; c.mesh.geometry.addEventListener("dispose", () => freed++); c.mesh.material.addEventListener("dispose", () => freed++);
  for (let i = 0; i < 9; i++) c.throw(v(i, 1, 0), v(), v(1, 2, 0), v(3, 0, 0)); assert.deepEqual([c.count, c.mesh.count], [5, 5]);
  const m = new THREE.Matrix4(), at = () => { c.mesh.getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixPosition(m); }; assert.equal(at().x, 4, "the oldest went");
  c.step(.1, () => 0, () => rang++); near(at().x, 4.1); near(at().y, 1 + (2 - .98) * .1);
  for (let i = 0; i < 300; i++) c.step(1 / 60, () => 0, () => rang++); assert.equal(rang, 5); near(at().y, .015, .01); assert.equal(c.count, 5);
  for (let i = 0; i < 60; i++) c.step(1 / 60, () => 0, () => rang++); assert.equal(c.count, 0); c.dispose(); assert.equal(freed, 2);
});
test("the hotbar's read says what state() says, and measures no creature", async () => {
  const kit = painted(() => new PlayKit()); let asked = 0; kit.gun.last = { creatures: () => { asked++; return []; } };
  const gun = { id: "g", label: "M1911", kind: "gun", url: "/bar.glb", take: "M1911" }; give(kit.gun, "/bar.glb"); kit.equip(gun); await tick();
  const b = kit.barState(), g = kit.gun.state; assert.equal(asked, 0); assert.equal(b.item.label, "M1911"); assert.equal(b.ammo, `${g.loaded} / ${g.reserve}`); assert.equal(b.breaking, null);
  const s = kit.state(); assert.ok(asked > 0); assert.equal(b.selected, s.selected); assert.equal(b.ammo, `${s.gun.loaded} / ${s.gun.reserve}`);
  g.refilling || Object.defineProperty(g, "refilling", { value: true }); assert.equal(kit.barState().ammo, "Refilling ammo..."); kit.stow(); assert.equal(kit.barState().ammo, null); kit.dispose();
});
