/**
 * 🎭 DOOMPERFECT: the sculptor. A figure is little blocks (half a skin pixel, finer where asked) hung on bones. Every
 * visible block face is one pixel of the sheet, coloured from its material's ramp after light is baked in: which way the
 * surface curves, how deep in a crease it is, and where an edge would be rubbed bright. Then pictures, a .glb and a skin.
 */
import sharp from "sharp";
import { hash, tone } from "./kit.mjs";
import { BONES, place, quat, rot, solve } from "../doom/rig.ts";
import { COLS, N, ROWS, SHEET, sheetPoints } from "../doom/cape.ts";

const DIRS = [[0, 0, 1], [0, 0, -1], [-1, 0, 0], [1, 0, 0], [0, 1, 0], [0, -1, 0]], SIDE = ["front", "back", "right", "left", "top", "bottom"];
const LIGHT = (() => { const v = [-0.45, 0.72, 0.53], l = Math.hypot(...v); return v.map((c) => c / l); })();
/** Directions all round, for feeling how boxed in a point is. */
const RAYS = Array.from({ length: 34 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 34, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

export class Part {
  /** lo, hi: the corner points it may fill; s: block size */
  constructor(bone, lo, hi, s = [0.5, 0.5, 0.5]) { this.bone = bone; this.lo = lo; this.s = s; this.n = hi.map((v, i) => Math.round((v - lo[i]) / s[i])); this.g = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); this.lift = new Float32Array(this.g.length); }
  i(x, y, z) { return (x * this.n[1] + y) * this.n[2] + z; }
  has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.n[0] && y < this.n[1] && z < this.n[2] && this.g[this.i(x, y, z)] > 0; }
  /** fn(x, y, z) at each block's middle gives a material (or [material, tone lift]), 0 to leave, -1 to carve. */
  fill(lo, hi, fn) {
    const a = lo.map((v, i) => Math.max(0, Math.round((v - this.lo[i]) / this.s[i]))), b = hi.map((v, i) => Math.min(this.n[i], Math.round((v - this.lo[i]) / this.s[i])));
    for (let x = a[0]; x < b[0]; x++) for (let y = a[1]; y < b[1]; y++) for (let z = a[2]; z < b[2]; z++) {
      const m = typeof fn === "function" ? fn(this.lo[0] + (x + 0.5) * this.s[0], this.lo[1] + (y + 0.5) * this.s[1], this.lo[2] + (z + 0.5) * this.s[2]) : fn; if (!m) continue;
      const k = this.i(x, y, z); if (m === -1) { this.g[k] = 0; continue; } const [id, l] = Array.isArray(m) ? m : [m, 0]; this.g[k] = id; this.lift[k] = l;
    }
    return this;
  }
}

