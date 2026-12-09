// 🔣 ICONROUND 2 (J, 9 Dec: deleted round iconround-questions-1, no words; C75: "fresh ideas, not variations of the
// deleted ones"). Gone for good: every "?" in a container (orb, coin, bubble, ring, hexagon, gem, capsule, starburst) and
// round 1's hand, signpost, lantern, scales, bell and A/B cards. Six new symbols for "a chat is waiting on you", each in
// its own art style: q47..q52, transparent 24 box.
// Writes public/icons/questions/q47..q52.svg, refreshes the question rows of index.json, and with --png <dir> a 512px
// picture of each on the dark nebula (with the icon at chat-card size, 24 px, in the corner) plus one strip of all six.
//   node public/icons/_make-question-icons.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const FIRST = 47;
const svg = (body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
const glow = (sd = 0.9) => `<filter id="g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const ICONS = [
  // 1 · mailbox, flag up: something arrived for you. Flat illustration: solid shapes, no outline, one shade per face.
  ["Mailbox, flag up · flat", svg(
    `<path d="M12 15.6h2.4V22H12z" fill="#9a6532"/><path d="M8.4 21.8h10" stroke="#9a6532" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M6.4 5.6h9.8a4.2 4.2 0 0 1 4.2 4.2v6.4H6.4z" fill="#3b82f6"/><path d="M6.4 5.6h9.8a4.2 4.2 0 0 1 3 1.3H6.4z" fill="#7cb2ff"/>` +
    `<path d="M2 9.8a4.2 4.2 0 0 1 8.4 0v6.4H2z" fill="#1d4ed8"/><path d="M3.5 10a2.7 2.7 0 0 1 5.4 0v4.8H3.5z" fill="#0f2f8f"/>` +
    `<path d="M3.5 11.6l4.4-.9.6 2.6-4.4.9z" fill="#fff7e0"/>` +
    `<path d="M17.4 15.4V3.6" stroke="#e11d48" stroke-width="1.3" stroke-linecap="round"/><path d="M17.4 3.4h4.4v3.2h-4.4z" fill="#ff3b5c"/>`)],
  // 2 · puzzle, one piece missing: only you can fill it. Bevelled tiles: lit top-left edge, shaded bottom-right.
  ["Puzzle, one piece missing · bevelled", svg(
    `<g stroke="#0b3f3a" stroke-width=".6" fill="url(#t)">` +
    `<path d="M2.5 2.5h8.5v2.6a1.7 1.7 0 1 0 0 3.3v2.6H8.4a1.7 1.7 0 1 0-3.3 0H2.5z"/>` +
    `<path d="M13 2.5h8.5V11h-2.6a1.7 1.7 0 1 1-3.3 0H13V8.4a1.7 1.7 0 1 1 0-3.3z"/>` +
    `<path d="M2.5 13h2.6a1.7 1.7 0 1 1 3.3 0H11v2.6a1.7 1.7 0 1 0 0 3.3v2.6H2.5z"/></g>` +
    `<path d="M3.2 10.4V3.2h7.1M13.7 10.4V3.2h7.1M3.2 20.8v-7.1" fill="none" stroke="#c9fff6" stroke-width=".7" stroke-linecap="round" opacity=".8"/>` +
    `<path d="M13 13h2.6a1.7 1.7 0 1 1 3.3 0h2.6v8.5H13v-2.6a1.7 1.7 0 1 1 0-3.3z" fill="#5eead4" fill-opacity=".12" stroke="#5eead4" stroke-width=".8" stroke-dasharray="1.2 1"/>`,
    `<linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7cf5e0"/><stop offset=".55" stop-color="#22c3ad"/><stop offset="1" stop-color="#0d7f72"/></linearGradient>`)],
  // 3 · traffic light on amber: wait, your turn next. Neon tubes: glowing outlines, only the amber lamp lit.
  ["Traffic light on amber · neon", svg(
    `<path d="M12 20.2V23" stroke="#a78bfa" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>` +
    `<g filter="url(#g)"><rect x="6.6" y="1.4" width="10.8" height="18.8" rx="2.6" fill="#120a26" fill-opacity=".6" stroke="#a78bfa" stroke-width="1.1"/>` +
    `<circle cx="12" cy="10.8" r="2.4" fill="#ffb020"/></g>` +
    `<circle cx="12" cy="5.4" r="2.2" fill="none" stroke="#ff5a6e" stroke-width=".8" opacity=".55"/><circle cx="12" cy="16.2" r="2.2" fill="none" stroke="#3dffae" stroke-width=".8" opacity=".55"/>` +
    `<circle cx="11.2" cy="10" r=".7" fill="#fff6d8"/>`,
    glow(1.1))],
  // 4 · compass, needle swinging: which way? Duotone: two flat inks, violet and mint, nothing else.
  ["Compass, needle swinging · duotone", svg(
    `<circle cx="12" cy="12" r="10" fill="#4c1fc4"/><circle cx="12" cy="12" r="7.8" fill="none" stroke="#5ef2c2" stroke-width=".7"/>` +
    `<path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2" stroke="#5ef2c2" stroke-width="1.1" stroke-linecap="round"/>` +
    `<g transform="rotate(28 12 12)"><path d="M12 4.6l2.3 7.4H9.7z" fill="#5ef2c2"/><path d="M9.7 12h4.6L12 19.4z" fill="#22105e"/></g>` +
    `<path d="M6.4 6.2a8 8 0 0 1 3-2" fill="none" stroke="#5ef2c2" stroke-width=".8" stroke-linecap="round" stroke-dasharray="1 1"/>` +
    `<circle cx="12" cy="12" r="1.1" fill="#5ef2c2"/>`)],
  // 5 · paper plane: a note flown to you. Origami: flat folded facets in four shades of one blue, a dashed flight line.
  ["Paper plane · origami", svg(
    `<path d="M2 20.6c2.6-.6 4.6-2.2 6.6-4.6" fill="none" stroke="#bfe0ff" stroke-width=".9" stroke-linecap="round" stroke-dasharray="1.4 1.4"/>` +
    `<path d="M22 2.6L2.2 10.4l7 2.6z" fill="#eaf5ff"/><path d="M22 2.6L9.2 13l1 7z" fill="#9cc8ff"/>` +
    `<path d="M22 2.6l-5.6 15.6L9.2 13z" fill="#5d9bff"/><path d="M9.2 13l1 7 3.2-4.4z" fill="#2f62d6"/>`)],
  // 6 · sticky note, pinned: left for you. Hand-drawn sketch: wobbly ink lines over a yellow note, a red pin.
  ["Sticky note, pinned · sketch", svg(
    `<path d="M4.8 6.6l13.4-1.4 1.4 13-2.6 2.8-11.6 1z" fill="#ffe45c"/>` +
    `<path d="M4.8 6.6c4.4-.4 9-1 13.4-1.4.5 4.4.9 8.6 1.4 13l-2.6 2.8c-3.9.3-7.7.7-11.6 1-.2-5.1-.4-10.3-.6-15.4z" fill="none" stroke="#2a2000" stroke-width=".8" stroke-linejoin="round"/>` +
    `<path d="M5.2 7.1c4.2-.5 8.4-.9 12.6-1.3" fill="none" stroke="#2a2000" stroke-width=".45" opacity=".6"/>` +
    `<path d="M17 21l-.2-2.9 2.8-.1z" fill="#e0b800" stroke="#2a2000" stroke-width=".6" stroke-linejoin="round"/>` +
    `<path d="M7.6 11.2c2.6-.5 5.4-.3 8.2-.7M7.8 14c2-.1 4-.5 6.2-.3M8 16.8c1.4 0 2.8-.2 4.2-.3" fill="none" stroke="#2a2000" stroke-width=".7" stroke-linecap="round"/>` +
    `<path d="M12 6.4v2.4" stroke="#555" stroke-width=".8" stroke-linecap="round"/><circle cx="12" cy="4.6" r="2.3" fill="#ff3b3b" stroke="#2a2000" stroke-width=".6"/><circle cx="11.2" cy="3.9" r=".7" fill="#fff" opacity=".8"/>`)],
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
