#!/usr/bin/env node
/**
 * 🐢 STUTTER, part 2: first person shows what the player's eyes see (J, 28 Nov 2026: "1st person is broken": the view
 * was the inside of his own head, a flat tan wall with his eyes from behind).
 *
 * A player made here, as Blender exports J's takes: a grey body, a red head (two-sided, origin at the neck) with its
 * eye inside it, a green block 3 ahead at eye height, a blue ground. Red on the base, green with the fix:
 *   1. 1st (made from the body): under 1% of the view is the player's own head, and the green block ahead is seen;
 *   2. 1st with the file's own 1P camera (inside the head, like the moon takes): the same;
 *   3. 3rd back: the head is drawn again (it was only hidden for 1st);
 *   4. Free: the head is drawn;
 *   5. no page errors.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/stutter-firstperson.mjs http://localhost:3253
 *
 * Covers: src/features/models/viewer.ts, src/features/models/ModelsPage.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3253").replace(/\/$/, "");
const { check, done } = checker();

/** A box from (x0,y0,z0) to (x1,y1,z1): 24 corners (flat normals), 36 indices. */
function box([x0, y0, z0], [x1, y1, z1]) {
  const P = [], N = [], I = [];
  const faces = [
    [[1, 0, 0], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]], [[-1, 0, 0], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]],
    [[0, 1, 0], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]]], [[0, -1, 0], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]]],
    [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
  ];
  for (const [n, q] of faces) { const b = P.length / 3; for (const v of q) { P.push(...v); N.push(...n); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { P, N, I };
}
/** A .glb of the player; `ownCamera` adds a glTF camera named 1P at the eye (inside the head). */
function playerGlb({ ownCamera = false } = {}) {
  const parts = [
    { name: "body", g: box([-0.3, 0, -0.15], [0.3, 1.5, 0.15]), mat: 0 },
    { name: "head", g: box([-0.25, 0, -0.25], [0.25, 0.5, 0.25]), mat: 1, t: [0, 1.5, 0] },
    { name: "ahead block", g: box([-0.5, 1.1, 2.8], [0.5, 2.1, 3.8]), mat: 2 },
    { name: "ground", g: box([-20, -0.1, -20], [20, 0, 20]), mat: 3 },
  ];
  const bufs = [], views = [], accessors = [];
  let off = 0;
  const add = (arr, Type, target) => {
    const b = Buffer.from(new Type(arr).buffer);
    views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target });
    bufs.push(b, Buffer.alloc((4 - (b.length % 4)) % 4));
    off += b.length + ((4 - (b.length % 4)) % 4);
    return views.length - 1;
  };
  const meshes = parts.map((p) => {
    const xs = [0, 1, 2].map((k) => p.g.P.filter((_, i) => i % 3 === k));
    accessors.push({ bufferView: add(p.g.P, Float32Array, 34962), componentType: 5126, count: p.g.P.length / 3, type: "VEC3", min: xs.map((a) => Math.min(...a)), max: xs.map((a) => Math.max(...a)) });
    const pos = accessors.length - 1;
    accessors.push({ bufferView: add(p.g.N, Float32Array, 34962), componentType: 5126, count: p.g.N.length / 3, type: "VEC3" });
    const nor = accessors.length - 1;
    accessors.push({ bufferView: add(p.g.I, Uint16Array, 34963), componentType: 5123, count: p.g.I.length, type: "SCALAR" });
    return { name: p.name, primitives: [{ attributes: { POSITION: pos, NORMAL: nor }, indices: accessors.length - 1, material: p.mat }] };
  });
  const flat = (c) => ({ pbrMetallicRoughness: { baseColorFactor: c, metallicFactor: 0, roughnessFactor: 1 }, emissiveFactor: c.slice(0, 3), doubleSided: true });
  const nodes = [
    { name: "player", children: [1, 2] },
    { name: "body", mesh: 0 },
    { name: "head", mesh: 1, translation: [0, 1.5, 0], children: ownCamera ? [5] : [] },
    { name: "ahead block", mesh: 2 },
    { name: "ground", mesh: 3 },
  ];
  /* A glTF camera looks down its own -Z; the player faces +Z, so it is turned half round. Eye 0.12 above the neck. */
  if (ownCamera) nodes.push({ name: "1P", camera: 0, translation: [0, 0.12, 0], rotation: [0, 1, 0, 0] });
  const json = {
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0, 3, 4] }], nodes, meshes, accessors, bufferViews: views,
    buffers: [{ byteLength: off }],
    materials: [flat([0.5, 0.5, 0.5, 1]), flat([1, 0, 0, 1]), flat([0, 1, 0, 1]), flat([0, 0, 1, 1])],
    ...(ownCamera ? { cameras: [{ type: "perspective", perspective: { yfov: 1.2, znear: 0.05, zfar: 500, aspectRatio: 1.5 } }] } : {}),
  };
  let j = Buffer.from(JSON.stringify(json));
  j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const bin = Buffer.concat(bufs);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  return Buffer.concat([head, ch(j.length, 0x4e4f534a), j, ch(bin.length, 0x004e4942), bin]);
}

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("**/fp-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: playerGlb({ ownCamera: r.request().url().includes("own") }) }));

/** Shares of the view that are red (the head) and green (the block ahead). */
const shares = () => page.evaluate(async () => {
  const url = window.__polioModels.still();
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let red = 0, green = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { n++; const r = d[i], gr = d[i + 1], b = d[i + 2]; if (r > 80 && r > 2 * gr && r > 2 * b) red++; if (gr > 80 && gr > 2 * r && gr > 2 * b) green++; }
  return { red: red / n, green: green / n };
});
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const openTake = async (name) => {
  await page.goto(`${BASE}/models?model=${encodeURIComponent(`/fp-test/${name}.glb`)}&name=${name}`);
  await page.waitForFunction(() => window.__polioModels?.model().meshes > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(300);
};

try {
  await openTake("player");
  await page.evaluate(() => window.__polioModels.follow("1P"));
  await page.waitForTimeout(200);
  const a = await shares();
  /* 🎥 TAKEVIEW part 2: 1st person is 120° now (J), so the block 3 ahead fills about 0.9% of the view (5% at 70°). */
  check("1. 1st (made from the body): under 1% of the view is his own head, the block ahead is seen", a.red < 0.01 && a.green > 0.005, `head ${pct(a.red)}, block ${pct(a.green)}`);
  await page.evaluate(() => window.__polioModels.follow("3P-BACK"));
  await page.waitForTimeout(200);
  const c = await shares();
  check("3. 3rd back: the head is drawn again", c.red > 0.001, `head ${pct(c.red)}`);
  await page.evaluate(() => window.__polioModels.follow(null));
  await page.waitForTimeout(200);
  const d = await shares();
  check("4. Free: the head is drawn", d.red > 0.001, `head ${pct(d.red)}`);

  await openTake("player-own");
  await page.evaluate(() => window.__polioModels.follow("1P"));
  await page.waitForTimeout(200);
  const b = await shares();
  check("2. 1st with the file's own 1P camera inside the head: under 1% head, the block ahead is seen", b.red < 0.01 && b.green > 0.005, `head ${pct(b.red)}, block ${pct(b.green)}`);
  check("5. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, e.message);
} finally {
  await browser.close();
}
process.exit(done());
