#!/usr/bin/env node
/**
 * 🦵 LEGFIX (coordinator 70, 6 Dec 2026): the drawn legs reach the feet. No page; J's own model files from
 * Documents/LanternLive (a check is skipped, not passed, when its file is not on this PC).
 *
 *   node tests/legfix.mjs
 *
 * A. 🦀 crab5_reef on a flat and a sloped seabed, through its walk: every foot the clip has down is on the ground under
 *    it (gap under 0.05 blocks), and the legs stay joined. The base's way (lowest part touches) is measured beside it.
 * B. 🕸 spider_orb (SPIDER's clips) walked by the step engine on flat and sloped ground: every drawn foot is within 0.05
 *    of the engine's foot, and the planted feet are on the ground.
 *
 * Covers: src/features/creatures/legReach.ts, src/features/creatures/clips.ts, src/features/models/stage/life.ts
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
let R = null, E = null;
try { R = await import(new URL("src/features/creatures/legReach.ts", ROOT).href); } catch (e) { check("0. legReach.ts loads", false, e.message.split("\n")[0]); }
try { E = await import(new URL("src/features/creatures/spiderStep.ts", ROOT).href); } catch (e) { console.log("no spiderStep:", e.message.split("\n")[0]); }
const LIB = join(homedir(), "Documents", "LanternLive", "creatures");
const load = async (f) => {
  const buf = readFileSync(f);
  return new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
};
const SEABED = -21;
const grounds = { flat: () => SEABED, slope: (x, z) => SEABED + 0.45 * x + 0.2 * z };

/* A. the crab */
const crabFile = join(LIB, "spidercrab", "takes_r5", "crab5_reef.glb");
if (!existsSync(crabFile)) console.log("A. skipped: no crab5_reef.glb on this PC");
else {
  const gltf = await load(crabFile);
  const scene = new THREE.Group(), root = gltf.scene;
  scene.add(root);
  const walk = gltf.animations.find((c) => c.name === "crab_walk");
  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(walk).play();
  if (R) {
    const stand = new R.LegStand(root);
    check("A0. the crab's eight legs are found, hip to tip", stand.reach.legs.length === 8 && stand.reach.legs.every((l) => l.segs.length >= 3),
      stand.reach.legs.map((l) => `${l.name}:${l.segs.map((s) => s.node.name.replace(/^crab_/, "")).join(">")}`).join(" "));
  }
  for (const [name, g] of Object.entries(grounds)) {
    let worst = 0, base = 0, open = 0, frames = 0;
    const stand = R ? new R.LegStand(root) : null;
    for (const yaw of [0, 1.1]) for (let k = 0; k < 10; k++) {
      mixer.setTime((walk.duration * k) / 10);
      root.position.set(3, SEABED + 5, -2); root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw); root.updateMatrixWorld(true);
      if (!stand) continue;
      const feet = stand.reach.feet(), floor = Math.min(...feet.map((p) => p.y)), down = feet.map((p) => p.y - floor < 0.05);
      /* the base's way: the lowest foot (against the ground under it) touches, the rest hang */
      const lowest = Math.min(...feet.map((p) => p.y - g(p.x, p.z)));
      feet.forEach((p, i) => { if (down[i]) base = Math.max(base, p.y - lowest - g(p.x, p.z)); });
      const was = stand.reach.legs.map((l) => R.jointsOf(l));
      stand.stand(root, g);
      stand.reach.feet().forEach((p, i) => { if (down[i]) worst = Math.max(worst, Math.abs(p.y - g(p.x, p.z))); });
      /* joined: each loose joint's two ends as near each other as the clip had them */
      stand.reach.legs.forEach((l, i) => { const j = R.jointsOf(l); j.slice(1).forEach((p, n) => { const d0 = was[i][n + 1].distanceTo(was[i][n]), d1 = p.distanceTo(j[n]); open = Math.max(open, Math.abs(d1 - d0)); }); });
      frames++;
    }
    check(`A1. crab, ${name} seabed: every foot down is on the ground (gap < 0.05)`, !!R && frames > 0 && worst < 0.05,
      `worst ${worst.toFixed(3)} blocks over ${frames} frames · the base's way: ${base.toFixed(2)} blocks`);
    if (R) check(`A2. crab, ${name} seabed: the legs keep their length`, open < 0.05, `most change ${open.toFixed(3)}`);
  }
}

