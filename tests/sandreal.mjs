#!/usr/bin/env node
/**
 * 🌫 SANDREAL (coordinator 81, 10 Dec 2026; J on Godzilla in the sandbox: "godzilla starts floating whenever he does his
 * lazer beam", "animations swap abruptly", "behavior in sandbox is currently unnatural as hell"; a line from the
 * titanoboa down to the grass: it hangs in the air). No page: J's model files from Documents/LanternLive through the
 * sandbox's own creature code in Node, 30 frames a second (a check is skipped, not passed, when its file is not here).
 *
 *   node tests/sandreal.mjs
 *
 * A. Godzilla on the land's hills, its atomic breath played from the pane: its body stays on the ground through the
 *    whole beam (base: 70 blocks up when the beam came out, 1 to 3 up when calm).
 * B. The frame a clip is pressed, no part jumps (base: 5.9 blocks on that one frame, 0.2 on the next).
 * C. A clip played round and round has no jump where it starts over (base: the idle's tail tip 2.2 blocks on that frame).
 * D. Its beam, roar and tail whip are acts, not rests (base: it "rested" by firing the beam on a loop).
 * E. The titanoboa, its swim played on land: its body lies on the ground (base: 1.6 blocks up; 0.6 slithering).
 *
 * Covers: src/features/creatures/guest.ts, src/features/creatures/blend.ts, src/features/creatures/moveTune.ts, src/features/creatures/life.ts
 */
import "./lib/node-ts.mjs";
import * as THREE from "three";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { loadGlb } from "./lib/glb-read.mjs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
globalThis.self = globalThis;
globalThis.window ??= { setTimeout, clearTimeout, addEventListener() {}, removeEventListener() {}, localStorage: { getItem: () => null, setItem() {} } };
globalThis.localStorage ??= globalThis.window.localStorage;
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const G = await import("../src/features/creatures/guest.ts");
const T = await import("../src/features/creatures/terrain.ts");
const hills = (x, z) => T.heightAt("land", Math.floor(x), Math.floor(z));
/* 🌫 SANDREAL2: the land rolls now (it was flat at 0 round this spot); E is about the shrunk specks, so it lies on level ground. */
const level = () => 0;
let ground = hills;

/** Runs a model 5 s by itself, then `clip` held for `hold` frames; each frame: how high it stands and how far any part moved. */
async function run(file, clip, hold = 300) {
  const gltf = await loadGlb(file);
  const g = new G.Guest("a", "m", file, gltf.scene, gltf.animations, true, 0, 7, false);
  new THREE.Scene().add(g.root);
  g.place(40, -30, ground);
  const meshes = [];
  g.body.traverse((o) => { if (!o.isMesh || G.EFFECT.test(o.name)) return; for (let p = o; p; p = p.parent) if (g.props.includes(p)) return; meshes.push(o); });
  const was = new Map(), box = new THREE.Box3(), v = new THREE.Vector3(), rows = [];
  const frame = () => {
    g.step(1 / 30, ground); g.root.updateMatrixWorld(true);
    let jump = 0; const segs = [];
    for (const m of meshes) {
      if (!m.visible || G.shrunk(m, g.root)) continue;
      G.ownBox(m, box); if (box.isEmpty()) continue;
      box.getCenter(v);
      if (/_seg_/.test(m.name)) segs.push(box.min.y - ground(v.x, v.z));
      const p = was.get(m); if (p) { jump = Math.max(jump, p.distanceTo(v)); p.copy(v); } else was.set(m, v.clone());
    }
    segs.sort((a, b) => a - b);
    rows.push({ up: g.root.position.y - ground(g.base.x, g.base.z), contact: g.contact(ground), jump, seg: segs[segs.length >> 1] ?? 0 });
  };
  for (let i = 0; i < 150; i++) frame();
  g.hold(clip);
  for (let i = 0; i < hold; i++) frame();
  return { g, rows, held: rows.slice(150) };
}
const max = (a) => Math.max(...a), f = (n) => n.toFixed(2);

const gz = join(LIB, "godzilla", "godzilla_r2_t2.glb");
if (!existsSync(gz)) console.log("A-D. skipped: no godzilla_r2_t2.glb on this PC");
else {
  const b = await run(gz, "gz_atomic_breath");
  check("A. Godzilla's atomic breath: its body stays on the ground through the whole beam", max(b.held.map((r) => r.up)) < 1.5 && max(b.held.map((r) => Math.abs(r.contact ?? 9))) < 0.1,
    `its origin at most ${f(max(b.held.map((r) => r.up)))} over the ground under it · lowest part ${f(max(b.held.map((r) => Math.abs(r.contact ?? 9))))} off the ground at worst`);
  check("B. the frame the clip is pressed, no part jumps", b.rows[150].jump < 1.5 && b.rows[150].jump < b.rows[151].jump * 3 + 0.3,
    `that frame its fastest part moved ${f(b.rows[150].jump)} blocks · the next ${f(b.rows[151].jump)} (the body is ${f(b.g.radius * 2)} blocks long)`);
  const idle = await run(gz, "gz_idle", 420), dur = b.g.clips.find((c) => c.name === "gz_idle").duration, seam = 150 + Math.round(dur * 30);
  const at = max(idle.rows.slice(seam - 3, seam + 4).map((r) => r.jump)), usual = max(idle.rows.slice(seam - 60, seam - 10).map((r) => r.jump));
  check("C. its idle played round and round: no jump where it starts over", at < usual * 2.5 + 0.2, `round the frame it starts over its fastest part moved ${f(at)} blocks a frame · ${f(usual)} in the two seconds before`);
  const s = b.g.sort;
  check("D. its beam, roar and tail whip are acts, never rests", ["gz_atomic_breath", "gz_roar", "gz_tail_whip"].every((n) => s.acts.includes(n) && !s.rests.includes(n)) && s.rests.includes("gz_idle"), `rests ${s.rests.join(" ")} · acts ${s.acts.join(" ")}`);
}

const boa = join(LIB, "titanoboa", "titanoboa_r1_t1_a100.glb");
if (!existsSync(boa)) console.log("E. skipped: no titanoboa_r1_t1_a100.glb on this PC");
else {
  ground = level;
  const b = await run(boa, "titanoboa_swim");
  ground = hills;
  check("E. the titanoboa, its swim played on land: its body lies on the ground", max(b.held.slice(45).map((r) => r.seg)) < 0.35 && max(b.rows.slice(30, 150).map((r) => r.seg)) < 0.35,
    `its middle segment at most ${f(max(b.held.slice(45).map((r) => r.seg)))} over the ground on the swim · ${f(max(b.rows.slice(30, 150).map((r) => r.seg)))} slithering`);
}

process.exit(done());
