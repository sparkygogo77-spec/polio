// 🔣 ICONROUND (J, 8 Dec 20:50, on round iconsets-questions-3: "none of these, try again"). Every earlier question icon
// was a "?" inside a container (orb, coin, bubble, ring, hexagon, gem, capsule, starburst); all are gone. Six new
// ideas, each its own SYMBOL for "a chat is waiting on you" and its own ART STYLE: q41..q46, transparent 24 box.
// Writes public/icons/questions/q41..q46.svg, refreshes the question rows of index.json, and with --png <dir> a 512px
// picture of each on the dark nebula (with the icon at chat-card size, 24 px, in the corner) plus one strip of all six.
//   node public/icons/_make-question-icons.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const FIRST = 41;
const svg = (body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
const glow = (sd = 0.9) => `<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const INK = "#1a0d05";

const ICONS = [
  // 1 · raised hand: the chat puts its hand up. Cartoon: flat fill, thick dark outline, two motion ticks.
  ["Raised hand · cartoon", svg(
    `<g stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M8 12.2V6M11 11.2V4.2M14 11.2V4.8M17 12.4V7" stroke-width="4.6"/>` +
    `<path d="M6.4 11.4h12.2v4.2c0 3.5-2.8 6-6.2 6-2.6 0-4.4-1.4-5.6-3.6l-2.7-4.5c-.6-1 .5-2.2 1.5-1.5l.8.6z" fill="#ffb02e" stroke-width="1.4"/>` +
    `<path d="M8 12.2V6M11 11.2V4.2M14 11.2V4.8M17 12.4V7" stroke="#ffb02e" stroke-width="2.8"/></g>` +
    `<path d="M3 3.8l1.6 1.6M2.4 8h2.2M20.6 3.6l-1.4 1.6" stroke="#ffe08a" stroke-width="1.3" stroke-linecap="round"/>`)],
  // 2 · signpost: two ways to go, J picks. Woodcut: carved wood with grain lines and a dark cut edge.
  ["Signpost, two ways · woodcut", svg(
    `<g stroke="${INK}" stroke-width="1" stroke-linejoin="round">` +
    `<path d="M10.9 3.2h2.2v18h-2.2z" fill="#a8672f"/>` +
    `<path d="M12.6 5h7l2.4 2.6-2.4 2.6h-7z" fill="#e0a35a"/>` +
    `<path d="M11.4 11.2h-7L2 13.8l2.4 2.6h7z" fill="#d18c45"/></g>` +
    `<g stroke="${INK}" stroke-width=".55" stroke-linecap="round" opacity=".75"><path d="M14 6.6h4.6M14.6 8.4h3.2M5 12.8h4.8M4.8 14.6h3.4M12 6v2M12 13.5v5"/></g>` +
    `<circle cx="12" cy="4.4" r=".55" fill="${INK}"/>` +
    `<path d="M6.5 21.6h11" stroke="#7a4a1e" stroke-width="1.4" stroke-linecap="round"/>`)],
  // 3 · lantern: a light left on for J. Glow line art: gold frame, a lit flame inside that blooms.
  ["Lantern left on · glow line", svg(
    `<circle cx="12" cy="13.6" r="6.4" fill="url(#l)"/>` +
    `<g fill="none" stroke="#ffd36b" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M10 3.6a2 2 0 0 1 4 0"/><path d="M8.6 7h6.8l-1-2.2H9.6z"/><path d="M8.2 7.6h7.6l.8 1.4v9.4l-.8 1.4H8.2l-.8-1.4V9z"/>` +
    `<path d="M7 21h10M10 7.6v12.2M14 7.6v12.2" opacity=".5"/></g>` +
    `<g filter="url(#g)"><path d="M12 10.2c1.6 1.8 2.2 3.4 1.4 4.8-.5.9-1.4 1.2-1.4 1.2s-.9-.3-1.4-1.2c-.8-1.4-.2-3 1.4-4.8z" fill="#fff3c4"/></g>`,
    glow(0.9) + `<radialGradient id="l"><stop offset="0" stop-color="#ffb02e" stop-opacity=".55"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></radialGradient>`)],
  // 4 · scales: weighing two things up, tipped. Engraved brass: gold gradient, dark hairline edges.
  ["Scales tipped · engraved brass", svg(
    `<g stroke="#5a3a00" stroke-width=".7" stroke-linejoin="round" stroke-linecap="round">` +
    `<path d="M11.2 6.2h1.6v13.6h-1.6z" fill="url(#b)"/><path d="M7.4 21.2c.4-1.4 2.2-2 4.6-2s4.2.6 4.6 2z" fill="url(#b)"/>` +
    `<path d="M3.4 9.6L20.6 5.4l.3 1.2L3.7 10.8z" fill="url(#b)"/><circle cx="12" cy="7.6" r="1.5" fill="#ffe7a0"/>` +
    `<path d="M3.6 10.2l-2.1 5.4M3.6 10.2l2.1 5.4M20.6 6l-2.1 4.8M20.6 6l2.1 4.8" fill="none" stroke="#e8b84a" stroke-width=".8"/>` +
    `<path d="M.9 15.6h5.4a2.7 2.7 0 0 1-5.4 0z" fill="url(#b)"/><path d="M17.9 10.8h5.4a2.7 2.7 0 0 1-5.4 0z" fill="url(#b)"/></g>`,
    `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#f2c14e"/><stop offset="1" stop-color="#b07a12"/></linearGradient>`)],
  // 5 · bell: ringing for J. Glossy 3D: a lit coral bell with a shine and sound arcs.
  ["Ringing bell · glossy", svg(
    `<path d="M3.2 8.2a9 9 0 0 1 2.6-4M20.8 8.2a9 9 0 0 0-2.6-4M1.4 6.2A11 11 0 0 1 3.4 3M22.6 6.2A11 11 0 0 0 20.6 3" fill="none" stroke="#ff8a7a" stroke-width="1.2" stroke-linecap="round"/>` +
    `<circle cx="12" cy="3.4" r="1.3" fill="#c23a2c"/>` +
    `<path d="M12 4.2c-3.6 0-6 2.8-6 6.6v4.4l-2.1 3h16.2l-2.1-3v-4.4c0-3.8-2.4-6.6-6-6.6z" fill="url(#r)" stroke="#6e1410" stroke-width=".8" stroke-linejoin="round"/>` +
    `<path d="M8.2 9.6c.3-1.8 1.4-3 2.8-3.4" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>` +
    `<circle cx="12" cy="20" r="1.9" fill="#ffd36b" stroke="#6e1410" stroke-width=".6"/>`,
    `<radialGradient id="r" cx="38%" cy="30%" r="80%"><stop offset="0" stop-color="#ffb4a6"/><stop offset=".5" stop-color="#ff5a46"/><stop offset="1" stop-color="#a51e14"/></radialGradient>`)],
  // 6 · A or B: two cards, one lifted to pick. Flat Bauhaus: solid primary colours, no outline.
  ["A or B cards · flat geometric", svg(
    `<rect x="2.6" y="6.4" width="9.4" height="13.6" rx="1.4" fill="#2f6fff"/>` +
    `<path d="M5.2 16.6l2.1-6.2 2.1 6.2M6 14.4h2.6" fill="none" stroke="#fff6e0" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="12" y="3" width="9.4" height="13.6" rx="1.4" fill="#ffc21a"/>` +
    `<path d="M15 7v6.4h2.4a1.6 1.6 0 0 0 0-3.2H15h2a1.6 1.6 0 0 0 0-3.2z" fill="none" stroke="#1a1030" stroke-width="1.3" stroke-linejoin="round"/>` +
    `<path d="M16.7 18.4v3.2M15.2 20.1l1.5 1.5 1.5-1.5" fill="none" stroke="#ff4d5e" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(180 16.7 20)"/>`)],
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
  const at = async (s, px) => sharp(Buffer.from(s), { density: 72 * (px / 24) }).resize(px, px).png().toBuffer();
  for (const [i, [, s]] of ICONS.entries()) {
    await sharp(neb(512, 512)).composite([{ input: await at(s, 352), left: 80, top: 70 }, { input: await at(s, 24), left: 456, top: 456 }]).png().toFile(path.join(png, `${id(i)}.png`));
  }
  // all six side by side: 96 px, then at chat-card size (24 px)
  const strip = [];
  for (const [i, [, s]] of ICONS.entries()) { strip.push({ input: await at(s, 96), left: 30 + i * 130, top: 24 }, { input: await at(s, 24), left: 66 + i * 130, top: 140 }); }
  await sharp(neb(30 + ICONS.length * 130, 190)).composite(strip).png().toFile(path.join(png, "questions-all.png"));
}
console.log("wrote", ICONS.length);
