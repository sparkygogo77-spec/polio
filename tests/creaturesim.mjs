#!/usr/bin/env node
/**
 * 🦑 CREATURESIM (coordinator 72, 7 Dec 2026): the sandbox shows what is really happening. No page: J's own model files
 * from Documents/LanternLive run through the sandbox's own creature code in Node (a check is skipped, not passed, when
 * its file is not on this PC).
 *
 *   node tests/creaturesim.mjs
 *
 * A. 🐙 "floating damn kraken wth" (J, 01:04): the kraken (kraken_t6) as a sandbox guest, 60 s in a 20-deep and a
 *    45-deep sea. Its jet swim stands it 30 blocks tall: in the shallow sea it crawls the bed instead (lowest part on the
 *    bed, no jet); in the deep sea it jets and every swimming frame stays under the surface. Base: 24 blocks out.
 * B. 🕷 "disconnections of the spiders joints" (J, 01:04): a joint check any model can run (`rig/jointCheck.ts`: the
 *    closest distance between neighbouring leg parts' meshes). spider_orb and crab5_reef through every clip: under 2% of
 *    a leg. The step-engine spider (clips.ts ClipBody: legs bent onto the engine's feet) on flat, slope and steps: under
 *    2% of a leg. Base: the bend opened the spider's tibia joint to 10% of a leg.
 *
 * Covers: src/features/creatures/guest.ts, src/features/creatures/legReach.ts, src/features/rig/jointCheck.ts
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
const load = async (p) => { try { return await import(new URL(p, import.meta.url).href); } catch (e) { console.log(`no ${p}:`, e.message.split("\n")[0]); return null; } };
const G = await load("../src/features/creatures/guest.ts");
const R = await load("../src/features/creatures/legReach.ts");
const E = await load("../src/features/creatures/spiderStep.ts");
const J = await load("../src/features/rig/jointCheck.ts");

/* A. the kraken */
const krakenFile = join(LIB, "kraken", "kraken_t6.glb");
if (!existsSync(krakenFile)) console.log("A. skipped: no kraken_t6.glb on this PC");
else for (const BED of [-20, -45]) {
  const gltf = await loadGlb(krakenFile), TOP = 0;
  const ground = () => BED, water = () => TOP;
  const g = new G.Guest("k", "kraken", "kraken_t6.glb", gltf.scene, gltf.animations, true, 0, 7, true);
  g.measureSwims?.(); g.mixer.update(0); g.measureTall?.();
  g.wet = { water, nearest: (x, z) => [x, z] };
  g.place(0, 0, ground);
  new THREE.Scene().add(g.root);
  const box = new THREE.Box3();
  let out = 0, swimOut = 0, under = 0, restLift = 0, jets = 0, frames = 0, tallest = 0;
  for (let i = 0; i < 600; i++) {
    g.step(0.1, ground); g.root.updateMatrixWorld(true);
    box.setFromObject(g.body);
    const swimming = /swim|jet/.test(g.baseName);
    if (swimming) { jets++; swimOut = Math.max(swimOut, box.max.y - TOP); } else restLift = Math.max(restLift, box.min.y - BED);
    tallest = Math.max(tallest, box.max.y - box.min.y); out = Math.max(out, box.max.y - TOP); under = Math.min(under, box.min.y - BED); frames++;
  }
  const deep = BED < -30;
  check(`A${deep ? 2 : 1}. kraken, ${-BED}-deep sea: ${deep ? "jets with its whole body under the surface" : "crawls the bed (its 30-tall jet does not fit)"}; never out of the water (🐾 MOBWALK: in any pose); into the bed only where a pose stands taller than the sea is deep; on the bed when not swimming`,
    (deep ? jets > 0 && swimOut <= 0.05 : jets === 0) && out <= 0.05 && (under >= -0.05 || tallest > -BED) && -under <= Math.max(0, tallest + BED) + 0.55 && restLift <= 0.05,
    `${jets} of ${frames} frames jetting · most out of the water while jetting ${swimOut === 0 ? "-" : swimOut.toFixed(2)} (any pose ${out.toFixed(2)}) · into the bed ${(-under).toFixed(2)} (it needs ${g.needDepth?.toFixed(1)} deep; tallest pose ${tallest.toFixed(1)}) · lowest part over the bed when not swimming ${restLift.toFixed(2)}`);
}

