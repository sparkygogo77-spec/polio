#!/usr/bin/env node
/**
 * 🤖 DOOMBOTS: the Monarch suit and three Doombots on J's real voxel engine (the one `six.mjs` and `monarch.mjs` use):
 * level-12 blocks on the same bones, light baked into every face, sculpted `sharp()` faceplates, the cloth cape and every
 * move in CLIPS. No pentagrams and no red medical cross anywhere: the chest cores are J's rune geometry (a ring, ticks set
 * off the axes, nested diamonds). Original work: no logos, no copied art.
 *   node src/features/skins/make/doombots.mjs --shots <folder> [--files <folder>] [--only id,id]
 */
import fs from "node:fs";
import path from "node:path";
import sharpImg from "sharp";
import { CLIPS } from "../doom/rig.ts";
import { hex, ramp } from "./kit.mjs";
import { Figure, capeSheet, draw, glb, CW, CH } from "./voxel.mjs";
import { monarch, R } from "./monarch.mjs";
import { cloth } from "./cloth.mjs";
import { sharp, WORN } from "./sharp.mjs";
import { SIX } from "./six.mjs";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; }, SHOTS = arg("--shots"), FILES = arg("--files"), ONLY = arg("--only")?.split(",");
const Q = [0.25, 0.25, 0.25]; // the bots are cut at a quarter of a skin pixel everywhere, twice the monarch's body

/* ---- colour ---- */
const GUN = ramp("07090c 0f1318 181e25 232b34 303a45 3f4b57 505d6a 63717e 788693 909da9 aab5bf c6cfd6 e2e8ec");
const GUNBOLD = ramp("0b0e12 1a2028 2c343e 434d58 5f6a75 7f8a94 a3adb6 c9d0d6");
const CRIMSON = ramp("2a0204 520509 7d0a10 a81218 d01c1f f23a2c ff6a4a ffa080");
const CYAN = ramp("03222a 06414f 0a6a7f 12a0b8 3fd3e6 9af2ff e8ffff"), AMBER = ramp("2a1300 5a2a00 8f4a05 c9760f f0a22a ffcc66 fff0bf");
const M = { gun: 1, gunDark: 2, seam: 3, hole: 4, rivet: 5, green: 6, greenDeep: 7, gold: 8, goldDark: 9, optic: 10, opticDim: 11, core: 12, coreDim: 13, cyan: 14, amber: 15, bold: 16, iris: 17, eyeWhite: 18, cable: 19, vent: 20 };
const lit = (rmp, t, glow) => ({ ramp: rmp, t: () => t, glow, deep: 0, curve: 0, wear: 0 });
const MATS = (core) => [null,
  { ramp: GUN, t: () => 0.56, metal: 1, wear: 0.24, curve: 0.38, deep: 0.62 }, { ramp: GUN, t: () => 0.3, metal: 1, wear: 0.16, curve: 0.26, deep: 0.5 },
  { ramp: GUN, t: () => 0.08, metal: 1, wear: 0, deep: 0.3 }, { ramp: R.black, t: () => 0.5, wear: 0 }, { ramp: GUN, t: () => 0.84, metal: 1, wear: 0.08, deep: 0.3 },
  { ramp: R.green, t: () => 0.64, metal: 1, wear: 0.3, curve: 0.36, deep: 0.7 }, { ramp: R.green, t: () => 0.36, metal: 1, wear: 0.16, curve: 0.24, deep: 0.6 },
  { ramp: R.gold, t: () => 0.6, metal: 1, wear: 0.38, curve: 0.3, deep: 0.6 }, { ramp: R.gold, t: () => 0.3, metal: 1, wear: 0.05, deep: 0.4 },
  lit(CRIMSON, 0.8, 1), lit(CRIMSON, 0.56, 0.8), lit(core, 0.78, 1), lit(core, 0.5, 0.75), lit(CYAN, 0.8, 1), lit(AMBER, 0.72, 1),
  { ramp: GUNBOLD, t: () => 0, metal: 1, wear: 0, curve: 0, deep: 0, sculpt: 2 }, lit(CRIMSON, 0.9, 1), lit(CRIMSON, 0.62, 0.9),
  { ramp: R.dark, t: () => 0.22, wear: 0.1, curve: 0.2 }, { ramp: GUN, t: () => 0.12, metal: 1, wear: 0, deep: 0.5 },
];

/* ---- shape sums ---- */
const along = (pts, v) => { if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + ((q - p) * (v - a)) / (b - a); } return pts.at(-1)[1]; };
const sq = (a, b, p = 4) => (Math.abs(a) ** p + Math.abs(b) ** p) ** (1 / p); // a rounded square's radius
const box = (ax, az, w, d, cut = 0.5) => ax <= w && az <= d && ax + az <= w + d - cut; // a box with its corners cut
const oct = (a) => ((((a / (Math.PI * 2)) * 8) % 1) + 1) % 1; // where an angle falls in its eighth: 0.5 is 22.5 degrees off every axis

