// No server. node tests/pistol-support-hand.mjs   (SHOT=<file.png> keeps the picture)
// Covers: src/features/models/held/hands.ts, src/features/play/gun.ts
// 🔫 BRW-02: a pistol held in two hands, from the hip and aimed, in Play and in the rounds' view. The real gun frame is drawn by a
// small software painter: the left hand (blue) is seen, touches the firing hand, and never covers the slide or the reticle.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import "./lib/ts-resolve.mjs";

registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/") && !spec.endsWith(".js")) spec += ".js";
  return next(spec, ctx);
} });
const { GunPlay } = await import("../src/features/play/gun.ts");
const { FpHands } = await import("../src/features/models/held/hands.ts");
const { HeldCopy } = await import("../src/features/models/held/item.ts");
const { setOneHanded } = await import("../src/features/models/held/handling.ts");
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });

const W = 480, H = 270, GUN = 1, SLIDE = 2, RIGHT = 3, LEFT = 4;
const PAINT = { [GUN]: [90, 95, 105], [SLIDE]: [190, 200, 215], [RIGHT]: [230, 170, 130], [LEFT]: [110, 170, 240] };
/** Which thing each pixel shows, and its colour. */
function draw(cam, roots) {
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateWorldMatrix(true, false);
  const depth = new Float32Array(W * H).fill(9), id = new Uint8Array(W * H), rgb = new Uint8Array(W * H * 3).fill(120);
  for (const [root, tag] of roots) {
    root.updateWorldMatrix(true, true);
    root.traverseVisible((m) => {
      if (!m.isMesh || /flash|casing/i.test(m.name)) return;
      let t = tag;
      if (tag === GUN) for (let p = m; p && p !== root; p = p.parent) if (/slide|sight/i.test(p.name)) t = SLIDE;
      const at = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : at.count;
      for (let i = 0; i < n; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(at, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse));
        if (Math.max(a.z, b.z, c.z) > -0.012) continue;
        const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), shade = 0.45 + 0.3 * Math.abs(face.y) + 0.25 * Math.abs(face.z);
        for (const q of [a, b, c]) { q.applyMatrix4(cam.projectionMatrix); q.x = (q.x + 1) * W / 2; q.y = (1 - q.y) * H / 2; }
        const d = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
        if (Math.abs(d) < 1e-9) continue;
        for (let y = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))); y <= Math.min(H - 1, Math.max(a.y, b.y, c.y)); y++)
          for (let x = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))); x <= Math.min(W - 1, Math.max(a.x, b.x, c.x)); x++) {
            const px = x + 0.5 - a.x, py = y + 0.5 - a.y, u = (px * (c.y - a.y) - (c.x - a.x) * py) / d, v = ((b.x - a.x) * py - px * (b.y - a.y)) / d;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const z = a.z + u * (b.z - a.z) + v * (c.z - a.z), j = y * W + x;
            if (z >= depth[j]) continue;
            depth[j] = z; id[j] = t; PAINT[t].forEach((n, k) => { rgb[j * 3 + k] = n * shade; });
          }
      }
    });
  }
  return { id, rgb };
}
const tiles = [];
function look(name, cam, gun, right, left) {
  const all = draw(cam, [[gun, GUN], [right, RIGHT], [left, LEFT]]), without = draw(cam, [[gun, GUN], [right, RIGHT]]);
  let seen = 0, slide = 0, covered = 0, reticle = 0, touching = 0;
  for (let j = 0; j < W * H; j++) {
    if (without.id[j] === SLIDE) slide++;
    if (all.id[j] !== LEFT) continue;
    seen++;
    if (without.id[j] === SLIDE) covered++;
    if (Math.abs(j % W - W / 2) < 30 && Math.abs(Math.floor(j / W) - H / 2) < 30) reticle++;
    if ([j - 1, j + 1].some((k) => all.id[k] === RIGHT || all.id[k] === GUN)) touching++;
  }
  tiles.push(all.rgb);
  console.log(`${name}: left hand ${seen} px, ${touching} beside the firing hand, slide covered ${covered} of ${slide}, near the reticle ${reticle}`);
  assert.ok(seen > 300, `${name}: the support hand is seen`);
  assert.ok(touching > 5, `${name}: it is on the gun, not loose beside it`);
  assert.ok(slide > 100 && covered === 0, `${name}: the slide is clear`);
  assert.equal(reticle, 0, `${name}: the reticle is clear`);
}

