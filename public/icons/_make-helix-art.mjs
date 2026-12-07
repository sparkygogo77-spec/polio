// 🔣 ICONSETS 3 (J, 7 Dec: "refer to it as art style from now on"): 20 STATIC helix icons that differ only in ART STYLE
// (how it is drawn). One upright shape, one palette (sky + pink, white rungs), no motion.
// Writes public/icons/helix/h61..h80.svg (transparent), refreshes the helix rows of index.json, and with --png <dir>
// a 512px picture of each on the dark nebula for the picture round.
//   node public/icons/_make-helix-art.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const A = "#5fd0ff", B = "#ff5fa8", RUNG = "#ffffff", EDGE = "#0a1022";
const F = 16, DUR = 1.8, TAU = Math.PI * 2, f = (n) => +n.toFixed(1);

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
const STYLES = {
  flat: { name: "Flat ribbon", draw: (g) => rungLines(g, 0.9) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 3.6)}" fill="${s.col}" stroke="${s.col}" stroke-width=".5" opacity="${s.z < 0 ? 0.72 : 1}"/>`).join("") },
  line: { name: "Hairline", draw: (g) => rungLines(g, 0.7) + segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 1.1 : 1.8}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.6 : 1}"/>`).join("") },
  glossy: { name: "Glossy beads", defs: `<radialGradient id="ga" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${A}"/></radialGradient><radialGradient id="gb" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${B}"/></radialGradient>`,
    draw: (g) => rungLines(g, 0.9) + segsOf(g).filter((s) => s.i % 3 === 0).map((s) => `<circle cx="${f(s.a.x)}" cy="${f(s.a.y)}" r="${f(1.9 + 0.5 * s.z)}" fill="url(#${s.col === A ? "ga" : "gb"})" stroke="${EDGE}" stroke-width=".5" opacity="${s.z < 0 ? 0.8 : 1}"/>`).join("") },
  neon: { name: "Neon tube", defs: `<filter id="nf" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    draw: (g) => `<g filter="url(#nf)">${rungLines(g, 0.8)}${segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 1.4 : 2.2}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.55 : 1}"/><polyline points="${seg(s.a, s.b)}" stroke="#fff" stroke-width=".7" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0 : 0.8}"/>`).join("")}</g>` },
  pixel: { name: "Pixel art", draw: (g) => g.rungs.map((r) => { let o = ""; for (let x = Math.ceil(Math.min(r.x1, r.x2) / 2) * 2; x < Math.max(r.x1, r.x2); x += 4) o += `<rect x="${x}" y="${Math.round(r.y / 2) * 2}" width="2" height="2" fill="${r.glow > 0.3 ? "#fff" : "#cfe6ff"}"/>`; return o; }).join("") +
    segsOf(g).map((s) => `<rect x="${Math.round(s.a.x / 2) * 2 - 1}" y="${Math.round(s.a.y / 2) * 2 - 1}" width="${s.z < 0 ? 2 : 3}" height="${s.z < 0 ? 2 : 3}" fill="${s.col}" opacity="${s.z < 0 ? 0.65 : 1}"/>`).join("") },
  sketch: { name: "Hand-drawn pen", draw: (g, k) => { const j = (i, c) => (rnd(i, k * 7 + c) - 0.5) * 0.9; return g.rungs.map((r, i) => `<path d="M${f(r.x1 + j(i, 1))} ${f(r.y + j(i, 2))} L${f(r.x2 + j(i, 3))} ${f(r.y + j(i, 4))}" stroke="#dfe9ff" stroke-width=".8" fill="none" stroke-linecap="round"/>`).join("") +
    segsOf(g).map((s) => `<path d="M${f(s.a.x + j(s.i, 5))} ${f(s.a.y)} L${f(s.b.x + j(s.i + 1, 6))} ${f(s.b.y)}" stroke="${EDGE}" stroke-width="${s.z < 0 ? 1.8 : 2.8}" stroke-linecap="round" fill="none"/><path d="M${f(s.a.x + j(s.i, 7))} ${f(s.a.y)} L${f(s.b.x + j(s.i + 1, 8))} ${f(s.b.y)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 0.9 : 1.5}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.7 : 1}"/>`).join(""); } },
  paper: { name: "Paper cut", draw: (g) => segsOf(g).map((s) => `<polygon transform="translate(.9 1.1)" points="${ribbonPoly(s, 3.4)}" fill="#000" opacity=".35"/><polygon points="${ribbonPoly(s, 3.4)}" fill="${s.col}" opacity="${s.z < 0 ? 0.85 : 1}"/>`).join("") + g.rungs.map((r) => `<line x1="${f(r.x1)}" y1="${f(r.y)}" x2="${f(r.x2)}" y2="${f(r.y)}" stroke="#fff" stroke-width="1.5" opacity="${f(0.7 + r.glow * 0.3)}"/>`).join("") },
  tube: { name: "Shiny tube", draw: (g) => rungLines(g, 0.9) + segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="${EDGE}" stroke-width="4.2" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.6 : 1}"/><polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="3" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.65 : 1}"/><polyline points="${f(s.a.x - 0.7)},${f(s.a.y - 0.5)} ${f(s.b.x - 0.7)},${f(s.b.y - 0.5)}" stroke="#fff" stroke-width=".8" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0 : 0.7}"/>`).join("") },
  stipple: { name: "Stipple dots", draw: (g) => g.rungs.map((r) => `<circle cx="${f((r.x1 + r.x2) / 2)}" cy="${f(r.y)}" r="${f(0.9 + r.glow)}" fill="#fff" opacity=".8"/>`).join("") + segsOf(g).map((s) => `<circle cx="${f(s.a.x)}" cy="${f(s.a.y)}" r="${f(0.7 + 0.7 * (s.z + 1))}" fill="${s.col}" opacity="${s.z < 0 ? 0.55 : 1}"/>`).join("") },
  sticker: { name: "Cartoon sticker", draw: (g) => rungLines(g, 1.1) + segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="#fff" stroke-width="${s.z < 0 ? 4 : 5.4}" stroke-linecap="round" fill="none"/>`).join("") + segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 2 : 3.2}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.85 : 1}"/>`).join("") },
};


