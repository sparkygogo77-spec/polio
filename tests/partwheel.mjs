#!/usr/bin/env node
/**
 * 🎡 PARTWHEEL rules (J, 13 Dec 2026): a gun comes apart into its blocks; a size, a pulled face or edge and a rounded edge
 * change only what he picked; the wheel opens off what he clicked. No page: node tests/partwheel.mjs [gun.glb]
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import * as B from "../src/features/models/anvil/blocks.ts";
import * as W from "../src/features/studio/radial/wheelLayout.ts";
const { check, done } = checker();

const FACES = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]];
function boxes(list) {
  const pos = [], uv = [], index = [];
  for (const [lo, hi] of list) for (const [n, u, v] of FACES) for (const s of [0, 1]) {
    const f = pos.length / 3;
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { for (let a = 0; a < 3; a++) { const t = n[a] * s + u[a] * i + v[a] * j; pos.push(lo[a] + (hi[a] - lo[a]) * t); } uv.push(i, j); }
    index.push(...(s ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((x) => x + f));
  }
  return { pos: new Float32Array(pos), uv: new Float32Array(uv), index: new Uint32Array(index) };
}
const size = (m, keep = () => true) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of m.index) if (keep(i)) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], m.pos[i * 3 + a]); hi[a] = Math.max(hi[a], m.pos[i * 3 + a]); } return { lo, hi, d: hi.map((x, a) => Number((x - lo[a]).toFixed(4))) }; };
/* volume from the triangles: right only when every face looks outward */
const volume = (m) => { let v = 0; for (let t = 0; t < m.index.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [...m.pos.slice(m.index[t + k] * 3, m.index[t + k] * 3 + 3)]); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return v; };

/* two boxes end to end (they share four corners), one on top, one diagonal */
const slide = { name: "slide", ...boxes([[[0, 0, 0], [1, 1, 1]], [[1, 0, 0], [3, 1, 1]], [[0, 1, 0], [1, 1.5, 1]], [[3, 1, 0], [4, 2, 1]]]) };
const under = { name: "under", ...boxes([[[0, -1, 0], [3, 0, 1]]]) };
const s = B.splitBlocks(slide);
check("1. boxes that touch stay four blocks", s.count === 4 && [0, 24, 48, 72].every((i, b) => s.block[i] === b && s.block[i + 23] === b), String(s.count));
let o = B.shaped([slide, under], [{ t: "size", on: [{ m: "slide" }], ax: 2, k: 1.5, from: 0.5 }, { t: "size", on: [{ m: "under" }], ax: 0, k: 0.5, from: 0 }]);
check("2. the slide is wider both ways, the piece under it shorter from the front", JSON.stringify([size(o.get("slide")).d, size(o.get("slide")).lo[2], size(o.get("under")).d, size(o.get("under")).lo[0]]) === "[[4,2,1.5],-0.25,[1.5,1,1],0]", JSON.stringify([size(o.get("slide")), size(o.get("under"))]));
o = B.shaped([slide, under], [{ t: "pull", on: [{ m: "slide", b: [1] }], n: [[0, 0, 1]], by: [0.5] }]);
check("3. one block's face comes out; the other blocks and the other mesh stay", size(o.get("slide"), (i) => s.block[i] === 1).d[2] === 1.5 && size(o.get("slide"), (i) => s.block[i] !== 1).d[2] === 1 && !o.has("under"));
o = B.shaped([under], [{ t: "pull", on: [{ m: "under" }], n: [[0, 1, 0], [0, 0, 1]], by: [0.4, 0] }]);
const tops = new Set(); for (let i = 0; i < 24; i++) tops.add([...o.get("under").pos.slice(i * 3 + 1, i * 3 + 3)].map((x) => x.toFixed(2)).join());
check("4. an edge alone is lifted: the other three stay", ["0.40,1.00", "0.00,0.00", "-1.00,0.00", "-1.00,1.00"].every((x) => tops.has(x)) && tops.size === 4, [...tops].join(" "));
const v = [0, 1, 2, 3, 4].map((k) => volume(k ? B.shaped([under], [{ t: "round", on: [{ m: "under" }], n: [[0, 1, 0], [0, 0, 1]], steps: k }]).get("under") : under));
check("5. each step takes more off the edge, and every face still looks out", Math.abs(v[0] - 3) < 1e-6 && v.every((x, i) => !i || (x < v[i - 1] && x > 2.4)), v.map((x) => x.toFixed(3)).join(" "));
o = B.shaped([under], [{ t: "round", on: [{ m: "under" }], n: [[1, 0, 0]], steps: 3 }, { t: "size", on: [{ m: "under" }], ax: 2, k: 2, from: 0.5 }]).get("under");
const tip = size(o, (i) => o.pos[i * 3] > 2.999);
check("6. the front rounded on all four sides, then widened: the tip is smaller than the body", size(o).d.join() === "3,1,2" && tip.d[1] < 0.9 && tip.d[2] < 1.8, JSON.stringify(tip.d));
let list = B.addStep([], { t: "size", on: [{ m: "slide" }], ax: 2, k: 1.1, from: 0.5 }); list = B.addStep(list, { t: "size", on: [{ m: "slide" }], ax: 2, k: 1.4, from: 0.5 }); list = B.addStep(list, { t: "pull", on: [{ m: "slide" }], n: [[0, 0, 1]], by: [0.1] }); list = B.addStep(list, { t: "pull", on: [{ m: "slide" }], n: [[0, 0, 1]], by: [0.2] });
check("7. a dial dragged is one step, a face dragged is one step", list.length === 2 && B.sizeNow(list, [{ m: "slide" }], 2) === 1.4 && Math.abs(list[1].by[0] - 0.3) < 1e-9, JSON.stringify(list));

