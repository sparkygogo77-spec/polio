// No server. node tests/fableguns-cycle.mjs            (TABLE=1 prints every number)
// Covers: src/features/play/gun.ts, src/features/play/handMoves.ts, src/features/models/held/place.ts, src/features/models/held/hands.ts, src/features/models/held/item.ts
// FABLEGUNS: one whole cycle through the joined gun frame, where C131MOVES (hands, blends, the steady aimed reload) meets C138
// (the flick up, the settle as the sights arrive, the mouse-turn drift) and the night's one read of the gun a frame:
// rest, aim, fire, bolt, reload while aiming, a sprint during a reload, a reload cut short and then a sprint, a swap.
// The guns are on J's PC only: without them it is skipped.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./lib/ts-resolve.mjs";
const ROOT = process.env.FABLEGUNS_ROOT ? pathToFileURL(process.env.FABLEGUNS_ROOT.replace(/[\\/]*$/, "/")) : new URL("../", import.meta.url);
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("site.config.ts", ROOT).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { GunPlay } = await import("../src/features/play/gun.ts");

const DIR = process.env.GUNS ?? "C:/Users/Josh/Documents/LanternLive/exp-anim-v1/";
if (!existsSync(DIR)) { console.log("SKIP the guns themselves: " + DIR + " is not on this PC"); process.exit(0); }
const FILES = ["gun_1911_a_anim_v1.glb", "gun_galil_p4_anim_v1.glb", "gun_awm_540_anim_v1.glb"], OTHER = "gun_m16a2_anim_v1.glb";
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
const guns = FILES.map(f => [f, new GunPlay()]);
delete globalThis.document; delete globalThis.ImageData;