const live = process.env.LANTERN_LIVE ?? "C:/Users/Josh/Documents/LanternLive";
const guns = [["1911", new URL("../public/models/gun1911b_A.glb", import.meta.url)], ["B23R", `${live}/exp-pistol-1200/gun_b23r_1200_hx_to_olow_v2.glb`]];
setOneHanded(false);
for (const [name, file] of guns) {
  if (!existsSync(file)) { console.log("SKIP missing", String(file)); continue; }
  const { scene, animations: clips } = await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync(file)).buffer, "");
  globalThis.ImageData = class {};
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, putImageData() {} }) }) };
  const gun = new GunPlay(), hands = new FpHands();
  delete globalThis.document; delete globalThis.ImageData;
  const url = "/models/" + String(file).split("/").pop();
  gun.cache.set(url, Promise.resolve({ scene, clips })); gun.show(true); gun.setTake(name, url);
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(gun.model && !gun.fit.long);
  const ctx = { dt: 1 / 60, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(70, W / H, 0.01, 100), creatures: () => [],
    worldRoot: null, extraRoots: [], heightAt: () => -10, moving: false, sway: [0, 0], bob: { x: 0, y: 0 } };
  const frames = (n) => { for (let i = 0; i < n; i++) gun.frame(ctx); };
  const play = (at) => look(`${name} in Play, ${at}`, gun.handCam, gun.model, gun.right.group, gun.left.group);
  frames(60); play("hip");
  gun.aimDown(true);
  /* coming up to the eye it never jumps */
  let was = gun.left.group.position.clone();
  for (let i = 0; i < 90; i++) { frames(1); const now = gun.left.group.position.clone(); assert.ok(now.distanceTo(was) < 0.35, `${name}: a jump of ${now.distanceTo(was)} coming up`); was = now; }
  play("aimed");

  const cam = new THREE.PerspectiveCamera(70, W / H, 0.01, 20);
  hands.hold(new HeldCopy({ url, scene, clips, kind: "gun", gun: gun.fit }));
  for (const aim of [0, 1]) { hands.pose({ dt: 0, aim }); look(`${name} in a round, ${aim ? "aimed" : "hip"}`, cam, hands.holder, hands.right.group, hands.left.group); }
  /* one-handed is still one hand */
  setOneHanded(true); hands.pose({ dt: 0, aim: 0 }); assert.equal(hands.left.group.visible, false); setOneHanded(false);
  /* an inspect takes the hand away and brings it back without a jump */
  gun.aimDown(false); frames(90);
  gun.inspect(); was = gun.left.group.position.clone(); let low = 0, step = 0;
  for (let i = 0; i < 400; i++) { frames(1); const now = gun.left.group.position.clone(); step = Math.max(step, now.distanceTo(was)); low = Math.min(low, now.y); was = now; }
  console.log(`${name} inspect: biggest step ${step.toFixed(3)} m a frame, lowest ${low.toFixed(2)}`);
  assert.ok(step < 0.2, `${name}: a jump of ${step} in the inspect`);
  gun.dispose(); hands.dispose();
}
if (process.env.SHOT) {
  const sharp = (await import("sharp")).default, rows = Math.ceil(tiles.length / 4);
  await sharp({ create: { width: W * 4, height: H * rows, channels: 3, background: "#000" } })
    .composite(tiles.map((t, i) => ({ input: Buffer.from(t), raw: { width: W, height: H, channels: 3 }, left: i % 4 * W, top: Math.floor(i / 4) * H }))).png().toFile(process.env.SHOT);
}
console.log("PASS pistol support hand: hip and aimed, in Play and in a round");
process.exit(0);
