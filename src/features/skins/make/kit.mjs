/**
 * 🎭 DOOMSKIN's maker: a skin (64 x 64), the costume that cannot fit on a skin (mask, hood, cape as cubes), its moves, a
 * .glb and pictures. No Blender, no browser: `node src/features/skins/make/make.mjs`.
 * Units are skin pixels; the wearer faces +z, their right is -x. A colour is [r, g, b, a, glow 0..1].
 */
import sharp from "sharp";
import { SIDES, netRect, parts, rectOf } from "../layout.ts";

/* ---- colour ---- */
export const hex = (h, glow = 0, a = 255) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), a, glow];
export const ramp = (s, glow = 0) => s.split(" ").map((h) => hex(h, glow));
export const hash = (x, y = 0, z = 0, s = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 53.3) * 43758.5453; return n - Math.floor(n); };
/** A tone of a ramp: t 0 (deepest) to 1 (brightest). */
export const tone = (m, t) => m[Math.max(0, Math.min(m.length - 1, Math.round(t * (m.length - 1))))];

/* ---- what a painter is told about one pixel ---- */
function spot(size, side, x, y, at) {
  const [w, h, d] = size;
  const a = side === "right" ? x : side === "front" ? d + x : side === "left" ? d + w + x : side === "back" ? 2 * d + w + x : d + x;
  const lx = side === "right" ? -w / 2 : side === "left" ? w / 2 : side === "back" ? w / 2 - x - 0.5 : x + 0.5 - w / 2;
  const lz = side === "front" ? d / 2 : side === "back" ? -d / 2 : side === "right" ? x + 0.5 - d / 2 : side === "left" ? d / 2 - x - 0.5 : side === "top" ? y + 0.5 - d / 2 : d / 2 - y - 0.5;
  const down = side === "top" ? 0 : side === "bottom" ? h : y; // pixels below the top of the box
  return { x, y, side, a, w, h, d, down, lx, lz, X: lx + at[0], Y: at[1] + h / 2 - down, Z: lz + at[2], flat: side === "top" || side === "bottom" };
}

/** The skin file. `box(part, layer, paint, sides?)`: paint gets a spot and returns a colour, or null to leave it. */
export class Skin {
  constructor() { this.px = new Uint8Array(64 * 64 * 4); this.glow = new Float32Array(64 * 64); this.parts = Object.fromEntries(parts(false).map((p) => [p.id, p])); }
  put(i, c) { if (!c) return; this.px.set([c[0], c[1], c[2], c[3] ?? 255], i * 4); this.glow[i] = c[4] ?? 0; }
  box(ids, layer, paint, sides = SIDES) {
    for (const id of [ids].flat()) for (const side of [sides].flat()) {
      const p = this.parts[id], r = rectOf(p, layer, side);
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) this.put((r.y + y) * 64 + r.x + x, paint(spot(p.size, side, x, y, p.at), id));
    }
  }
  /** Letters on one side of a part: " " leaves the pixel. */
  art(id, layer, side, rows, pal, x0 = 0, y0 = 0) {
    const r = rectOf(this.parts[id], layer, side);
    rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== " " && pal[ch]) this.put((r.y + y0 + y) * 64 + r.x + x0 + x, pal[ch]); }));
  }
}