/* ten more art styles (the first ten are above) */
const dark = (c) => c;
Object.assign(STYLES, {
  hollow: { name: "Hollow outline", draw: (g) => rungLines(g, 0.6) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 3.4)}" fill="none" stroke="${s.col}" stroke-width="${s.z < 0 ? 0.7 : 1.1}" stroke-linejoin="round" opacity="${s.z < 0 ? 0.6 : 1}"/>`).join("") },
  chrome: { name: "Chrome", draw: (g) => rungLines(g, 0.9) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 3.6)}" fill="${s.col}" stroke="${EDGE}" stroke-width=".4" opacity="${s.z < 0 ? 0.8 : 1}"/><polygon points="${ribbonPoly(s, 1.5)}" fill="#fff" opacity="${s.i % 2 ? 0.7 : 0.25}"/>`).join("") },
  glass: { name: "Glass", draw: (g) => rungLines(g, 0.7) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 3.6)}" fill="${s.col}" fill-opacity=".32" stroke="${s.col}" stroke-width=".6" stroke-opacity=".9"/><polyline points="${f(s.a.x - 1.6 * s.a.z)},${f(s.a.y)} ${f(s.b.x - 1.6 * s.b.z)},${f(s.b.y)}" stroke="#fff" stroke-width=".7" fill="none" opacity="${s.z < 0 ? 0.2 : 0.7}"/>`).join("") },
  lowpoly: { name: "Low-poly facets", draw: (g) => rungLines(g, 0.8) + segsOf(g).map((s) => { const L = [s.a.x - 3.6 * s.a.z, s.a.y], R = [s.a.x + 3.6 * s.a.z, s.a.y], L2 = [s.b.x - 3.6 * s.b.z, s.b.y], R2 = [s.b.x + 3.6 * s.b.z, s.b.y]; const P = (...q) => q.map((p) => p.map(f).join(",")).join(" "); return `<polygon points="${P(L, R, L2)}" fill="${s.col}" opacity="${s.z < 0 ? 0.6 : 1}"/><polygon points="${P(R, R2, L2)}" fill="${s.col}" opacity="${s.z < 0 ? 0.4 : 0.72}"/>`; }).join("") },
  ink: { name: "Ink brush", draw: (g) => rungLines(g, 0.8) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 1.0 + 3.2 * Math.abs(s.z))}" fill="${EDGE}" stroke="${s.col}" stroke-width="${s.z < 0 ? 0.6 : 1.2}" stroke-linejoin="round"/>`).join("") },
  stitch: { name: "Cross-stitch", draw: (g) => g.rungs.map((r) => `<line x1="${f(r.x1)}" y1="${f(r.y)}" x2="${f(r.x2)}" y2="${f(r.y)}" stroke="#fff" stroke-width="1" stroke-dasharray="1 1.4" opacity=".8"/>`).join("") + segsOf(g).map((s) => `<polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 1.4 : 2.2}" stroke-dasharray="1.6 1.1" fill="none" opacity="${s.z < 0 ? 0.6 : 1}"/>`).join("") },
  halftone: { name: "Halftone print", draw: (g) => segsOf(g).map((s) => [-1, 0, 1].map((k) => `<circle cx="${f(s.a.x + k * 2.2 * s.a.z)}" cy="${f(s.a.y)}" r="${f(0.4 + 0.75 * (s.z + 1) / 2 * (k === 0 ? 1.2 : 0.9))}" fill="${s.col}"/>`).join("")).join("") + g.rungs.map((r) => `<circle cx="${f((r.x1 + r.x2) / 2)}" cy="${f(r.y)}" r="1" fill="#fff"/>`).join("") },
  clay: { name: "Soft clay", draw: (g) => rungLines(g, 1.4) + segsOf(g).map((s) => `<polyline points="${seg({ x: s.a.x, y: s.a.y + 0.7 }, { x: s.b.x, y: s.b.y + 0.7 })}" stroke="#000" stroke-width="4.4" stroke-linecap="round" fill="none" opacity=".25"/><polyline points="${seg(s.a, s.b)}" stroke="${s.col}" stroke-width="${s.z < 0 ? 3 : 4.2}" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.75 : 1}"/>`).join("") },
  crayon: { name: "Crayon", draw: (g, k) => g.rungs.map((r, i) => `<path d="M${f(r.x1)} ${f(r.y + (rnd(i, 3) - 0.5))} L${f(r.x2)} ${f(r.y + (rnd(i, 4) - 0.5))}" stroke="#fff" stroke-width="1.4" opacity=".6" stroke-linecap="round" fill="none"/>`).join("") + segsOf(g).map((s) => [0, 1, 2].map((p) => `<path d="M${f(s.a.x + (rnd(s.i, p) - 0.5) * 1.6)} ${f(s.a.y)} L${f(s.b.x + (rnd(s.i + 1, p + 5) - 0.5) * 1.6)} ${f(s.b.y)}" stroke="${s.col}" stroke-width="1.7" stroke-linecap="round" fill="none" opacity="${s.z < 0 ? 0.4 : 0.62}"/>`).join("")).join("") },
  engraving: { name: "Engraving hatch", draw: (g) => rungLines(g, 0.6) + segsOf(g).map((s) => `<polygon points="${ribbonPoly(s, 3.4)}" fill="${EDGE}" stroke="${s.col}" stroke-width=".5" opacity="${s.z < 0 ? 0.7 : 1}"/>` + [-0.5, 0.5].map((k) => `<line x1="${f(s.a.x + k * 3.4 * s.a.z - 1)}" y1="${f(s.a.y)}" x2="${f(s.a.x + k * 3.4 * s.a.z + 1)}" y2="${f(s.a.y + 1.6)}" stroke="${s.col}" stroke-width=".5"/>`).join("")).join("") },
});

