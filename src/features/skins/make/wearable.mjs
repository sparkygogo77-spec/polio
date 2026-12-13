/**
 * 🎭 DOOMPERFECT: the 64 x 64 skin file, taken from the sculpted Monarch. For each pixel of each side it looks straight
 * in at him and takes the commonest colour it meets there, so the file has his real shading. The face is drawn by hand:
 * eight pixels across is too few to photograph a mask.
 */
import { SIDES, mirrorOf, parts, rectOf } from "../layout.ts";
import { hex, tone } from "./kit.mjs";
import { R } from "./monarch.mjs";

const OF = { head: { base: ["mask", "head"], over: ["hood"] }, body: { base: ["body"], over: ["body"] }, rightArm: { base: ["rightArm"], over: ["rightArm"] }, leftArm: { base: ["leftArm"], over: ["leftArm"] }, rightLeg: { base: ["rightLeg"], over: ["skirtFR", "skirtBR"] }, leftLeg: { base: ["leftLeg"], over: ["skirtFL", "skirtBL"] } };
const S = { 0: "0c0f14", 1: "252e38", 2: "384450", 3: "4f5d6a", 4: "697885", 5: "8794a0", 6: "a8b4be", 7: "cbd5db", 8: "eef4f6", E: "a6ff9a", W: "b9c0b4", k: "050609" };
const FACE = ["24666642", "35777753", "46866864", "2kE55Ek2", "35648465", "46377364", "3k6kk6k3", "24655642"].map((r, i) => (i === 4 ? "35488453" : r));