/* ---- the costume ---- */
export const BONES = {
  root: [null, [0, 0, 0]], body: ["root", [0, 12, 0]], head: ["body", [0, 24, 0]], rightArm: ["body", [-5, 22, 0]], leftArm: ["body", [5, 22, 0]],
  rightLeg: ["root", [-2, 12, 0]], leftLeg: ["root", [2, 12, 0]], hood: ["head", [0, 25, -3]], mask: ["head", [0, 31, 4]],
  cape1: ["body", [0, 24, -2.6]], cape2: ["cape1", [0, 18.5, -2.6]], cape3: ["cape2", [0, 13, -2.6]], cape4: ["cape3", [0, 7.5, -2.6]],
};
export class Costume {
  constructor(skin) {
    this.skin = skin; this.bones = { ...BONES }; this.boxes = [];
    for (const p of parts(false)) for (const layer of ["base", "over"]) {
      const g = layer === "over" ? p.grow + (/Arm/.test(p.id) ? 0.06 : /left/.test(p.id) ? 0.03 : 0) : 0; // a hair apart, so sleeves and jacket do not flicker through each other
      this.boxes.push({ bone: p.id, from: p.at.map((c, i) => c - p.size[i] / 2 - g), size: p.size.map((s) => s + g * 2), cells: p.size, rect: (side) => rectOf(p, layer, side), over: layer === "over" });
    }
  }
  bone(name, parent, pivot) { this.bones[name] = [parent, pivot]; return name; }
  /** A cube: `from` the low corner. paint(spot) as on the skin; `sides` limits what is drawn. */
  cube(bone, from, size, paint, { sides = SIDES, grow = 0 } = {}) {
    const cells = size.map((s) => Math.max(1, Math.round(s)));
    this.boxes.push({ bone, from: from.map((v) => v - grow), size: size.map((v) => v + grow * 2), cells, paint: typeof paint === "function" ? paint : () => paint, at: from.map((v, i) => v + size[i] / 2), sides });
    return this;
  }
  /** A relief: each letter is one pixel standing as far out as its digit says, runs joined into one cube. */
  relief(bone, rows, depth, pal, x0, yTop, z0, unit = 0.5) {
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const k = depth[y]?.[x] ?? "0";
        if (row[x] === " ") { x++; continue; }
        let n = 1; while (x + n < row.length && row[x + n] !== " " && (depth[y]?.[x + n] ?? "0") === k) n++;
        const part = row.slice(x, x + n), h = 1 + Number(k) * unit;
        this.cube(bone, [x0 + x, yTop - y - 1, z0], [n, 1, h], (q) => {
          const i = q.side === "right" ? 0 : q.side === "left" ? n - 1 : q.side === "back" ? n - 1 - q.x : q.x, c = pal[part[Math.min(n - 1, Math.max(0, i))]];
          if (!c || q.side === "front") return c;
          const f = q.side === "top" ? 1.12 : q.side === "bottom" ? 0.6 : 0.78;
          return [...c.slice(0, 3).map((v) => Math.min(255, Math.round(v * f))), c[3] ?? 255, c[4] ?? 0];
        });
        x += n;
      }
    });
  }
  /** Packs every side into one sheet: the skin keeps the top left 64 x 64. */
  bake() {
    const jobs = [];
    for (const b of this.boxes) {
      b.uv = {};
      for (const side of SIDES) {
        if (b.rect) { b.uv[side] = b.rect(side); continue; }
        if (!b.sides.includes(side)) continue;
        const r = netRect(0, 0, b.cells, side), px = [];
        for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) px.push(b.paint(spot(b.cells, side, x, y, b.at)) ?? null);
        if (px.every((c) => !c)) continue;
        jobs.push({ b, side, w: r.w, h: r.h, px, key: `${r.w}x${r.h}:${JSON.stringify(px)}` });
      }
    }
    jobs.sort((p, q) => q.h - p.h || q.w - p.w);
    const S = 256, put = (T, j, X, Y) => j.px.forEach((c, i) => { if (!c) return; const k = (Y + Math.floor(i / j.w)) * S + X + (i % j.w); T.px.set([c[0], c[1], c[2], c[3] ?? 255], k * 4); T.glow[k] = c[4] ?? 0; });
    const T = { size: S, px: new Uint8Array(S * S * 4), glow: new Float32Array(S * S) }, seen = new Map();
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const a = y * 64 + x, b = y * S + x; T.px.set(this.skin.px.subarray(a * 4, a * 4 + 4), b * 4); T.glow[b] = this.skin.glow[a]; }
    let x = 64, y = 0, row = 0;
    for (const j of jobs) {
      let r = seen.get(j.key);
      if (!r) {
        if (x + j.w > S) { y += row; x = y < 64 ? 64 : 0; row = 0; }
        if (y + j.h > S) throw new Error("sheet full");
        r = { x, y, w: j.w, h: j.h }; put(T, j, x, y); x += j.w; row = Math.max(row, j.h); seen.set(j.key, r);
      }
      j.b.uv[j.side] = r;
    }
    this.sheet = T;
    // the four corners and uv of every drawn side
    this.quads = [];
    for (const b of this.boxes) for (const side of SIDES) {
      const r = b.uv[side]; if (!r) continue;
      let any = false; for (let j = 0; j < r.h && !any; j++) for (let i = 0; i < r.w; i++) if (T.px[((r.y + j) * S + r.x + i) * 4 + 3] > 127) { any = true; break; }
      if (!any) continue;
      const [a, c, e] = b.from, [A, C, E] = b.from.map((v, i) => v + b.size[i]);
      const v = { front: [[a, C, E], [A, C, E], [A, c, E], [a, c, E]], back: [[A, C, e], [a, C, e], [a, c, e], [A, c, e]], right: [[a, C, e], [a, C, E], [a, c, E], [a, c, e]], left: [[A, C, E], [A, C, e], [A, c, e], [A, c, E]], top: [[a, C, e], [A, C, e], [A, C, E], [a, C, E]], bottom: [[a, c, E], [A, c, E], [A, c, e], [a, c, e]] }[side];
      const n = { front: [0, 0, 1], back: [0, 0, -1], right: [-1, 0, 0], left: [1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0] }[side];
      this.quads.push({ bone: b.bone, v, n, uv: [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]] });
    }
    return this;
  }
}