/* ---- the Doombots ---- */
/** The chest: a rounded steel trunk, plates raised off it, and a reactor of J's rune geometry. Never a plus sign: every tick and gap sits 22.5 degrees off the axes. */
function torso(k) {
  const W = (y) => along([[11.4, 3.95], [13.1, 4.15], [14.6, 3.7], [17, 3.95], [19, 4.5], [22.6, 4.7], [24.3, 4.0]], y) * k.wide;
  const F = (y) => along([[11.4, 2.3], [14, 2.1], [17, 2.5], [19.6, 2.95], [22.4, 2.85], [24.3, 2.0]], y) * k.deep;
  const B = (y) => along([[11.4, 2.15], [16, 2.05], [20, 2.5], [24.3, 2.25]], y) * k.deep;
  const CY = 20.3, CR = 1.7 * k.core;
  return (x, y, z) => {
    if (y < 11.4 || y > 24.3) return 0;
    const ax = Math.abs(x), w = W(y); if (ax > w) return 0;
    const f0 = F(y), b0 = B(y), zm = (f0 - b0) / 2, hd = (f0 + b0) / 2, shell = hd * (1 - Math.min(1, ax / w) ** 3.2) ** (1 / 3.2), front = z >= zm, s0 = front ? zm + shell : zm - shell, dz = front ? z - s0 : s0 - z;
    const dc = Math.hypot(x, y - CY), a = Math.atan2(y - CY, x); let bump = 0, mat = M.gun;
    if (front) {
      if (dc < CR) { // the reactor: nested diamonds in a ring, lit from inside
        const m = (ax + Math.abs(y - CY)) / CR;
        if (m < 0.28) { bump = 0.46; mat = [M.core, 0.15]; } else if (m < 0.42) { bump = 0.54; mat = M.gold; } else if (m < 0.64) { bump = 0.32; mat = [M.core, -0.08]; } else if (m < 0.8) { bump = 0.54; mat = M.goldDark; }
        else { bump = 0.24; mat = dc > CR * 0.62 && Math.abs(oct(a) - 0.5) < 0.1 ? M.coreDim : M.gunDark; }
      } else if (dc < CR + 0.6) { bump = 0.66; mat = Math.abs(oct(a) - 0.5) < 0.06 ? [M.seam, 0] : dc > CR + 0.42 ? [M.gun, 0.14] : dc < CR + 0.14 ? M.gunDark : M.gun; } // its housing, eight articulated segments
      else if (dc < CR + 0.85) { mat = [M.seam, -0.1]; }
      else if (y > 17.5 && y < 23 && ax > 0.95 && ax < w - 0.45) { bump = 0.42; const e = Math.min(ax - 0.95, w - 0.45 - ax, y - 17.5, 23 - y, dc - CR - 0.85); mat = e < 0.27 ? k.trim : [M.green, -0.04 * (ax - 2.5)]; } // pectoral plates
      else if (y > 13.2 && y <= 17.5) { const band = (y - 13.2) % 1.075; bump = band < 0.25 ? 0 : 0.18; mat = band < 0.25 ? [M.seam, -0.05] : ax > w * 0.72 ? [M.green, -0.06] : [M.gun, (band - 0.55) * 0.2]; } // the banded belly
      else if (y <= 13.2) { if (ax < 1.15 && y > 11.65 && y < 13.05) { bump = 0.42; mat = ax < 0.66 && Math.abs(y - 12.35) < 0.36 ? (ax < 0.34 && Math.abs(y - 12.35) < 0.14 ? M.gold : M.goldDark) : M.gold; } else { bump = 0.1; mat = [M.gunDark, Math.floor(x * 2) % 4 === 0 ? 0.15 : 0]; } } // belt, a square gold buckle
      else mat = y > 23 ? [M.gun, 0.08] : M.gun;
    } else {
      if (ax < 0.42 && y > 13 && y < 23.6) { bump = 0.3; mat = [M.gun, 0.12]; } // spine
      else if (y > 18 && y < 23.2 && ax > 1 && ax < w - 0.5) { bump = 0.3; const e = Math.min(ax - 1, w - 0.5 - ax, y - 18, 23.2 - y); mat = e < 0.25 ? k.trim : [M.green, -0.06]; }
      else if (y > 13.4 && y < 16.8 && ax < w - 1) { const slot = (y - 13.4) % 0.85; mat = slot < 0.3 ? M.vent : M.gun; bump = slot < 0.3 ? 0 : 0.12; }
      else mat = y < 13.2 ? M.gunDark : M.gun;
    }
    if (dz > bump || (dz > 0 && ax > w - 0.3)) return 0;
    return mat;
  };
}

