#!/usr/bin/env node
/**
 * 🎭 DOOMTEN: the next round of masks, built from J's scores: Straight 2 and Straight 4 (7 each), the barred mouth of the one he
 * gave a 9, Blade 3's chin, a level brow and level eyes. Six takes of one calm face, from one table.
 *   node src/features/skins/make/six.mjs --shots <folder> [--files <folder>]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { CLIPS, stand } from "../doom/rig.ts";
import { draw, glb } from "./voxel.mjs";
import { monarch } from "./monarch.mjs";
import { cloth } from "./cloth.mjs";
import { WORN } from "./sharp.mjs";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, SHOTS = arg("--shots"), FILES = arg("--files"), ONLY = arg("--only")?.split(",");
const EDGE = [[0.86, 0.2], [0.9, 0.45], [0.84, 0.66], [0.58, 0.86]], BROW = [[0.16, 0.275], [0.5, 0.262], [0.84, 0.25]];
export const SIX = [
  { id: "monarch_calm1", title: "Calm", why: "The closest to your 7s: the same big planes, now with a level brow, level eyes, a shorter nose, a straight mouth and the pointed chin you liked. Four edges catch the light.", level: 2, calm: { light: ["N0 N1", "H2 H4", "BM B1", "BM B2"], dark: [] } },
  { id: "monarch_calm2", title: "Cheek plates", why: "The cheeks are their own plates: one clean cut runs from the nose to the jaw on each side, and the cheekbone edge is bright.", level: 3, calm: { light: ["N0 N1", "H2 H4", "BM B1", "BM B2", "C1 K"], dark: ["C1 C4", "C4 M2", "M2 J2"] } },
  { id: "monarch_calm3", title: "Riveted", why: "The calm face with small rivets round the edge and along the brow, so it reads as a worked iron plate.", level: 2, calm: { light: ["N0 N1", "H2 H4", "BM B1", "BM B2"], dark: ["U0 U1", "U1 U2"], rivets: [...EDGE, ...BROW] } },
  { id: "monarch_calm4", title: "Barred mouth", why: "The calm face with the barred mouth of the one you gave a 9.", level: 2, calm: { bars: true, light: ["N0 N1", "H2 H4", "BM B1", "BM B2"], dark: ["C1 C4"] } },
  { id: "monarch_calm5", title: "Your 9, sharpened", why: "Your 9 again: a tall square plate in bigger blocks with the barred mouth, and the calm brow, nose and chin cut into it.", level: 2, s: 0.25, calm: { bars: true, square: true, nose: 0.15, chin: 0.7, soft: 0.7, light: ["BM B1", "BM B2"], dark: [], rivets: EDGE.slice(0, 3) } },
  { id: "monarch_calm6", title: "V forehead", why: "The split forehead of Straight 4, your other 7, over cheek plates and the barred mouth: the most detail of the six.", level: 4, calm: { bars: true, light: ["N0 N1", "H2 H4", "BM B1", "BM B2", "C1 K"], dark: ["U0 U1", "U1 U2", "V1 V2", "C1 C4", "C4 M2"], rivets: EDGE } },
];
/** The whole man to set walking in a world: my pick of the six, the red cape with its gold edge, and all his moves. */
const WALKER = { id: "monarch_walker", title: "The Iron Monarch", why: "The whole man: he stands, walks, runs, turns, flies, fires, takes his mask off and works his hood.", ...WORN, red: true };
if (process.argv[1]?.endsWith("six.mjs")) {
  const t0 = Date.now(), faces = [], clips = FILES ? CLIPS.map((c) => ({ ...c, cape: cloth(c) })) : null;
  for (const d of [SHOTS, FILES]) if (d) fs.mkdirSync(d, { recursive: true });
  for (const m of FILES ? [...SIX, WALKER] : SIX) {
    if (ONLY && !ONLY.includes(m.id)) continue;
    const f = monarch(12, m), rest = { ...stand(0), head: { r: [0, 0, 0] }, body: { r: [0, 0, 0] } }, cell = [];
    for (const yaw of [0, -38]) cell.push(await (await draw(f, rest, null, null, { yaw, pitch: 0, dist: 36, look: [0, 28, 2], ground: false }, 330, 390)).toBuffer());
    const pic = await sharp({ create: { width: 660, height: 390, channels: 3, background: "#000" } }).composite(cell.map((input, i) => ({ input, left: i * 330, top: 0 }))).png().toBuffer(); if (m !== WALKER) faces.push(pic); if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${m.id}.png`), pic);
    if (FILES) { const b = await glb(f, clips, f.cloth, m.id); fs.writeFileSync(path.join(FILES, `${m.id}.glb`), b); fs.writeFileSync(path.join(FILES, `${m.id}.card.json`), JSON.stringify({ model: m.id, glb: `${m.id}.glb`, view: "model", fps: 24, units: "blocks (1 block = 16 skin pixels), seconds", lane: "DOOMTEN", title: m.title, why: m.why, kind: "voxels", faces: f.quads.length, texture_px: f.size, rights: "original model and original pixel art", source: "src/features/skins/make/six.mjs", clips: clips.map(({ name, title, seconds, loop, trigger, speed, note }) => ({ name, title, seconds, loop, trigger, ...(speed ? { speed } : {}), note })) }, null, 1)); }
    console.log(m.id, `${f.quads.length} faces`);
  }
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (SHOTS && faces.length === SIX.length) await sharp({ create: { width: 1320, height: 1170, channels: 3, background: "#000" } }).composite(faces.map((input, i) => ({ input, left: (i % 2) * 660, top: (i >> 1) * 390 }))).png().toFile(path.join(SHOTS, "six.png"));
}
