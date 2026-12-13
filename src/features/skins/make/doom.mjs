#!/usr/bin/env node
/**
 * 🎭 DOOMPERFECT: the Iron Monarch's ten passes. Runs the cape's cloth under every move, then writes the models, cards,
 * pictures, the live stage's model (public/skins/monarch-live.glb, monarch-cape.png) and the skin file.
 *   node src/features/skins/make/doom.mjs [--levels 10] [--files <folder>] [--shots <folder>] [--moves] [--live] [--tmp]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { CLIPS, solve } from "../doom/rig.ts";
import { COLS, Cape, LENGTH, N, PINS, ROWS } from "../doom/cape.ts";
import { draw, glb } from "./voxel.mjs";
import { PASSES, monarch } from "./monarch.mjs";
import { wearable } from "./wearable.mjs";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, has = (n) => process.argv.includes(n);
const levels = (arg("--levels") ?? "1,2,3,4,5,6,7,8,9,10,11,12").split(",").map(Number), FILES = arg("--files"), SHOTS = arg("--shots"), PUB = path.join(import.meta.dirname, "../../../../public/skins");
for (const d of [FILES, SHOTS]) if (d) fs.mkdirSync(d, { recursive: true });

/** Cloth under a move, one sheet a frame at 24 a second. A loop runs until it settles, then its end is eased into its start. */
function cloth(c) {
  const FPS = 24, n = Math.round(c.seconds * FPS), cape = new Cape(), air = (c.air ?? [0, 0, 0]).map((v) => v * 16), out = [];
  const one = (i) => { for (let k = 1; k <= 3; k++) cape.step(1 / FPS / 3, solve(c.pose((i - 1 + k / 3) / n)), air); };
  cape.hang(solve(c.pose(0)));
  if (c.loop) {
    for (let i = 0; i < Math.ceil(5 / c.seconds) * n; i++) one((i % n) + 1);
    const tail = []; out.push(cape.x.slice()); for (let i = 1; i <= n; i++) { one(i); out.push(cape.x.slice()); } for (let i = 1; i <= n; i++) { one(i); tail.push(cape.x.slice()); }
    const w = Math.max(4, Math.round(n * 0.45)), first = out.map((x) => x.slice()); // ease the second time round into the first
    for (let i = 0; i < w; i++) { const k = i / w; for (let j = 0; j < N * 3; j++) out[i][j] = (i ? tail[i - 1][j] : first[n][j]) * (1 - k) + first[i][j] * k; } out[n] = out[0].slice();
  } else { const at = solve(c.pose(0)); for (let i = 0; i < 90; i++) cape.step(1 / 30, at, air); out.push(cape.x.slice()); for (let i = 1; i <= n; i++) { one(i); out.push(cape.x.slice()); } }
  return out;
}
/** Before pass 5 the cape was four stiff boards: the same sheet, bent the old way. */
function board(c) {
  const n = Math.round(c.seconds * 24); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, M = solve(c.pose(t)), tilt = { walk: 30, run: 42, fly_fast: 10, cape_throw: 7 + 40 * Math.sin(Math.PI * t), turn: 7 + 14 * Math.sin(Math.PI * t) }[c.name] ?? 7, x = new Float32Array(N * 3);
    for (let k = 0; k < COLS; k++) { const p = PINS[k]; let y = p[1], z = -3.2; for (let r = 0; r < ROWS; r++) { const a = ((tilt + Math.floor((r / ROWS) * 4) * 3 + Math.sin(t * Math.PI * 2 * (c.loop ? 2 : 1) - r * 0.2) * 3) * Math.PI) / 180; if (r) { y -= (Math.cos(a) * LENGTH) / ROWS; z -= (Math.sin(a) * LENGTH) / ROWS; } const m = M.body, v = [(p[0] * (6 + r * 0.17)) / 7.3 - m.piv[0], y - m.piv[1], z - m.piv[2]], [qx, qy, qz, w] = m.q, A = 2 * (qy * v[2] - qz * v[1]), B = 2 * (qz * v[0] - qx * v[2]), C = 2 * (qx * v[1] - qy * v[0]); x.set([v[0] + w * A + qy * C - qz * B + m.t[0], Math.max(0.2, v[1] + w * B + qz * A - qx * C + m.t[1]), v[2] + w * C + qx * B - qy * A + m.t[2]], (r * COLS + k) * 3); } } return x; });
}