/** Neck and the riveted gorget it rises from. */
const neck = (k) => (x, y, z) => {
  const r = Math.hypot(x, z - 0.1); if (y >= 23.6 && y < 25.3 && r < 1.75) return Math.floor(y * 4) % 2 ? M.gunDark : [M.gun, -0.1];
  if (y >= 23.4 && y < 25) { const e = sq(x / (3.7 * k.wide), (z - 0.1) / (2.9 * k.deep), 2.4); if (e <= 1 && e > 0.44 && y < 25 - e * 1.3) return e > 0.86 && Math.abs(oct(Math.atan2(z, x)) - 0.5) < 0.09 ? M.rivet : [M.gun, 0.1 - e * 0.1]; }
  return 0;
};

/** The skull under the plate: dark steel, two lenses and wiring (seen when the faceplate comes off), ear housings, and the kind's helm. */
function skull(f, k) {
  f.part("head", [-5.5, 22.5, -7], [5.5, 37, 7], Q).fill([-5.5, 22.5, -7], [5.5, 37, 7], (x, y, z) => {
    const ax = Math.abs(x), h = k.helm?.(x, y, z); if (h) return h;
    const eh = Math.hypot(y - 28.4, z + 0.2); if (ax >= 3.6 && ax <= 4.6 && eh < 1.5) return eh < 0.45 ? (ax > 4.3 ? M.rivet : M.gun) : eh > 1.15 ? [M.gun, 0.12] : Math.floor((y + z) * 2.5) % 2 ? M.vent : M.gun;
    const r = sq(x / 3.85, z / 3.85, 3); if (y < 23.8 || r > 1 || y > 32.3 + 0.6 * (1 - r)) return 0;
    if (z > 3.2) { const lens = Math.hypot(ax - 1.7, y - 29.6); if (lens < 0.55) return M.optic; if (lens < 0.8) return [M.gun, 0.15]; if (y > 25.4 && y < 26.8 && ax < 1.6) return Math.floor(x * 4) % 2 ? M.vent : M.gunDark; return Math.floor(y * 2) % 3 === 0 || Math.floor(ax * 2) % 4 === 0 ? M.seam : M.gunDark; }
    return y > 31.2 ? M.gun : M.gunDark;
  });
}

/** Shoulder, arm, gauntlet and a working hand on each arm bone. */
function arms(f, k) {
  for (const [bone, m] of [["rightArm", -1], ["leftArm", 1]]) f.part(bone, [m < 0 ? -12.5 : 1.5, 8.5, -5.5], [m < 0 ? -1.5 : 12.5, 27.5, 5.5], Q).fill([-12.5, 8.5, -5.5], [12.5, 27.5, 5.5], (X, y, z) => {
    const x = X * m - k.arm, ax = Math.abs(x), az = Math.abs(z), s = k.pauldron, g = k.gauntlet;
    for (let i = 0; i < k.lames; i++) { // pauldrons: lames that step outward and down, each rimmed
      const c = 1 + i * 0.12, rx = 2.9 * s * c, ry = 2.7 * s * c, rz = 3.05 * s * c, cut = 22 - i * 1.05 * s, top = i ? cut + 1.05 * s + 0.35 : 99;
      if (y < cut || y > top || x < -2.2 * s) continue; const e = Math.hypot((x - 0.5) / rx, (y - 22.7) / ry, z / rz); if (e > 1 || e < 1 - 0.5 / rx) continue;
      if (y < cut + 0.3) return Math.floor((z + 6) * 1.6) % 3 === 0 && x > 0.5 ? M.rivet : k.trim;
      return i === 0 && Math.abs(z) < 0.3 && y > 24.3 ? [M.gun, 0.16] : [M.green, -0.05 * i + (y > 24.5 ? 0.06 : 0)];
    }
    if (y > 17.9 && y < 22.6) { const r = Math.hypot(x, z); return r < 1.6 * g ? (Math.floor(y * 3) % 3 === 0 ? [M.gun, 0.1] : x > 0.8 ? [M.green, -0.1] : M.gunDark) : 0; } // upper arm
    if (y > 16.1 && y <= 17.9) { const r = Math.hypot(x, y - 17, z); if (r > 1.75 * g) return 0; return x > 1.2 * g && Math.hypot(y - 17, z) < 0.55 ? M.gold : r > 1.45 * g ? [M.gun, 0.1] : M.gun; } // elbow
    if (y > 12 && y <= 16.1) { // gauntlet
      const w = (1.85 + (y - 12) * 0.12) * g, d = w * 0.95;
      if (k.emitter && Math.hypot(x - 0.2, z - d - 0.4) < 0.58 && y > 12.1 && y < 15.4) { const r = Math.hypot(x - 0.2, z - d - 0.4); return y < 12.5 ? (r < 0.3 ? M.optic : [M.gun, 0.2]) : Math.floor(y * 2.5) % 3 === 0 ? M.opticDim : r > 0.4 ? [M.gun, 0.12] : M.gunDark; } // beam emitter along the top of the forearm
      if (!box(ax, az, w, d, 0.7)) return 0;
      if (k.repulsor && y < 12.7) return M.cyan; // the repulsor ring round the wrist
      if (y > 15.6) return Math.floor((z + 6) * 2) % 3 === 0 && x > 0 ? M.rivet : k.trim;
      if (y > 15.2) return [M.seam, 0.05];
      return x > w * 0.45 ? [M.green, az < 0.3 ? 0.14 : 0] : x < -w * 0.5 ? M.gunDark : [M.gun, Math.floor(y * 2) % 3 === 0 ? -0.15 : 0.04];
    }
    if (y > 10.6 && y <= 12) { // palm and knuckles
      if (!box(ax, az, 1.75 * g, 1.85 * g, 0.7)) return 0; const pr = Math.hypot(y - 11.3, z);
      if (k.repulsor && x < -1.3 * g && pr < 0.85) return pr < 0.55 ? M.cyan : M.amber;
      return x > 1.1 * g ? [M.gun, Math.floor((z + 4) * 1.1) % 2 ? 0.14 : -0.04] : M.gunDark;
    }
    if (y > 9.1 && y <= 10.6) { // four fingers and a thumb
      const u = (z + 1.8 * g) / (0.9 * g), fi = Math.floor(u), fr = u - fi;
      if (fi >= 0 && fi < 4 && Math.abs(fr - 0.5) < 0.38 && x > -0.9 * g && x < 1.45 * g) return y > 10.1 && y < 10.35 ? M.gunDark : x > 0.9 * g ? [M.gun, 0.12] : M.gun;
      if (x <= -0.9 * g && x > -1.9 * g && z > 0.3 && z < 1.6 * g && y > 9.6) return M.gun;
    }
    return 0;
  });
}

