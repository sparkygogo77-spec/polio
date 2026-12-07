// 🔣 ICONSETS 3 (J, 7 Dec): "Try again" on A orb, B red bubble, C neon ring, D cyan hexagon, E bare glow mark; F-J were bad
// attempts and are gone. Two new takes of each direction (better, not the same): q21..q30, transparent 24 box.
// Writes public/icons/questions/q21..q30.svg, refreshes the question rows of index.json, and with --png <dir> a 512px
// picture of each on the dark nebula.   node public/icons/_make-question-icons.mjs [--png <dir>]
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url));
const png = process.argv.includes("--png") ? process.argv[process.argv.indexOf("--png") + 1] : null;
const EDGE = "rgba(4,8,20,.85)";
const Q = "M9.1 9.3a3 3 0 0 1 5.8.9c0 2-2.9 2.4-2.9 4.3";
const mark = (c, w = 2.2, tf = "") => `<g ${tf ? `transform="${tf}"` : ""}><path d="${Q}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="17.6" r="1.3" fill="${c}"/></g>`;
const svg = (body, defs = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>\n`;
const glow = `<filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation=".9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const BUB = "M12 2.6c5.2 0 9.4 3.6 9.4 8.2s-4.2 8.2-9.4 8.2c-1 0-2-.1-2.9-.4L4.6 21l1.2-4.1C4 15.4 2.6 13.3 2.6 10.8 2.6 6.2 6.8 2.6 12 2.6z";
const HEX = "M12 2.2l8.4 4.9v9.8L12 21.8l-8.4-4.9V7.1z";
const ICONS = [
  ["A · Glass amber orb", svg(`<circle cx="12" cy="12" r="9.6" fill="url(#o)" stroke="${EDGE}" stroke-width=".9"/><circle cx="12" cy="12" r="7.7" fill="none" stroke="#fff" stroke-width=".5" opacity=".35"/><path d="M5.6 9.2a7.2 7.2 0 0 1 8.4-4.6" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>${mark("#4a2500", 2.3)}`, `<radialGradient id="o" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffc247"/><stop offset="1" stop-color="#d98200"/></radialGradient>`)],
  ["A · Coin with rim", svg(`<circle cx="12" cy="12" r="9.8" fill="#c97800" stroke="${EDGE}" stroke-width=".9"/><circle cx="12" cy="12" r="8.2" fill="#ffb02e"/><circle cx="12" cy="12" r="6.9" fill="none" stroke="#ffd98a" stroke-width=".7" stroke-dasharray="1.2 1"/>${mark("#8a4b00", 2.2)}${mark("#fff1c8", 1.1, "translate(-.3 -.3)")}`)],
  ["B · Rounded bubble, soft shadow", svg(`<path d="${BUB}" transform="translate(.6 .9)" fill="#000" opacity=".3"/><path d="${BUB}" fill="url(#r)" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/><path d="M5.2 8.4a7.2 6.2 0 0 1 6-4.4" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".5"/>${mark("#fff", 2.3, "translate(0 -1)")}`, `<linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a6a"/><stop offset="1" stop-color="#e03030"/></linearGradient>`)],
  ["B · Thought bubble", svg(`<ellipse cx="12" cy="10" rx="9.4" ry="7.6" fill="#ff4d4d" stroke="${EDGE}" stroke-width=".9"/><circle cx="6.2" cy="19" r="1.9" fill="#ff4d4d" stroke="${EDGE}" stroke-width=".8"/><circle cx="3.6" cy="22" r="1" fill="#ff4d4d" stroke="${EDGE}" stroke-width=".6"/>${mark("#fff", 2.2, "translate(0 -2)")}`)],
  ["C · Double neon ring", svg(`<g filter="url(#g)"><circle cx="12" cy="12" r="9.4" fill="#06223a" fill-opacity=".55" stroke="#6fe7ff" stroke-width="1.5"/><circle cx="12" cy="12" r="7.2" fill="none" stroke="#6fe7ff" stroke-width=".6" opacity=".7"/>${mark("#d8fbff", 1.9)}</g>`, glow)],
  ["C · Broken HUD ring", svg(`<g filter="url(#g)"><path d="M12 2.6a9.4 9.4 0 0 1 8.2 4.8M21.4 12a9.4 9.4 0 0 1-3 6.9M14.8 21.2a9.4 9.4 0 0 1-9.1-1.8M2.8 14.4A9.4 9.4 0 0 1 4 6.4" fill="none" stroke="#6fe7ff" stroke-width="1.6" stroke-linecap="round"/>${mark("#d8fbff", 2)}</g>`, glow)],
  ["D · Beveled hexagon", svg(`<path d="${HEX}" fill="#1aa9c9" stroke="${EDGE}" stroke-width=".9" stroke-linejoin="round"/><path d="M12 4.4l6.5 3.8v7.6L12 19.6l-6.5-3.8V8.2z" fill="url(#h)" stroke="#bff3ff" stroke-width=".5" stroke-linejoin="round"/>${mark("#fff", 2.2)}`, `<linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#52d7f0"/><stop offset="1" stop-color="#0b7e9c"/></linearGradient>`)],
  ["D · Outline hexagon, glow", svg(`<g filter="url(#g)"><path d="${HEX}" fill="#052b38" fill-opacity=".6" stroke="#39d6f2" stroke-width="1.4" stroke-linejoin="round"/>${mark("#c9f7ff", 2)}</g>`, glow)],
  ["E · Bold gradient mark", svg(`<path d="${Q}" fill="none" stroke="${EDGE}" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" transform="scale(1.08) translate(-.9 -1)"/><g transform="scale(1.08) translate(-.9 -1)"><path d="${Q}" fill="none" stroke="url(#e)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="17.6" r="1.9" fill="url(#e)"/></g>`, `<linearGradient id="e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".55" stop-color="#ffb02e"/><stop offset="1" stop-color="#ff7a1f"/></linearGradient>`)],
  ["E · Mark with spark dot", svg(`<g filter="url(#g)"><path d="${Q}" fill="none" stroke="#ffd36b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 14.9l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9z" fill="#fff4c8"/></g>`, glow)],
];
const dir = path.join(here, "questions");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const rows = ICONS.map(([name], i) => ({ set: "questions", id: `q${21 + i}`, name, file: `/icons/questions/q${21 + i}.svg` }));
ICONS.forEach(([, s], i) => writeFileSync(path.join(dir, `q${21 + i}.svg`), s));
const idxPath = path.join(here, "index.json");
const old = existsSync(idxPath) ? JSON.parse(readFileSync(idxPath, "utf8")).filter((x) => x.set !== "questions") : [];
writeFileSync(idxPath, JSON.stringify([...rows, ...old], null, 1));
if (png) {
  mkdirSync(png, { recursive: true });
  const sharp = (await import("sharp")).default;
  const bg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><radialGradient id="n" cx="40%" cy="35%" r="80%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs><rect width="512" height="512" fill="url(#n)"/></svg>`);
  for (const [i, [, s]] of ICONS.entries()) {
    const icon = await sharp(Buffer.from(s), { density: 72 * (352 / 24) }).resize(352, 352).png().toBuffer();
    await sharp(bg).composite([{ input: icon, left: 80, top: 80 }]).png().toFile(path.join(png, `q${21 + i}.png`));
  }
}
console.log("wrote", ICONS.length);
