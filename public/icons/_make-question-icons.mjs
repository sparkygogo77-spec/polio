// 🔣 ICONSETS 4 (J, 7 Dec 06:06, round iconsets-questions-2): Try again on A glass amber orb, B coin with rim, E double
// neon ring, F broken HUD ring, H outline hexagon with glow; C, D, G, I, J were bad attempts and are gone (bubbles,
// beveled hexagon, bare marks). Two new takes of each kept direction: q31..q40, transparent 24 box.
// Writes public/icons/questions/q31..q40.svg, refreshes the question rows of index.json, and with --png <dir> a 512px
// picture of each on the dark nebula plus one strip of all ten at chat-card size (24px).
//   node public/icons/_make-question-icons.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const FIRST = 31;
const EDGE = "rgba(4,8,20,.85)";
const Q = "M9.1 9.3a3 3 0 0 1 5.8.9c0 2-2.9 2.4-2.9 4.3";
const mark = (c, w = 2.2, tf = "", r = 1.3) => `<g ${tf ? `transform="${tf}"` : ""}><path d="${Q}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="17.6" r="${r}" fill="${c}"/></g>`;
const svg = (body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
const glow = (sd = 0.9) => `<filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const HEX = (r) => { const p = []; for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; p.push(`${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`); } return p; };
const arc = (r, a0, a1) => { const P = (a) => `${(12 + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(12 + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`; return `M${P(a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${P(a1)}`; };
const ticks = (r1, r2, n, w, c, op = 1) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n; return `<line x1="${(12 + r1 * Math.cos(a)).toFixed(2)}" y1="${(12 + r1 * Math.sin(a)).toFixed(2)}" x2="${(12 + r2 * Math.cos(a)).toFixed(2)}" y2="${(12 + r2 * Math.sin(a)).toFixed(2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`; }).join("");
const orbGrad = (id, a, b, c) => `<radialGradient id="${id}" cx="38%" cy="32%" r="78%"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`;

const ICONS = [
  // A · glass amber orb: kept the glossy amber ball; one deeper glass, one warm lit-from-inside
  ["A · Deep glass orb, white mark", svg(
    `<circle cx="12" cy="12" r="9.8" fill="url(#o)" stroke="${EDGE}" stroke-width=".9"/><ellipse cx="12" cy="17.4" rx="5.6" ry="2.6" fill="#fff2b0" opacity=".35"/><ellipse cx="9.6" cy="6.6" rx="4.4" ry="2.3" transform="rotate(-24 9.6 6.6)" fill="#fff" opacity=".7"/>${mark("#5a2a00", 3, "translate(.2 .4)")}${mark("#fffaf0", 2.2)}`,
    orbGrad("o", "#ffd36b", "#f29400", "#8a3d00"))],
  ["A · Amber orb lit from inside", svg(
    `<circle cx="12" cy="12" r="9.6" fill="url(#o)" stroke="${EDGE}" stroke-width=".9"/><circle cx="12" cy="12.6" r="5.6" fill="url(#i)"/><path d="M5.4 8.6a7.4 7.4 0 0 1 6-4.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>${mark("#3b1c00", 2.5)}`,
    orbGrad("o", "#ffe28f", "#ffb02e", "#c06a00") + `<radialGradient id="i"><stop offset="0" stop-color="#fffbe6" stop-opacity=".95"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient>`)],
  // B · coin with rim: kept the coin; one minted with ridged edge, one seen at a slight tilt with its thickness
  ["B · Minted coin, ridged edge", svg(
    `<circle cx="12" cy="12" r="10" fill="#b86a00" stroke="${EDGE}" stroke-width=".8"/>${ticks(8.6, 9.7, 36, 0.55, "#ffd27a", 0.9)}<circle cx="12" cy="12" r="8.1" fill="url(#c)" stroke="#8a4b00" stroke-width=".5"/><circle cx="12" cy="12" r="6.7" fill="none" stroke="#fff0c2" stroke-width=".45" opacity=".7"/>${mark("#7a3f00", 2.4, "translate(.35 .45)")}${mark("#fff3cf", 2.1)}`,
    `<linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset=".5" stop-color="#ffb02e"/><stop offset="1" stop-color="#e08a00"/></linearGradient>`)],
  ["B · Tilted coin, thick edge", svg(
    `<ellipse cx="12" cy="13.6" rx="9.6" ry="8.6" fill="#8a4b00" stroke="${EDGE}" stroke-width=".8"/><ellipse cx="12" cy="11.6" rx="9.6" ry="8.6" fill="url(#c)" stroke="#8a4b00" stroke-width=".5"/><ellipse cx="12" cy="11.6" rx="7.8" ry="6.9" fill="none" stroke="#ffe9a8" stroke-width=".7"/><path d="M5 9a7.6 6.8 0 0 1 5.4-4.2" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>${mark("#6b3600", 2.3, "translate(0 -.6)")}`,
    `<linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#f09a10"/></linearGradient>`)],
  // E · double neon ring: kept the two cyan rings; one brighter with a lit glass disc, one with the rings far apart
  ["E · Neon rings on a lit disc", svg(
    `<g filter="url(#g)"><circle cx="12" cy="12" r="9.4" fill="url(#d)" stroke="#7debff" stroke-width="1.7"/><circle cx="12" cy="12" r="7" fill="none" stroke="#b8f6ff" stroke-width=".8"/>${mark("#ffffff", 2.1)}</g>`,
    glow(1) + `<radialGradient id="d"><stop offset="0" stop-color="#0d5a7a" stop-opacity=".9"/><stop offset="1" stop-color="#03182a" stop-opacity=".5"/></radialGradient>`)],
  ["E · Wide double ring", svg(
    `<g filter="url(#g)"><circle cx="12" cy="12" r="10.2" fill="none" stroke="#6fe7ff" stroke-width="1"/><circle cx="12" cy="12" r="7.4" fill="#06223a" fill-opacity=".6" stroke="#6fe7ff" stroke-width="1.6"/>${mark("#e4fcff", 1.9, "translate(12 12) scale(.92) translate(-12 -12.4)")}</g>`,
    glow(0.8))],
  // F · broken HUD ring: kept the cyan arcs with gaps; one with tick marks, one as an inner ring turning against an outer
  ["F · HUD ring with tick marks", svg(
    `<g filter="url(#g)"><path d="${arc(9.6, -70, 20)}M${arc(9.6, 50, 140).slice(1)}M${arc(9.6, 170, 260).slice(1)}" fill="none" stroke="#6fe7ff" stroke-width="1.6" stroke-linecap="round"/>${ticks(7.1, 7.9, 24, 0.5, "#6fe7ff", 0.75)}${mark("#d8fbff", 2)}</g>`,
    glow(0.8))],
  ["F · Two broken rings, offset", svg(
    `<g filter="url(#g)"><path d="${arc(10, -100, 10)}M${arc(10, 80, 190).slice(1)}" fill="none" stroke="#6fe7ff" stroke-width="1.5" stroke-linecap="round"/><path d="${arc(7.6, -10, 70)}M${arc(7.6, 110, 160).slice(1)}M${arc(7.6, 200, 250).slice(1)}" fill="none" stroke="#a8f2ff" stroke-width=".9" stroke-linecap="round" opacity=".85"/><circle cx="${(12 + 10 * Math.cos((10 * Math.PI) / 180)).toFixed(2)}" cy="${(12 + 10 * Math.sin((10 * Math.PI) / 180)).toFixed(2)}" r=".9" fill="#e4fcff"/>${mark("#d8fbff", 2)}</g>`,
    glow(0.8))],
  // H · outline hexagon, glow: kept the glowing outline; one doubled, one with lit corner nodes
  ["H · Double outline hexagon", svg(
    `<g filter="url(#g)"><polygon points="${HEX(10.2).join(" ")}" fill="none" stroke="#39d6f2" stroke-width="1.3" stroke-linejoin="round"/><polygon points="${HEX(8).join(" ")}" fill="#052b38" fill-opacity=".6" stroke="#8eeaff" stroke-width=".7" stroke-linejoin="round"/>${mark("#d8fbff", 2)}</g>`,
    glow(0.9))],
  ["H · Hexagon with lit corners", svg(
    `<g filter="url(#g)"><polygon points="${HEX(9.8).join(" ")}" fill="#052b38" fill-opacity=".55" stroke="#39d6f2" stroke-width="1.2" stroke-linejoin="round"/>${HEX(9.8).map((p) => { const [x, y] = p.split(","); return `<circle cx="${x}" cy="${y}" r="1.25" fill="#d8fbff"/>`; }).join("")}${mark("#d8fbff", 2)}</g>`,
    glow(0.9))],
];
const id = (i) => `q${FIRST + i}`;
const dir = path.join(here, "questions");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const rows = ICONS.map(([name], i) => ({ set: "questions", id: id(i), name, file: `/icons/questions/${id(i)}.svg` }));
ICONS.forEach(([, s], i) => writeFileSync(path.join(dir, `${id(i)}.svg`), s));
const idxPath = path.join(here, "index.json");
const old = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")).filter((x) => x.set !== "questions") : [];
writeFileSync(idxPath, JSON.stringify([...rows, ...old], null, 1));
if (png) {
  mkdirSync(png, { recursive: true });
  const sharp = (await import("sharp")).default;
  const neb = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><radialGradient id="n" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#n)"/></svg>`);
  for (const [i, [, s]] of ICONS.entries()) {
    const icon = await sharp(Buffer.from(s), { density: 72 * (352 / 24) }).resize(352, 352).png().toBuffer();
    await sharp(neb(512, 512)).composite([{ input: icon, left: 80, top: 80 }]).png().toFile(path.join(png, `${id(i)}.png`));
  }
}
console.log("wrote", ICONS.length);