export class Figure {
  constructor(mats, bake = 1) { this.mats = mats; this.bake = bake; this.parts = []; this.size = 512; }
  part(...a) { const p = new Part(...a); this.parts.push(p); return p; }
  /** Everything he is made of, on one coarse grid, for feeling out creases. */
  solid() {
    const G = { lo: [-14, -1, -14], n: [56, 84, 56], g: null }; G.g = new Uint8Array(56 * 84 * 56);
    for (const p of this.parts) for (let x = 0; x < p.n[0]; x++) for (let y = 0; y < p.n[1]; y++) for (let z = 0; z < p.n[2]; z++) if (p.g[p.i(x, y, z)]) { const c = [x, y, z].map((v, i) => Math.floor((p.lo[i] + (v + 0.5) * p.s[i] - G.lo[i]) * 2)); if (c.every((v, i) => v >= 0 && v < G.n[i])) G.g[(c[0] * 84 + c[1]) * 56 + c[2]] = 1; }
    return (x, y, z) => { const a = Math.floor((x + 14) * 2), b = Math.floor((y + 1) * 2), c = Math.floor((z + 14) * 2); return a < 0 || b < 0 || c < 0 || a >= 56 || b >= 84 || c >= 56 ? 0 : G.g[(a * 84 + b) * 56 + c]; };
  }
  build() {
    const S = this.size, T = { size: S, px: new Uint8Array(S * S * 4), glow: new Float32Array(S * S), metal: new Uint8Array(S * S) }, at = this.solid(), jobs = [];
    for (const p of this.parts) {
      const slope = (x, y, z) => { const v = [0, 0, 0], [sx, sy, sz] = p.s, R = p.round ?? 1.1, A = Math.ceil(R / sx), B = Math.ceil(R / sy), C = Math.ceil(R / sz); for (let a = -A; a <= A; a++) for (let b = -B; b <= B; b++) for (let c = -C; c <= C; c++) if ((a * sx) ** 2 + (b * sy) ** 2 + (c * sz) ** 2 <= R * R * 1.2 && !p.has(x + a, y + b, z + c)) { v[0] += a * sx; v[1] += b * sy; v[2] += c * sz; } const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
      const near = (x, y, z) => { let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) if (p.has(x + a, y + b, z + c)) n++; return n / 27; };
      const paint = (x, y, z, d) => {
        const k = p.i(x, y, z), m = this.mats[p.g[k]], P = [x, y, z].map((v, i) => p.lo[i] + (v + 0.5) * p.s[i]); let D = DIRS[d]; if (m.flat) { const c = m.flat(P, D); return { c, metal: 0 }; }
        const D0 = D; D = m.sculpt && D[2] >= 0 ? [0, 0, 1] : D; // a sculpted plate is lit as one surface, not as steps
        let n = slope(x, y, z); const dn = n[0] * D[0] + n[1] * D[1] + n[2] * D[2]; if (dn < 0.1) n = D; n = n.map((v, i) => v * 0.6 + D[i] * 0.4);
        let open = 0, all = 0; const from = P.map((v, i) => v + D[i] * (p.s[i] / 2 + 0.28));
        for (const r of RAYS) { const w = r[0] * D[0] + r[1] * D[1] + r[2] * D[2]; if (w < 0.12) continue; all += w; let hit = 0; for (const q of [0.5, 1.1, 1.9, 3, 4.4]) if (at(from[0] + r[0] * q, from[1] + r[1] * q, from[2] + r[2] * q)) { hit = 1 - q * 0.15; break; } open += w * (1 - hit); }
        const ao = open / all, lit = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2], edge = Math.max(0, 0.62 - near(x, y, z)), b = this.bake;
        let t = m.t(P, D) + p.lift[k] + (m.sculpt ? (m.sculpt === 2 ? 0 : D0[1] > 0 ? 0.07 : D0[1] < 0 ? -0.14 : D0[0] ? -0.07 : 0) : 0) + b * ((ao - 0.8) * (m.deep ?? 0.75) + (lit - 0.25) * (m.curve ?? 0.2) + edge * (m.wear ?? 0.2));
        if (m.grain) t += (hash(Math.floor(P[0] * 2), Math.floor(P[1] * 2), Math.floor(P[2] * 2), 3) - 0.5) * m.grain;
        return { c: m.glow ? [...tone(m.ramp, t).slice(0, 3), 255, m.glow] : tone(m.ramp, t), metal: m.metal ? 1 : 0 };
      };
      for (let d = 0; d < 6; d++) {
        const D = DIRS[d], w = d < 2 ? 2 : d < 4 ? 0 : 1, u = w === 0 ? 2 : 0, v = w === 1 ? 2 : 1; // u runs across, v runs up (or back to front)
        for (let l = 0; l < p.n[w]; l++) {
          const U = p.n[u], V = p.n[v], mask = new Uint8Array(U * V), c = [0, 0, 0];
          for (let a = 0; a < U; a++) for (let b = 0; b < V; b++) { c[w] = l; c[u] = a; c[v] = b; if (p.has(...c) && !p.has(c[0] + D[0], c[1] + D[1], c[2] + D[2])) mask[b * U + a] = 1; }
          for (let b = 0; b < V; b++) for (let a = 0; a < U; a++) {
            if (!mask[b * U + a]) continue; let W = 1, H = 1; while (a + W < U && mask[b * U + a + W]) W++;
            grow: while (b + H < V) { for (let k = 0; k < W; k++) if (!mask[(b + H) * U + a + k]) break grow; H++; }
            for (let j = 0; j < H; j++) mask.fill(0, (b + j) * U + a, (b + j) * U + a + W);
            const px = []; for (let j = H - 1; j >= 0; j--) for (let i = 0; i < W; i++) { c[w] = l; c[u] = a + i; c[v] = b + j; px.push(paint(...c, d)); }
            const q = (i, j) => { const o = [0, 0, 0]; o[w] = p.lo[w] + (l + (D[w] > 0 ? 1 : 0)) * p.s[w]; o[u] = p.lo[u] + (a + i) * p.s[u]; o[v] = p.lo[v] + (b + j) * p.s[v]; return o; };
            const mid = [0, 1, 2].map((k) => (q(0, 0)[k] + q(W, H)[k]) / 2 - D[k] * 0.06); jobs.push({ ln: p.normal && D[2] >= 0 ? p.normal(mid) : D, bone: p.bone, n: D, side: SIDE[d], v: [q(0, H), q(W, H), q(W, 0), q(0, 0)], w: W, h: H, px });
          }
        }
      }
    }
    jobs.sort((a, b) => b.h - a.h || b.w - a.w); let x = 0, y = 0, row = 0;
    this.quads = [];
    for (const j of jobs) {
      if (x + j.w + 2 > S) { y += row; x = 0; row = 0; } if (y + j.h + 2 > S) throw new Error("sheet full"); x++; y++; // a border of its own colours round every face, so no neighbour shows through at the seams
      for (let b = -1; b <= j.h; b++) for (let a = -1; a <= j.w; a++) { const q = j.px[Math.max(0, Math.min(j.h - 1, b)) * j.w + Math.max(0, Math.min(j.w - 1, a))], k = (y + b) * S + x + a; T.px.set([q.c[0], q.c[1], q.c[2], 255], k * 4); T.glow[k] = q.c[4] ?? 0; T.metal[k] = q.metal; }
      const uv = [[x, y], [x + j.w, y], [x + j.w, y + j.h], [x, y + j.h]]; let { v } = j, t = uv;
      const e = (a, b) => a.map((c, i) => c - b[i]), A = e(v[3], v[0]), B = e(v[2], v[0]), nn = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; if (nn[0] * j.n[0] + nn[1] * j.n[1] + nn[2] * j.n[2] < 0) { v = [v[1], v[0], v[3], v[2]]; t = [t[1], t[0], t[3], t[2]]; }
      this.quads.push({ bone: j.bone, ln: j.ln, n: j.n, side: j.side, v, uv: t }); x += j.w + 1; y--; row = Math.max(row, j.h + 2);
    }
    this.sheet = T; this.used = y + row; return this;
  }
}

