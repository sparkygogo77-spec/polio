/**
 * 🎭 DOOMPERFECT: the Iron Monarch, sculpted. One design taken through ten passes; `monarch(level)` gives him as he stood
 * after that pass, so every pass can be looked at beside the one before it. Original work: no logos, no copied art.
 */
import { hash, hex, ramp } from "./kit.mjs";
import { bold } from "./bold.mjs";
import { sculpt } from "./mask.mjs";
import { sharp } from "./sharp.mjs";
import { Figure, capeSheet, CH, CW } from "./voxel.mjs";

export const PASSES = [
  ["The mask recut", "A real faceplate: a tall plate with a heavy frowning brow, square eye holes, a long nose, cheekbones and a barred mouth, at twice the detail."],
  ["Plates and rivets", "The mask is now several plates: seams run from the nose to the jaw, rivets hold the edges, and it wraps round the sides of his head."],
  ["Eyes behind the steel", "The eye holes are cut right through. There is a man in there: whites, a lit iris, and dark round them."],
  ["A hood of cloth", "The hood is rounded and heavy, comes to a point over the brow, and hangs in a fold behind. Broad folds in place of strands."],
  ["A cape that is cloth", "The cape is simulated: pinned over both shoulders, pulled by gravity, pushed by the air he moves through, and kept off his arms and legs."],
  ["The tunic", "Wrapped across the chest, pulled in by a leather belt with a square gold buckle, and split into four panels that ride on his legs."],
  ["The gauntlets", "Steel bands down the arm, a round elbow guard, a flared cuff, and hands with fingers, a thumb and knuckle plates."],
  ["The legs", "Banded thighs, knee guards, a ridge down the shin, and boots with a toe plate and a dark sole."],
  ["Light in every crease", "Shadow is baked into each fold and joint and edges are rubbed bright. A chain between the clasps, stitched hems, a lined cape."],
  ["Finished", "The mask sculpted again at double the detail: smooth steel, fine seams, small rivets, pupils in his eyes, a few old scratches. Each material is one family of colour, so one press of Dye recolours it, and the skin file is redrawn by hand to match."],
  ["The mask from your pictures", "Sculpted again from your two pictures at four times the detail of the rest of him: an oval face, a V up the forehead, two riveted brows, framed eye holes with a man's brown eyes behind them, a long wedge of a nose, cheek plates, jaw straps, a wide stepped mouth and an arched chin, in polished steel."],
  ["Bold and bright", "Big clean plates in place of fine detail: a dozen flat facets, five tones of bright steel, hard edges, one cut line each side and a few rivets. The rest of him is cleaner and brighter too."],
];

export const R = {
  bold: ramp("10151b 2b3640 4d5c69 7b8b99 a6b4bf cbd6dd f2f7fa"),
  polish: ramp("06080b 0d1116 161c22 212930 2e3841 3d4954 4e5c68 61707d 778692 8f9da8 a8b5be c2cdd4 dde5e9 f7fbfc"),
  steel: ramp("0c0f14 171d25 252e38 384450 4f5d6a 697885 8794a0 a8b4be cbd5db eef4f6"), dark: ramp("08090c 101318 191d24 232932 303844 414b58 566270"),
  green: ramp("05110a 0a1c10 102a18 173a21 1f4c2b 296037 367545 4a8d57 65a66f"), gold: ramp("33200a 5b390d 8a5a14 b98123 dba63a f2ca62 fde79c fff7cf"),
  leather: ramp("120a06 22140b 351f10 4d2e17 683f20 86552d a3703f"), lining: ramp("060907 0a100c 0f1812 152219 1c2d21 253a2b"), hair: ramp("090706 120e0b 1d1611 2a2018"), skin: ramp("3a211a 5a3528 7a4b38 9a6650 b98269"),
  red: ramp("1a0404 360808 560d0c 7c1512 a01d17 c02a20 d9483a ec7560"), redLining: ramp("0a0203 140507 200809 2e0c0d 3e1212"),
  black: ramp("020203 050609 0a0c11"),
};
const M = { bold: 26, polish: 22, eyeWhite: 23, brown: 24, lid: 25, mask: 21, steel: 1, rivet: 2, seam: 3, hole: 4, white: 5, iris: 6, green: 7, hem: 8, gold: 9, goldDark: 10, leather: 11, stitch: 12, dark: 13, lining: 14, hair: 15, skin: 16, sole: 17, scar: 18, glint: 19, inner: 20 };

