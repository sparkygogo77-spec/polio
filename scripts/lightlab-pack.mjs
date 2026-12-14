#!/usr/bin/env node
/**
 * 💎 LIGHTLAB: the new blocks out of the sandbox, from the same file that draws them there (src/features/models/light/kit).
 *
 *   node scripts/lightlab-pack.mjs [out folder] [--pick diamond_block=C,lava_still=B …]
 *
 * Writes, under Documents/LanternLive/textures/lightlab (or the folder given):
 *   <block>/<take>/ color, bumps and height (_n), shine, metal and glow (_s) as pictures, and <block>_<take>.glb
 *   LightLab-<A|B|C|D>.zip and LightLab-mypick.zip: resource packs for Minecraft 26.3 with the maps a labPBR shader pack reads
 * Nothing is put in the game.
 *
 * labPBR 1.3: _n red/green = lean (green downwards), blue = open to the sky, alpha = height; _s red = smoothness,
 * green = how much it mirrors (230 iron, 231 gold), blue = light let through, alpha = glow (255 = none).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { KIT, LAVA_FRAMES, leanOf, pixelsOf } from "../src/features/models/light/kit/kit.ts";

const args = process.argv.slice(2), at = args.indexOf("--pick"), OUT = args[0] && !args[0].startsWith("--") ? args[0] : path.join(os.homedir(), "Documents", "LanternLive", "textures", "lightlab");
/** My pick of each, until J has rated them. */
export const PICK = { diamond_block: "C", iron_block: "B", gold_block: "B", nether_bricks: "B", polished_blackstone: "C", polished_blackstone_bricks: "C", chiseled_polished_blackstone: "B", polished_deepslate: "B", deepslate_bricks: "D", deepslate_tiles: "C", chiseled_deepslate: "D", quartz_block: "C", smooth_quartz: "C", quartz_bricks: "D", chiseled_quartz_block: "B", quartz_pillar: "C", lava_still: "B" };
if (at >= 0) for (const p of args.slice(at + 1).join(",").split(",")) { const [b, t] = p.split("="); if (b && t) PICK[b] = t; }

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const part = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, "latin1"); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", zlib.deflateSync(raw, { level: 9 })), part("IEND", Buffer.alloc(0))]);
}
export function zip(files) {
  const out = [], dir = []; let off = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), d = Buffer.from(data), z = zlib.deflateRawSync(d, { level: 9 }), c = crc(d), h = Buffer.alloc(30), e = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(c, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); h.copy(e, 8, 6, 30); e.writeUInt32LE(off, 42);
    out.push(h, n, z); dir.push(e, n); off += 30 + n.length + z.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...out, cd, end]);
}
const b8 = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** One block's three pictures (rows from the top). */
export function maps(block, take, frame = 0, deep = 0.12) {
  const p = pixelsOf(block, take, frame), n = p.n, lean = leanOf(p, deep), c = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4), s = new Uint8Array(n * n * 4), gl = new Uint8Array(n * n * 4), g3 = new Uint8Array(n * n * 4), mr = new Uint8Array(n * n * 4);
  const gold = /gold|blackstone/.test(block), gem = /diamond/.test(block), quartz = /quartz/.test(block);
  for (let i = 0; i < n * n; i++) {
    const o = i * 4, r = p.rough[i], m = p.metal[i], e = p.glow[i], rgb = [0, 1, 2].map((k) => b8(p.colour[i * 3 + k]));
    c.set([...rgb, 255], o);
    b.set([b8(lean[i * 3] * 0.5 + 0.5), b8(0.5 - lean[i * 3 + 1] * 0.5), b8(0.55 + 0.45 * p.height[i]), Math.max(1, b8(p.height[i]))], o);
    s.set([b8(1 - r), m > 0.5 ? (gold ? 231 : 230) : gem ? 44 : 10, quartz ? 110 : 0, e > 0.02 ? Math.min(254, Math.round(e * 254)) : 255], o);
    g3.set([b8(lean[i * 3] * 0.5 + 0.5), b8(lean[i * 3 + 1] * 0.5 + 0.5), b8(lean[i * 3 + 2] * 0.5 + 0.5), b8(p.height[i])], o); mr.set([255, b8(r), b8(m), 255], o);
    gl.set([...rgb.map((v) => Math.round(v * Math.sqrt(e))), 255], o);
  }
  return { n, colour: c, n_: b, s_: s, glow: gl, bumps: g3, stuff: mr, lit: p.glow.some((v) => v > 0.02) };
}
/** A one-block cube as a model file, its pictures inside (the bumps' alpha keeps the height, the sandbox walks it). */
export function cube(block, take) {
  const k = KIT.find((b) => b.id === block), deep = k.deep, sets = [maps(block, take, 0, deep), ...(k.top ? [maps(k.top, take, 0, deep)] : [])], bin = [], views = []; let off = 0;
  const add = (buf, target) => { const b = Buffer.from(buf.buffer ?? buf, buf.byteOffset ?? 0, buf.byteLength ?? buf.length), pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); bin.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
  const F = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]], acc = [], prims = [];
  const make = (faces, mat) => {
    const pos = [], nor = [], uv = [], ix = []; faces.forEach(([n, u, v], f) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(...[0, 1, 2].map((i) => (n[i] + u[i] * a + v[i] * b) / 2 + (i === 1 ? 0.5 : 0))); nor.push(...n); uv.push((a + 1) / 2, (1 - b) / 2); } ix.push(...[0, 1, 2, 0, 2, 3].map((q) => q + f * 4)); });
    const V = faces.length * 4, a = acc.length, P = Float32Array.from(pos), lo = [0, 1, 2].map((i) => Math.min(...pos.filter((_, j) => j % 3 === i))), hi = [0, 1, 2].map((i) => Math.max(...pos.filter((_, j) => j % 3 === i)));
    acc.push({ bufferView: add(P, 34962), componentType: 5126, count: V, type: "VEC3", min: lo, max: hi }, { bufferView: add(Float32Array.from(nor), 34962), componentType: 5126, count: V, type: "VEC3" }, { bufferView: add(Float32Array.from(uv), 34962), componentType: 5126, count: V, type: "VEC2" }, { bufferView: add(Uint16Array.from(ix), 34963), componentType: 5123, count: ix.length, type: "SCALAR" });
    prims.push({ attributes: { POSITION: a, NORMAL: a + 1, TEXCOORD_0: a + 2 }, indices: a + 3, material: mat });
  };
  if (k.top) { make(F.slice(0, 4), 0); make(F.slice(4), 1); } else make(F, 0);
  const images = [], textures = [], materials = [];
  sets.forEach((m, i) => {
    const t = (d) => { images.push({ bufferView: add(png(m.n, m.n, d)), mimeType: "image/png" }); textures.push({ source: images.length - 1, sampler: 0 }); return { index: textures.length - 1 }; };
    materials.push({ name: `lab_${i ? k.top : block}_${take}`, extras: { labDeep: deep }, pbrMetallicRoughness: { baseColorTexture: t(m.colour), metallicRoughnessTexture: t(m.stuff) }, normalTexture: t(m.bumps), ...(m.lit ? { emissiveTexture: t(m.glow), emissiveFactor: [1, 1, 1], extensions: { KHR_materials_emissive_strength: { emissiveStrength: block === "lava_still" ? 2.3 : 1.9 } } } : {}) });
  });
  const lit = sets.some((m) => m.lit), json = { asset: { version: "2.0", generator: "lightlab" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: `${block}_${take}` }], meshes: [{ name: `${block}_${take}`, primitives: prims }], accessors: acc, bufferViews: views, images, textures, materials, samplers: [{ magFilter: 9728, minFilter: 9986, wrapS: 10497, wrapT: 10497 }], buffers: [{ byteLength: off }], ...(lit ? { extensionsUsed: ["KHR_materials_emissive_strength"] } : {}) };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const B = Buffer.concat(bin), h = Buffer.alloc(12), c1 = Buffer.alloc(8), c2 = Buffer.alloc(8);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + B.length, 8); c1.writeUInt32LE(j.length, 0); c1.writeUInt32LE(0x4e4f534a, 4); c2.writeUInt32LE(B.length, 0); c2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, c1, j, c2, B]);
}
/** A resource pack: `take(block)` says which take each block wears. */
export function pack(take, words) {
  const files = [["pack.mcmeta", JSON.stringify({ pack: { description: words, min_format: [75, 0], max_format: [97, 1] } }, null, 2)]], T = "assets/minecraft/textures/block/";
  const put = (name, m) => files.push([`${T}${name}.png`, png(m.n, m.n, m.colour)], [`${T}${name}_n.png`, png(m.n, m.n, m.n_)], [`${T}${name}_s.png`, png(m.n, m.n, m.s_)]);
  for (const b of KIT) {
    const t = take(b.id);
    if (b.id === "lava_still") {
      const all = Array.from({ length: LAVA_FRAMES }, (_, f) => maps(b.id, t, f, b.deep)), n = all[0].n;
      for (const [suffix, k] of [["", "colour"], ["_n", "n_"], ["_s", "s_"]]) {
        const strip = new Uint8Array(n * n * 4 * LAVA_FRAMES); all.forEach((m, f) => strip.set(m[k], f * n * n * 4)); files.push([`${T}lava_still${suffix}.png`, png(n, n * LAVA_FRAMES, strip)], [`${T}lava_still${suffix}.png.mcmeta`, JSON.stringify({ animation: { frametime: 3 } })]);
        /* flowing lava: two blocks by two of the same, running down one round in the loop */
        const N = n * 2, flow = new Uint8Array(N * N * 4 * LAVA_FRAMES); all.forEach((m, f) => { const run = Math.round((f / LAVA_FRAMES) * n); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = ((((y - run) % n) + n) % n) * n + (x % n); flow.set(m[k].subarray(s * 4, s * 4 + 4), (f * N * N + y * N + x) * 4); } });
        files.push([`${T}lava_flow${suffix}.png`, png(N, N * LAVA_FRAMES, flow)], [`${T}lava_flow${suffix}.png.mcmeta`, JSON.stringify({ animation: { frametime: 3 } })]);
      }
      continue;
    }
    const m = maps(b.id, t, 0, b.deep); for (const f of b.files) put(f, m); if (b.top) put(b.top, maps(b.top, t, 0, b.deep));
  }
  return zip(files);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1").replaceAll("%20", " "))) {
  let n = 0; const write = (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, d); n++; };
  for (const b of KIT) for (const t of b.takes) {
    const d = path.join(OUT, b.id, t.id);
    for (const id of [b.id, ...(b.top ? [b.top] : [])]) { const m = maps(id, t.id, 0, b.deep); write(path.join(d, `${id}.png`), png(m.n, m.n, m.colour)); write(path.join(d, `${id}_n.png`), png(m.n, m.n, m.n_)); write(path.join(d, `${id}_s.png`), png(m.n, m.n, m.s_)); }
    write(path.join(OUT, "models", `${b.id}_${t.id}.glb`), cube(b.id, t.id));
  }
  for (const t of ["A", "B", "C", "D"]) write(path.join(OUT, `LightLab-${t}.zip`), pack(() => t, `Light lab, every block's take ${t}`));
  write(path.join(OUT, "LightLab-mypick.zip"), pack((b) => PICK[b] ?? "A", "Light lab, one take of each block"));
  console.log(`${n} files in ${OUT}`);
}
