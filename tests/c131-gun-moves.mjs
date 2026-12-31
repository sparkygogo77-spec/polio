// No server. node tests/c131-gun-moves.mjs            (add a gun's name to run only that one; TABLE=1 prints every number)
// Covers: src/features/play/gun.ts, src/features/play/handMoves.ts, src/features/creatures/blend.ts, src/features/models/held/man.ts, src/features/models/held/item.ts
// 🎬 C131MOVES: every gun J scored has its seven moves; the real gun frame then plays aim, fire, reload, look over, stops halfway:
// no part and no hand jumps, a reload down the sights leaves the sights where they were, and the hands are on what moves.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./lib/ts-resolve.mjs";
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { GunPlay } = await import("../src/features/play/gun.ts");
const { boltReach, moveBlend, reloadFree, stepReach, workSpan } = await import("../src/features/play/handMoves.ts");
const { HeldCopy, measure } = await import("../src/features/models/held/item.ts");
const { HeldMan } = await import("../src/features/models/held/man.ts");
const { gunFit } = await import("../src/features/models/held/fit.ts");
const { PoseCarry } = await import("../src/features/creatures/blend.ts");

/* ── the numbers alone ── */
{
  assert.equal(reloadFree(1), 0); assert.equal(reloadFree(0), 1);
  assert.ok(moveBlend("g_idle", "g_fire", false) < moveBlend("g_idle", "g_reload", false));
  assert.ok(moveBlend("g_reload", "g_idle", true) > moveBlend("g_reload", "g_idle", false));
  const span = workSpan([{ times: [0, .3, .5, .7, 1], values: [0, 0, 0, 0, 0, 0, -.1, 0, 0, 0, 0, 0, 0, 0, 0] }], .16);
  assert.deepEqual(span, { from: .3, to: .7 });
  assert.ok(boltReach(.3, span) > .99 && boltReach(.7, span) > .99, "in hand before it moves and until it is home");
  assert.equal(boltReach(0, span), 0); assert.equal(boltReach(1, span), 0);
  assert.ok(Math.abs(stepReach(0, 1, .01) - .1) < 1e-9);
  const o = new THREE.Object3D(), c = new PoseCarry([o]); let last = 0;
  c.from(.1); o.position.x = 1; c.ease(1 / 60); assert.ok(Math.abs(o.position.x) < 1e-9, "starts where it was seen");
  for (let i = 0; i < 12; i++) { c.undo(); assert.equal(o.position.x, 1); c.ease(1 / 60); assert.ok(o.position.x >= last && o.position.x - last < .35); last = o.position.x; }
  assert.equal(o.position.x, 1); assert.ok(!c.busy);
  console.log("PASS hands, blends and spans");
}