/* Half the mask, outer edge to centre line, top to bottom. How far each pixel stands out, in quarters of a skin pixel. */
const DEEP = ["01233344", "13445555", "24556666", "25667777", "26788888", "37899998", "38aaaaa9", "38...bba", "38....bb", "4777889b", "4789987c", "3789987d", "3688876d", "35777655", "35666666", "356:6:6:", "356:6:6:", "356:6:6:", "35666677", "24566777", "13455566"];
const SEAM = new Set(["11,6", "12,5", "13,4", "14,3", "15,2", "16,2", "17,2", "18,2", "19,3"]), RIVET = new Set(["2,1", "5,1", "9,1", "12,1", "15,1", "19,1", "20,5"]);
const SCRATCH = new Set(["3,10", "4,11", "11,2", "12,3", "19,10"]), EYES = 8; // the row the eyes sit on

/** Pass 10's mask: the same sculpt at a quarter of a skin pixel, with its heights run smoothly into each other. */
function fine(f, mask) {
  const top = 33.5, cell = (r, i) => DEEP[Math.max(0, Math.min(20, r))][i < 8 ? Math.max(0, i) : Math.max(0, 15 - i)], open = (c) => c === "." || c === ":", scar = new Map(), line = (x0, y0, x1, y1) => { for (let k = 0; k <= 20; k++) { const x = Math.round(x0 + ((x1 - x0) * k) / 20), y = Math.round(y0 + ((y1 - y0) * k) / 20); scar.set(`${y},${x}`, 0.13); if (!scar.has(`${y + 1},${x}`)) scar.set(`${y + 1},${x}`, -0.1); } };
  line(19, 3, 25, 9); line(5, 21, 9, 27); line(25, 37, 28, 35);
  for (let r = 0; r < 42; r++) for (let i = 0; i < 32; i++) {
    const R0 = r >> 1, C = i >> 1, c = C < 8 ? C : 15 - C, out = C < 8 ? i % 2 === 0 : i % 2 === 1, ch = cell(R0, C), k = `${R0},${c}`, lo = [-4 + i * 0.25, top - (r + 1) * 0.25, 4], put = (d, m) => mask.fill(lo, [lo[0] + 0.25, lo[1] + 0.25, 4 + d * 0.25], m), high = r % 2 === 0;
    if (open(ch)) {
      put(1, M.hole); if (R0 !== EYES || ch !== ".") continue; // the eye: white, iris, a slit of pupil, a lid's shadow above
      if (c === 4) put(3, [out === (C < 8) && !high ? M.iris : M.iris, 0]); else if (c === 3 || c === 5) put(3, [M.white, 0]); if (c === 4 && !out && !high) put(3, M.hole); continue;
    }
    let sum = 0, n = 0; const y = (r + 0.5) / 2 - 0.5, x = (i + 0.5) / 2 - 0.5, y0 = Math.floor(y), x0 = Math.floor(x);
    for (const [a, b, w] of [[y0, x0, (1 - y + y0) * (1 - x + x0)], [y0, x0 + 1, (1 - y + y0) * (x - x0)], [y0 + 1, x0, (y - y0) * (1 - x + x0)], [y0 + 1, x0 + 1, (y - y0) * (x - x0)]]) { const q = cell(a, Math.max(0, Math.min(15, b))); if (open(q)) continue; sum += parseInt(q, 16) * w; n += w; }
    const bar = ch === "6" && R0 > 14 && R0 < 18 && c > 3; let d = bar ? 6 : Math.round(sum / n), m = M.mask, lift = scar.get(`${r},${i}`) ?? 0;
    if (bar) lift = (i % 2 === 0 ? 0.14 : -0.06); else if (SEAM.has(k)) { d -= out ? 1 : 2; m = M.seam; lift = 0; } else if (SEAM.has(`${R0},${c - 1}`) && out) lift += 0.12; // the plate's lit lip beside its seam
    const below = cell((r + 1) >> 1, C); if (open(below) && below === "." && !bar) lift += 0.16; // the brow's hard lower edge
    if (c === 7 && r > 10 && r < 15 && out) { lift = -0.22; } // the furrow between the brows
    put(Math.max(1, d), [m, lift]);
    if (RIVET.has(k)) mask.fill([lo[0], lo[1], 4 + d * 0.25], [lo[0] + 0.25, lo[1] + 0.25, 4.25 + d * 0.25], [M.glint, high && i % 2 === 0 ? 0.1 : !high && i % 2 === 1 ? -0.5 : -0.2]);
  }
}