/** The cape's own picture: outside on the left half, lining on the right. `paint(u, v, lining)` gives a colour. */
export const CW = 56, CH = 46;
export function capeSheet(paint) { const T = { w: CW * 2, h: CH, px: new Uint8Array(CW * 2 * CH * 4) }; for (let k = 0; k < 2; k++) for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const c = paint(x, y, k === 1); T.px.set([c[0], c[1], c[2], 255], (y * CW * 2 + x + k * CW) * 4); } return T; }

/* ---- pictures ---- */
export async function draw(fig, pose, cape, cloth, cam, W = 420, H = 560, bg = [20, 18, 34]) {
  const K = 2, w = W * K, h = H * K, col = new Float32Array(w * h * 3), glo = new Float32Array(w * h * 3), zb = new Float32Array(w * h).fill(1e9);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = 1.9 - Math.min(1.35, Math.hypot(x / w - 0.5, (y / h - 0.46) * 1.1) * 2.1), i = (y * w + x) * 3; for (let k = 0; k < 3; k++) col[i + k] = bg[k] * f; }
  const yaw = (cam.yaw * Math.PI) / 180, pit = (cam.pitch * Math.PI) / 180, look = cam.look, F = h / 2 / Math.tan(((cam.fov ?? 24) * Math.PI) / 360), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const fwd = [-Math.sin(yaw) * Math.cos(pit), -Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)], rgt = [Math.cos(yaw), 0, -Math.sin(yaw)], up = [-Math.sin(yaw) * Math.sin(pit), Math.cos(pit), -Math.cos(yaw) * Math.sin(pit)], eye = look.map((v, i) => v - fwd[i] * cam.dist);
  const proj = (v) => { const d = [v[0] - eye[0], v[1] - eye[1], v[2] - eye[2]], z = dot(d, fwd); return [w / 2 + (dot(d, rgt) / z) * F, h / 2 - (dot(d, up) / z) * F, 1 / z]; };
  const key = [-0.42, 0.7, 0.58], rim = [0.62, 0.35, -0.7];
  if (cam.ground !== false) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (x - w / 2) / F, dy = -(y - h / 2) / F, d = fwd.map((v, i) => v + rgt[i] * dx + up[i] * dy); if (d[1] > -0.01) continue; const t = -eye[1] / d[1], r = Math.hypot((eye[0] + d[0] * t) / 14, (eye[2] + d[2] * t) / 12); if (r < 1) { const i = (y * w + x) * 3, f = 1 - 0.6 * (1 - r * r); for (let k = 0; k < 3; k++) col[i + k] *= f; } }
  const tri = (A, B, C, ua, ub, uc, T, light, spec, lim) => {
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(area) < 1e-6) return; const TW = T.w ?? T.size;
    const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, e = ((B[0] - px) * (C[1] - py) - (C[0] - px) * (B[1] - py)) / area, f = ((C[0] - px) * (A[1] - py) - (A[0] - px) * (C[1] - py)) / area, g = 1 - e - f; if (e < 0 || f < 0 || g < 0) continue;
      const z = 1 / (e * A[2] + f * B[2] + g * C[2]), i = y * w + x; if (z >= zb[i]) continue; zb[i] = z;
      const uv = (k) => (e * A[2] * ua[k] + f * B[2] * ub[k] + g * C[2] * uc[k]) * z, t = Math.max(lim[1], Math.min(lim[3] - 1, Math.floor(uv(1)))) * TW + Math.max(lim[0], Math.min(lim[2] - 1, Math.floor(uv(0)))), G = T.glow?.[t] ?? 0;
      const L = typeof light === "number" ? light : light[0] * e + light[1] * f + light[2] * g, l = L * (1 - G) + G * 1.1, s = T.metal?.[t] ? spec * (1 - G) : 0;
      for (let k = 0; k < 3; k++) { col[i * 3 + k] = Math.min(255, T.px[t * 4 + k] * l + s); glo[i * 3 + k] = T.px[t * 4 + k] * G; }
    }
  };
  const shine = (n) => 0.62 + 0.46 * Math.max(0, dot(n, key)) + 0.24 * Math.max(0, dot(n, rim)) + 0.05 * n[1], M = solve(pose), V = fwd.map((v) => -v), half = (() => { const q = key.map((v, i) => v + V[i]), l = Math.hypot(...q); return q.map((v) => v / l); })();
  for (const q of fig.quads) {
    const m = M[q.bone], v = q.v.map((c) => place(m, c)), n = rot(m.q, q.n); if (dot(n, v[0].map((c, i) => c - eye[i])) >= 0) continue;
    const s = v.map(proj), xs = q.uv.map((c) => c[0]), ys = q.uv.map((c) => c[1]), lim = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], sp = 46 * Math.max(0, dot(rot(m.q, q.ln), half)) ** 9, ln = rot(m.q, q.ln), l = shine(ln);
    tri(s[0], s[1], s[2], q.uv[0], q.uv[1], q.uv[2], fig.sheet, l, sp, lim); tri(s[0], s[2], s[3], q.uv[0], q.uv[2], q.uv[3], fig.sheet, l, sp, lim);
  }
  if (cape) {
    const P = sheetPoints(cape), s = Array.from({ length: N * 2 }, (_, i) => proj([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]])), nn = Array.from({ length: N }, (_, i) => [0, 1, 2].map((k) => (P[i * 3 + k] - P[(N + i) * 3 + k]) / 0.44));
    const soft = (n) => 0.5 + 0.62 * Math.max(0, dot(n, key)) + 0.34 * Math.max(0, dot(n, rim)) + 0.1 * Math.max(0, n[1]);
    const put = (idx, lining) => { for (let i = 0; i < idx.length; i += 3) { const t = [idx[i], idx[i + 1], idx[i + 2]], a = t.map((k) => s[k]); if (!lining.rim && (a[1][0] - a[0][0]) * (a[2][1] - a[0][1]) - (a[2][0] - a[0][0]) * (a[1][1] - a[0][1]) > 0) continue; const uv = t.map((k) => [SHEET.uv[k * 2] * CW + (lining.in ? CW : 0), SHEET.uv[k * 2 + 1] * CH]), L = t.map((k) => soft(nn[k % N].map((v) => (lining.in ? -v : v)))); tri(...a, ...uv, cloth, L, 0, lining.in ? [CW, 0, CW * 2, CH] : [0, 0, CW, CH]); } };
    put(SHEET.outer, {}); put(SHEET.inner, { in: true }); put(SHEET.rim, { rim: true });
  }
  const raw = { width: w, height: h, channels: 3 }, soft = await sharp(Buffer.from(Uint8Array.from(glo)), { raw }).blur(7 * K).linear(1.4, 0).raw().toBuffer(), out = Buffer.alloc(w * h * 3);
  for (let i = 0; i < out.length; i++) out[i] = Math.min(255, 255 - ((255 - col[i]) * (255 - Math.min(255, soft[i]))) / 255);
  return sharp(await sharp(out, { raw }).resize(W, H).png().toBuffer());
}