/** Thighs, knee cops, shin plates and armoured boots; the flier's boots carry jets. */
function legs(f, k) {
  for (const [bone, m] of [["rightLeg", -1], ["leftLeg", 1]]) f.part(bone, [m < 0 ? -6 : -1, -0.25, -5], [m < 0 ? 1 : 6, 12.25, 5.5], Q).fill([-6, -0.25, -5], [6, 12.25, 5.5], (X, y, z) => {
    const x = X * m - k.hip, l = k.leg, ax = Math.abs(x), az = Math.abs(z);
    if (k.jets && ax < 0.95 && z < -1.9 * l && z > -3.4 && y > 0.7 && y < 4.4) { const r = Math.hypot(x, z + 2.75); if (r > 0.9) return 0; return y < 1.1 ? (r < 0.4 ? M.cyan : r < 0.62 ? M.amber : M.gun) : y < 1.4 ? M.amber : y > 4 ? [M.gun, 0.15] : Math.floor(y * 3) % 3 === 0 ? M.gunDark : M.gun; } // boot jet
    if (y < 0.5) return ax < 2.05 * l && z > -2.4 * l && z < 3.3 * l && !(ax > 1.5 * l && z > 2.7 * l) ? [M.gunDark, -0.2] : 0;
    if (y < 2.8) { const toe = (3.1 - Math.max(0, y - 1.1) * 1.3) * l; if (!(ax < 2 * l && z > -2.3 * l && z < Math.max(2.1 * l, toe) && !(ax > 1.45 * l && z > 2.4 * l))) return 0; return z > 1.8 * l && y < 2 ? [M.green, Math.abs(z - 2.3 * l) < 0.25 ? -0.2 : 0.06] : y > 2.4 ? k.trim : z < -1.5 * l ? M.gunDark : M.gun; }
    if (y < 6.3) { const sh = box(ax, az, 1.95 * l, 2.05 * l, 0.7), plate = z > 0.6 && ax < 1.55 * l && z < (ax < 0.35 ? 2.75 : 2.45) * l; if (!sh && !plate) return 0; return plate && z > 1.6 * l ? (ax < 0.35 ? [M.gun, 0.18] : [M.green, y < 3.3 ? -0.15 : 0]) : z < -1.2 * l ? M.gunDark : y < 3.1 ? M.seam : M.gun; }
    if (y < 7.9) { const r = Math.hypot(x, y - 7); if (z > 1.5 * l && r < 1.55 * l) return z < (r < 0.7 * l ? 3.15 : 2.7) * l ? (r < 0.38 ? M.gold : r > 1.2 * l ? [M.green, -0.1] : M.green) : 0; return box(ax, az, 1.85 * l, 1.9 * l) ? M.gunDark : 0; }
    const band = (y - 7.9) % 1, plate = z > 1 && y > 8.6 && y < 11.4 && ax < 1.6 * l && z < 2.35 * l; if (plate) return [M.green, y > 11 ? 0.1 : 0];
    return box(ax, az, (band < 0.5 ? 2.05 : 1.9) * l, (band < 0.5 ? 2.05 : 1.9) * l) ? [M.gunDark, band < 0.5 ? 0.12 : -0.12] : 0;
  });
}