export function monarch(level = 12, cut = null) {
  const L = (n) => level >= n, f = new Figure([], 0.35 + Math.min(1, level / 9) * 0.65), wave = (x) => Math.sin(x);
  const fold = L(4) ? (a, s) => wave(a * 3.4 + s * 0.5 + 0.7 * wave(s * 0.45 + a)) * 0.13 : (a, s) => wave(a * 9 + s) * 0.2 + (hash(Math.floor(a * 6), Math.floor(s)) - 0.5) * 0.2;
  const brushed = (P) => (L(10) && !L(12) ? (hash(Math.floor(P[0] * 2), Math.floor(P[1] * 0.7), Math.floor(P[2] * 2), 8) - 0.5) * 0.07 : 0), ang = (P) => Math.atan2(P[2] + 0.01, P[0]);
  const weave = (P) => (L(9) && !L(12) ? ((Math.floor(P[0] * 2) + Math.floor(P[1] * 2) + Math.floor(P[2] * 2)) % 2 ? 0.012 : -0.012) : 0);
  f.mats = [null,
    { ramp: R.steel, t: (P) => (L(12) ? 0.62 : L(9) ? 0.45 : 0.54) + brushed(P), metal: 1, wear: L(12) ? 0.16 : 0.3, curve: 0.36, deep: L(12) ? 0.5 : 0.85 }, { ramp: R.steel, t: () => 0.74, metal: 1, wear: 0.1, deep: 0.35 }, { ramp: R.steel, t: () => 0.2, metal: 1, wear: 0, deep: 0.4 },
    { ramp: R.black, t: () => 0.5, wear: 0 }, { flat: () => hex(L(10) ? "b9c0b4" : "d8ddd2") }, { flat: () => hex(L(10) ? "a6ff9a" : "8ff08a", L(10) ? 1 : 0.8) },
    { ramp: R.green, t: (P) => (L(12) ? 0.62 : 0.5) + fold(ang(P) * 1.2, P[1]) * (P[1] < 20 ? 0.8 : 1) + weave(P), wear: 0.16, curve: 0.3, deep: 0.8 }, { ramp: R.green, t: (P) => (L(12) ? 0.8 : 0.68) + weave(P), wear: 0.14, curve: 0.2, deep: 0.6 },
    { ramp: R.gold, t: () => 0.58, metal: 1, wear: 0.38, curve: 0.3, deep: 0.6 }, { ramp: R.gold, t: () => 0.24, metal: 1, wear: 0, deep: 0.4 },
    { ramp: R.leather, t: (P) => 0.5 + (hash(Math.floor(P[0]), Math.floor(P[1] * 2), Math.floor(P[2]), 5) - 0.5) * 0.14, wear: 0.36, curve: 0.2 }, { ramp: R.leather, t: () => 0.95, wear: 0, deep: 0.2 },
    { ramp: R.dark, t: (P) => (L(12) ? 0.72 : 0.5) + brushed(P), metal: 1, wear: 0.36, curve: 0.3 }, { ramp: R.lining, t: () => 0.55, wear: 0.1 }, { ramp: R.hair, t: (P) => 0.5 + (hash(Math.floor(P[0] * 2), 0, Math.floor(P[2] * 2)) - 0.5) * 0.5 }, { ramp: R.skin, t: () => 0.5, wear: 0.1, curve: 0.2 },
    { ramp: R.dark, t: () => 0.16, wear: 0.1 }, { ramp: R.skin, t: () => 0.85, wear: 0 }, { ramp: R.steel, t: () => 0.88, metal: 1, wear: 0, deep: 0.1 }, { ramp: R.green, t: (P) => 0.2 + fold(ang(P), P[1]) * 0.4, wear: 0.05, curve: 0.15 },
    { ramp: R.steel, t: () => (L(10) ? 0.43 : 0.49), metal: 1, wear: 0, curve: 0.6, deep: 0.95, sculpt: 1 },
    { ramp: R.polish, t: () => 0.06, metal: 1, wear: 0, curve: 0, deep: 0.3, sculpt: 2 }, { flat: () => hex("cfc6bd") }, { flat: () => hex("5a3320") }, { ramp: R.skin, t: () => 0.3, wear: 0, curve: 0, deep: 0.5 }, { ramp: R.bold, t: () => 0, metal: 1, wear: 0, curve: 0, deep: 0, sculpt: 2 },
  ];

  /* ---- head: the man under it ---- */
  const FACE = ["hhhhhhhh", "hssssssh", "sasssscs", "skwsswks", "ssscasss", "sacsscss", "sskkkkss", "asssssca"];
  f.part("head", [-4, 24, -4], [4, 32, 4]).fill([-4, 24, -4], [4, 32, 4], (x, y, z) => { if (Math.abs(x) > 3.5 && Math.abs(z) > 3.5) return 0; if (cut && z > 0 && y < 28.5 && Math.abs(x) > 0.9 + (y - 24) * 0.72) return 0; if (L(11) && z > 0 && (z > 4 - Math.max(0, Math.abs(x) - 2.4) * 1.5 || (y < 26 && Math.abs(x) > 2.6 + (y - 24) * 0.5))) return 0; if (z > 3.4) { const c = FACE[Math.min(7, Math.floor(32 - y))][Math.min(7, Math.floor(x + 4))]; return { h: M.hair, s: M.skin, a: [M.skin, -0.2], c: M.scar, k: M.hole, w: L(11) && !L(12) ? M.brown : L(3) ? M.iris : M.white }[c]; } return y > 25.5 || z < 0 ? M.hair : M.skin; });

  /* ---- mask ---- */
  const top = 33.5, mask = f.part("mask", [-4.5, 22.5, 0], [4.5, 34, cut ? 10 : 8], cut ? [0.125, 0.125, 0.125] : L(12) ? [0.25, 0.25, 0.25] : L(11) ? [0.125, 0.125, 0.125] : L(10) ? [0.25, 0.25, 0.25] : [0.5, 0.5, 0.25]);
  if (cut) sharp(mask, M, cut); else if (L(12)) bold(mask, M); else if (L(11)) sculpt(mask, M); else if (L(10)) fine(f, mask); else DEEP.forEach((row, r) => { for (let i = 0; i < 16; i++) {
    const c = i < 8 ? i : 15 - i, ch = row[c], x = -4 + i * 0.5, y = top - (r + 1) * 0.5, k = `${r},${c}`, lo = [x, y, 4], put = (d, m) => mask.fill(lo, [x + 0.5, y + 0.5, 4 + d * 0.25], m);
    if (ch === "." || ch === ":") { const eye = ch === "." && L(3); if (!eye) { put(1, M.hole); continue; } put(1, M.hole); if (r === EYES && c > 2 && c < 6) put(L(10) ? 2 : 3, c === 4 ? M.iris : M.white); continue; }
    let d = parseInt(ch, 16), m = L(2) ? M.mask : M.steel, lift = 0;
    if (L(2) && SEAM.has(k)) { d -= 2; m = M.seam; } if (L(10) && SCRATCH.has(`${r},${i}`)) lift = 0.1; if (ch === "6" && r > 14 && r < 18 && c > 3) lift = 0.1;
    put(d, [m, lift]); if (L(2) && RIVET.has(k)) mask.fill([x, y, 4 + d * 0.25], [x + 0.5, y + 0.5, 4.25 + d * 0.25], L(10) ? M.glint : M.rivet);
  } });
  if (L(2) && !L(11)) mask.fill([-4.5, 24, 1], [4.5, 32.5, 4.5], (x, y, z) => (Math.abs(x) < 4 ? 0 : y > 31.5 && z < 2 ? 0 : z < 1.5 ? M.seam : Math.floor(y * 2) % 6 === 1 && z > 2.5 && z < 3 ? M.rivet : M.mask)); mask.round = 1.4;

  /* ---- hood ---- */
  const hood = f.part("hood", [-8, L(4) ? 22.5 : 22, -10], [8, 37, 8]), p = L(4) ? 2.5 : 9, yc = 28.4;
  hood.fill([-8, 22, -10], [8, 37, 8], (x, y, z) => {
    const ax = Math.abs(x), zf = 5 + (y - 23) * (L(4) ? 0.15 : 0.05); let hit = 0;
    if (L(4)) { const k = (y - 22.5) / 9, w = 3 * Math.max(0, k), q = -6.2 - (1 - k) * 1.6; if (k > 0 && k < 1 && Math.hypot(x / Math.max(0.8, w), (z - q) / (0.7 + k * 1.6)) < 1) hit = M.green; } // the fold that hangs behind
    if (z < zf && z > -7.2) {
      const back = z < -2 ? Math.sqrt(Math.max(0, 1 - ((z + 2) / 5.1) ** (L(4) ? 2 : 8))) : 1, a = Math.atan2(y - yc, x), rip = L(4) ? (z < 0 ? 0.08 : 0.18) * wave(a * 5 + z * 0.6) : 0, flare = z > 3 ? (z - 3) * 0.12 : 0, peak = L(4) && z > 1 ? Math.max(0, 1 - ax / 2.8) * (z - 1) * 0.28 : 0;
      const A = (5.75 + flare + rip) * (0.3 + 0.7 * back), B = (6.4 + flare + rip + peak) * (0.36 + 0.64 * back), chin = y < 26.5 ? (26.5 - y) * 0.13 : 0, inside = (g, b) => (y >= yc ? (ax / (A * b - g)) ** p + ((y - yc) / (B * b - g)) ** p <= 1 : ax <= A * b - g - chin);
      const cb = z < -2 ? Math.sqrt(Math.max(0, 1 - ((z + 2) / 4) ** 2)) / (back || 1) : 1, cave = z > -5.7 && inside(1.05, Math.min(1, cb)), dim = z > -6 && inside(0.72, Math.min(1, cb));
      if (cave) return hit && z < -6 ? hit : 0;
      if (inside(0, 1)) hit = z > zf - 1 ? (L(9) && z > zf - 0.5 ? [M.hem, Math.floor((y + ax) * 2) % 4 === 0 ? 0.16 : -0.04] : [M.hem, L(4) ? 0 : 0.1]) : dim ? M.inner : M.green;
    }
    return hit;
  });

  if (L(4)) hood.round = 2.1;

  /* ---- body ---- */
  const body = f.part("body", [-7.5, 11, -5], [7.5, 25.5, 7]);
  body.fill([-4.5, 12, -2.5], [4.5, 24, 3.5], (x, y, z) => { const chest = L(6) ? 0.55 * Math.exp(-(((y - 20.4) / 2.6) ** 2)) : 0, w = L(6) ? 4 + Math.max(0, (13.5 - y) * 0.1) : 4, d = 2.05 + (z > 0 ? chest : chest * 0.3); if (Math.abs(x) > w || Math.abs(z) > d || (Math.abs(x) > w - 0.5 && Math.abs(z) > d - 0.5)) return 0; if (L(6) && z > 1) { const q = x - (-3.4 + (23 - y) * 0.52); if (Math.abs(q) < 0.3) return [M.green, -0.3]; if (q < 0 && q > -0.85) return [M.hem, L(9) && Math.floor(y * 2) % 3 === 0 ? 0.16 : 0]; } const pull = L(6) ? wave(x * 2.6 + (y - 14) * 0.12 * x) * 0.13 * Math.max(0, (19 - y) / 6) : 0; return [M.green, pull]; });
  if (L(6)) {
    body.fill([-5, 12.5, -3.5], [5, 14.5, 3.5], (x, y, z) => { const a = Math.abs(x) / 4.75, b = Math.abs(z) / 2.85; return a > 1 || b > 1 || (a > 0.9 && b > 0.83) || (Math.abs(x) < 4 && Math.abs(z) < 2) ? 0 : L(9) && y > 13.9 && Math.floor((x + z) * 2) % 3 === 0 ? M.stitch : L(9) && Math.abs(y - 13.25) < 0.3 && Math.abs(x) > 2 && Math.floor(Math.abs(x) * 2) % 3 === 0 && z > 0 ? M.hole : [M.leather, y > 14 ? 0.08 : y < 13 ? -0.1 : 0]; });
    body.fill([-2, 12, 2.5], [2, 15, 4], (x, y, z) => { const a = Math.abs(x) / 1.5, b = Math.abs(y - 13.5) / 1.25; if (a > 1 || b > 1 || z > 3.6) return 0; const e = Math.max(a, b); return e > 0.6 ? M.gold : z < 3.1 ? (Math.abs(x) < 0.3 ? M.gold : M.goldDark) : Math.abs(x) < 0.3 ? M.gold : 0; });
    if (L(9)) body.fill([2, 11, 2.5], [4.5, 14, 4], (x, y, z) => (z > 3.6 || x < 2.5 ? 0 : y > 12.9 ? [M.leather, 0.14] : Math.abs(x - 3.5) < 0.3 && y > 12.4 ? M.gold : M.leather));
  }
  // the cowl the hood grows out of
  body.fill([-7, 20, -5], [7, 25, 5.5], (x, y, z) => { const e = Math.hypot(x / 6.2, (z - 0.2) / (z > 0 ? 4.5 : 4.1)), sag = L(4) && z > 0 ? Math.max(0, 1 - Math.abs(x) / 4) * 1.5 : 0, rip = L(4) ? 0.35 * wave(Math.atan2(z, x) * 7) * 0.5 : 0; return e > 1 || y > 24.5 - e * 0.6 + rip || y < 22.4 - sag + (e > 0.9 ? 0.5 : 0) || (e < 0.6 && y < 22) ? 0 : [M.hem, -0.1 + rip * 0.5]; });
  for (const m of [-1, 1]) body.fill([m * 4.5 - 2.5, 19, 2], [m * 4.5 + 2.5, 24.5, 5.5], (x, y, z) => { const r = Math.hypot(x - m * 4.5, y - 21.75); if (r > 2.05) return 0; if (!L(6)) return z < 4.1 ? M.gold : 0; return r > 1.45 ? (z < 4.1 ? M.gold : 0) : r > 0.9 ? (z < 3.6 ? M.goldDark : 0) : z < 4.6 ? [M.gold, r < 0.5 ? 0.2 : 0] : 0; });
  if (L(9)) for (let i = 0; i < 13; i++) { const u = i / 12, x = Math.round((-2.75 + u * 5) * 2) / 2, y = Math.round((21.5 - Math.sin(u * Math.PI) * 1.7) * 2) / 2; body.fill([x, y, 3], [x + 0.5, y + 0.5, 4], () => [i % 2 ? M.gold : M.goldDark, 0.2]); }

  /* ---- tunic panels ---- */
  for (const [bone, sx, sz] of [["skirtFR", -1, 1], ["skirtFL", 1, 1], ["skirtBR", -1, -1], ["skirtBL", 1, -1]]) if (L(6)) f.part(bone, [-6, 6, -5], [6, 14, 5]).fill([-6, 6, -5], [6, 14, 5], (x, y, z) => {
    const u = x * sx, v = z * sz, fl = (13.2 - y) * 0.11, w = 4.4 + fl, d = 2.5 + fl * 0.9; if (y > 13.2 || y < 7 || u < 0.02 || u > w || v < 0 || v > d || (u > w - 0.5 && v > d - 0.5) || (u < w - 0.75 && v < d - 0.75)) return 0; if (sz > 0 && u < (13 - y) * 0.13) return 0;
    const rip = wave((v > d - 0.8 ? u : w + d - v) * 2.1 + 0.6) * 0.15; return y < 7.5 ? [M.hem, rip * 0.4 + (L(9) && Math.floor(u * 2 + v * 2) % 3 === 0 ? 0.16 : 0)] : y < 8 && L(9) ? [M.green, -0.16] : [M.green, rip];
  });

  /* ---- arms ---- */
  for (const [bone, m] of [["rightArm", -1], ["leftArm", 1]]) f.part(bone, [m < 0 ? -10 : 3, 9.5, -4], [m < 0 ? -3 : 10, 25, 4]).fill([-10, 9.5, -4], [10, 25, 4], (X, y, z) => {
    const x = X * m - 6, ax = Math.abs(x), az = Math.abs(z), box = (w, d, cut = 0.5) => ax <= w && az <= d && ax + az <= w + d - cut;
    if (!L(7)) { if (y < 10 || !box(2, 2, 0)) { if (y > 20 && y < 24.4 && box(2.3, 2.3, 0.3)) return M.green; return 0; } return y > 20 ? M.green : [M.steel, Math.floor(y) % 3 === 0 ? -0.3 : 0.05]; }
    if (y > 19.6 && box(y < 20.2 ? 2.55 : 2.3, y < 20.2 ? 2.55 : 2.3, y > 23.8 ? 1.8 : y > 23.2 ? 1 : 0.5) && y < 24.5) return y < 20.2 ? [M.hem, L(9) && Math.floor((x + z) * 2) % 3 === 0 ? 0.16 : 0] : M.green; // sleeve
    if (x > 1.9 && Math.hypot(y - 17, z) < (x > 2.6 ? 0.9 : 1.6) && x < 3.1) return Math.hypot(y - 17, z) < 0.5 ? M.rivet : Math.hypot(y - 17, z) > 1.1 && x > 2.1 ? [M.steel, 0.08] : M.steel; // elbow guard
    if (y > 19.6) return 0; if (y > 16.2) { const k = Math.floor((y - 16.2) / 0.99), e = (y - 16.2) / 0.99 - k; return box(e < 0.5 ? 2.2 : 1.95, e < 0.5 ? 2.2 : 1.95) ? [M.steel, e < 0.5 ? 0.08 : -0.16] : 0; } // bands
    if (y > 12.4) { const w = 1.9 + (y - 12.4) * 0.19, lip = y > 15.6; return box(w, w, 0.75) ? (y > 15 && y < 15.6 ? [M.seam, 0.06] : lip ? [M.steel, 0.2] : y < 12.95 ? [M.steel, 0.16] : az < 0.3 && x > 0 ? [M.steel, 0.16] : M.steel) : 0; } // cuff
    if (y > 11.2 && box(2, 1.95, 0.8)) return x > 1 ? [M.steel, Math.floor((z + 4) * 1.14) % 2 ? 0.1 : -0.02] : M.dark; // back of the hand
    if (y > 9.9 && y <= 11.2) { const g = Math.abs(((z + 4) % 1) - 0.5) > 0.3 && Math.floor((z + 4) * 2) % 2 === 0; return ax < 1.75 && az < 1.9 && x > -1.3 && !(y < 10.4 && az > 1.4) ? (g ? [M.dark, -0.3] : y > 10.6 ? M.dark : [M.steel, -0.05]) : x <= -1.2 && x > -2.1 && z > 0.4 && z < 1.6 && y > 10.4 ? M.dark : 0; } // fingers and thumb
    return 0;
  });

  /* ---- legs ---- */
  for (const [bone, m] of [["rightLeg", -1], ["leftLeg", 1]]) f.part(bone, [m < 0 ? -5 : -0.5, 0, -4], [m < 0 ? 0.5 : 5, 12, 5]).fill([-5, 0, -4], [5, 12, 5], (X, y, z) => {
    const x = X * m - 2, ax = Math.abs(x), az = Math.abs(z), box = (w, d, cut = 0.5) => ax <= w && az <= d && ax + az <= w + d - cut;
    if (!L(8)) return box(2, 2, 0) ? (y > 6 ? (L(6) ? M.dark : M.green) : [M.steel, Math.floor(y) % 3 === 0 ? -0.3 : 0.05]) : !L(6) && y > 5.5 && y < 6.5 && box(2.3, 2.3, 0) ? M.gold : 0;
    if (y < 0.5) return ax < 1.95 && z > -2.2 && z < 3.2 && !(ax > 1.4 && z > 2.6) ? M.sole : 0;
    if (y < 2.6) { const toe = 3 - Math.max(0, y - 1.1) * 1.3; return ax < 1.95 && z > -2.1 && z < Math.max(2, toe) && !(ax > 1.4 && z > 2.4) ? (z > 1.7 && y < 1.9 ? [M.steel, Math.abs(z - 2.1) < 0.3 ? -0.2 : 0.06] : y > 2 ? [M.steel, 0.18] : z < -1.4 ? [M.dark, 0.1] : M.steel) : 0; } // boot
    if (y < 5.6) { const ridge = ax < 0.55 && z > 0 ? 2.65 : 2.05; return (ax <= 1.95 && az <= 2 && ax + az < 3.5) || (ax < 0.55 && z > 0 && z < ridge) ? (y < 3.1 ? M.seam : ax < 0.55 && z > 2 ? [M.steel, 0.16] : z < -1 ? M.dark : M.steel) : 0; } // shin
    if (y < 8) { const r = Math.hypot(x, y - 6.8); if (z > 1.8 && r < 1.6) return z < (r < 0.8 ? 3.1 : 2.6) ? (r < 0.4 ? M.rivet : r > 1.1 ? [M.steel, -0.08] : [M.steel, 0.1]) : 0; return box(1.9, 1.95) ? M.dark : 0; } // knee
    const k = Math.floor(y - 8), e = y - 8 - k; return box(e < 0.5 ? 2.05 : 1.9, e < 0.5 ? 2.05 : 1.9) ? [M.dark, e < 0.5 ? 0.12 : -0.12] : 0; // thigh
  });
  f.build();

  /* ---- cape ---- */
  const G = R.green, I = R.lining, pick = (m, t) => m[Math.max(0, Math.min(m.length - 1, Math.round(t * (m.length - 1))))];
  f.cloth = capeSheet((x, y, lining) => {
    if (cut?.red) { const e = Math.min(x, CW - 1 - x), l = CH - 1 - y, n = Math.min(e, l); if (lining) return pick(R.redLining, n === 1 ? 0.8 : 0.5); if (n < 3) return pick(R.gold, n === 1 ? 0.78 : (x + y) % 5 === 0 ? 0.7 : 0.54); return pick(R.red, n === 3 ? 0.2 : 0.62 - (y / CH) * 0.12); } // 🎭 DOOMTEN: his comic pictures
    const edge = Math.min(x, CW - 1 - x), low = CH - 1 - y, v = y / CH, w = 0, broad = 0;
    if (lining) return pick(I, (L(12) ? 0.85 : 0.5) + broad + w * 0.7 + (L(9) && (edge === 1 || low === 1) ? 0.4 : 0));
    if (!L(5)) return pick(G, 0.5 + (hash(Math.floor(x / 2), Math.floor(y / 7)) - 0.5) * 0.4);
    if (L(9) && (edge < 2 || low < 3)) return pick(G, low === 1 || edge === 0 ? 0.78 : (x + y) % 4 === 0 && (low === 2 || edge === 1) ? 0.9 : 0.62);
    if (L(9) && (edge === 2 || low === 3)) return pick(G, 0.26);
    return pick(G, (L(12) ? 0.66 : 0.54) + broad + w - v * 0.1 );
  });
  return f;
}