const OPTS = Object.keys(STYLES); // 20 art styles, one option each
const still = (st) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">${STYLES[st].defs ? `<defs>${STYLES[st].defs}</defs>` : ""}<g transform="translate(16 16)">${STYLES[st].draw(geom(pose("breathe", 0)), 0)}</g></svg>\n`;

const dir = path.join(here, "helix");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const rows = OPTS.map((st, i) => ({ set: "helix", id: `h${61 + i}`, name: STYLES[st].name, style: st, file: `/icons/helix/h${61 + i}.svg` }));
OPTS.forEach((st, i) => writeFileSync(path.join(dir, `h${61 + i}.svg`), still(st)));
const idxPath = path.join(here, "index.json");
const old = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")).filter((x) => x.set !== "helix") : [];
writeFileSync(idxPath, JSON.stringify([...old, ...rows], null, 1));

if (png) {
  mkdirSync(png, { recursive: true });
  const sharp = (await import("sharp")).default;
  const S = 512, bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><defs><radialGradient id="n" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs><rect width="${S}" height="${S}" fill="url(#n)"/></svg>`);
  for (const [i, st] of OPTS.entries()) {
    const icon = await sharp(Buffer.from(still(st)), { density: 72 * (352 / 32) }).resize(352, 352).png().toBuffer();
    await sharp(bg).composite([{ input: icon, left: 80, top: 80 }]).png().toFile(path.join(png, `h${61 + i}.png`));
  }
}
console.log("wrote", OPTS.length);
