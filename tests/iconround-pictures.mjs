/**
 * 🔣 ICONROUND: the round's pictures, no browser. One picture per kit-icon set (every kit at 96 px with its name and
 * symbol, then the same icons at the Usage page's real size, 14 px, and at 24 px), one strip of all four sets side by side.
 *   node tests/iconround-pictures.mjs <out dir>
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const out = process.argv[2] ?? "iconround-pictures";
mkdirSync(out, { recursive: true });
const sh = await import("../src/features/agents/skilltree/kitShapes.ts");
const { colourOf, KITS: KITLIST, CORE } = await import("../src/features/agents/skilltree/kits.ts");
const ORDER = ["coordinator", "builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane", "research-chat", "timeline-chat", "drawing-loop", "merge-request", "core"];
const colour = (id) => (id === "core" ? CORE.colour : (KITLIST ?? []).find((k) => k.id === id)?.colour ?? colourOf(id));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const inner = (svg) => svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
const icon = (set, id, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size / 24})">${inner(sh.svgOf(set, id, colour(id)))}</g>`;
const BG = `<defs><radialGradient id="n" cx="40%" cy="30%" r="85%"><stop offset="0" stop-color="#1b1030"/><stop offset="1" stop-color="#06040e"/></radialGradient></defs>`;
const FONT = `font-family="Segoe UI, Arial, sans-serif"`;

for (const set of sh.SET_IDS) {
  const W = 1200, cell = 196, cols = 6, top = 96;
  let body = `<rect width="${W}" height="720" fill="url(#n)"/>`;
  body += `<text x="40" y="54" fill="#f6f1ff" font-size="30" font-weight="700" ${FONT}>${set} · ${esc(sh.SETS[set].name)}</text>`;
  body += `<text x="40" y="82" fill="#a99bc8" font-size="17" ${FONT}>${esc(sh.SETS[set].words)} A different picture for every kit.</text>`;
  ORDER.forEach((id, i) => {
    const cx = 40 + (i % cols) * cell, cy = top + Math.floor(i / cols) * 230;
    body += `<rect x="${cx}" y="${cy}" width="${cell - 16}" height="214" rx="14" fill="rgba(14,8,30,.65)" stroke="${colour(id)}55"/>`;
    body += icon(set, id, cx + (cell - 16) / 2 - 48, cy + 20, 96);
    body += `<text x="${cx + (cell - 16) / 2}" y="${cy + 150}" text-anchor="middle" fill="#f6f1ff" font-size="17" font-weight="600" ${FONT}>${esc(sh.MOTIFS[id].name)}</text>`;
    body += `<text x="${cx + (cell - 16) / 2}" y="${cy + 176}" text-anchor="middle" fill="#a99bc8" font-size="15" ${FONT}>${esc(sh.MOTIFS[id].pictures[set])}</text>`;
  });
  // real size: the Usage page draws them at 14 px; this strip is shown 1:1 (14 px) and at 24 px
  const sy = 580;
  body += `<text x="40" y="${sy}" fill="#a99bc8" font-size="15" ${FONT}>At real size on the Usage page (14 px), then 24 px:</text>`;
  ORDER.forEach((id, i) => { body += icon(set, id, 40 + i * 30, sy + 20, 14); body += icon(set, id, 400 + i * 40, sy + 14, 24); });
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="720">${BG}${body}</svg>`)).png().toFile(path.join(out, `set-${set}.png`));
}

// all four side by side, one row per set at 40 px
{
  const W = 1000, H = 90 + sh.SET_IDS.length * 80;
  let body = `<rect width="${W}" height="${H}" fill="url(#n)"/><text x="30" y="50" fill="#f6f1ff" font-size="24" font-weight="700" ${FONT}>Kit icons: three sets, three symbol families</text>`;
  sh.SET_IDS.forEach((set, r) => {
    const y = 80 + r * 80;
    body += `<text x="30" y="${y + 28}" fill="#f6f1ff" font-size="17" font-weight="600" ${FONT}>${set} · ${esc(sh.SETS[set].name)}</text>`;
    ORDER.forEach((id, i) => { body += icon(set, id, 290 + i * 62, y, 40); });
  });
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${BG}${body}</svg>`)).png().toFile(path.join(out, "all-sets.png"));
}
console.log("wrote", sh.SET_IDS.length + 1, "pictures to", out);