/** Hip plates on the four tunic bones, so they ride on whichever leg pushes them. */
function tassets(f, k) {
  for (const [bone, sx, sz] of [["skirtFR", -1, 1], ["skirtFL", 1, 1], ["skirtBR", -1, -1], ["skirtBL", 1, -1]]) f.part(bone, [-6.5, 6.5, -5], [6.5, 13.2, 5], Q).fill([-6.5, 6.5, -5], [6.5, 13.2, 5], (x, y, z) => {
    const u = x * sx, v = z * sz, lo = k.tasset; if (y < lo || y > 12.6 || u < 0.45 || v < 0.3) return 0;
    const fl = 12.6 - y, e = sq(x / ((4.35 + fl * 0.13) * k.wide), z / ((2.95 + fl * 0.11) * k.deep), 2.6); if (e > 1 || e < 0.86) return 0;
    if (y < lo + 0.35) return k.trim; return (y - lo) % 1.3 < 0.22 ? [M.seam, -0.05] : [M.green, (y - lo) % 1.3 > 1.0 ? 0.12 : -0.02];
  });
}

/** A cape of dark Latverian green with a gold edge and a steel-grey lining. */
const greenCape = () => { const pick = (m, t) => m[Math.max(0, Math.min(m.length - 1, Math.round(t * (m.length - 1))))]; return capeSheet((x, y, lining) => { const e = Math.min(x, CW - 1 - x), l = CH - 1 - y, n = Math.min(e, l); if (lining) return pick(GUN, n === 1 ? 0.5 : 0.24); if (n < 2) return pick(R.gold, n === 1 ? 0.74 : 0.55); return pick(R.green, n === 2 ? 0.24 : 0.56 - (y / CH) * 0.14 + (x % 7 === 0 ? -0.06 : 0)); }); };

/* the riveted edge and brow the calm faces use (six.mjs) */
const EDGE = [[0.86, 0.2], [0.9, 0.45], [0.84, 0.66], [0.58, 0.86]], BROW = [[0.16, 0.275], [0.5, 0.262], [0.84, 0.25]];
const LINES = { light: ["N0 N1", "H2 H4", "BM B1", "BM B2", "C1 K"], dark: ["U0 U1", "U1 U2", "C1 C4", "C4 M2"] };

