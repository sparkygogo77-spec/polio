/**
 * 🎭 DOOMSHARP (J, 13 Dec 2026: "5 levels of the sharp lines in detail i only care for the sharp nose and chin and angles
 * not much the curvature at all ... do 10"). The mask as flat planes only: corners are points in space, a facet is the
 * flat plane through its corners, and where two planes meet there is a hard edge. `level` 1 to 5 splits the planes and
 * draws more of the edges; `blade` pulls the nose, chin and brow to points. Ten masks from one table.
 * X 0 (middle) to 1, Y 0 (hairline) to 1 (chin), Z in skin pixels out from his face.
 */
const inside = (p, x, y) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
const seg = (a, b, x, y) => { const ux = (b[0] - a[0]) * 4.1, uy = (b[1] - a[1]) * 10.5, px = (x - a[0]) * 4.1, py = (y - a[1]) * 10.5, k = Math.max(0, Math.min(1, (px * ux + py * uy) / (ux * ux + uy * uy || 1))); return Math.hypot(px - ux * k, py - uy * k); };
const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
/** The flat plane nearest to all its corners: z = a + b x + c y. */
function plane(pts) {
  const m = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [x, y, z] of pts) { const v = [1, x, y]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += v[i] * v[j] + (i === j ? 1e-5 : 0); m[i][3] += v[i] * z; } }
  for (let i = 0; i < 3; i++) { let p = i; for (let r = i; r < 3; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r; [m[i], m[p]] = [m[p], m[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const k = m[r][i] / m[i][i]; for (let c = i; c < 4; c++) m[r][c] -= k * m[i][c]; } } return m.map((r, i) => r[3] / r[i]);
}

function face(blade, calm = null) {
  const b = blade ? 1 : 0, P = {
    T0: [0, -0.02, 0.7], T1: [0.52, -0.02, 0.1], T2: [1.02, 0.14, -1.9], U0: [0, 0.15, 1.5], U1: [0.5, 0.11, 1.4], U2: [1.04, 0.12 - 0.03 * b, -1.1], V1: [0.2, -0.02, 0.8], V2: [0.08, 0.16, 1.5],
    B1: [0.06, 0.315 + 0.015 * b, 1.5], BM: [0.52, 0.262, 2.2], B2: [1.04, 0.205 - 0.035 * b, -0.7], B0: [0, 0.315 + 0.015 * b, 1.6],
    N0: [0, 0.285, 1.3], N1: [0, 0.585 + 0.025 * b, 3.5 + 0.8 * b], N2: [0.29 - 0.05 * b, 0.575, 1.1], N3: [0.11, 0.3, 1], N4: [0, 0.655, 1.1],
    C1: [0.2, 0.37, 0.9], C2: [1.04, 0.28, -1.1], C3: [1.04, 0.47, -1.3], K: [0.74, 0.475, 1.3 + 0.35 * b], C4: [0.56, 0.665, 0.8], M1: [0.36, 0.67, 1.35], M2: [0.6, 0.79, 0.5],
    J1: [1.04, 0.7, -2], J2: [0.72 - 0.1 * b, 0.9, -0.8], L0: [0, 0.76, 1], L1: [0.5, 0.785, 0.7], H0: [0, 0.845, 1.2], H1: [0.32, 0.86, 1], H2: [0, 0.925, 2.5 + 0.7 * b], H3: [0.36 - 0.16 * b, 1.02, 0.7], H4: [0, 1.02, 1.7 + 0.5 * b],
  };
  /* 🎭 DOOMTEN (J, 13 Dec, on Blade 3: "too aggressive or too much of a frown and an angry nose too sharp and chin might be the
     only good thing ... less aggressive eyes make them more level and less tilted but still very very slightly"): `calm`
     levels the brow and eyes, rounds the nose back and keeps that mask's chin. nose, chin: 0 (flat) to 1 (as Blade). */
  if (calm) { const n = calm.nose ?? 0.3, c = calm.chin ?? 1, put = (o) => Object.assign(P, o); put({ U1: [0.5, 0.12, 1.3], U2: [1.04, 0.15, -1.1], B0: [0, 0.318, 1.7], B1: [0.07, 0.318, 1.6], BM: [0.52, 0.302, 2], B2: [1.04, 0.282, -0.7], N0: [0, 0.3, 1.3], N1: [0, 0.565 + 0.02 * n, 2.5 + 1.6 * n], N2: [0.27, 0.575, 1.15], N4: [0, 0.645, 1.2], C1: [0.2, 0.385, 0.9], C2: [1.04, 0.35, -1.1], C3: [1.04, 0.5, -1.3], K: [0.74, 0.485, 1.35], J2: [0.66, 0.9, -0.7], H2: [0, 0.925, 2.2 + c], H3: [0.4 - 0.2 * c, 1.02, 0.7], H4: [0, 1.02, 1.6 + 0.6 * c] }); }
  const F = { strip: "T0 V1 V2 B1 B0", crown: "T0 T1 U1 U0", temple: "T1 T2 U2 U1", brow: "U0 U1 BM B1 B0", browOut: "U1 U2 B2 BM", nose: "N0 N1 N2 N3", under: "N1 N2 N4", cheek: "C1 C2 K", bone: "C1 K C4", side: "C2 C3 K", hollow: "K C3 J1 J2 M2 C4", muzzle: "N3 C1 C4 M2 M1 N4 N0", lip: "L0 L1 M2 J2 H1 H0", chin: "H0 H1 H2", chinSide: "H1 H3 H4 H2", jaw: "J2 H3 H1" };
  return { P, F: Object.fromEntries(Object.entries(F).map(([k, v]) => [k, v.split(" ").map((n) => P[n])])), eye: calm ? [[0.2, 0.338], [0.84, 0.316], [0.88, 0.372], [0.28, 0.412]] : [[0.2, 0.345 + 0.01 * b], [0.84, 0.275 - 0.03 * b], [0.9, 0.345 - 0.03 * b], [0.3, 0.41]], mouth: calm ? (calm.bars ? [[-0.01, 0.69], [0.5, 0.69], [0.57, 0.72], [0.57, 0.795], [-0.01, 0.795]] : [[-0.01, 0.712], [0.4, 0.712], [0.52, 0.73], [0.5, 0.762], [0.38, 0.756], [-0.01, 0.756]]) : [[-0.01, 0.7], [0.36, 0.7], [0.54 - 0.04 * b, 0.755 + 0.02 * b], [0.5 - 0.04 * b, 0.79 + 0.02 * b], [0.33, 0.755], [-0.01, 0.755]],
    wide: calm?.square ? [[0, 0.84], [0.05, 0.97], [0.12, 1], [0.7, 1], [0.86, 0.86], [1, 0.4]] : calm ? [[0, 0.6], [0.13, 0.96], [0.48, 1], [0.72, 0.92], [0.9, 0.62], [1, 0.26]] : [[0, 0.56], [0.14, 0.96], [0.48, 1], [0.72, 0.92 - 0.04 * b], [0.9, 0.66 - 0.12 * b], [1, 0.36 - 0.17 * b]] };
}
/** The one he wears in the live stage: the barred calm face (DOOMTEN's pick until J scores the six in six.mjs). */
export const WORN = { level: 2, calm: { bars: true, light: ["N0 N1", "H2 H4", "BM B1", "BM B2"], dark: ["C1 C4"] } };
/** Which planes are one plane at each level. Level 5 keeps them all apart. */
const JOIN = {
  1: [["crown", "temple", "strip"], ["brow", "browOut"], ["cheek", "bone", "side", "muzzle", "under"], ["hollow", "lip", "jaw"], ["chin", "chinSide"]],
  2: [["crown", "strip", "temple"], ["cheek", "side", "bone"], ["hollow"], ["lip", "jaw"], ["chin", "chinSide"]],
  3: [["crown", "strip"], ["cheek", "side"], ["lip", "jaw"]], 4: [["cheek", "side"]], 5: [],
};
/** Edges drawn at each level: bright where planes meet outward, dark where steel is cut. Each level keeps the ones before. */
const LIGHT = [[2, "N0 N1"], [2, "H2 H4"], [2, "BM B1"], [3, "BM B2"], [3, "C1 K"], [4, "K C2"], [4, "H1 H2"], [4, "N3 N2"], [5, "U1 BM"], [5, "K C4"]], DARK = [[3, "C1 C4"], [3, "C4 M2"], [4, "U0 U1"], [4, "U1 U2"], [4, "V1 V2"], [5, "T1 U1"], [5, "K J2"], [5, "H1 H3"], [5, "M2 J2"]];
const CUTS = [[[0.14, 0.88], [0.1, 1]], [[0.24, 0.2], [0.44, 0.175]]], KEY = unit([-0.55, 0.62, 0.56]);

export function sharp(part, M, { level = 3, blade = false, WX = 4.125, HY = 10.75, top = 33.6, s = 0.125, calm = null } = {}) {
  const { P, F, eye, mouth, wide } = face(blade, calm), width = (y) => { for (let i = 1; i < wide.length; i++) if (y <= wide[i][0]) { const [a, p] = wide[i - 1], [b, q] = wide[i]; return p + ((q - p) * (y - a)) / (b - a); } return wide.at(-1)[1]; };
  const group = {}; for (const n in F) group[n] = calm && /^chin/.test(n) ? [n] : (JOIN[level].find((g) => g.includes(n)) ?? [n]); const flat = {}; // one plane a group
  for (const n in F) { const id = group[n].join(); flat[id] ??= plane(group[n].flatMap((g) => F[g])); }
  const order = ["nose", "under", ...(level >= 4 ? ["strip"] : []), "brow", "browOut", "crown", "temple", "cheek", "bone", "side", "chin", "chinSide", "jaw", "lip", "hollow", "muzzle"].filter((n) => F[n]);
  const of = (x, y) => { for (const n of order) if (inside(F[n], x, y)) return group[n].join(); let best = 9, hit = ""; for (const n of order) F[n].forEach((a, i) => { const d = seg(a, F[n][(i + 1) % F[n].length], x, y); if (d < best) { best = d; hit = group[n].join(); } }); return hit; };
  const nor = (id, right) => { const [, b, c] = flat[id]; return unit([((right ? -1 : 1) * b * -1) / WX, c / HY, 0.95]); }, tone = (id, right) => { const n = nor(id, !right), l = n[0] * KEY[0] + n[1] * KEY[1] + n[2] * KEY[2]; return Math.max(0.2, Math.min(0.9, 0.16 + 0.72 * Math.max(0, l) ** 1.25)); };
  const named = (v) => v.split(" ").map((n) => P[n]), lines = (set) => set.filter(([l]) => l <= level).map(([, v]) => named(v)), light = calm ? (calm.light ?? []).map(named) : lines(LIGHT), dark = calm ? [...(calm.dark ?? []).map(named), ...(calm.cuts ?? [])] : [...lines(DARK), ...(level === 5 ? CUTS : [])], rivets = calm?.rivets ?? [], line = Math.max(0.1, s * 0.62), nx = Math.round((WX * 2) / s), ny = Math.round(HY / s), near = (set, x, y) => Math.min(9, ...set.map(([a, b]) => seg(a, b, x, y)));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x0 = ((i + 0.5) * s - WX) / WX, x = Math.abs(x0), y = ((j + 0.5) * s) / HY, right = x0 > 0; if (x > width(y)) continue; const X = -WX + i * s, Y = top - (j + 1) * s, put = (a, b, m) => part.fill([X, Y, a], [X + s, Y + s, b], m);
    if (inside(eye, x, y)) { const mid = calm ? 0.371 - 0.03 * x : 0.378 - 0.085 * x - (blade ? 0.03 * x : 0), v = Math.abs(y - mid) * HY; put(2.5, 4.125, v > 0.27 || x < 0.3 || x > 0.76 ? M.hole : x > 0.42 && x < 0.62 ? M.iris : M.eyeWhite); continue; }
    if (inside(mouth, x, y)) { const n = (x * WX) / 1.05, bar = calm?.bars && Math.abs(n - Math.round(n)) < 0.3; if (bar) put(3, 4.25, [M.bold, right ? 0.5 : 0.66]); else put(2.5, 4.125, M.hole); continue; }
    const stud = rivets.some(([a, b]) => Math.hypot((x - a) * WX, (y - b) * HY) < Math.max(0.2, s * 0.8));
    const id = of(x, y), [a, b, c] = flat[id], h = a + b * x + c * y; let t = tone(id, right), d = h; const cut = near(dark, x, y), lit = near(light, x, y);
    if (calm) t = Math.min(0.78, 0.5 + (t - 0.5) * (calm.soft ?? 0.85)); // its light side never burns out, its dark side never goes black
    if (stud) { t = Math.min(1, t + 0.3); d += 0.25; } else if (cut < line) { t = calm ? Math.max(0.14, t - 0.34) : 0.12; d -= 0.25; } else if (lit < (calm ? line * 1.2 : level > 3 ? 0.1 : 0.13)) t = calm ? Math.min(0.95, t + 0.24) : right ? Math.min(1, t + 0.36) : 1;
    if (id.includes("brow") && !of(x, y + 0.026).includes("brow") && cut >= 0.1) t = Math.max(0.2, t - 0.3); // the brow's under edge, always
    put(1, Math.max(1.25, 4 + Math.round(d / s) * s), [M.bold, t]);
  }
  part.normal = (p) => { const x = (p[0]) / WX, y = (top - p[1]) / HY, n = nor(of(Math.abs(x), y), x < 0); return unit([n[0] * 0.7, n[1] * 0.7, n[2]]); };
  part.round = 0.15; return part;
}
