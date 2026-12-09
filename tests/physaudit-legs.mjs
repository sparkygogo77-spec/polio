#!/usr/bin/env node
/**
 * 🔬 PHYSAUDIT (J, 9 Dec 2026: "i think things still move unnaturally, the spiders two arms that twitch forward").
 * The orb weaver as the sandbox draws it (clips.ts ClipBody: the step engine plants the feet, the clip poses the legs,
 * LegReach bends each drawn leg onto its foot), run 8 s at 60 fps in Node on J's spider_orb.glb. Measures how far each
 * drawn leg's thigh turns in one frame (body space).
 *
 *   node tests/physaudit-legs.mjs
 *
 * 1. Idle: the front legs' thighs turn under 12° a frame (base: the left one flicks 19°, its idle loop seam 7.6°).
 * 2. Walk: the front legs' thighs turn under 12° a frame (base: 21° left, 17° right).
 * 3. Every planted foot is still drawn on the engine's foot (within 0.05 blocks).
 *
 * Covers: src/features/creatures/legReach.ts, src/features/creatures/clips.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { checker } from "./header-lib.mjs";

const ROOT = new URL("..", import.meta.url);
const { check, done } = checker();
const req = createRequire(new URL("package.json", ROOT));
const threeDir = req.resolve("three").replace(/\\/g, "/").replace(/build\/three\.(cjs|module\.js)$/, "");
const THREE = await import("file:///" + threeDir + "build/three.module.js");
const { GLTFLoader } = await import("file:///" + threeDir + "examples/jsm/loaders/GLTFLoader.js");
globalThis.self = globalThis;
const R = await import(new URL("src/features/creatures/legReach.ts", ROOT).href);
const E = await import(new URL("src/features/creatures/spiderStep.ts", ROOT).href);
const file = join(homedir(), "Documents", "LanternLive", "creatures", "spider", "orb", "spider_orb.glb");
if (!existsSync(file)) { console.log("skipped: no spider_orb.glb on this PC"); process.exit(done()); }
const buf = readFileSync(file);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
const clips = new Map(gltf.animations.map((a) => [a.name, new THREE.AnimationClip(a.name, a.duration, a.tracks.filter((t) => !t.name.startsWith("spider_motion.")))]));
const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
const scale = 8.5 / Math.max(size.x, size.z);
const ground = { foothold: (p) => [p[0], 0, p[2]], solid: (p) => p[1] < -1e-4 };

function run(mode) {
  const { body: b, shape } = E.newSpider(8, ground);
  const holder = new THREE.Group(), inner = gltf.scene.clone(true);
  inner.rotation.y = Math.PI; inner.scale.setScalar(scale); holder.add(inner);
  const mixer = new THREE.AnimationMixer(inner);
  mixer.clipAction(clips.get(mode === "idle" ? "spider_idle" : "spider_walk")).play();
  const reach = R.LegReach.of(inner);
  holder.updateMatrixWorld(true); inner.scale.setScalar((shape.reach * 1.03 * scale) / reach.shortest());
  let pair = null, seed = 3, off = 0;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const prev = new Map(), most = new Map(), dt = 1 / 60;
  for (let i = 0; i < 60 * 8; i++) {
    const speed = mode === "idle" ? 0 : 4;
    E.stepSpider(b, shape, { speed, aim: i > 120 ? [0, 0, 1] : null, turnRate: 3, rand }, dt);
    const u = new THREE.Vector3(...b.up).normalize(), f0 = new THREE.Vector3(...b.face);
    const f = f0.sub(u.clone().multiplyScalar(f0.dot(u))).normalize(), r = f.clone().cross(u).normalize();
    holder.position.set(...b.pos); holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.clone().negate(), u, f)); holder.updateMatrixWorld(true);
    reach.undo(); mixer.update(dt * (speed ? 0.5 : 1));
    holder.updateMatrixWorld(true);
    pair ??= R.pairLegs(reach, b.legs, b.legs.map((l) => new THREE.Vector3(...l.foot)));
    const targets = reach.legs.map(() => null);
    b.legs.forEach((l, k) => { targets[pair[k]] = new THREE.Vector3(...l.foot); });
    reach.reach(targets, dt);
    const drawn = reach.feet();
    b.legs.forEach((l, k) => { if (!l.lifted) off = Math.max(off, drawn[pair[k]].distanceTo(new THREE.Vector3(...l.foot))); });
    const inv = holder.matrixWorld.clone().invert();
    reach.legs.forEach((L) => {
      const j = R.jointsOf(L).map((p) => p.clone().applyMatrix4(inv)), d = j[1].clone().sub(j[0]).normalize(), p = prev.get(L.name);
      if (p && i > 30) most.set(L.name, Math.max(most.get(L.name) ?? 0, (p.angleTo(d) * 180) / Math.PI));
      prev.set(L.name, d);
    });
  }
  return { most, off };
}
const idle = run("idle"), walk = run("walk");
const say = (m) => [...m.most].map(([k, v]) => `${k} ${v.toFixed(1)}`).join(" · ");
const front = (m) => Math.max(m.most.get("L1") ?? 99, m.most.get("R1") ?? 99);
check("1. idle: the front legs' thighs turn under 12° a frame", front(idle) < 12, say(idle));
check("2. walk: the front legs' thighs turn under 12° a frame", front(walk) < 12, say(walk));
check("3. every planted foot is drawn on its foot (within 0.05)", Math.max(idle.off, walk.off) < 0.05, `idle ${idle.off.toFixed(3)} · walk ${walk.off.toFixed(3)}`);
process.exit(done());