/* B. joints */
const gapOverClips = async (file) => {
  const gltf = await loadGlb(file), root = gltf.scene;
  root.updateMatrixWorld(true);
  const legs = J.checkLegs(root), leg = R.LegReach.of(root).shortest();
  const mixer = new THREE.AnimationMixer(root);
  let w = null;
  for (const c of gltf.animations) {
    const a = mixer.clipAction(c).play();
    for (let k = 0; k < 8; k++) { mixer.setTime((c.duration * k) / 8); root.updateMatrixWorld(true); const x = J.widestGap(legs); if (x && (!w || x.gap > w.gap)) w = { ...x, clip: c.name }; }
    a.stop(); mixer.uncacheAction(c);
  }
  return { w, leg, n: legs.length };
};
for (const [label, rel] of [["spider_orb", ["spider", "orb", "spider_orb.glb"]], ["crab5_reef", ["spidercrab", "takes_r5", "crab5_reef.glb"]]]) {
  const f = join(LIB, ...rel);
  if (!existsSync(f)) { console.log(`B. skipped: no ${label}.glb on this PC`); continue; }
  if (!J || !R) { check(`B. ${label}: jointCheck.ts loads`, false); continue; }
  const { w, leg, n } = await gapOverClips(f);
  check(`B1. ${label}: every clip keeps every leg joint joined (widest gap under 2% of a leg)`, n >= 4 && !!w && w.gap < leg * 0.02,
    `${n} legs · widest ${w?.gap.toFixed(3)} (${((100 * (w?.gap ?? 0)) / leg).toFixed(1)}% of a ${leg.toFixed(1)} leg) ${w?.from}>${w?.to} in ${w?.clip}`);
}
const spiderFile = join(LIB, "spider", "orb", "spider_orb.glb");
if (existsSync(spiderFile) && E && R && J) {
  const gltf = await loadGlb(spiderFile);
  const clips = new Map(gltf.animations.map((a) => [a.name, new THREE.AnimationClip(a.name, a.duration, a.tracks.filter((t) => !t.name.startsWith("spider_motion.")))]));
  gltf.scene.traverse((o) => { if (/spiderling|dragline/.test(o.name)) o.visible = false; });
  const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
  const scale = 8.5 / Math.max(1, Math.max(size.x, size.z));
  for (const [name, g] of Object.entries({ flat: () => 0, slope: (x, z) => 0.45 * x + 0.2 * z, steps: (x) => Math.floor(x / 2) })) {
    const ground = { foothold: (p) => [p[0], g(p[0], p[2]), p[2]], solid: (p) => p[1] < g(p[0], p[2]) - 1e-4 };
    const { body: b, shape } = E.newSpider(8, ground);
    const holder = new THREE.Group(), inner = gltf.scene.clone(true);
    inner.rotation.y = Math.PI; inner.scale.setScalar(scale); holder.add(inner);
    const mixer = new THREE.AnimationMixer(inner);
    mixer.clipAction(clips.get("spider_walk")).play();
    const reach = R.LegReach.of(inner), chk = J.checkLegs(inner);
    holder.updateMatrixWorld(true); inner.scale.setScalar((shape.reach * 1.03 * scale) / reach.shortest()); holder.updateMatrixWorld(true);
    const leg = reach.shortest();
    let pair = null, worst = null, clipW = 0, seed = 3;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 240; i++) {
      E.stepSpider(b, shape, { speed: 4, aim: i > 120 ? [0, 0, 1] : null, turnRate: 3, rand }, 1 / 60);
      if (i % 12) continue;
      const u = new THREE.Vector3(...b.up).normalize(), f0 = new THREE.Vector3(...b.face);
      const f = f0.sub(u.clone().multiplyScalar(f0.dot(u))).normalize(), r = f.clone().cross(u).normalize();
      holder.position.set(...b.pos); holder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r.clone().negate(), u, f)); holder.updateMatrixWorld(true);
      reach.undo(); mixer.update(1 / 5); holder.updateMatrixWorld(true);
      clipW = Math.max(clipW, J.widestGap(chk).gap);
      pair ??= R.pairLegs(reach, b.legs, b.legs.map((l) => new THREE.Vector3(...l.foot)));
      const targets = reach.legs.map(() => null);
      b.legs.forEach((l, k) => { targets[pair[k]] = new THREE.Vector3(...l.foot); });
      reach.reach(targets);
      const w = J.widestGap(chk);
      if (!worst || w.gap > worst.gap) worst = w;
    }
    check(`B2. step-engine spider, ${name} ground: bent onto the engine's feet, every joint stays joined (under 2% of a leg)`, worst.gap < leg * 0.02,
      `widest ${worst.gap.toFixed(3)} (${((100 * worst.gap) / leg).toFixed(1)}% of a ${leg.toFixed(2)} leg) ${worst.from}>${worst.to} · the clip alone ${clipW.toFixed(3)}`);
  }
} else console.log("B2. skipped: no spider_orb.glb or a module missing");

process.exit(done());