export function wearable(f) {
  const out = new Uint8Array(64 * 64 * 4), T = f.sheet, put = (x, y, c) => out.set([c[0], c[1], c[2], 255], (y * 64 + x) * 4);
  for (const p of parts(false)) for (const layer of ["base", "over"]) for (const side of SIDES) {
    const r = rectOf(p, layer, side), [w, h, d] = p.size, [cx, cy, cz] = p.at, bones = OF[p.id][layer], qs = f.quads.filter((q) => bones.includes(q.bone) && q.side === side), ax = side === "front" || side === "back" ? 2 : side === "top" || side === "bottom" ? 1 : 0, sign = ["front", "left", "top"].includes(side) ? 1 : -1;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const votes = new Map();
      for (const ox of [0.25, 0.75]) for (const oy of [0.25, 0.75]) {
        const u = x + ox, v = y + oy, P = side === "front" ? [cx - w / 2 + u, cy + h / 2 - v, 0] : side === "back" ? [cx + w / 2 - u, cy + h / 2 - v, 0] : side === "right" ? [0, cy + h / 2 - v, cz - d / 2 + u] : side === "left" ? [0, cy + h / 2 - v, cz + d / 2 - u] : side === "top" ? [cx - w / 2 + u, 0, cz - d / 2 + v] : [cx - w / 2 + u, 0, cz + d / 2 - v];
        if (p.id === "head") { P[0] *= layer === "over" ? 1.35 : 1; if (ax !== 1) P[1] = 28 + (P[1] - 28) * (layer === "over" ? 1.4 : 1.1); }
        let best = -1e9, c = null;
        for (const q of qs) { const at = q.v[0][ax] * sign; if (at < best) continue; let inn = true; const uv = [0, 0]; const o = q.v[3], e1 = q.v[2].map((k, i) => k - o[i]), e2 = q.v[0].map((k, i) => k - o[i]), D = P.map((k, i) => (i === ax ? 0 : k - o[i])), l1 = e1.reduce((s, k) => s + k * k, 0), l2 = e2.reduce((s, k) => s + k * k, 0), a = D.reduce((s, k, i) => s + k * e1[i], 0) / l1, b = D.reduce((s, k, i) => s + k * e2[i], 0) / l2; if (a < 0 || a >= 1 || b < 0 || b >= 1) inn = false; if (!inn) continue; for (let k = 0; k < 2; k++) uv[k] = q.uv[3][k] + (q.uv[2][k] - q.uv[3][k]) * a + (q.uv[0][k] - q.uv[3][k]) * b; const i = Math.floor(uv[1]) * T.size + Math.floor(uv[0]); best = at; c = [T.px[i * 4], T.px[i * 4 + 1], T.px[i * 4 + 2]]; }
        if (c) { const k = c.join(), limit = layer === "over" && p.id === "body" ? best > (ax === 2 ? d / 2 : ax === 0 ? w / 2 : cy + h / 2) + (ax === 2 ? 0.75 : 0.3) : true; if (limit) votes.set(k, (votes.get(k) ?? 0) + 1); }
      }
      const win = [...votes].sort((a, b) => b[1] - a[1])[0]; if (win) put(r.x + x, r.y + y, win[0].split(",").map(Number));
    }
  }
  const at = (id, layer, side) => rectOf(parts(false).find((p) => p.id === id), layer, side), get = (x, y) => out.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 4), clear = (x, y) => out.set([0, 0, 0, 0], (y * 64 + x) * 4);
  const face = at("head", "base", "front"); FACE.forEach((row, y) => [...row].forEach((c, x) => put(face.x + x, face.y + y, hex(S[c]))));
  const open = at("head", "over", "front"); for (let y = 1; y < 8; y++) for (let x = 1; x < 7; x++) clear(open.x + x, open.y + y); // the hood's opening
  // by hand from here: what eight pixels across cannot photograph
  const g = (t) => tone(R.green, t), au = (t) => tone(R.gold, t), le = (t) => tone(R.leather, t), art = (id, layer, side, x0, y0, rows, pal) => { const r = at(id, layer, side); rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === "_") clear(r.x + x0 + x, r.y + y0 + y); else if (pal[ch]) put(r.x + x0 + x, r.y + y0 + y, pal[ch]); })); };
  const pal = { 1: g(0.18), 2: g(0.32), 3: g(0.44), 4: g(0.56), 5: g(0.68), 6: g(0.8), a: au(0.24), b: au(0.5), c: au(0.72), d: au(1), l: le(0.3), m: le(0.5), n: le(0.72), k: hex("050609") };
  art("head", "over", "front", 0, 0, ["45666654", "5______5", "5______5", "4______4", "4______4", "4______4", "3______3", "3______3"], pal);
  art("head", "over", "top", 0, 0, ["22333322", "23344332", "33455433", "33455433", "34455443", "34566543", "45566554", "45666654"], pal);
  art("head", "over", "back", 0, 0, ["33344333", "23455432", "23455432", "23445432", "22345322", "22345322", "12234221", "12234221"], pal);
  const hoodSide = ["44433332", "54433432", "54334432", "43344322", "43344322", "43443221", "33443221", "32332211"]; // the rim is nearest his face
  art("head", "over", "left", 0, 0, hoodSide, pal); art("head", "over", "right", 0, 0, hoodSide.map((r) => [...r].reverse().join("")), pal);
  art("body", "over", "front", 0, 0, ["dc____cd", "cb____bc", "a_c__c_a", "___bc___", "________", "________", "________", "________", "nmbddbmn", "mlbaablm", "________", "________"], pal);
  art("body", "base", "front", 0, 0, ["32222223", "33222233", "34322343", "45433454", "45543454", "34554344", "34455433", "33445543", "22333322", "22222222", "34433443", "45433454"], pal);
  for (const s of ["left", "right"]) { const r = at("body", "over", s); for (let x = 0; x < 4; x++) { put(r.x + x, r.y + 8, le(x % 2 ? 0.62 : 0.72)); put(r.x + x, r.y + 9, le(0.32)); } }
  // arms and legs in clean bands, rounded by a lighter middle and a dark back edge
  const st = (t) => tone(R.steel, t), dk = (t) => tone(R.dark, t), bulge = (s, x, w) => (s === "front" ? [0.02, 0.12, 0.08, -0.06][x] : s === "right" ? [-0.14, -0.02, 0.1, 0.06][x] : s === "left" ? [-0.04, -0.08, -0.12, -0.2][x] : [-0.1, -0.06, -0.08, -0.14][x]) ?? 0;
  const ARM = [0, 0, 0, 0, 0.36, 0.62, 0.4, 0.62, 0.78, 0.56, 0.5, 0], SLEEVE = [0.58, 0.5, 0.42, 0.7], LEG = [0.34, 0.5, 0.34, 0.5, 0.34, 0.3, 0.66, 0.56, 0.54, 0.5, 0.74, 0.36];
  for (const s of ["right", "front", "left", "back"]) {
    const ab = at("rightArm", "base", s), ao = at("rightArm", "over", s), lb = at("rightLeg", "base", s);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 4; x++) {
      const k = bulge(s, x), fist = y === 11 || (y === 10 && s === "left");
      put(ab.x + x, ab.y + y, y < 4 ? g(SLEEVE[y] + k - (x === 1 && y > 0 && y < 3 ? 0.1 : 0)) : fist ? dk(0.5 + k + (x % 2 ? -0.14 : 0.06)) : st(ARM[y] + k)); clear(ao.x + x, ao.y + y);
      if (y < 4) put(ao.x + x, ao.y + y, g(SLEEVE[y] + k - (x === 2 && y < 3 ? 0.09 : 0))); if (y === 8) put(ao.x + x, ao.y + y, st(0.84 + k)); if (y === 9) put(ao.x + x, ao.y + y, st(0.52 + k)); if (s === "right" && y === 6 && (x === 1 || x === 2)) put(ao.x + x, ao.y + y, st(x === 1 ? 0.9 : 0.66));
      put(lb.x + x, lb.y + y, y < 6 ? dk(LEG[y] + k + 0.1) : st(LEG[y] + k + (s === "front" && y > 5 && y < 10 && x === 1 ? 0.12 : 0) - (y === 11 ? 0.2 : 0)));
    }
  }
  art("rightArm", "base", "bottom", 0, 0, ["kkkk", "kkkk", "kkkk", "kkkk"], { k: dk(0.3) }); art("rightLeg", "base", "bottom", 0, 0, ["kkkk", "kkkk", "kkkk", "kkkk"], { k: dk(0.14) });
  art("rightArm", "over", "top", 0, 0, ["3344", "4455", "4556", "4555"], pal); art("rightArm", "over", "bottom", 0, 0, ["____", "____", "____", "____"], pal);
  // the cape, as far as a plain skin can wear it: down the back of jacket and trousers, in folds, hem and all
  const FOLD = [0.5, 0.64, 0.46, 0.34, 0.6, 0.48, 0.36, 0.54], fall = (x, y) => (y === 21 ? 0.82 : y === 20 ? 0.22 : FOLD[(x + (y > 9 ? 0 : 0)) % 8] + (y < 2 ? 0.1 : 0) - y * 0.006 + (y > 5 && y < 13 && (x === 3 || x === 6) ? -0.05 : 0));
  const jb = at("body", "over", "back"); for (let y = 0; y < 12; y++) for (let x = 0; x < 8; x++) put(jb.x + x, jb.y + y, g(fall(x, y)));
  for (const [id, o] of [["leftLeg", 0], ["rightLeg", 4]]) { const q = at(id, "over", "back"); for (let y = 0; y < 10; y++) for (let x = 0; x < 4; x++) put(q.x + x, q.y + y, g(fall(x + o, y + 12))); }
  for (const s of SIDES) { const r = at("rightLeg", "over", s); for (let y = 0; y < Math.min(6, r.h); y++) for (let x = 0; x < r.w; x++) { const c = get(r.x + x, r.y + y); if (c[3] && c[0] + c[1] + c[2] < 70) put(r.x + x, r.y + y, g(0.42)); } } // no black gap where the tunic parts
  // both halves the same: his right side is the one that was lit, so the left copies it
  for (const p of parts(false)) if (/^right/.test(p.id)) for (const layer of ["base", "over"]) for (const s of SIDES) { if (s === "back" && layer === "over" && p.id === "rightLeg") continue; const r = rectOf(p, layer, s); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const [mx, my] = mirrorOf(r.x + x, r.y + y); out.set(get(r.x + x, r.y + y), (my * 64 + mx) * 4); } }
  // a skin has no holes under its clothes
  for (const p of parts(false)) for (const s of SIDES) { const r = rectOf(p, "base", s); for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (!get(r.x + x, r.y + y)[3]) put(r.x + x, r.y + y, hex(p.id === "body" || p.id === "head" ? "102a18" : "252e38")); }
  return out;
}