/* ---- sums ---- */
const qmul = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const qaxis = (ax, deg) => { const r = (deg * Math.PI) / 360, q = [0, 0, 0, Math.cos(r)]; q[ax] = Math.sin(r); return q; };
export const quat = ([x = 0, y = 0, z = 0] = []) => qmul(qmul(qaxis(1, y), qaxis(0, x)), qaxis(2, z)); // turn, then tip, then roll
const qrot = ([x, y, z, w], [a, b, c]) => { const t = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]; return [a + w * t[0] + y * t[2] - z * t[1], b + w * t[1] + z * t[0] - x * t[2], c + w * t[2] + x * t[1] - y * t[0]]; };
/** Where every bone is for a pose {bone: {r: [x,y,z] degrees, p: [x,y,z] px, s}}. */
export function solve(bones, pose = {}) {
  const out = {}, of = (n) => {
    if (out[n]) return out[n];
    const [parent, piv] = bones[n], o = pose[n] ?? {}, q = quat(o.r), s = o.s ?? 1, p = o.p ?? [0, 0, 0];
    if (!parent) return (out[n] = { q, s, t: piv.map((v, i) => v + p[i]), piv });
    const P = of(parent), l = piv.map((v, i) => (v - P.piv[i] + p[i]) * P.s), g = qrot(P.q, l);
    return (out[n] = { q: qmul(P.q, q), s: P.s * s, t: g.map((v, i) => v + P.t[i]), piv });
  };
  for (const n in bones) of(n);
  return out;
}
const place = (m, v) => qrot(m.q, v.map((c, i) => (c - m.piv[i]) * m.s)).map((c, i) => c + m.t[i]);