const KINDS = {
  doombot_guard: {
    title: "Doombot: Guard", why: "The sentry: a riveted gunmetal faceplate with crimson optic slits, a hood of green steel lames, stepped green pauldrons rimmed in gold, a reactor of nested diamonds in an eight-part housing, a and a beam emitter along each forearm.",
    wide: 1, deep: 1, core: 1, coreRamp: CRIMSON, arm: 6, hip: 2, leg: 1, gauntlet: 1, pauldron: 1.05, lames: 2, trim: M.gold, emitter: true, tasset: 8.4, cape: false,
    face: { level: 3, calm: { bars: true, ...LINES, rivets: [...EDGE, ...BROW] } },
    hood: (x, y, z) => { // green steel lames round the head, open at the face, flaring to a mantle
      const ax = Math.abs(x), fl = y < 25 ? (25 - y) * 0.85 : 0, rx = 4.95 + fl, rz = 5 + fl * 0.8, e = Math.hypot(x / rx, y > 28.4 ? (y - 28.4) / 5.6 : 0, (z + 0.4) / rz);
      if (y < 22.4 || e > 1 || e < 1 - 0.75 / rx || (z > 1.6 && ax < 4.45 && y < 32.9)) return 0;
      if (z > 0.9 && (ax < 4.95 || y < 33.4) && e > 1 - 0.75 / rx) { const rim = ax < 4.95 ? z > 1.1 : true; if (rim && (z > 1.35 || y > 32.6)) return M.gold; }
      return e < 1 - 0.32 / rx ? M.greenDeep : (y - 22.4) % 1.5 < 0.24 ? [M.greenDeep, -0.1] : [M.green, y > 32 ? 0.08 : 0];
    },
  },
  doombot_flier: {
    title: "Doombot: Flier", why: "The hunter of the air: a sleek V-browed gunmetal faceplate with crimson slits, swept green wing-vanes edged in gold, a dorsal thruster pod and boot jets with cyan-hot cores in amber rings, repulsors in both palms and wrists, and a cyan reactor of nested diamonds.",
    wide: 0.93, deep: 0.94, core: 0.95, coreRamp: CYAN, arm: 5.85, hip: 1.95, leg: 0.94, gauntlet: 0.95, pauldron: 0.88, lames: 1, trim: M.gold, repulsor: true, jets: true, wings: true, cape: false,
    face: { level: 4, calm: { nose: 0.15, light: LINES.light, dark: ["V1 V2", "U0 U1", "U1 U2", "C1 C4"], rivets: EDGE.slice(0, 3) } },
    helm: (x, y, z) => { // a crest fin swept back over the skull
      const ax = Math.abs(x); if (ax < 0.36 && z < 2.2 && z > -4.6 && y > 31.6 && y < 33.3 + (2.2 - z) * 0.3 && Math.hypot(x / 3.9, z / 3.9) < 1.05) return y > 32.9 + (2.2 - z) * 0.3 ? M.gold : [M.green, 0.05]; return 0;
    },
    body: (x, y, z) => {
      const ax = Math.abs(x);
      for (const [A, Bp, wr, wt] of VANES) { // swept wing-vanes, gold on the leading edge
        const dx = Bp[0] - A[0], dy = Bp[1] - A[1], L2 = dx * dx + dy * dy, t = ((ax - A[0]) * dx + (y - A[1]) * dy) / L2; if (t < 0 || t > 1) continue;
        const s = ((ax - A[0]) * -dy + (y - A[1]) * dx) / Math.sqrt(L2), w = wr * (1 - t) + wt * t, zl = A[2] + (Bp[2] - A[2]) * t; if (Math.abs(s) > w || Math.abs(z - zl) > 0.3) continue;
        return s > w - 0.32 ? M.gold : t < 0.12 ? M.gun : Math.abs(s) < 0.16 ? [M.gun, 0.06] : s < -w + 0.22 ? M.greenDeep : [M.green, (1 - t) * 0.08];
      }
      if (ax > 1.2 && ax < 3.1 && y > 17.4 && y < 24 && z < -2.1 && z > -3.9) return ax > 2.8 || y > 23.6 ? [M.gun, 0.14] : M.gunDark; // wing roots
      if (y > 13.4 && y < 14.9) for (const cx of [-0.95, 0.95]) { const r = Math.hypot(x - cx, z + 3.6); if (r < 0.82) return y < 13.75 ? (r < 0.45 ? M.cyan : r < 0.64 ? M.amber : M.gun) : y < 14.1 ? M.amber : r > 0.66 ? [M.gun, 0.12] : M.gunDark; } // dorsal nozzles
      if (y > 14.9 && y < 22.9 && z < -1.9 && z > -4.9 && sq(x / 1.75, (z + 3.4) / 1.5, 3) < 1) return z < -4.6 && Math.abs(x) < 1.2 && (y - 15.5) % 1.1 < 0.35 && y < 19.5 ? M.amber : y > 22.4 ? M.gold : Math.abs(x) > 1.45 ? [M.gun, 0.1] : [M.green, 0]; // the pod
      return 0;
    },
  },
  doombot_heavy: {
    title: "Doombot: Heavy", why: "The siege engine: a broad armoured trunk, towering three-lame pauldrons, a square barred faceplate with a recessed furnace-slit visor burning crimson, a power pack with two exhaust stacks, heavy articulated gauntlets, and an amber reactor of nested diamonds.",
    wide: 1.14, deep: 1.12, core: 1.12, coreRamp: AMBER, arm: 6.7, hip: 2.15, leg: 1.1, gauntlet: 1.24, pauldron: 1.3, lames: 3, trim: [M.gun, 0.18], tasset: 7.4, cape: false,
    face: { level: 2, s: 0.25, calm: { bars: true, square: true, nose: 0.15, chin: 0.7, soft: 0.7, light: ["BM B1", "BM B2"], dark: ["C1 C4"], rivets: EDGE } },
    furnace: true,
    helm: (x, y, z) => { // a thick helm that frames the face, a brow ridge, cheek guards and a neck guard
      const ax = Math.abs(x); if (y < 23.2 || y > 34.2) return 0;
      if (y > 32.5 && ax < 4.75 && z < 5.7 && z > -4.6 && sq(x / 4.75, (z - 0.5) / 5.2, 3) < 1) return y > 33.9 ? [M.green, 0.12] : z > 4.8 ? [M.gun, 0.2] : M.green; // brow and crown
      if (ax > 4.05 && ax < 4.95 && y > 24.2 && z < 5.3 && z > -4.6) return z > 4.9 ? [M.gun, 0.18] : (y - 24.2) % 1.6 < 0.25 ? M.seam : M.gun; // cheek guards
      if (y < 25 && z < -3.6 && z > -5.6 && ax < 4.6 - (25 - y) * 0.4 + 1) return (z < -5.2 ? [M.gun, 0.18] : M.gunDark); // neck guard
      return 0;
    },
    body: (x, y, z) => {
      const ax = Math.abs(x);
      for (const cx of [-2.5, 2.5]) { const r = Math.hypot(x - cx, z + 4.6); if (y > 20 && y < 29.6 && r < 0.82) { if (y > 28.9) return r < 0.5 ? M.amber : [M.gun, 0.2]; return (y - 20) % 1.6 < 0.3 ? [M.gun, 0.16] : r > 0.7 ? M.gunDark : M.gun; } } // exhaust stacks
      if (ax < 3.75 && y > 13.6 && y < 23.6 && z < -2.3 && z > -6.2 && sq(x / 3.75, (z + 4.25) / 1.95, 4) < 1) { // the power pack
        if (z < -5.85 && ax < 2.7 && y > 15 && y < 19.6 && Math.abs(((y - 15) % 0.9) - 0.45) < 0.2) return z < -5.95 ? -1 : M.amber; // furnace vents
        if (y > 20.6) return (y > 23.2 ? [M.gun, 0.18] : [M.green, ax > 3.3 ? -0.08 : 0.04]);
        return (ax > 3.4 && Math.floor(y * 1.5) % 4 === 0) ? M.rivet : z < -5.85 ? [M.gun, 0.06] : M.gunDark;
      }
      return 0;
    },
  },
};
const VANES = [[[1.8, 23.4, -3.4], [12.8, 29.6, -6.8], 1, 0.32], [[2, 21.8, -3.5], [12.4, 24.9, -7.2], 1, 0.32], [[2.1, 20.2, -3.5], [11.2, 20.2, -7.2], 0.95, 0.3], [[2, 18.6, -3.4], [9.2, 15.6, -6.6], 0.9, 0.28]];