const DIR = process.env.GUNS ?? "C:/Users/Josh/Documents/LanternLive/exp-anim-v1/", only = process.argv[2];
if (!existsSync(DIR)) { console.log("SKIP the guns themselves: " + DIR + " is not on this PC"); process.exit(0); }
const files = readdirSync(DIR).filter(f => /^gun_.*_anim_v1\.glb$/.test(f) && (!only || f.includes(only)));
const SEVEN = ["idle", "fire", "fire_last", "reload", "reload_empty", "inspect", "sprint"];
async function open(f) {
  /* the shapes and clips as the browser reads them; the pictures are left out (no canvas here) */
  const b = readFileSync(DIR + f), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  delete j.textures; delete j.images; delete j.samplers; j.materials = (j.materials ?? []).map(m => ({ name: m.name }));
  let m = Buffer.from(JSON.stringify(j)); m = Buffer.concat([m, Buffer.alloc((4 - m.length % 4) % 4, 32)]);
  const h = Buffer.alloc(20), k = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + m.length + bin.length, 8); h.writeUInt32LE(m.length, 12); h.writeUInt32LE(0x4e4f534a, 16); k.writeUInt32LE(bin.length, 0); k.writeUInt32LE(0x4e4942, 4);
  const g = await new GLTFLoader().parseAsync(new Uint8Array(Buffer.concat([h, m, k, bin])).buffer, "");
  return { scene: g.scene, clips: g.animations };
}
globalThis.ImageData = class {}; globalThis.ProgressEvent ??= class {};
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
const guns = files.map(f => [f, new GunPlay(), new HeldMan()]);
delete globalThis.document; delete globalThis.ImageData;
/** The same moves on your body, seen from outside (and what a second player sees): the hands reach the magazine and the bolt, and nothing jumps. */
function third(man, asset, f) {
  const { all, parts } = measure(asset.scene), flat = { min: all.min.toArray(), max: all.max.toArray() }, say = [];
  const c = new HeldCopy({ url: "/models/" + f, kind: "gun", scene: asset.scene, clips: asset.clips, all, gun: gunFit(flat, parts), wrist: 0 }); man.hold(c);
  const name = s => asset.clips.find(x => x.name.replace(/^g_/, "") === s).name, hist = []; let was = null, mag = 0, miss = 0, pump = 0;
  let e = 0; const step = (n, aim) => { for (let i = 0; i < n; i++) {
    e += (aim - e) * .25; c.step(1 / 60); man.pose({ dt: 1 / 60, slide: undefined, speed: 0, aim: e, pitch: 0, swing: 0 }); man.root.updateMatrixWorld(true);
    const at = [man.body.left, man.body.right].map(a => a.fist.getWorldPosition(new THREE.Vector3())); if (was) hist.push(at.map((p, k) => p.distanceTo(was[k]))); was = at;
    pump = Math.max(pump, c.pumped()?.length() ?? 0); const w = c.boltHand(); if (w?.amount > .98) { mag++; miss = Math.max(miss, man.miss[w.side]); }
  } };
  const go = (s, n, aim) => { c.change(name(s), s === "idle"); step(n, aim); };
  go("idle", 40, 1); hist.length = 0; go("fire", 100, 1); go("reload", 60, 1); go("idle", 30, 1); go("reload_empty", 240, 1); go("inspect", 60, 0); go("idle", 40, 1);
  const top = [0, 0]; for (let i = 1; i + 1 < hist.length; i++) for (const k of [0, 1]) top[k] = Math.max(top[k], hist[i][k] - Math.max(hist[i - 1][k], hist[i + 1][k]));
  if (c.follow.bolt && !mag && !/olympia/.test(f) && !(pump > .02)) say.push("on you: no hand works the bolt"); if (miss > .2) say.push(`on you: the hand misses the bolt by ${Math.round(miss * 100)} cm`);
  if (top[0] > .045 || top[1] > .045) say.push(`on you: a hand jumps ${Math.round(Math.max(...top) * 1000)} mm`);
  return { say, left: top[0], right: top[1] };
}
const V = () => new THREE.Vector3(), mm = v => Math.round(v * 1000);
let bad = 0; const rows = [];
for (const [f, gun, man] of guns) {
  const asset = await open(f), names = asset.clips.map(c => c.name.replace(/^g_/, "")), say = [];
  const miss = SEVEN.filter(s => !names.includes(s)); if (miss.length) say.push("missing " + miss);
  const ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
  const url = "/models/" + f; gun.cache.set(url, Promise.resolve(asset)); gun.show(true); gun.setTake(f, url); await new Promise(r => setTimeout(r)); assert.ok(gun.info().modelLoaded, f);
  const body = gun.body?.o, hands = [gun.right.group, gun.left.group]; let was = null; const pop = { body: 0, turn: 0, right: 0, left: 0 }, when = {};
  /* a jump is a step far bigger than the ones on both sides of it: speed is fine, a corner in one frame is not */
  const hist = [];
  const frame = (tag) => {
    ctx.camera.rotation.set(0, 0, 0); gun.frame(ctx); gun.handScene.updateMatrixWorld(true);
    const at = [body?.getWorldPosition(V()) ?? V(), ...hands.map(h => h.getWorldPosition(V()))], q = body?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
    if (was) hist.push({ fly: Math.abs(gun.aim - was.aim) > .03, tag: gun.clock - gun.shotAt < .085 ? tag + " kick" : tag, at: gun.state.t, d: [...at.map((p, i) => p.distanceTo(was.at[i])), q.angleTo(was.q) * 57.3] });
    /* only what you can see: a hand fetching a magazine from the belt is out of the picture */
    gun.handCam.updateMatrixWorld(true); const seen = hands.map((h, i) => { const p = at[i + 1].clone().project(gun.handCam); return h.visible && Math.abs(p.x) < 1.9 && Math.abs(p.y) < 1.6; });
    if (was) hist.at(-1).out = seen.map((s, i) => !s && !was.seen[i]);
    was = { at, q, seen, aim: gun.aim };
  };
  /* a shot is meant to be sudden: its first five frames (each of a burst's) are the kick, not a jump */
  const run = (n, tag, each) => { for (let i = 0; i < n; i++) { frame(tag); each?.(i); } };
  const settle = () => { gun.aimDown(false); run(50, "rest"); };
  const sight = () => gun.holder.localToWorld(gun.eyeAt.clone());
  run(20, "rest");
  /* stop and start, halfway and whole */
  gun.inspect(); run(40, "inspect"); gun.aimDown(true); run(30, "inspect cut by aim"); settle();
  gun.state.mag = Math.max(0, gun.state.mag - 2); gun.reload(); run(25, "reload"); gun.state.cancel(); run(30, "reload cut short"); settle();
  /* aimed: the reload may not move the eye off the sights, nor the gun under it */
  gun.aimDown(true); run(60, "aim"); let s0 = sight(), q0 = gun.model.getWorldQuaternion(new THREE.Quaternion()), off = 0, tilt = 0, nearMag = Infinity;
  gun.reload(); const L = Math.ceil((gun.state.len.g_reload ?? 2) * 60 / gun.worn.tune.reload);
  run(L + 10, "aimed reload", () => { off = Math.max(off, sight().distanceTo(s0)); const b = (body ?? gun.model).getWorldQuaternion(new THREE.Quaternion()); q1 ??= b.clone(); tilt = Math.max(tilt, b.angleTo(q1) * 57.3); });
  function noop() {} var q1; noop(q0);
  if (off > .002 || tilt > .5) say.push(`aimed reload moves the sights ${mm(off)} mm, ${tilt.toFixed(1)}°`);
  settle();
  /* the last shot and the empty reload; the hand is on the bolt while it moves */
  gun.state.mag = 0; gun.state.chambered = true; gun.pull(true, ctx); gun.pull(false, ctx);  run(Math.ceil((gun.state.len.g_fire_last ?? .3) * 60) + 12, "last shot");
  const bolt = gun.follow?.bolt, side = gun.follow?.boltSide; let far = 0, prev = null, worked = 0;
  if (!gun.state.busy()) gun.reload(); const L2 = Math.ceil((gun.state.len.g_reload_empty ?? 2.5) * 60 / gun.worn.tune.reload), marks = gun.marks.g_reload_empty;
  run(L2 + 12, "empty reload", () => {
    if (!bolt || !gun.state.busy()) return; const rel = bolt.position.clone(), t = gun.state.t; if (prev && rel.distanceTo(prev) > .002 && marks && t > marks.mag_in + .1) { worked++; far = Math.max(far, 1 - (side === "right" ? gun.onBolt : Math.max(gun.onBolt, gun.pumpRest ? 1 : 0))); } prev = rel;
  });
  if (!gun.state.chambered) say.push("empty reload leaves the chamber empty");
  if (bolt && worked && far > .35) say.push(`the ${side} hand is ${Math.round(far * 100)}% off the ${bolt.name} as it moves`);
  settle(); gun.pull(true, ctx); gun.pull(false, ctx);  let bw = 0, bf = 0; prev = null;
  run(Math.ceil((gun.state.len.g_fire ?? .3) * 60) + 15, "fire", () => { if (!gun.works.has("g_fire")) return; const r = bolt.quaternion.clone(), p = bolt.position.clone(), t = gun.state.t; if (prev && t > .2 && (r.angleTo(prev.r) > .01 || p.distanceTo(prev.p) > .002)) { bw++; bf = Math.max(bf, 1 - gun.onBolt); } prev = { r, p }; });
  if (/ballista|awm|dsr/.test(f)) { if (!bw) say.push("the bolt is not worked after a shot"); else if (bf > .35) say.push(`hand ${Math.round(bf * 100)}% off the bolt after a shot`); }
  ctx.moving = true; for (let i = 0; i < 90; i++) { ctx.camera.position.z -= Math.min(5.6, i * .4) / 60; frame("sprint"); } ctx.moving = false; run(40, "stop");
  if (process.env.TRACE) hist.forEach((h, i) => { const d = h.d.map((x, k) => k < 3 ? mm(x) : +x.toFixed(1)); if (!/kick/.test(h.tag) && (d[0] > 25 || d[1] > 25 || d[2] > 45 || d[3] > 4)) console.log(i, h.tag, h.at.toFixed(2), d.join(" ")); });
  for (let i = 1; i + 1 < hist.length; i++) if (!hist[i].tag.endsWith("kick")) ["body", "right", "left", "turn"].forEach((k, a) => { const near = Math.max(hist[i - 1].d[a], hist[i + 1].d[a]), e = hist[i].d[a] - near; if (hist[i].out[a - 1]) return;
    /* FABLEGUNS: C138's flick up to the sights (live, J asked for it) is a quick arc, quickest in its middle frame. While the sights are on
       their way the gun's step is a jump only when it is over 1.6 times both its neighbours; at rest the old 25 mm rule stands. */
    if (a === 0 && hist[i].fly && hist[i].d[a] <= 1.6 * near) return; if (e > (pop[k] || 0)) { pop[k] = e; when[k] = hist[i].tag; } });
  if (pop.body > .025) say.push(`gun jumps ${mm(pop.body)} mm (${when.body})`); if (pop.turn > 3) say.push(`gun turns ${pop.turn.toFixed(1)}° in a frame (${when.turn})`);
  if (pop.right > .03) say.push(`right hand jumps ${mm(pop.right)} mm (${when.right})`); if (pop.left > .03) say.push(`left hand jumps ${mm(pop.left)} mm (${when.left})`);
  const t3 = third(man, await open(f), f); say.push(...t3.say);
  rows.push(`${say.length ? "FAIL" : "ok  "} ${f.replace(/^gun_|_anim_v1\.glb/g, "").padEnd(17)} jump mm gun ${mm(pop.body)} right ${mm(pop.right)} left ${mm(pop.left)} turn ${pop.turn.toFixed(1)}° | aimed reload ${mm(off)} mm ${tilt.toFixed(2)}° | on you: left ${mm(t3.left)} right ${mm(t3.right)} | ${bolt?.name ?? "no bolt"} ${side ?? ""} ${say.join("; ")}`);
  if (say.length) bad++;
}
console.log(rows.filter(r => process.env.TABLE || /^FAIL/.test(r)).join("\n"));
assert.equal(bad, 0, bad + " guns need work");
console.log(`PASS ${files.length} guns: seven moves each, no jumps, steady sights in an aimed reload, hands on the bolt`);
