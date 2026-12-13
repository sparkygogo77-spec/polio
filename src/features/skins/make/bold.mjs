/**
 * 🎭 DOOMMASK, bold (J, 12 Dec 2026: "way too dark and detailed", with five pictures of big clean plates). The mask as a
 * dozen flat facets: each has one height, one lit tone for his right half and one for his left, and a direction light
 * meets it from. Nothing smaller than a plate except a few rivets. X 0 (middle) to 1, Y 0 (hairline) to 1 (chin).
 */
const WIDE = [[0, 0.62], [0.08, 0.8], [0.2, 0.96], [0.45, 1], [0.66, 0.97], [0.8, 0.84], [0.92, 0.6], [1, 0.46]];
const line = (pts, v) => { for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + ((q - p) * (v - a)) / (b - a); } return pts.at(-1)[1]; };
const inside = (p, x, y) => { let s = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) s = !s; return s; };
/* name, corners, height, tone on the lit half, tone on the far half, the way it faces (x outward, y up). First match wins. */
const PLATES = [
  ["eye", [[0.22, 0.315], [0.8, 0.262], [0.84, 0.385], [0.28, 0.405]]],
  ["mouth", [[-0.01, 0.69], [0.34, 0.69], [0.5, 0.735], [0.5, 0.785], [0.34, 0.765], [-0.01, 0.765]]],
  ["nose", [[-0.01, 0.27], [0.11, 0.27], [0.3, 0.585], [-0.01, 0.62]], 2.1, 0.98, 0.5, [0.75, 0.15]],
  ["under", [[-0.01, 0.585], [0.31, 0.57], [0.27, 0.64], [-0.01, 0.665]], 0.5, 0.3, 0.24, [0, -0.6]],
  ["strip", [[-0.01, -0.1], [0.27, -0.1], [0.11, 0.2], [0.11, 0.29], [-0.01, 0.29]], 0.9, 0.66, 0.66, [0, 0.35]],
  ["brow", [[0.1, 0.165], [0.52, 0.12], [1.1, 0.15], [1.1, 0.25], [0.5, 0.275], [0.1, 0.325]], 1.35, 0.84, 0.64, [0.2, 0.25]],
  ["crown", [[-0.01, -0.1], [1.2, -0.1], [1.2, 0.2], [0.1, 0.2]], 0.55, 0.62, 0.47, [0.35, 0.6]],
  ["cheek", [[0.2, 0.36], [1.1, 0.25], [1.1, 0.47], [0.8, 0.53], [0.6, 0.645], [0.2, 0.4]], 0.95, 0.7, 0.5, [0.4, 0.05]],
  ["jaw", [[0.82, 0.53], [1.1, 0.47], [1.1, 1.1], [0.62, 1.1], [0.68, 0.8], [0.68, 0.62]], 0.1, 0.4, 0.28, [0.8, -0.2]],
  ["chin", [[-0.01, 0.855], [0.24, 0.87], [0.46, 1.1], [-0.01, 1.1]], 1.15, 0.84, 0.6, [0.1, 0.2]],
  ["lip", [[-0.01, 0.765], [0.5, 0.785], [0.66, 0.82], [0.66, 1.1], [-0.01, 1.1]], 0.7, 0.47, 0.34, [0.1, -0.35]],
  ["muzzle", [[-0.01, 0.3], [1.2, 0.3], [1.2, 1.1], [-0.01, 1.1]], 0.8, 0.6, 0.42, [0.3, 0]],
];
const RIVETS = [[0.36, 0.225], [0.76, 0.195], [0.5, 0.45], [0.84, 0.43], [0.84, 0.68]];
const plate = (x, y) => PLATES.find((p) => inside(p[1], x, y)) ?? PLATES.at(-1), unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };

export function bold(part, M, { WX = 4.125, HY = 10.5, top = 33.5, s = 0.25 } = {}) {
  const nx = Math.round((WX * 2) / s), ny = Math.round(HY / s), at = (i, j) => [((i + 0.5) * s - WX) / WX, ((j + 0.5) * s) / HY], of = (i, j) => { const [x, y] = at(i, j); return plate(Math.abs(x), y); };
  const pins = new Set(RIVETS.flatMap(([a, b]) => [-a, a].map((x) => `${Math.floor(((x + 1) * WX) / s)},${Math.floor((b * HY) / s)}`)));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [x, y] = at(i, j), ax = Math.abs(x), w = line(WIDE, y); if (ax > w) continue;
    const [name, , high, lit, far, face] = of(i, j), X = -WX + i * s, Y = top - (j + 1) * s, put = (z0, z1, m) => part.fill([X, Y, z0], [X + s, Y + s, z1], m), k = ax / w, curve = 1.5 * (1 - k ** 4) - 0.5 - (y < 0.12 ? (0.12 - y) * 6 : 0);
    if (name === "eye") { const u = (ax - 0.5) / 0.22, r = Math.floor((y * HY) / s) - Math.floor((0.33 * HY) / s); put(2.5, 4.25, r < 0 || r > 1 || Math.abs(u) > 0.95 ? M.hole : Math.abs(u) < 0.42 ? M.iris : M.eyeWhite); continue; }
    if (name === "mouth") { put(2.5, 4.25, M.hole); if (ax < 0.34 && Math.floor((y * HY) / s) === Math.floor((0.728 * HY) / s)) put(4.25, 4.75, [M.bold, 0.62]); continue; }
    const d = Math.round((curve + high + (name === "nose" ? 0.5 * (1 - ax / 0.3) - (1 - Math.min(1, (y - 0.27) / 0.3)) * 0.9 : 0)) / s) * s; let t = x < 0 ? lit : far;
    const rim = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([a, b]) => of(i + a, j + b)[0]);
    if (name === "cheek" && rim.includes("muzzle")) t = 0.16; // the one cut line: nose to cheek
    else if (name === "muzzle" && rim.includes("jaw")) t = 0.3; else if (name === "brow" && of(i, j + 1)[0] !== "brow") t -= 0.34; // the brow's under edge
    else if (rim.includes("eye") && name !== "brow") t = x < 0 ? 0.98 : 0.82; // the frame catches the light
    if (pins.has(`${i},${j}`)) { put(1, 4 + d + s, [M.bold, 1]); continue; } if (pins.has(`${i},${j - 1}`)) t -= 0.3;
    put(1, Math.max(1.25, 4 + d), [M.bold, t]);
  }
  part.normal = (p) => { const i = Math.floor((p[0] + WX) / s), j = Math.floor((top - p[1]) / s), f = of(i, j)[5] ?? [0, 0], x = at(i, j)[0]; return unit([Math.sign(x) * f[0] + x * 0.35, f[1], 1]); };
  part.round = 0.3; return part;
}