/* B. the spider */
const spiderFile = join(LIB, "spider", "orb", "spider_orb.glb");
if (!existsSync(spiderFile)) console.log("B. skipped: no spider_orb.glb on this PC");
else if (!E) check("B. spiderStep.ts loads", false);
else {
  const gltf = await load(spiderFile);
  const clips = new Map(gltf.animations.map((a) => [a.name, new THREE.AnimationClip(a.name, a.duration, a.tracks.filter((t) => !t.name.startsWith("spider_motion.")))]));
  gltf.scene.traverse((o) => { if (/spiderling|dragline/.test(o.name)) o.visible = false; });
  const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
  const scale = 8.5 / Math.max(1, Math.max(size.x, size.z));
  for (const [name, g0] of Object.entries(grounds)) {
    const g = (x, z) => g0(x, z) - SEABED;
    const ground = { foothold: (p) => [p[0], g(p[0], p[2]), p[2]], solid: (p) => p[1] < g(p[0], p[2]) - 1e-4 };
    const { body: b, shape } = E.newSpider(8, ground);
    /* as the sandbox draws it (clips.ts ClipBody): the clip spider at the body's contact point, turned by its frame */
    const holder = new THREE.Group(), inner = gltf.scene.clone(true);
    inner.rotation.y = Math.PI; inner.scale.setScalar(scale); holder.add(inner);
    const mixer = new THREE.AnimationMixer(inner);
    mixer.clipAction(clips.get("spider_walk")).play();
    const reach = R ? R.LegReach.of(inner) : null;
    /* sized as ClipBody sizes it: the shortest leg reaches the engine's farthest foot */
    if (reach) { holder.updateMatrixWorld(true); inner.scale.setScalar((shape.reach * 1.03 * scale) / reach.shortest()); }
    let pair = null, worst = 0, planted = 0, frames = 0, swingFar = 0;
    let seed = 3;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 60 * 4; i++) {
      E.stepSpider(b, shape, { speed: 4, aim: i > 120 ? [0, 0, 1] : null, turnRate: 3, rand }, 1 / 60);
      if (i % 12) continue;
      const u = new THREE.Vector3(...b.up).normalize(), f0 = new THREE.Vector3(...b.face);
      const f = f0.sub(u.clone().multiplyScalar(f0.dot(u))).normalize(), r = f.clone().cross(u).normalize();
      holder.position.set(...b.pos); holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.clone().negate(), u, f)); holder.updateMatrixWorld(true);
      reach?.undo(); mixer.update(1 / 5);
      if (!reach) continue;
      holder.updateMatrixWorld(true);
      pair ??= R.pairLegs(reach, b.legs, b.legs.map((l) => new THREE.Vector3(...l.foot)));
      const targets = reach.legs.map(() => null);
      b.legs.forEach((l, k) => { targets[pair[k]] = new THREE.Vector3(...l.foot); });
      reach.reach(targets);
      const drawn = reach.feet();
      b.legs.forEach((l, k) => {
        const d = drawn[pair[k]].distanceTo(new THREE.Vector3(...l.foot));
        if (l.lifted) swingFar = Math.max(swingFar, d); else worst = Math.max(worst, d);
        if (!l.lifted) planted = Math.max(planted, Math.abs(l.foot[1] - g(l.foot[0], l.foot[2])));
      });
      frames++;
    }
    /* its left legs on the engine's left, front legs in front (the clip spider faces where it walks) */
    const sides = pair ? [...new Set(reach.legs.map((L, q) => `${L.side}${b.legs[pair.indexOf(q)].side}`))].sort().join(" ") : "";
    const order = pair ? reach.legs.every((L, q) => b.legs[pair.indexOf(q)].k === L.n - 1) : false;
    check(`B0. spider, ${name} ground: drawn leg L1..L4 / R1..R4 is the engine's leg on that side, front to back`, sides.split(" ").length === 2 && order, `sides ${sides}`);
    check(`B1. spider, ${name} ground: each drawn foot on its planted foot (within 0.05)`, !!R && frames > 0 && worst < 0.05 && new Set(pair ?? []).size === 8,
      `worst ${worst.toFixed(3)} · swinging ${swingFar.toFixed(3)} · legs paired ${new Set(pair ?? []).size} · ${frames} frames`);
    check(`B2. spider, ${name} ground: the planted feet are on the ground (gap < 0.05)`, frames > 0 ? planted < 0.05 : true, `worst ${planted.toFixed(3)}`);
  }
}
process.exit(done());
