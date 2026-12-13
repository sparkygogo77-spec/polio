#!/usr/bin/env node
/**
 * 🎭 DOOMSHARP: ten sharp masks from one table: five levels of line, each straight and as a blade. Writes the sheet of
 * faces, and with --files the ten models and cards (the cape is simulated once and shared). Prints what each one took.
 *   node src/features/skins/make/ten.mjs --shots <folder> [--files <folder>]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { CLIPS, stand } from "../doom/rig.ts";
import { draw, glb } from "./voxel.mjs";
import { monarch } from "./monarch.mjs";
import { cloth } from "./cloth.mjs";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, SHOTS = arg("--shots"), FILES = arg("--files");
const SAY = ["Six planes a side and nothing drawn on them. The shape alone.", "The nose, chin and brow edges catch the light.", "The cheekbone breaks out on its own, with one cut from nose to jaw.", "The forehead splits into a V and every main edge is drawn.", "Every plane apart, with cuts down the chin, cheek and brow."];
export const TEN = [false, true].flatMap((blade) => [1, 2, 3, 4, 5].map((level) => ({ id: `monarch_${blade ? "blade" : "straight"}${level}`, level, blade, title: `${blade ? "Blade" : "Straight"} ${level}`, why: `${SAY[level - 1]} ${blade ? "Long nose, pointed chin, steep brow." : "Square nose and chin."}` })));
const t0 = Date.now(), took = [], faces = [], clips = FILES ? CLIPS.map((c) => ({ ...c, cape: cloth(c) })) : null; if (clips) console.log(`cape, once: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const m of TEN) {
  const t = Date.now(), f = monarch(12, m), rest = { ...stand(0), head: { r: [0, 0, 0] }, body: { r: [0, 0, 0] } }, cell = []; let kb = 0;
  for (const yaw of [0, -38]) cell.push(await (await draw(f, rest, null, null, { yaw, pitch: 0, dist: 36, look: [0, 28, 2], ground: false }, 330, 390)).toBuffer());
  const pic = await sharp({ create: { width: 660, height: 390, channels: 3, background: "#000" } }).composite(cell.map((input, i) => ({ input, left: i * 330, top: 0 }))).png().toBuffer(); faces.push(pic); if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${m.id}.png`), pic);
  if (FILES) { const b = await glb(f, clips, f.cloth, m.id); kb = Math.round(b.length / 1024); fs.writeFileSync(path.join(FILES, `${m.id}.glb`), b); fs.writeFileSync(path.join(FILES, `${m.id}.card.json`), JSON.stringify({ model: m.id, glb: `${m.id}.glb`, view: "model", fps: 24, units: "blocks (1 block = 16 skin pixels), seconds", lane: "DOOMSHARP", title: m.title, why: m.why, kind: "voxels", faces: f.quads.length, texture_px: f.size, rights: "original model and original pixel art", source: "src/features/skins/make/ten.mjs", clips: clips.map(({ name, title, seconds, loop, trigger, speed, note }) => ({ name, title, seconds, loop, trigger, ...(speed ? { speed } : {}), note })) }, null, 1)); }
  took.push((Date.now() - t) / 1000); console.log(m.id, `${took.at(-1).toFixed(1)} s, ${f.quads.length} faces${kb ? `, ${kb} KB` : ""}`);
}
console.log(`all ten: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (SHOTS) await sharp({ create: { width: 1320, height: 1950, channels: 3, background: "#000" } }).composite(faces.map((input, i) => ({ input, left: i < 5 ? 0 : 660, top: (i % 5) * 390 }))).png().toFile(path.join(SHOTS, "ten.png"));