/* ---- pictures ---- */
/** One figure drawn in software. cam: {yaw, pitch, dist, look}. Returns a sharp image. */
export async function draw(costume, pose, cam, W = 420, H = 560, { bg = [20, 18, 34] } = {}) {
  const K = 2, w = W * K, h = H * K, col = new Float32Array(w * h * 3), glo = new Float32Array(w * h * 3), zb = new Float32Array(w * h).fill(1e9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = Math.hypot(x / w - 0.5, (y / h - 0.46) * 1.1), f = 1.9 - Math.min(1.35, r * 2.1), i = (y * w + x) * 3; for (let k = 0; k < 3; k++) col[i + k] = bg[k] * f; }
  const yaw = (cam.yaw * Math.PI) / 180, pit = (cam.pitch * Math.PI) / 180, look = cam.look ?? [0, 16, 0], F = (h / 2) / Math.tan((cam.fov ?? 24) * Math.PI / 360);
  const fwd = [-Math.sin(yaw) * Math.cos(pit), -Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)], rgt = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = [-Math.sin(yaw) * Math.sin(pit), Math.cos(pit), -Math.cos(yaw) * Math.sin(pit)], eye = look.map((v, i) => v - fwd[i] * cam.dist), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const proj = (v) => { const d = v.map((c, i) => c - eye[i]), z = dot(d, fwd); return [w / 2 + (dot(d, rgt) / z) * F, h / 2 - (dot(d, up) / z) * F, 1 / z]; };
  const M = solve(costume.bones, pose), T = costume.sheet, key = [0.42, 0.74, 0.53], rim = [-0.5, 0.3, -0.8];
  // shadow
  if (cam.ground !== false) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x - w / 2) / F, dy = -(y - h / 2) / F, d = fwd.map((v, i) => v + rgt[i] * dx + up[i] * dy); if (d[1] > -0.01) continue; const t = -eye[1] / d[1], X = eye[0] + d[0] * t, Z = eye[2] + d[2] * t, r = Math.hypot(X / 13, Z / 10); if (r < 1) { const i = (y * w + x) * 3, f = 1 - 0.6 * (1 - r * r); for (let k = 0; k < 3; k++) col[i + k] *= f; } }
  for (const q of costume.quads) {
    const m = M[q.bone]; if (m.s < 0.01) continue;
    const V = q.v.map((v) => place(m, v)), n = qrot(m.q, q.n); if (dot(n, V[0].map((c, i) => c - eye[i])) >= 0 && !q.two) continue;
    const L = 0.5 + 0.62 * Math.max(0, dot(n, key)) + 0.3 * Math.max(0, dot(n, rim)) + 0.08 * n[1], S = V.map(proj);
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) {
      const [A, B, C] = [S[a], S[b], S[c]], area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, e = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / area, f = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / area, g = 1 - e - f;
        if (e < 0 || f < 0 || g < 0) continue;
        const iz = e * A[2] + f * B[2] + g * C[2], z = 1 / iz, i = y * w + x; if (z >= zb[i]) continue;
        const uv = (k) => (e * A[2] * q.uv[a][k] + f * B[2] * q.uv[b][k] + g * C[2] * q.uv[c][k]) * z;
        const lo = [Math.min(...q.uv.map((v) => v[0])), Math.min(...q.uv.map((v) => v[1]))], hi = [Math.max(...q.uv.map((v) => v[0])) - 1, Math.max(...q.uv.map((v) => v[1])) - 1];
        const tx = Math.max(lo[0], Math.min(hi[0], Math.floor(uv(0)))), ty = Math.max(lo[1], Math.min(hi[1], Math.floor(uv(1)))), t = ty * T.size + tx;
        if (T.px[t * 4 + 3] < 128) continue;
        zb[i] = z; const G = T.glow[t], l = L * (1 - G) + G * 1.12;
        for (let k = 0; k < 3; k++) { col[i * 3 + k] = Math.min(255, T.px[t * 4 + k] * l); glo[i * 3 + k] = T.px[t * 4 + k] * G; }
      }
    }
  }
  const raw = { width: w, height: h, channels: 3 }, soft = await sharp(Buffer.from(Uint8Array.from(glo)), { raw }).blur(9 * K).linear(1.5, 0).raw().toBuffer();
  const out = Buffer.alloc(w * h * 3); for (let i = 0; i < out.length; i++) out[i] = Math.min(255, 255 - ((255 - col[i]) * (255 - Math.min(255, soft[i]))) / 255);
  return sharp(await sharp(out, { raw }).resize(W, H).png().toBuffer());
}

