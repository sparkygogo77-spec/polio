#!/usr/bin/env node
/**
 * 🔬 PHYSAUDIT2: the model pipeline's seam check. Names every part of a .glb's clips that would jolt in the sandbox:
 * a looping clip whose part ends more than 5° turned from where it starts, or any part turning faster than 400°/s
 * between two keys. Exits 1 when anything is flagged (so a pipeline step fails), 0 when the file is clean.
 *
 *   node scripts/clip-seams.mjs <file.glb> [more.glb …] [--seam 5] [--fast 400] [--clip <name regex>] [--all] [--json]
 *
 * The rules live in src/features/creatures/clipSeams.ts (which clips loop: `LOOPING`).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const has = (k) => { const i = args.indexOf(`--${k}`); if (i < 0) return false; args.splice(i, 1); return true; };
const json = has("json"), all = has("all");
const limits = { seamDeg: Number(opt("seam", 5)), maxDegPerSec: Number(opt("fast", 400)) };
const only = opt("clip", null);
if (!args.length) { console.error("usage: node scripts/clip-seams.mjs <file.glb> [--seam 5] [--fast 400] [--clip <regex>] [--all] [--json]"); process.exit(2); }

const ROOT = new URL("..", import.meta.url);
const req = createRequire(new URL("package.json", ROOT));
const threeDir = req.resolve("three").replace(/\\/g, "/").replace(/build\/three\.(cjs|module\.js)$/, "");
const { GLTFLoader } = await import("file:///" + threeDir + "examples/jsm/loaders/GLTFLoader.js");
globalThis.self = globalThis;
const S = await import(new URL("src/features/creatures/clipSeams.ts", ROOT).href);

let flagged = 0;
const report = [];
for (const file of args) {
  const buf = readFileSync(file);
  const gltf = await new Promise((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
  const clips = gltf.animations.filter((c) => !only || new RegExp(only, "i").test(c.name));
  const flags = clips.flatMap((c) => S.clipSeams(c, limits));
  flagged += flags.length;
  report.push({ file, clips: clips.length, looping: clips.filter((c) => S.loops(c.name)).map((c) => c.name), flags });
  if (!json) {
    console.log(`${file.split(/[\\/]/).pop()}: ${clips.length} clips, ${flags.length ? `${flags.length} parts to mend` : "clean"}`);
    /* per clip, its worst parts (every part with --all) */
    for (const c of clips) {
      const mine = flags.filter((f) => f.clip === c.name);
      if (!mine.length) continue;
      const seam = Math.max(0, ...mine.map((f) => (f.why.includes("seam") ? f.seamDeg : 0))), fast = Math.max(0, ...mine.map((f) => f.fastDegPerSec));
      console.log(`  ${c.name}${S.loops(c.name) ? " (loops)" : ""}: ${mine.length} parts · worst seam ${seam.toFixed(1)}° · fastest ${Math.round(fast)}°/s`);
      for (const f of all ? mine : mine.slice(0, 4)) console.log(`    ${S.sayFlag(f)}`);
    }
  }
}
if (json) console.log(JSON.stringify(report, null, 1));
process.exit(flagged ? 1 : 0);