const V = () => new THREE.Vector3(), mm = v => Math.round(v * 1000), H = 1080;
let bad = 0; const rows = [];
for (const [f, gun] of guns) {
  const say = [], name = f.replace(/^gun_|_anim_v1\.glb/g, "");
  const ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, 1, .01, 100), creatures: () => [], worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
  const url = "/models/" + f; gun.cache.set(url, Promise.resolve(await open(f))); gun.show(true); gun.setTake(f, url); await new Promise(r => setTimeout(r)); assert.ok(gun.info().modelLoaded, f);
  const hands = [gun.right.group, gun.left.group]; let was = null; const hist = [];
  /* the sight on the screen, in pixels of a 1080 high picture */
  const sightPx = () => { gun.handScene.updateMatrixWorld(true); gun.handCam.updateMatrixWorld(true); const p = gun.holder.localToWorld(gun.eyeAt.clone()).project(gun.handCam); return new THREE.Vector2(p.x * H / 2 * gun.handCam.aspect, p.y * H / 2); };
  const frame = (tag) => {
    ctx.camera.rotation.set(0, 0, 0); gun.frame(ctx); gun.handScene.updateMatrixWorld(true);
    const at = [gun.body?.o.getWorldPosition(V()) ?? V(), ...hands.map(h => h.getWorldPosition(V()))];
    for (const p of at) assert.ok(Number.isFinite(p.x + p.y + p.z), `${name}: a part is nowhere (${tag})`);
    if (was) hist.push({ tag: gun.clock - gun.shotAt < .085 ? tag + " kick" : tag, fly: Math.abs(gun.aim - was.aim) > .03, d: at.map((p, i) => p.distanceTo(was.at[i])) });
    was = { at, aim: gun.aim };
  };
  const run = (n, tag, each) => { for (let i = 0; i < n; i++) { frame(tag); each?.(i); } };

  /* 1. rest */
  run(30, "rest");
  assert.equal(gun.aim, 0); if (gun.onMag || gun.onBolt) say.push("a hand is off the gun at rest");

  /* 2. aim: C138's flick on the way up, its settle as the sights arrive, then still */
  gun.aimDown(true); let settled = 0, flick = 0;
  run(60, "aim", () => { settled = Math.max(settled, Math.abs(gun.adsSettle)); if (gun.aim > 0 && gun.aim < 1) flick++; });
  if (!settled) say.push("C138's settle never ran as the sights arrived");
  if (!flick) say.push("the sights were up in one frame");
  if (gun.aim !== 1 || gun.settleAt !== null) say.push("the sights are not at rest after a second");
  const s0 = sightPx(); if (s0.length() > 1.5) say.push(`aimed, the sight is ${s0.length().toFixed(1)} px off the middle`);

  /* 3. fire, aimed: the kick comes back to the same place */
  gun.pull(true, ctx); gun.pull(false, ctx); let boltOn = 0;
  const worksFire = gun.works.has("g_fire");
  run(Math.ceil((gun.state.len.g_fire ?? .3) * 60) + 40, "fire", () => { boltOn = Math.max(boltOn, gun.onBolt); });
  /* 4. bolt: a bolt rifle is worked by hand after the shot, and the hand comes back to the grip */
  if (/awm|ballista|dsr/.test(f)) { if (!worksFire) say.push("no hand works the bolt after a shot"); else if (boltOn < .65) say.push(`the hand is only ${Math.round(boltOn * 100)}% on the bolt after a shot`); }
  run(30, "after fire");
  if (gun.onBolt > 0) say.push("the hand stays on the bolt");
  const s1 = sightPx(); if (s1.distanceTo(s0) > 1) say.push(`after the shot the sight is ${s1.distanceTo(s0).toFixed(1)} px from where it was`);

  /* 5. reload while aiming: the sights stay, the hand goes to the magazine and comes back */
  gun.state.mag = Math.max(0, gun.state.mag - 2); assert.ok(gun.reload(), name + " reloads"); let off = 0, mag = 0;
  const L = Math.ceil((gun.state.len.g_reload ?? 2) * 60 / gun.worn.tune.reload);
  run(L + 20, "aimed reload", () => { off = Math.max(off, sightPx().distanceTo(s1)); mag = Math.max(mag, gun.onMag); });
  if (off > 1) say.push(`an aimed reload moves the sights ${off.toFixed(2)} px`);
  if (mag < .5) say.push(`the hand goes only ${Math.round(mag * 100)}% to the magazine`);
  run(20, "after aimed reload"); if (gun.onMag > 0) say.push("the hand stays at the magazine");
  if (gun.aim !== 1) say.push("the reload took the sights down");
  if (gun.hasOptic && !gun.scoped()) say.push("aimed down the inside of its scope tube");

  /* 6. a sprint during a reload from the hip: the reload goes on, the sprint pose waits for it */
  gun.aimDown(false); run(50, "lower");
  gun.state.mag = Math.max(0, gun.state.mag - 2); gun.reload(); run(15, "reload"); let sprintIn = 0;
  ctx.moving = true; const go = (n, tag, each) => run(n, tag, (i) => { ctx.camera.position.z -= 5.6 / 60; each?.(i); });
  for (let i = 0; i < 12; i++) { ctx.camera.position.z -= Math.min(5.6, i * .6) / 60; frame("reload, running"); }
  go(15, "reload, running", () => { sprintIn = Math.max(sprintIn, gun.sprint); });
  if (!gun.state.busy()) say.push("a sprint stopped the reload"); if (sprintIn > 0) say.push("the sprint pose came up in the middle of a reload");
  /* 7. the reload cut short while running, then the sprint: the parts ease home, the hand comes back, nothing jumps */
  gun.state.cancel(); go(60, "reload cut short, sprint");
  if (gun.onMag > 0 || gun.onBolt > 0) say.push("a hand is left at the magazine or bolt after a cut reload");
  if (gun.sprint < 1) say.push("the sprint pose never came after the cut reload");
  ctx.moving = false; run(40, "stop");

  /* jumps over the whole cycle so far: the rule of tests/c131-gun-moves.mjs */
  const pop = [0, 0, 0], when = ["", "", ""];
  for (let i = 1; i + 1 < hist.length; i++) if (!hist[i].tag.endsWith("kick")) for (const a of [0, 1, 2]) {
    const near = Math.max(hist[i - 1].d[a], hist[i + 1].d[a]), e = hist[i].d[a] - near;
    if (a === 0 && hist[i].fly && hist[i].d[a] <= 1.6 * near) continue;
    if (e > pop[a]) { pop[a] = e; when[a] = hist[i].tag; }
  }
  if (pop[0] > .025) say.push(`gun jumps ${mm(pop[0])} mm (${when[0]})`);
  if (pop[1] > .03) say.push(`right hand jumps ${mm(pop[1])} mm (${when[1]})`);
  if (pop[2] > .03) say.push(`left hand jumps ${mm(pop[2])} mm (${when[2]})`);

  /* 8. swap in the middle of a look over and of a reload: the next gun starts clean */
  for (const cut of ["inspect", "reload"]) {
    if (cut === "inspect") { gun.inspect(); run(40, "inspect"); } else { gun.aimDown(true); run(30, "aim"); gun.state.mag = Math.max(0, gun.state.mag - 2); gun.reload(); run(30, "aimed reload"); }
    const u2 = "/models/" + OTHER; gun.cache.set(u2, Promise.resolve(await open(OTHER))); gun.setTake(OTHER, u2); await new Promise(r => setTimeout(r)); assert.ok(gun.info().modelLoaded, OTHER);
    frame("swap"); const t = gun.turned;
    if (t.lift || t.roll || t.yaw || t.tip) say.push(`after a swap in an ${cut} the new gun starts turned`);
    if (gun.onMag || gun.onBolt || gun.load > 1e-6 || gun.adsSettle || gun.settleAt !== null) say.push(`after a swap in an ${cut} a hand or the settle is carried over`);
    if (gun.state.busy()) say.push(`after a swap in an ${cut} the new gun is still reloading`);
    run(40, "after swap");
    gun.setTake(f, url); await new Promise(r => setTimeout(r)); assert.ok(gun.info().modelLoaded, f); run(30, "back");
  }
  rows.push(`${say.length ? "FAIL" : "ok  "} ${name.padEnd(10)} aimed sight ${s0.length().toFixed(2)} px off middle | after shot ${s1.distanceTo(s0).toFixed(2)} px | aimed reload ${off.toFixed(2)} px | settle ${settled.toFixed(2)} | bolt hand ${Math.round(boltOn * 100)}% | mag hand ${Math.round(mag * 100)}% | jump mm gun ${mm(pop[0])} right ${mm(pop[1])} left ${mm(pop[2])} ${say.join("; ")}`);
  if (say.length) bad++;
}
console.log(rows.filter(r => process.env.TABLE || /^FAIL/.test(r)).join("\n"));
assert.equal(bad, 0, bad + " guns need work");
console.log(`PASS ${guns.length} guns: rest, aim, fire, bolt, aimed reload, sprint in a reload, cut reload, swap`);
