#!/usr/bin/env node
/**
 * 🔬 PHYSAUDIT2 (follow-on of PHYSAUDIT; J, 9 Dec 2026: "the spiders two arms that twitch forward"). Guests stand on
 * their legs through LegStand.stand (guest.ts keepFeetUp); with the frame time it now eases the knees as LegReach.reach
 * does for the orb weaver. J's spider crab walking 8 s at 60 fps over bumpy ground in Node, through LegStand, once
 * without the frame time (as before) and once with it. Measures how far each drawn leg's thigh turns in one frame
 * (body space) and how far a planted foot is off its ground.
 *
 *   node tests/physaudit2-legs.mjs
 *
 * 1. With dt the worst thigh turn a frame is lower than without (the jolts are eased).
 * 2. With dt every leg's thigh turns under 12° a frame.
 * 3. With dt the planted feet stand on the ground as well as without (largest gap within 0.005).
 * 4. guest.ts passes keepFeetUp's dt into LegStand.stand.
 *
 * Covers: src/features/creatures/legReach.ts, src/features/creatures/guest.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { checker } from "./header-lib.mjs";

const ROOT = new URL("..", import.meta.url);
const { check, done } = checker();
const guestSrc = readFileSync(new URL("src/features/creatures/guest.ts", ROOT), "utf8");
const req = createRequire(new URL("package.json", ROOT));
const threeDir = req.resolve("three").replace(/\\/g, "/").replace(/build\/three\.(cjs|module\.js)$/, "");
const THREE = await import("file:///" + threeDir + "build/three.module.js");
const { GLTFLoader } = await import("file:///" + threeDir + "examples/jsm/loaders/GLTFLoader.js");
globalThis.self = globalThis;
const R = await import(new URL("src/features/creatures/legReach.ts", ROOT).href);
const file = join(homedir(), "Documents", "LanternLive", "creatures", "spidercrab", "crab2_spidercrab.glb");
check("4. guest.ts passes keepFeetUp's dt into LegStand.stand", /this\.legs\.stand\(this\.root, ground, dt\b/.test(guestSrc));
if (!existsSync(file)) { console.log("skipped 1-3: no crab2_spidercrab.glb on this PC"); process.exit(done()); }
const buf = readFileSync(file);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
const clip = gltf.animations.find((a) => a.name === "crab_walk");
const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
const scale = 4 / Math.max(size.x, size.z);
/* bumpy ground: rolling waves about a block high */
const ground = (x, z) => 0.5 * Math.sin(x * 0.7) + 0.4 * Math.cos(z * 0.9);

function run(withDt) {
  const root = new THREE.Group(), inner = gltf.scene.clone(true);
  inner.scale.setScalar(scale); root.add(inner);
  const mixer = new THREE.AnimationMixer(inner);
  mixer.clipAction(clip).play();
  const legs = new R.LegStand(root);
  const prev = new Map(), most = new Map(), dt = 1 / 60;
  let gap = 0;
  for (let i = 0; i < 60 * 8; i++) {
    legs.undo(root);
    root.position.set(0, ground(0, i * dt * 1.2), i * dt * 1.2);
    root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(i * dt) * 0.4);
    mixer.update(i % 120 === 60 ? 0.3 : dt); /* every 2 s the clip jumps 0.3 s in one frame, as a loop seam does */
    root.updateMatrixWorld(true);
    const g = legs.stand(root, ground, withDt ? dt : undefined);
    if (g !== null && i > 30) gap = Math.max(gap, g);
    const inv = root.matrixWorld.clone().invert();
    legs.reach.legs.forEach((L) => {
      const j = R.jointsOf(L).map((p) => p.clone().applyMatrix4(inv)), d = j[1].clone().sub(j[0]).normalize(), p = prev.get(L.name);
      if (p && i > 30) most.set(L.name, Math.max(most.get(L.name) ?? 0, (p.angleTo(d) * 180) / Math.PI));
      prev.set(L.name, d);
    });
  }
  return { most, gap, worst: Math.max(...most.values()) };
}
const before = run(false), after = run(true);
const say = (m) => [...m.most].map(([k, v]) => `${k} ${v.toFixed(1)}`).join(" · ");
console.log(`without dt: ${say(before)} · gap ${before.gap.toFixed(3)}`);
console.log(`with dt:    ${say(after)} · gap ${after.gap.toFixed(3)}`);
check("1. with dt the worst thigh turn a frame is lower than without", after.worst < before.worst, `${after.worst.toFixed(1)}° vs ${before.worst.toFixed(1)}°`);
check("2. with dt every thigh turns under 12° a frame", after.worst < 12, `${after.worst.toFixed(1)}°`);
check("3. with dt the planted feet stand on the ground as well as without (gap within 0.005 of it)", after.gap <= before.gap + 0.005, `${after.gap.toFixed(4)} vs ${before.gap.toFixed(4)}`);
process.exit(done());