const HERO = { yaw: -40, pitch: 7, dist: 112, look: [0, 18, -3] }, FACE = { yaw: -20, pitch: 1, dist: 42, look: [0, 27.6, 1], ground: false }, BACK = { yaw: 148, pitch: 9, dist: 112, look: [0, 17.5, -2] }, FRONT = { yaw: -8, pitch: 4, dist: 104, look: [0, 17.6, 0] };
const real = CLIPS.map((c) => ({ ...c, cape: cloth(c) })), stiff = levels.some((l) => l < 5) ? CLIPS.map((c) => ({ ...c, cape: board(c) })) : real;
for (const l of levels) {
  const f = monarch(l), clips = l < 5 ? stiff : real, get = (n) => clips.find((c) => c.name === n), shot = (n, t, cam, w, h) => { const c = get(n); return draw(f, c.pose(t), c.cape[Math.round(t * (c.cape.length - 1))], f.cloth, cam, w, h); };
  const id = `monarch_${String(l).padStart(2, "0")}`, [name, why] = PASSES[l - 1];
  if (FILES) {
    const file = await glb(f, clips, f.cloth, id); fs.writeFileSync(path.join(FILES, `${id}.glb`), file);
    fs.writeFileSync(path.join(FILES, `${id}.card.json`), JSON.stringify({ model: id, glb: `${id}.glb`, view: "model", fps: 24, units: "blocks (1 block = 16 skin pixels), seconds", lane: "DOOMPERFECT", round: l, take: String(l), title: `${l} · ${name}`, why, kind: "voxels", faces: f.quads.length, texture_px: f.size, rights: "original model and original pixel art", source: "src/features/skins/make/doom.mjs", clips: clips.map(({ name, title, seconds, loop, trigger, speed, note }) => ({ name, title, seconds, loop, trigger, ...(speed ? { speed } : {}), note })) }, null, 1));
    console.log(id, `${f.quads.length} faces, sheet ${f.used}/${f.size}, ${Math.round(file.length / 1024)} KB`);
  } else console.log(id, `${f.quads.length} faces, sheet ${f.used}/${f.size}`);
  if (SHOTS) { const out = async (n, im) => (await im).png().toFile(path.join(SHOTS, `${id}${n}.png`)); await out("", shot("walk", 0.25, HERO)); await out("_face", shot("idle", 0, FACE)); await out("_back", shot("walk", 0.25, BACK)); await out("_front", shot("idle", 0, FRONT)); }
  if (l === 12 && has("--live")) {
    fs.writeFileSync(path.join(PUB, "monarch-live.glb"), await glb(f, [], f.cloth, "monarch", { bare: true })); await sharp(Buffer.from(f.cloth.px), { raw: { width: f.cloth.w, height: f.cloth.h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(path.join(PUB, "monarch-cape.png"));
    const skin = await sharp(Buffer.from(wearable(f)), { raw: { width: 64, height: 64, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer(); fs.writeFileSync(path.join(PUB, "monarch.png"), skin); if (FILES) fs.writeFileSync(path.join(FILES, "skin_monarch.png"), skin);
  }
  if (l === 12 && SHOTS && has("--moves")) for (const c of clips) {
    const T = c.loop ? [0, 0.25, 0.5, 0.75] : [0.15, 0.4, 0.65, 1], fly = /fly/.test(c.name), cam = { yaw: /walk|run|fly_fast|cast/.test(c.name) ? -66 : /throw|turn/.test(c.name) ? -140 : -24, pitch: 7, dist: c.name === "fly_fast" ? 150 : 132, look: c.name === "fly_fast" ? [0, 26, 4] : [0, fly ? 23 : 17, -3] }, cells = [];
    for (const t of T) cells.push(await (await draw(f, c.pose(t), c.cape[Math.round(t * (c.cape.length - 1))], f.cloth, cam, 300, 340)).toBuffer());
    await sharp({ create: { width: 1200, height: 340, channels: 3, background: "#0b0a14" } }).composite(cells.map((input, i) => ({ input, left: i * 300, top: 0 }))).png().toFile(path.join(SHOTS, `move_${c.name}.png`));
  }
}
if (SHOTS) { // every pass side by side, same place, same light
  const all = Array.from({ length: 10 }, (_, i) => `monarch_${String(i + 1).padStart(2, "0")}`).filter((i) => fs.existsSync(path.join(SHOTS, `${i}.png`)));
  for (const s of ["", "_face", "_back", "_front"]) { const cells = []; for (const i of all) cells.push(await sharp(path.join(SHOTS, `${i}${s}.png`)).resize(300, 400).toBuffer()); await sharp({ create: { width: 1500, height: 400 * Math.ceil(all.length / 5), channels: 3, background: "#0b0a14" } }).composite(cells.map((input, i) => ({ input, left: (i % 5) * 300, top: Math.floor(i / 5) * 400 }))).png().toFile(path.join(SHOTS, `all${s}.png`)); }
}