/* ---- the .glb: bones carry the blocks; the cape is one sheet on 63 x 2 small carriers that follow the baked cloth ---- */
const JC = 7, JR = 9;
export async function glb(fig, clips, cloth, name, { bare = false, cape = true } = {}) { // cape: false keeps every clip but leaves the cloth out (a figure with no cape)
  const T = fig.sheet, names = Object.keys(BONES), bin = [], views = [], accs = []; let len = 0; const U = 1 / 16;
  const add = (buf, target) => { const pad = (4 - (len % 4)) % 4; if (pad) { bin.push(Buffer.alloc(pad)); len += pad; } views.push({ buffer: 0, byteOffset: len, byteLength: buf.length, ...(target ? { target } : {}) }); bin.push(buf); len += buf.length; return views.length - 1; };
  const acc = (arr, type, ct, target, mm) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type], A = ct === 5126 ? Float32Array.from(arr) : ct === 5125 ? Uint32Array.from(arr) : Uint16Array.from(arr), o = { bufferView: add(Buffer.from(A.buffer), target), componentType: ct, count: A.length / n, type }; if (mm) { o.min = Array(n).fill(Infinity); o.max = Array(n).fill(-Infinity); A.forEach((v, i) => { o.min[i % n] = Math.min(o.min[i % n], v); o.max[i % n] = Math.max(o.max[i % n], v); }); } accs.push(o); return accs.length - 1; };
  const nodes = [], meshes = [];
  for (const b of names) {
    const [parent, piv] = BONES[b], P = parent ? BONES[parent][1] : [0, 0, 0], node = { name: b, translation: piv.map((v, i) => (v - P[i]) * U) }, kids = names.filter((k) => BONES[k][0] === b).map((k) => names.indexOf(k)); if (kids.length) node.children = kids;
    const prims = []; for (const metal of [0, 1]) {
      const pos = [], nor = [], uv = [], idx = []; for (const q of fig.quads) { if (q.bone !== b || T.metal[Math.min(...q.uv.map((c) => c[1])) * T.size + Math.min(...q.uv.map((c) => c[0]))] !== metal) continue; const o = pos.length / 3; for (let i = 0; i < 4; i++) { pos.push(...q.v[i].map((c, k) => (c - piv[k]) * U)); nor.push(...q.ln); uv.push(q.uv[i][0] / T.size, q.uv[i][1] / T.size); } idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      if (idx.length) prims.push({ attributes: { POSITION: acc(pos, "VEC3", 5126, 34962, true), NORMAL: acc(nor, "VEC3", 5126, 34962), TEXCOORD_0: acc(uv, "VEC2", 5126, 34962) }, indices: acc(idx, "SCALAR", pos.length / 3 > 65535 ? 5125 : 5123, 34963), material: metal });
    }
    if (prims.length) { node.mesh = meshes.length; meshes.push({ name: `${b}_blocks`, primitives: prims }); } nodes.push(node);
  }
  const FPS = 24, carriers = [], skins = [], top = [0];
  let rest;
  if (!bare && cape) {
    rest = sheetPoints(clips[0].cape[0]);
    const pick = (P, k, jc, jr) => { const c = Math.round((jc / (JC - 1)) * (COLS - 1)), r = Math.round((jr / (JR - 1)) * (ROWS - 1)), i = (k * N + r * COLS + c) * 3; return [P[i] * U, P[i + 1] * U, P[i + 2] * U]; }, first = nodes.length;
    for (let k = 0; k < 2; k++) for (let r = 0; r < JR; r++) for (let c = 0; c < JC; c++) { carriers.push((P) => pick(P, k, c, r)); nodes.push({ name: `cape_${k ? "in" : "out"}_${r}_${c}`, translation: pick(rest, k, c, r) }); }
    const joints = [], weights = [], pos = [], uv = []; // each corner sits between four carriers
    for (let k = 0; k < 2; k++) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const fc = (c / (COLS - 1)) * (JC - 1), fr = (r / (ROWS - 1)) * (JR - 1), a = Math.min(JC - 2, Math.floor(fc)), b = Math.min(JR - 2, Math.floor(fr)), x = fc - a, y = fr - b, j = (A, B) => k * JC * JR + B * JC + A, i = (k * N + r * COLS + c) * 3;
      joints.push(j(a, b), j(a + 1, b), j(a, b + 1), j(a + 1, b + 1)); weights.push((1 - x) * (1 - y), x * (1 - y), (1 - x) * y, x * y); pos.push(rest[i] * U, rest[i + 1] * U, rest[i + 2] * U); uv.push((c / (COLS - 1)) * 0.498 + 0.001 + k * 0.5, r / (ROWS - 1));
    }
    const at = { POSITION: acc(pos, "VEC3", 5126, 34962, true), TEXCOORD_0: acc(uv, "VEC2", 5126, 34962), JOINTS_0: acc(joints, "VEC4", 5123, 34962), WEIGHTS_0: acc(weights, "VEC4", 5126, 34962) };
    const inv = carriers.flatMap((f) => { const t = f(rest); return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -t[0], -t[1], -t[2], 1]; });
    skins.push({ joints: carriers.map((_, i) => first + i), inverseBindMatrices: acc(inv, "MAT4", 5126) });
    nodes.push({ name: "cape", mesh: meshes.length, skin: 0 }); meshes.push({ name: "cape_sheet", primitives: [{ attributes: at, indices: acc([...SHEET.outer, ...SHEET.inner, ...SHEET.rim], "SCALAR", 5123, 34963), material: 2 }] }); top.push(nodes.length - 1, ...carriers.map((_, i) => first + i));
    carriers.first = first;
  }
  const animations = bare ? [] : clips.map((c) => {
    const n = Math.round(c.seconds * FPS), times = Array.from({ length: n + 1 }, (_, i) => i / FPS), poses = times.map((_, i) => c.pose(i / n)), time = acc(times, "SCALAR", 5126, undefined, true), channels = [], samplers = [];
    const put = (node, path, arr, type) => { channels.push({ sampler: samplers.length, target: { node, path } }); samplers.push({ input: time, output: acc(arr, type, 5126), interpolation: "LINEAR" }); };
    for (const b of names) { const [parent, piv] = BONES[b], P = parent ? BONES[parent][1] : [0, 0, 0]; let last = null; put(names.indexOf(b), "rotation", poses.flatMap((p) => { let q = quat(p[b]?.r); if (last && q.reduce((s, v, i) => s + v * last[i], 0) < 0) q = q.map((v) => -v); last = q; return q; }), "VEC4"); put(names.indexOf(b), "translation", poses.flatMap((p) => piv.map((v, i) => (v - P[i] + (p[b]?.p?.[i] ?? 0)) * U)), "VEC3"); }
    if (cape) { const sheets = c.cape.map((x) => sheetPoints(x)); carriers.forEach((f, i) => put(carriers.first + i, "translation", sheets.flatMap((P) => f(P)), "VEC3")); }
    return { name: c.name, channels, samplers };
  });
  const png = (px, w, h) => sharp(Buffer.from(px), { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer(), em = new Uint8Array(T.px.length); for (let i = 0; i < T.glow.length; i++) { for (let k = 0; k < 3; k++) em[i * 4 + k] = T.px[i * 4 + k] * T.glow[i]; em[i * 4 + 3] = 255; }
  const images = [await png(T.px, T.size, T.size), await png(em, T.size, T.size), ...(bare || !cape ? [] : [await png(cloth.px, cloth.w, cloth.h)])].map((b) => ({ bufferView: add(b), mimeType: "image/png" }));
  const mat = (n, metal, rough) => ({ name: n, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: metal, roughnessFactor: rough }, emissiveTexture: { index: 1 }, emissiveFactor: [1, 1, 1] });
  const j = { asset: { version: "2.0", generator: "DOOMPERFECT" }, scene: 0, scenes: [{ name, nodes: top }], nodes, meshes, ...(skins.length ? { skins } : {}), ...(animations.length ? { animations } : {}), accessors: accs, images, samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }], textures: images.map((_, i) => ({ sampler: 0, source: i })), materials: [mat("cloth", 0, 0.95), mat("steel", 0.3, 0.42), ...(bare || !cape ? [] : [{ name: "cape", pbrMetallicRoughness: { baseColorTexture: { index: 2 }, metallicFactor: 0, roughnessFactor: 0.95 }, doubleSided: false }])] };
  const tail = (4 - (len % 4)) % 4; if (tail) { bin.push(Buffer.alloc(tail)); len += tail; } j.bufferViews = views; j.buffers = [{ byteLength: len }];
  let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const u = (...n) => { const b = Buffer.alloc(n.length * 4); n.forEach((v, i) => b.writeUInt32LE(v, i * 4)); return b; };
  return Buffer.concat([u(0x46546c67, 2, 28 + js.length + len, js.length, 0x4e4f534a), js, u(len, 0x004e4942), ...bin]);
}