/* the wheel stands off what he clicked */
const win = { w: 1500, h: 950 }, R = 132;
const inWheel = (p, w) => { const dx = p.x - w.spot.x, dy = p.y - w.spot.y; return Math.hypot(dx, dy) < R && W.quadOf(dx, dy) !== w.empty; };
const covered = (r, w) => { let n = 0; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) if (inWheel({ x: r.x + (r.w * i) / 10, y: r.y + (r.h * j) / 10 }, w)) n++; return n; };
const rects = [{ x: 700, y: 400, w: 60, h: 40 }, { x: 20, y: 20, w: 60, h: 40 }, { x: 1420, y: 890, w: 60, h: 40 }, { x: 300, y: 420, w: 700, h: 70 }, { x: 20, y: 880, w: 50, h: 50 }];
for (const shape of ["round", "square"]) for (const r of rects) { const w = W.offSpot(r, win, R, null); check(`8. off the thing, its empty quarter toward it (${shape} ${Object.values(r)})`, covered(r, w) === 0 && w.spot.x >= R && w.spot.y >= R && w.spot.x <= win.w - R && w.spot.y <= win.h - R && W.quadOf(r.x + r.w / 2 - w.spot.x, r.y + r.h / 2 - w.spot.y) === w.empty, JSON.stringify(w)); }
check("9. locked, it faces the way he set wherever there is room", [0, 1, 2, 3].every((q) => { const w = W.offSpot(rects[0], win, R, q); return w.empty === q && covered(rects[0], w) === 0; }));

const file = process.argv[2];
if (file) {
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = { 5121: Uint8Array, 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType], k = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + a.count * k * T.BYTES_PER_ELEMENT)); };
  for (const x of j.nodes) if (x.mesh != null) { const p = j.meshes[x.mesh].primitives[0], m = { name: x.name, pos: acc(p.attributes.POSITION), uv: acc(p.attributes.TEXCOORD_0), index: new Uint32Array(acc(p.indices)) }, c = B.splitBlocks(m); console.log(`   ${x.name}: ${c.count} blocks from ${m.pos.length / 72} boxes' worth, size ${size(m).d}`, x.rotation ?? "", j.nodes.find((y) => y.children?.includes(j.nodes.indexOf(x)))?.rotation ?? ""); }
}
done();