export function doombot(id) {
  const k = KINDS[id], f = new Figure(MATS(k.coreRamp), 1); f.size = 1024;
  skull(f, k);
  const mask = f.part("mask", [-4.5, 22.5, 0], [4.5, 34, 8], [0.125, 0.125, 0.125]); sharp(mask, M, k.face);
  if (k.furnace) { // cut a slit across the plate and set a grate of bars in front of the fire
    mask.fill([-3.5, 29.3, 3.9], [3.5, 30.2, 8], -1); mask.fill([-3.5, 29.3, 3.4], [3.5, 30.2, 3.9], M.iris);
    mask.fill([-3.5, 29.3, 3.9], [3.5, 30.2, 4.75], (x) => (((x + 3.5) % 0.75) < 0.25 ? [M.bold, 0.32] : 0)); mask.fill([-3.6, 30.2, 3.9], [3.6, 30.45, 5.6], (x, y, z) => (z < 4.4 + Math.max(0, 1 - Math.abs(x) / 4) ? [M.bold, 0.12] : 0));
  }
  if (k.hood) f.part("hood", [-7.5, 22, -7], [7.5, 35.5, 6], Q).fill([-7.5, 22, -7], [7.5, 35.5, 6], k.hood).round = 1.1;
  const T = torso(k), N = neck(k), body = f.part("body", k.wings ? [-13.5, 10.5, -9.5] : [-8.5, 10.5, -8], k.wings ? [13.5, 31, 7] : [8.5, 31, 7], Q);
  body.fill(body.lo, body.lo.map((v, i) => v + body.n[i] * Q[i]), (x, y, z) => k.body?.(x, y, z) || N(x, y, z) || T(x, y, z));
  arms(f, k); legs(f, k); if (k.tasset) tassets(f, k);
  for (const p of f.parts) if (p.bone !== "mask") p.round ??= 0.9;
  f.build(); f.cloth = k.cape ? greenCape() : null; return f;
}

