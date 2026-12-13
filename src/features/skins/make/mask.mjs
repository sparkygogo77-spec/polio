/**
 * 🎭 DOOMMASK: the Monarch's mask from J's two pictures (12 Dec 2026, "give me a better mask now"). One smooth height map,
 * measured off the front picture: X runs 0 (middle) to 1 (cheekbone), Y runs 0 (hairline) to 1 (under the chin). Every
 * plate, seam and rivet is a shape on that map; its light is worked out from the map itself, so it reads as polished steel.
 */
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
const along = (pts, at) => { for (let i = 1; i < pts.length; i++) if (at <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return mix(p, q, step(a, b, at)); } return pts.at(-1)[1]; };
/** Distance to a bent line. */
const near = (pts, x, y) => { let d = 9; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ux = bx - ax, uy = by - ay, k = clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy)); d = Math.min(d, Math.hypot(x - ax - ux * k, (y - ay - uy * k) * 1.25)); } return d; };
const inside = (p, x, y) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };

const WIDE = [[0, 0.5], [0.06, 0.68], [0.16, 0.86], [0.3, 0.97], [0.5, 1], [0.68, 0.985], [0.8, 0.93], [0.9, 0.79], [0.97, 0.56], [1, 0.4]];
const BROW = [[0, 0.3], [0.08, 0.3], [0.2, 0.285], [0.45, 0.245], [0.75, 0.222], [1, 0.235]]; // the brow's lower edge
const EYE = [[0.2, 0.3], [0.5, 0.262], [0.8, 0.248], [0.83, 0.352], [0.24, 0.385]];
const FRAME = [...EYE, EYE[0]], VEE = [[0.055, 0.285], [0.055, 0.175], [0.13, 0.09], [0.24, 0]], LOBE = [[0.07, 0.165], [0.24, 0.125], [0.5, 0.115], [0.74, 0.15], [0.9, 0.205]];
const CHEEK = [[0.245, 0.4], [0.45, 0.53], [0.66, 0.645]], SCOOP = [[0.5, 0.565], [0.62, 0.51], [0.8, 0.49], [1, 0.53]], STRAP = [[0.97, 0.535], [0.8, 0.585], [0.725, 0.67], [0.7, 0.77], [0.7, 0.88]];
const STEPS = [[0.33, 0.69], [0.44, 0.71], [0.49, 0.79], [0.64, 0.79]], LIP = [[0, 0.745], [0.28, 0.755], [0.4, 0.79], [0.47, 0.86], [0.6, 0.9]], CHIN = [[0, 0.835], [0.16, 0.85], [0.27, 0.895], [0.36, 0.955]];
const MOUTH = [[-0.01, 0.674], [0.31, 0.674], [0.43, 0.704], [0.47, 0.775], [0.35, 0.765], [0.29, 0.744], [-0.01, 0.742]];
const RIVETS = [[0.43, 0.185], [0.22, 0.225], [0.63, 0.15], [0.36, 0.432], [0.6, 0.428], [0.83, 0.402], [0.22, 0.535], [0.865, 0.565], [0.745, 0.645], [0.71, 0.735], [0.705, 0.845], [0.955, 0.36]];
const NOSE = (y) => mix(0.1, 0.265, step(0.27, 0.56, y));

