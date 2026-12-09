#!/usr/bin/env node
/**
 * 🐾 MOBWALK (coordinator 80, 9 Dec 2026; J: "theres something freakishly wrong with the way the mobs move in the builder
 * sandbox"; on the kraken: "its disobeying the water level physics it needs to be in the water when its swimming and not
 * as high as this"). No page: J's model files from Documents/LanternLive through the sandbox's own creature code in Node
 * (a check is skipped, not passed, when its file is not on this PC).
 *
 *   node tests/mobwalk.mjs
 *
 * A. Every mob walks on its gait: no way in or out of a gait (start, stop, enter, land, surface, back up) and no show
 *    (spy hop, yawn, inspect) is a move, and calm it walks on its everyday gait. Base: the mammoth roamed on back_up
 *    (rear first), the croc on walk_stop, the megalodon on spy_hop / yawn, the kraken on swim_land.
 * B. The kraken (kraken_a100) needs water as deep as it stands (base: 4 blocks for an 18-block kraken), and in a sea
 *    with a 6-deep lake beside a 30-deep one, started in the lake, 60 s: its highest part is never out of the water in
 *    any pose (resting too) and it heads out into the deep water; started in the deep water it never goes into the lake.
 *
 * Covers: src/features/creatures/life.ts, src/features/creatures/status.ts, src/features/creatures/guest.ts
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
const S = await import("../src/features/creatures/status.ts");

/* A. gaits */
const BAD = /(^|_)(start|stop|enter|exit|leave|land|surface|emerge|dive|back_?up|reverse|inspect|bump|test|slap|spy_?hop|yawn|startle)(_|$)/i;
const mobs = [
  ["mammoth", ["mammoth", "mammoth_r3_t1_a100.glb"], false, "mammoth_walk"],
  ["croc", ["croc", "croc_a100.glb"], false, "croc_walk"],
  ["megalodon", ["shark", "megalodon_a100.glb"], true, "mega_swim"],
  ["kraken", ["kraken", "kraken_a100.glb"], true, "kraken_swim_glide"],
];
for (const [label, rel, water, gait] of mobs) {
  const f = join(LIB, ...rel);
  if (!existsSync(f)) { console.log(`A. skipped: no ${rel.at(-1)} on this PC`); continue; }
  const gltf = await loadGlb(f);
  const g = new G.Guest("a", label, rel.at(-1), gltf.scene, gltf.animations, label !== "megalodon", 0, 7, water);
  const bad = g.sort.moves.filter((n) => BAD.test(n));
  const calm = S.moveFor(label === "croc" ? g.sort.moves.filter((n) => !/swim/.test(n)) : g.sort.moves, g.sort.speed, false);
  check(`A. ${label}: walks only on gaits (no start, stop, back up, spy hop …) and calm on ${gait}`, bad.length === 0 && calm === gait,
    `moves ${g.sort.moves.join(" ")} · calm ${calm}${bad.length ? " · not gaits: " + bad.join(" ") : ""}`);
}

/* B. the kraken in the water */
const krakenFile = join(LIB, "kraken", "kraken_a100.glb");
if (!existsSync(krakenFile)) console.log("B. skipped: no kraken_a100.glb on this PC");
else {
  const TOP = 0, LAKE = -6, SEA = -30;
  const ground = (x) => (x < 0 ? LAKE : SEA), water = () => TOP;
  const nearest = (x, z, deep) => (deep <= TOP - LAKE ? [x, z] : deep <= TOP - SEA ? [Math.max(x, 8), z] : null);
  const run = async (x0) => {
    const gltf = await loadGlb(krakenFile);
    const g = new G.Guest("k", "kraken", "kraken_a100.glb", gltf.scene, gltf.animations, true, 0, 7, true);
    g.mixer.update(0); g.measureTall?.();
    g.wet = { water, nearest };
    g.place(x0, 0, ground);
    new THREE.Scene().add(g.root);
    const box = new THREE.Box3();
    let out = -Infinity, outRest = -Infinity, lakeFrames = 0, frames = 0, tall = 0;
    for (let i = 0; i < 600; i++) {
      g.step(0.1, ground); g.root.updateMatrixWorld(true);
      box.setFromObject(g.body); tall = Math.max(tall, box.max.y - box.min.y);
      out = Math.max(out, box.max.y - TOP); if (g.state === "rest") outRest = Math.max(outRest, box.max.y - TOP);
      if (i > 300 && g.base.x < 0) lakeFrames++;
      frames++;
    }
    return { need: g.needDepth, out, outRest, lakeFrames, frames, x: g.base.x, tall };
  };
  const shallow = await run(-20), deep = await run(20);
  check("B1. the kraken needs water as deep as it stands (more than the 6-deep lake)", shallow.need > TOP - LAKE && shallow.need >= 12, `needs ${shallow.need?.toFixed(1)} blocks · stands up to ${shallow.tall.toFixed(1)}`);
  check("B2. started in the 6-deep lake: never out of the water in any pose, and it heads out into the deep sea", shallow.out <= 0.05 && shallow.lakeFrames < 150,
    `highest part over the surface ${shallow.out.toFixed(2)} (resting ${shallow.outRest === -Infinity ? "-" : shallow.outRest.toFixed(2)}) · in the lake ${shallow.lakeFrames} of the last 299 frames · ends at x ${shallow.x.toFixed(1)}`);
  check("B3. started in the 30-deep sea: never out of the water, never into the lake", deep.out <= 0.05 && deep.lakeFrames === 0,
    `highest part over the surface ${deep.out.toFixed(2)} (resting ${deep.outRest === -Infinity ? "-" : deep.outRest.toFixed(2)}) · in the lake ${deep.lakeFrames} frames · ends at x ${deep.x.toFixed(1)}`);
}

process.exit(done());
