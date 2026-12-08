// 🔣 ICONSETS 4 (J, 8 Dec 02:08, round iconsets-art-style: Try again R soft clay, Try again Q halftone print): six
// STATIC helix art styles built on R and Q. One upright shape, one palette (sky + pink, white rungs), no motion.
// Writes public/icons/helix/h81..h86.svg (transparent), refreshes the helix rows of index.json, and with --png <dir>
// a 512px picture of each on the dark nebula for the picture round.
//   node public/icons/_make-helix-art.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const A = "#5fd0ff", B = "#ff5fa8", RUNG = "#ffffff", EDGE = "#0a1022";
const FIRST = 81, F = 16, DUR = 1.8, TAU = Math.PI * 2, f = (n) => +n.toFixed(1);

/* ---- motion: what moves, per frame time t in [0,1) ---- */
const ANIMS = {
  spin: "turns round its own axis",
  breathe: "swells and narrows, the twist stays still",
  unzip: "the two strands part and close again, top to bottom",
  build: "draws itself on, rung by rung, then restarts",
  chase: "still, with a light running up the rungs",
  sway: "leans one way and the other while it slowly turns",
};
function pose(anim, t) {
  const p = { phase: 0.4, amp: 8, tilt: 0, gap: () => 0, draw: 1, glow: () => 0, rungVis: () => 1 };
  if (anim === "spin") p.phase = TAU * t;
  if (anim === "breathe") p.amp = 8 * (0.7 + 0.3 * Math.cos(TAU * t));
  if (anim === "unzip") p.gap = (y01) => 5.5 * Math.exp(-Math.pow((y01 - (t * 1.5 - 0.25)) * 4.2, 2));
  if (anim === "build") { p.draw = Math.min(1, t * 1.45); p.rungVis = (y01) => (y01 < p.draw - 0.02 ? 1 : 0); }
  if (anim === "chase") p.glow = (y01) => Math.max(0, 1 - Math.abs(((y01 - (1 - t) + 1.5) % 1) - 0.5) * 7);
  if (anim === "sway") { p.tilt = 9 * Math.sin(TAU * t); p.phase = TAU * t; }
  return p;
}

/* ---- geometry: strands as points with depth, rungs between them ---- */
const TURNS = 1.75, N = 36, RUNGS = 9;
function geom(p) {
  const strand = (ph) => {
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const y01 = i / N;
      if (y01 > p.draw + 1e-6) break;
      const a = y01 * TURNS * TAU + p.phase + ph, g = p.gap(y01) * (ph ? 1 : -1);
      pts.push({ x: p.amp * Math.sin(a) + g, y: -13 + 26 * y01, z: Math.cos(a), y01 });
    }
    return pts;
  };
  const sa = strand(0), sb = strand(Math.PI);
  const rungs = [];
  for (let i = 0; i < RUNGS; i++) {
    const y01 = (i + 0.5) / RUNGS;
    if (!p.rungVis(y01)) continue;
    const a1 = y01 * TURNS * TAU + p.phase, g = p.gap(y01);
    rungs.push({ x1: p.amp * Math.sin(a1) - g, x2: p.amp * Math.sin(a1 + Math.PI) + g, y: -13 + 26 * y01, glow: p.glow(y01) });
  }
  return { sa, sb, rungs };
}

/* ---- art styles: how a frame is drawn ---- */
const seg = (a, b) => `${f(a.x)},${f(a.y)} ${f(b.x)},${f(b.y)}`;
const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const segsOf = (g) => {
  const out = [];
  for (const [col, s] of [[A, g.sa], [B, g.sb]]) for (let i = 0; i < s.length - 1; i++) out.push({ col, a: s[i], b: s[i + 1], z: (s[i].z + s[i + 1].z) / 2, i });
  return out.sort((m, n) => m.z - n.z);
};
const ribbonPoly = (s, rw) => `${f(s.a.x - rw * s.a.z)},${f(s.a.y)} ${f(s.b.x - rw * s.b.z)},${f(s.b.y)} ${f(s.b.x + rw * s.b.z)},${f(s.b.y)} ${f(s.a.x + rw * s.a.z)},${f(s.a.y)}`;
const rungLines = (g, w, extra = "") => g.rungs.map((r) => `<line x1="${f(r.x1)}" y1="${f(r.y)}" x2="${f(r.x2)}" y2="${f(r.y)}" stroke="${r.glow > 0.05 ? "#fff" : RUNG}" stroke-width="${f(w + r.glow * 1.4)}" stroke-linecap="round" opacity="${f(0.55 + r.glow * 0.45)}" ${extra}/>`).join("");
/* ---- 🔣 ICONSETS 4 (J, 8 Dec 02:08: Try again R soft clay, Try again Q halftone print): six new art styles that keep
   what R and Q have: R's thick rounded strands with a soft shadow, Q's printed dots. ---- */