export const isEye = (x, y) => inside(EYE, Math.abs(x), y), isMouth = (x, y) => inside(MOUTH, Math.abs(x), y), wide = (y) => along(WIDE, y);
/** How far the steel stands out, in skin pixels, 0 at the front of his face. */
export function height(x0, y) {
  const x = Math.abs(x0), w = wide(y), k = clamp(x / w); let h = 3.5 * Math.sqrt(Math.max(0, 1 - k ** 3.6)) - 1.75 - 1.1 * (1 - step(0, 0.2, y)) - 0.75 * step(0.86, 1, y);
  const brow = along(BROW, x), up = brow - y; // forehead and brow: two lobes that swell toward their hard lower edge, either side of a strip
  if (up > 0) { const v = along([[0, 0.24], [0.09, 0.13], [0.175, 0.055], [0.3, 0.055]], y); h += 0.62 * step(0.17, 0.015, up) * (1 - 0.25 * step(0.6, 1, x)); if (x < v) h -= 0.2 * step(v, v - 0.03, x) * step(0.3, 0.1, up) - (y > 0.16 ? 0.22 : 0); if (y < along(LOBE, x)) h -= 0.12; }
  else h += 0.1 - 0.42 * step(0.12, 0, -up) * step(0.1, 0.2, x); // the hollow the eyes sit in
  const n = NOSE(y); if (y > 0.26 && y < 0.59 && x < n + 0.05) { const r = clamp(1 - x / n), low = step(0.6, 0.552, y); h = Math.max(h, mix(h, h + 0.35 + (0.35 + 1.35 * step(0.27, 0.54, y)) * (0.25 + 0.75 * r ** 0.8), step(n + 0.02, n - 0.02, x) * low)); }
  if (y > 0.38) {
    const c = along([[0.2, 0.37], [0.245, 0.4], [0.45, 0.53], [0.66, 0.645], [1, 0.66]], x), s = along(SCOOP, x); // cheek plate above the diagonal, hollow under its curve
    if (x > 0.24 && y < c && y < s + 0.01) h += 0.34 * step(0, 0.03, c - y) * step(0, 0.02, s + 0.01 - y); else if (x > 0.5 && y > s && y < 0.8) h -= 0.3 * step(0, 0.03, y - s) * step(0.8, 0.66, y);
    const b = near(STRAP, x, y); if (b < 0.068) h += 0.3 * step(0.068, 0.05, b);
    if (x < 0.66 && y > 0.55 && y < 0.79) h += 0.26 * step(0.66, 0.58, x) * step(0.55, 0.6, y); // the muzzle
    const l = along(LIP, x); if (y > l) h += 0.2 * step(0, 0.03, y - l) * step(0.62, 0.5, x) - 0.34 * step(0.05, 0.1, y - l) * step(0.5, 0.3, x);
    const q = along([...CHIN, [0.5, 1.1]], x); if (y > q) h += 0.72 * step(0, 0.025, y - q);
  }
  for (const [line, deep] of [[VEE, 0.16], [LOBE, 0.1], [CHEEK, 0.24], [SCOOP, 0.1], [STEPS, 0.22]]) { const d = near(line, x, y); if (d < 0.026) h -= deep * step(0.026, 0.008, d); }
  const e = near(FRAME, x, y); if (e < 0.04 && !isEye(x, y)) h += 0.2 * step(0.04, 0.02, e);
  for (const [a, b] of RIVETS) { const d = Math.hypot(x - a, (y - b) * 1.9); if (d < 0.034) h += 0.22 * Math.sqrt(1 - (d / 0.034) ** 2); else if (d < 0.05) h -= 0.06; }
  return h;
}

