#!/usr/bin/env node
/**
 * 🔬 PHYSAUDIT2: the model pipeline's seam check (src/features/creatures/clipSeams.ts, scripts/clip-seams.mjs) names
 * the recording jolts that flicked the orb weaver's legs: a looping clip's part ending over 5° from its start, or any
 * part turning over 400°/s between two keys.
 *
 *   node tests/physaudit2-seams.mjs
 *
 * 1. A made-up clip that ends where it starts and turns slowly is clean.
 * 2. A made-up looping clip ending 10° off is flagged "seam"; the same clip named as a one-shot (a bite) is not.
 * 3. A made-up clip turning 30° in one 1/30 s key (900°/s) is flagged "fast", at that key's time.
 * 4. J's spider_orb.glb: walk and run front thighs (L1/R1 femur) are flagged with seams of 20–53°.
 * 5. spider_orb.glb: turn_left's back thighs (L4 and R3 femur) have seams of about 80°.
 * 6. The script exits 1 on spider_orb.glb and names spider_walk.
 *
 * Covers: src/features/creatures/clipSeams.ts, scripts/clip-seams.mjs
 */
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checker } from "./header-lib.mjs";

const ROOT = new URL("..", import.meta.url);
const { check, done } = checker();
globalThis.self = globalThis;
const S = await import(new URL("src/features/creatures/clipSeams.ts", ROOT).href);

/* a quaternion track turning about y through the given angles (degrees), keyed every 1/30 s */
const yTrack = (name, degs) => ({
  name: `${name}.quaternion`,
  times: degs.map((_, i) => i / 30),
  values: degs.flatMap((d) => { const h = (d * Math.PI) / 360; return [0, Math.sin(h), 0, Math.cos(h)]; }),
});
const ramp = (from, to, n) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
const clean = S.clipSeams({ name: "x_walk", duration: 1, tracks: [yTrack("leg", [...ramp(0, 10, 15), ...ramp(10, 0, 16)])] });
check("1. a clip that ends where it starts and turns slowly is clean", clean.length === 0, JSON.stringify(clean));
const off = { duration: 1, tracks: [yTrack("leg", ramp(0, 10, 31))] };
const loopFlags = S.clipSeams({ name: "x_idle", ...off }), onceFlags = S.clipSeams({ name: "x_bite", ...off });
check("2. a looping clip 10° off at its seam is flagged; a one-shot is not",
  loopFlags.length === 1 && loopFlags[0].why.includes("seam") && Math.abs(loopFlags[0].seamDeg - 10) < 0.01 && onceFlags.length === 0,
  `idle ${loopFlags.map(S.sayFlag).join(" | ")} · bite ${onceFlags.length}`);
const jolt = S.clipSeams({ name: "x_bite", duration: 1, tracks: [yTrack("leg", [0, 1, 2, 32, 33, 34, 35])] });
check("3. a part turning 30° in one 1/30 s key is flagged fast (900°/s at 0.067 s)",
  jolt.length === 1 && jolt[0].why.join() === "fast" && Math.abs(jolt[0].fastDegPerSec - 900) < 1 && Math.abs(jolt[0].fastAt - 2 / 30) < 1e-6,
  jolt.map(S.sayFlag).join(" | "));

const file = join(homedir(), "Documents", "LanternLive", "creatures", "spider", "orb", "spider_orb.glb");
if (!existsSync(file)) { console.log("skipped 4-6: no spider_orb.glb on this PC"); process.exit(done()); }
const req = createRequire(new URL("package.json", ROOT));
const threeDir = req.resolve("three").replace(/\\/g, "/").replace(/build\/three\.(cjs|module\.js)$/, "");
const { GLTFLoader } = await import("file:///" + threeDir + "examples/jsm/loaders/GLTFLoader.js");
const buf = readFileSync(file);
const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
const flagsOf = (name) => S.clipSeams(gltf.animations.find((a) => a.name === name));
const seamOf = (flags, part) => flags.find((f) => f.track === `${part}.quaternion` && f.why.includes("seam"))?.seamDeg ?? 0;
const fronts = ["spider_walk", "spider_run"].flatMap((c) => { const f = flagsOf(c); return ["L1", "R1"].map((l) => [`${c} ${l}`, seamOf(f, `spider_leg${l}_femur`)]); });
check("4. walk and run front thighs are flagged with seams of 20–53°", fronts.every(([, d]) => d >= 20 && d <= 53.5), fronts.map(([k, d]) => `${k} ${d.toFixed(1)}°`).join(" · "));
const turn = flagsOf("spider_turn_left"), backs = ["L4", "R3"].map((l) => [l, seamOf(turn, `spider_leg${l}_femur`)]);
check("5. turn_left's back thighs have seams of about 80° (70–90°)", backs.every(([, d]) => d >= 70 && d <= 90), backs.map(([k, d]) => `${k} ${d.toFixed(1)}°`).join(" · "));
const run = spawnSync(process.execPath, [fileURLToPath(new URL("scripts/clip-seams.mjs", ROOT)), file], { encoding: "utf8" });
check("6. the script exits 1 on spider_orb.glb and names spider_walk", run.status === 1 && /spider_walk \(loops\)/.test(run.stdout), `exit ${run.status}`);
process.exit(done());