/* ---- the Monarch suit: Calm and Cheek plates on the worn barred face, the red cape, gold, and emerald eyes ---- */
const CALM1 = SIX.find((m) => m.id === "monarch_calm1").calm, CALM2 = SIX.find((m) => m.id === "monarch_calm2").calm, uniq = (a) => [...new Set(a)];
const SUIT = { ...WORN, level: 3, red: true, calm: { ...WORN.calm, light: uniq([...CALM1.light, ...CALM2.light, ...WORN.calm.light]), dark: uniq([...CALM1.dark, ...CALM2.dark, ...WORN.calm.dark]) } };
/** monarch() as it is, held before its build so the eyes can be lit and the gold laid on, then built once. */
export function monarchSuit() {
  const real = Figure.prototype.build; let f; Figure.prototype.build = function () { return this; };
  try { f = monarch(12, SUIT); } finally { Figure.prototype.build = real; }
  f.mats[6] = { flat: () => hex("3dff86", 1) }; f.mats[23] = { flat: () => hex("1fa352", 0.8) }; // emerald, lit from inside
  const gild = (bone, test) => { for (const p of f.parts.filter((q) => q.bone === bone || (bone === "arms" && /Arm$/.test(q.bone)) || (bone === "legs" && /Leg$/.test(q.bone)))) for (let i = 0; i < p.n[0]; i++) for (let j = 0; j < p.n[1]; j++) for (let l = 0; l < p.n[2]; l++) { const g = p.i(i, j, l); if (!p.g[g]) continue; const P = [i, j, l].map((v, a) => p.lo[a] + (v + 0.5) * p.s[a]), to = test(P, p.g[g], p.bone); if (to) { p.g[g] = to; } } };
  gild("arms", ([X, y, z], id, bone) => { const x = X * (bone === "rightArm" ? -1 : 1) - 6; if (y > 15.6 && y < 16.2 && id === 1) return 9; if (y > 15 && y < 15.6 && id === 3) return 10; if (x > 1.9 && Math.hypot(y - 17, z) < 0.5) return 9; return 0; }); // gold cuffs, gold elbow bosses
  gild("legs", ([, y], id) => (id === 2 && y > 6 && y < 8 ? 9 : 0)); // gold knee bosses
  f.build(); return f;
}

const MODELS = [
  { id: "doom_monarch_suit", title: "The Monarch Suit", why: "J's Calm and Cheek plates on the worn barred face, emerald eyes lit behind the steel, gold cuffs, clasps, chain and bosses, and the red cape with its gold edge. No pentagrams.", make: monarchSuit, cape: true },
  ...Object.entries(KINDS).map(([id, k]) => ({ id, title: k.title, why: k.why, make: () => doombot(id), cape: k.cape })),
];

/** A close-up of face and chest from the front and the three-quarter (left), and the whole of him from both (right). */
async function picture(f, pose, sheet) { // close-up of face and chest (left), the whole of him at three-quarter (right)
  const close = await (await draw(f, pose, null, null, { yaw: -20, pitch: 0, dist: 38, look: [0, 28, 2], ground: false }, 380, 440)).toBuffer();
  const full = await (await draw(f, pose, f.cloth ? sheet : null, f.cloth, { yaw: -38, pitch: 0, dist: 82, fov: 36, look: [0, 24, 0] }, 380, 440)).toBuffer(); // fov 36 so feet to crown fit with the eye at chest-height
  return sharpImg({ create: { width: 760, height: 440, channels: 3, background: "#000" } }).composite([{ input: close, left: 0, top: 0 }, { input: full, left: 380, top: 0 }]).png().toBuffer();
}

if (process.argv[1]?.endsWith("doombots.mjs")) {
  const t0 = Date.now(), clips = CLIPS.map((c) => ({ ...c, cape: cloth(c) })), pose = clips[0].pose(0), sheet = clips[0].cape[0], pics = [];
  for (const d of [SHOTS, FILES]) if (d) fs.mkdirSync(d, { recursive: true });
  console.log(`cloth baked for ${clips.length} clips in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const m of MODELS) {
    if (ONLY && !ONLY.includes(m.id)) continue;
    const t1 = Date.now(), f = m.make(), pic = await picture(f, pose, sheet); pics.push(pic);
    if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${m.id}.png`), pic);
    let kb = 0;
    if (FILES) {
      const b = await glb(f, clips, f.cloth, m.id, { cape: m.cape }); kb = Math.round(b.length / 1024); fs.writeFileSync(path.join(FILES, `${m.id}.glb`), b);
      fs.writeFileSync(path.join(FILES, `${m.id}.card.json`), JSON.stringify({ model: m.id, glb: `${m.id}.glb`, view: "model", fps: 24, units: "blocks (1 block = 16 skin pixels), seconds", lane: "DOOMBOTS", title: m.title, why: m.why, kind: "voxels", faces: f.quads.length, texture_px: f.size, cape: m.cape, rights: "original model and original pixel art", source: "src/features/skins/make/doombots.mjs", clips: clips.map(({ name, title, seconds, loop, trigger, speed, note }) => ({ name, title, seconds, loop, trigger, ...(speed ? { speed } : {}), note })) }, null, 1));
    }
    console.log(m.id, `${f.quads.length} faces`, `sheet ${f.size}px (${f.used} rows used)`, kb ? `${kb} KB glb` : "", `${((Date.now() - t1) / 1000).toFixed(1)} s`);
  }
  if (SHOTS && pics.length > 1) await sharpImg({ create: { width: 760, height: 440 * pics.length, channels: 3, background: "#000" } }).composite(pics.map((input, i) => ({ input, left: 0, top: i * 440 }))).png().toFile(path.join(SHOTS, "doombots.png"));
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