const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], KEY = unit([-0.45, 0.62, 0.64]), SHEEN = unit([-0.2, 0.38, 0.9]), FILL = unit([0.75, 0.1, 0.65]);
/** Fills the mask's blocks. WX, HY: its half width and height in skin pixels; s: block size. M: material numbers. */
export function sculpt(part, M, { WX = 4.15, HY = 10.6, top = 33.55, s = 0.125 } = {}) {
  const nx = Math.round((WX * 2) / s), ny = Math.round(HY / s), at = (i, j) => [(i + 0.5 - nx / 2) * (s / WX), (j + 0.5) * (s / HY)], H = new Float32Array(nx * ny), T = new Float32Array(nx * ny).fill(-9);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const [x, y] = at(i, j); H[j * nx + i] = height(x, y); }
  const h = (i, j) => H[clamp(j, 0, ny - 1) * nx + clamp(i, 0, nx - 1)];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const n = unit([(h(i - 1, j) - h(i + 1, j)) / (2 * s), (h(i, j + 1) - h(i, j - 1)) / (2 * s), 1.1]); let round = 0, c = 0; // how deep this spot lies under what is round it
    for (const r of [2, 4, 7]) for (let a = 0; a < 8; a++) { round += Math.max(-0.1, h(i + Math.round(Math.cos(a * 0.785) * r), j + Math.round(Math.sin(a * 0.785) * r)) - h(i, j)) / r; c++; }
    T[j * nx + i] = 0.23 + 0.47 * Math.max(0, dot(n, KEY)) + 0.42 * Math.max(0, dot(n, SHEEN)) ** 14 + 0.2 * Math.max(0, dot(n, FILL)) ** 3 - clamp((round / c) * 0.8, -0.08, 0.4);
    const [x, y] = at(i, j); for (const [a, b] of RIVETS) { const u = (x - (x < 0 ? -a : a)) * WX, v = (b - y) * HY, d = Math.hypot(u, v); if (d < 0.15) T[j * nx + i] = clamp(0.74 + (v - u) * 1.5, 0.4, 1); else if (d < 0.245) T[j * nx + i] = Math.min(T[j * nx + i], 0.3); }
    for (const [line, dark] of [[VEE, 0.24], [CHEEK, 0.4], [STEPS, 0.38], [SCOOP, 0.16], [LOBE, 0.1]]) { const d = near(line, Math.abs(x), y); if (d < 0.017) T[j * nx + i] -= dark; else if (d < 0.034) T[j * nx + i] += dark * 0.16; } // cut lines, with a lit lip // a lit dome in its own small shadow
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [x, y] = at(i, j), ax = Math.abs(x); if (ax > wide(y)) continue; const X = (i - nx / 2) * s, Y = top - (j + 1) * s, put = (z0, z1, m) => part.fill([X, Y, z0], [X + s, Y + s, z1], m);
    if (isEye(x, y)) { // the man behind it: lids in shadow, a white, a brown iris, a pupil and one glint
      const u = (ax - 0.47) / 0.21, v = (y - 0.316) / 0.04, lid = v < -0.72 + u * u * 0.5, white = Math.abs(u) < 1 && Math.abs(v) < 1 - u * u * 0.75 && !lid, iris = Math.hypot(u * 0.21, v * 0.034 * 2.5) < 0.078, pupil = Math.hypot(u * 0.21, v * 0.034 * 2.5) < 0.036, glint = Math.hypot(x - (x < 0 ? -0.5 : 0.44), (y - 0.308) * 2.3) < 0.018;
      put(2.5, 4.125, white ? (glint ? M.glint : pupil ? M.hole : iris ? M.brown : [M.eyeWhite, 0]) : [M.lid, lid || ax > 0.72 || y < 0.28 ? -0.3 : -0.05]); continue;
    }
    if (isMouth(x, y)) { put(2.5, 4.125, M.hole); const end = Math.abs(ax - 0.285) < 0.016, rung = ax < 0.29 && (Math.abs(y - 0.696) < 0.006 || Math.abs(y - 0.721) < 0.006); const out = 4 + Math.max(0.4, h(i, j) - 0.45); if (end || rung) put(out - 0.25, out, [M.polish, end ? 0.62 : 0.52]); continue; }
    put(1, Math.max(1.25, 4 + h(i, j)), [M.polish, T[j * nx + i]]);
  }
  // light meets the steel as one smooth surface, whichever way a block's face points
  part.normal = (p) => { const i = Math.round(p[0] / s + nx / 2 - 0.5), j = Math.round((top - p[1]) / s - 0.5); return unit([(h(i - 2, j) - h(i + 2, j)) / (4 * s), (h(i, j + 2) - h(i, j - 2)) / (4 * s), 1.1]); };
  part.round = 0.3; return part;
}