/* ---- the .glb ---- */
export async function glb(costume, clips, name) {
  const T = costume.sheet, used = Object.keys(costume.bones), bin = [], views = [], accs = [];
  let len = 0;
  const add = (buf, target) => { const pad = (4 - (len % 4)) % 4; if (pad) { bin.push(Buffer.alloc(pad)); len += pad; } views.push({ buffer: 0, byteOffset: len, byteLength: buf.length, ...(target ? { target } : {}) }); bin.push(buf); len += buf.length; return views.length - 1; };
  const acc = (arr, type, ct, target, mm) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], A = ct === 5126 ? Float32Array.from(arr) : Uint16Array.from(arr), o = { bufferView: add(Buffer.from(A.buffer), target), componentType: ct, count: A.length / n, type }; if (mm) { o.min = []; o.max = []; for (let k = 0; k < n; k++) { let a = Infinity, b = -Infinity; for (let i = k; i < A.length; i += n) { a = Math.min(a, A[i]); b = Math.max(b, A[i]); } o.min.push(a); o.max.push(b); } } accs.push(o); return accs.length - 1; };
  const U = 1 / 16, nodes = [], meshes = [];
  for (const b of used) {
    const [parent, piv] = costume.bones[b], P = parent ? costume.bones[parent][1] : [0, 0, 0], qs = costume.quads.filter((q) => q.bone === b), node = { name: b, translation: piv.map((v, i) => (v - P[i]) * U) };
    const kids = used.filter((k) => costume.bones[k][0] === b).map((k) => used.indexOf(k)); if (kids.length) node.children = kids;
    if (qs.length) {
      const pos = [], nor = [], uv = [], idx = [];
      for (const q of qs) { const o = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...q.v[i].map((c, k) => (c - piv[k]) * U)); nor.push(...q.n); uv.push(q.uv[i][0] / T.size, q.uv[i][1] / T.size); } idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      node.mesh = meshes.length;
      meshes.push({ name: b, primitives: [{ attributes: { POSITION: acc(pos, "VEC3", 5126, 34962, true), NORMAL: acc(nor, "VEC3", 5126, 34962), TEXCOORD_0: acc(uv, "VEC2", 5126, 34962) }, indices: acc(idx, "SCALAR", 5123, 34963), material: 0 }] });
    }
    nodes.push(node);
  }
  const FPS = 24, animations = clips.map((c) => {
    const n = Math.round(c.seconds * FPS), times = Array.from({ length: n + 1 }, (_, i) => i / FPS), poses = times.map((t) => c.pose(t / c.seconds, t)), time = acc(times, "SCALAR", 5126, undefined, true), channels = [], samplers = [];
    const put = (node, path, arr, type) => { channels.push({ sampler: samplers.length, target: { node: used.indexOf(node), path } }); samplers.push({ input: time, output: acc(arr, type, 5126), interpolation: "LINEAR" }); };
    for (const b of used) { // every bone in every clip, so one clip never leaves another's pose behind
      const [parent, piv] = costume.bones[b], P = parent ? costume.bones[parent][1] : [0, 0, 0]; let last = null;
      put(b, "rotation", poses.flatMap((p) => { let q = quat(p[b]?.r); if (last && q.reduce((s, v, i) => s + v * last[i], 0) < 0) q = q.map((v) => -v); last = q; return q; }), "VEC4");
      if (clips.some((k) => [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1].some((t) => k.pose(t, t * k.seconds)[b]?.p))) put(b, "translation", poses.flatMap((p) => piv.map((v, i) => (v - P[i] + (p[b]?.p?.[i] ?? 0)) * U)), "VEC3");
    }
    return { name: c.name, channels, samplers };
  });
  const png = (px) => sharp(Buffer.from(px), { raw: { width: T.size, height: T.size, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
  const em = new Uint8Array(T.px.length); for (let i = 0; i < T.glow.length; i++) { for (let k = 0; k < 3; k++) em[i * 4 + k] = T.px[i * 4 + k] * T.glow[i]; em[i * 4 + 3] = 255; }
  const images = [await png(T.px), await png(em)].map((b) => ({ bufferView: add(b), mimeType: "image/png" }));
  const j = { asset: { version: "2.0", generator: "DOOMSKIN" }, scene: 0, scenes: [{ name, nodes: [0] }], nodes, meshes, animations, accessors: accs, images, samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }], textures: [{ sampler: 0, source: 0 }, { sampler: 0, source: 1 }], materials: [{ name: "costume", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.85 }, emissiveTexture: { index: 1 }, emissiveFactor: [1, 1, 1], alphaMode: "MASK", alphaCutoff: 0.5, doubleSided: true }] };
  const tail = (4 - (len % 4)) % 4; if (tail) { bin.push(Buffer.alloc(tail)); len += tail; }
  j.bufferViews = views; j.buffers = [{ byteLength: len }];
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const u = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
  return Buffer.concat([u(0x46546c67, 2, 28 + js.length + len, js.length, 0x4e4f534a), js, u(len, 0x004e4942), ...bin]);
}