const AD = "#2a86bf", BD = "#c22c74"; // the darker side of each strand colour
const dk = (c) => (c === A ? AD : BD);
const clayBase = (s, w) => `<polyline points="${seg({ x: s.a.x + 0.3, y: s.a.y + 0.9 }, { x: s.b.x + 0.3, y: s.b.y + 0.9 })}" stroke="#000" stroke-width="${f(w + 0.4)}" stroke-linecap="round" fill="none" opacity=".28"/>`;
const STYLES = {
  clayshine: { name: "Soft clay, shiny top", draw: (g) => rungLines(g, 1.5) + segsOf(g).map((s) => clayBase(s, 4.2) + `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 3.2 : 4.4}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.8 : 1}"/>` + (s.z > 0.2 ? `<polyline points="${seg({ x: s.a.x - 0.8, y: s.a.y - 0.7 }, { x: s.b.x - 0.8, y: s.b.y - 0.7 })}" stroke="#fff" stroke-width="1" stroke-linecap="round" fill="none" opacity=".55"/>` : "")).join("") },
  claypegs: { name: "Soft clay, bead rungs", draw: (g) => g.rungs.map((r) => `<line x1="${f(r.x1)}" y1="${f(r.y + 0.8)}" x2="${f(r.x2)}" y2="${f(r.y + 0.8)}" stroke="#000" stroke-width="2.6" stroke-linecap="round" opacity=".22"/><line x1="${f(r.x1)}" y1="${f(r.y)}" x2="${f(r.x2)}" y2="${f(r.y)}" stroke="#fff4e2" stroke-width="2.2" stroke-linecap="round"/><circle cx="${f((r.x1 + r.x2) / 2)}" cy="${f(r.y)}" r="1.5" fill="#ffd36b"/>`).join("") + segsOf(g).map((s) => clayBase(s, 4) + `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 3 : 4.2}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.8 : 1}"/>`).join("") },
  claytwo: { name: "Puffy clay, two tones", draw: (g) => rungLines(g, 1.4) + segsOf(g).map((s) => clayBase(s, 5) + `<polyline points="${seg(s.a, s.b)}" stroke="${dk(s.col)}" stroke-width="${s.z < 0 ? 3.6 : 5}" stroke-linecap="round" fill="none"/><polyline points="${seg({ x: s.a.x - 0.5, y: s.a.y - 0.6 }, { x: s.b.x - 0.5, y: s.b.y - 0.6 })}" stroke="${s.col}" stroke-width="${s.z < 0 ? 2.4 : 3.6}" stroke-linecap="round" fill="none"/>`).join("") },
  dotsfine: { name: "Fine halftone", draw: (g) => g.rungs.map((r) => { let o = ""; const n = 6; for (let k = 0; k <= n; k++) o += `<circle cx="${f(r.x1 + ((r.x2 - r.x1) * k) / n)}" cy="${f(r.y)}" r=".55" fill="#fff"/>`; return o; }).join("") + segsOf(g).map((s) => [-2, -1, 0, 1, 2].map((k) => `<circle cx="${f(s.a.x + k * 1.25 * s.a.z)}" cy="${f(s.a.y)}" r="${f((0.3 + 0.55 * (s.z + 1) / 2) * (1 - Math.abs(k) * 0.18))}" fill="${s.col}"/>`).join("")).join("") },
  dotsoff: { name: "Two-ink print, off register", draw: (g) => { const dots = (dx, dy, fill, op) => segsOf(g).map((s) => [-1, 0, 1].map((k) => `<circle cx="${f(s.a.x + k * 2.2 * s.a.z + dx)}" cy="${f(s.a.y + dy)}" r="${f(0.45 + 0.8 * (s.z + 1) / 2 * (k === 0 ? 1.2 : 0.9))}" fill="${fill || s.col}" opacity="${op}"/>`).join("")).join(""); return dots(0.7, 0.6, "#1a1240", 0.9) + g.rungs.map((r) => `<circle cx="${f((r.x1 + r.x2) / 2 + 0.7)}" cy="${f(r.y + 0.6)}" r="1.1" fill="#1a1240"/><circle cx="${f((r.x1 + r.x2) / 2)}" cy="${f(r.y)}" r="1.1" fill="#fff"/>`).join("") + dots(0, 0, null, 1); } },
  claydots: { name: "Clay with print dots", defs: `<pattern id="dp" patternUnits="userSpaceOnUse" width="1.4" height="1.4"><circle cx=".7" cy=".7" r=".36" fill="#0a1022"/></pattern>`, draw: (g) => rungLines(g, 1.4) + segsOf(g).map((s) => clayBase(s, 4.2) + `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 3 : 4.2}" stroke-linecap="round" fill="none"/><polyline points="${seg({ x: s.a.x + 0.6, y: s.a.y + 0.6 }, { x: s.b.x + 0.6, y: s.b.y + 0.6 })}" stroke="url(#dp)" stroke-width="${s.z < 0 ? 2.6 : 2}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.75 : 0.45}"/>`).join("") },
};

const OPTS = Object.keys(STYLES); // 6 art styles, one option each
const still = (st) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">${STYLES[st].defs ? `<defs>${STYLES[st].defs}</defs>` : ""}<g transform="translate(16 16)">${STYLES[st].draw(geom(pose("breathe", 0)), 0)}</g></svg>\n`;

const dir = path.join(here, "helix");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const rows = OPTS.map((st, i) => ({ set: "helix", id: `h${FIRST + i}`, name: STYLES[st].name, style: st, file: `/icons/helix/h${FIRST + i}.svg` }));
OPTS.forEach((st, i) => writeFileSync(path.join(dir, `h${FIRST + i}.svg`), still(st)));
const idxPath = path.join(here, "index.json");
const old = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")).filter((x) => x.set !== "helix") : [];
writeFileSync(idxPath, JSON.stringify([...old, ...rows], null, 1));

if (png) {
  mkdirSync(png, { recursive: true });
  const sharp = (await import("sharp")).default;
  const S = 512, bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs><radialGradient id="n" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs><rect width="${S}" height="${S}" fill="url(#n)"/></svg>`);
  for (const [i, st] of OPTS.entries()) {
    const icon = await sharp(Buffer.from(still(st)), { density: 72 * (352 / 32) }).resize(352, 352).png().toBuffer();
    await sharp(bg).composite([{ input: icon, left: 80, top: 80 }]).png().toFile(path.join(png, `h${FIRST + i}.png`));
  }
}
console.log("wrote", OPTS.length);
