// 🎨 HUEFONT: every family the side board offers is a real Google Fonts family (the CSS API answers 200 for it).
// node tests/huefont-fonts.mjs   (needs the internet; no server)
import { FONT_LIST, fontCssUrl } from "../src/features/agents/panel/fontboard/fontList.ts";

const bad = [];
let i = 0;
async function one(f) {
  const r = await fetch(fontCssUrl(f.name), { headers: { "user-agent": "Mozilla/5.0 Chrome/120" } }).catch(() => null);
  if (!r || r.status !== 200) bad.push(`${f.name} (${r?.status ?? "no answer"})`);
}
const pool = Array.from({ length: 8 }, async () => { while (i < FONT_LIST.length) await one(FONT_LIST[i++]); });
await Promise.all(pool);
console.log(`${FONT_LIST.length} families, ${bad.length} refused${bad.length ? ": " + bad.join(", ") : ""}`);
if (FONT_LIST.length < 300) { console.log("FAIL: fewer than 300 families"); process.exit(1); }
process.exit(bad.length ? 1 : 0);
