#!/usr/bin/env node
/**
 * 🎭 DOOMSKIN: writes every design: the skins the Builder's shelf holds (public/skins), and for J's rounds the skin, the
 * costume .glb, its card and the pictures.
 *   node src/features/skins/make/make.mjs [--only A,B] [--files <folder>] [--shots <folder>] [--moves A]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { Costume, Skin, draw, glb } from "./kit.mjs";
import { CLIPS, DESIGNS, under } from "./designs.mjs";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const only = arg("--only")?.split(","), FILES = arg("--files"), SHOTS = arg("--shots"), MOVES = arg("--moves");
const PUB = path.join(import.meta.dirname, "../../../../public/skins");
for (const d of [PUB, FILES, SHOTS]) if (d) fs.mkdirSync(d, { recursive: true });
const FRONT = { yaw: -24, pitch: 5, dist: 112, look: [0, 19.5, 0] }, HERO = { yaw: -44, pitch: 6, dist: 126, look: [0, 20.5, -3] }, BACK = { yaw: 152, pitch: 8, dist: 116, look: [0, 19, -2] }, FACE = { yaw: -18, pitch: 2, dist: 48, look: [0, 28.5, 0], ground: false };
const PLAIN = { yaw: -28, pitch: 8, dist: 92, look: [0, 16, 0] }, walk = CLIPS[1].pose(0.2), stride = CLIPS[1].pose(0.22);

for (const d of DESIGNS) {
  if (only && !only.includes(d.key)) continue;
  const s = new Skin(); d.paint(s);
  const png = await sharp(Buffer.from(s.px), { raw: { width: 64, height: 64, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  if (d.id !== "monarch") fs.writeFileSync(path.join(PUB, `${d.id}.png`), png); // the Monarch's own file comes from doom.mjs
  const plain = new Costume(s).bake(), // in the game a plain skin does not glow, so its picture does not either
    worn = new Skin(); plain.sheet.glow.fill(0);
  d.paint(worn); under(worn, d);
  const c = new Costume(worn); c.boxes = c.boxes.filter((b) => !(b.bone === "head" && b.over)); // the cube hood stands in for the painted one, so it can come down
  d.build(c); c.bake();
  const file = await glb(c, CLIPS, d.id), boxes = c.boxes.length;
  if (FILES) {
    fs.writeFileSync(path.join(FILES, `skin_${d.id}.png`), png); fs.writeFileSync(path.join(FILES, `costume_${d.id}.glb`), file);
    fs.writeFileSync(path.join(FILES, `costume_${d.id}.card.json`), JSON.stringify({ model: `costume_${d.id}`, glb: `costume_${d.id}.glb`, view: "model", fps: 24, units: "blocks (1 block = 16 skin pixels), seconds", lane: "DOOMSKIN", round: 1, take: d.key, title: d.name, why: d.why, kind: "boxes", box_count: boxes, texture_px: 256, skin: `skin_${d.id}.png`, nodes: Object.keys(c.bones), rights: "original model and original pixel art", source: "src/features/skins/make", clips: CLIPS.map(({ name, title, seconds, loop, trigger, speed, note }) => ({ name, title, seconds, loop, trigger, ...(speed ? { speed } : {}), note })) }, null, 1));
  }
  if (SHOTS) {
    const out = (n, im) => im.png().toFile(path.join(SHOTS, `${n}.png`));
    const [f, b, h, w] = [await draw(c, stride, HERO), await draw(c, walk, BACK), await draw(c, {}, FACE), await draw(plain, walk, PLAIN)];
    await out(d.id, f); await out(`${d.id}_back`, b); await out(`${d.id}_face`, h); await out(`${d.id}_skin`, w);
  }
  if (SHOTS && MOVES === d.key) for (const k of CLIPS) { // four moments side by side
    const T = k.loop ? [0, 0.25, 0.5, 0.75] : [0.1, 0.4, 0.65, 1], cam = { ...FRONT, yaw: /walk|run|throw/.test(k.name) ? -62 : -26, dist: 122, look: [0, 19, 0] };
    const cells = []; for (const t of T) cells.push(await (await draw(c, k.pose(t), cam, 240, 320)).toBuffer());
    await sharp({ create: { width: 960, height: 320, channels: 3, background: "#0b0a14" } }).composite(cells.map((input, i) => ({ input, left: i * 240, top: 0 }))).png().toFile(path.join(SHOTS, `move_${k.name}.png`));
  }
  console.log(d.key, d.id, `${boxes} cubes, ${c.quads.length * 2} triangles, glb ${Math.round(file.length / 1024)} KB, skin ${png.length} bytes`);
}
if (!only) fs.writeFileSync(path.join(PUB, "../../src/features/skins/designs.json"), JSON.stringify(DESIGNS.map(({ id, name, mask, why }) => ({ id, name, mask, why })), null, 1) + "\n");
if (SHOTS && !only) {
  const grid = async (suffix, name) => { const cells = []; for (const d of DESIGNS) cells.push(await sharp(path.join(SHOTS, `${d.id}${suffix}.png`)).resize(300, 400).toBuffer()); await sharp({ create: { width: 1500, height: 800, channels: 3, background: "#0b0a14" } }).composite(cells.map((input, i) => ({ input, left: (i % 5) * 300, top: Math.floor(i / 5) * 400 }))).png().toFile(path.join(SHOTS, name)); };
  await grid("", "all_nine.png"); await grid("_face", "all_masks.png"); await grid("_back", "all_backs.png"); await grid("_skin", "all_skins.png");
}
