#!/usr/bin/env node
/**
 * 🪟 SANDFACE2: round chipsnext-chips-3's pictures, no Builder needed. All twelve kinds of chip in one look, drawn with the
 * Builder's own chips.css on the panel's dark, one picture per look (H, J, K, L, M), the same crop for each.
 * The symbols are simple stand-ins (the real ones are React parts); the look is the real one.
 *   node --import ../shared/pw-args.mjs tests/sandface2-chips.mjs <out dir>
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
const out = process.argv[2] ?? "chips";
fs.mkdirSync(out, { recursive: true });
const css = fs.readFileSync(new URL("../src/features/agents/panel/chips/chips.css", import.meta.url), "utf8");
const { CHIP_KINDS, CHIP_OF } = await import("../src/features/agents/panel/chips/look.ts");
const ICON = {
  note: '<path d="M3 2h10v12H3z"/><path d="M5.5 6h5M5.5 9h5"/>', chat: '<path d="M2.5 3h11v8h-6l-3 2.5V11h-2z"/>', pic: '<path d="M2 3h12v10H2z"/><path d="M2 11l4-4 3 3 2-2 3 3"/>',
  model: '<path d="M8 1.8l5.6 3.1v6.2L8 14.2l-5.6-3.1V4.9z"/><path d="M2.4 4.9L8 8l5.6-3.1M8 8v6.2"/>', file: '<path d="M3.5 1.5h6l3 3v10h-9z"/><path d="M9.5 1.5v3h3"/>',
  ask: '<path d="M5.5 6a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V11"/><path d="M8 13.6v.1"/>', research: '<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2l3.6 3.6"/>',
  gem: '<path d="M8 1.5c.6 3.4 3 5.8 6.5 6.5C11 8.6 8.6 11 8 14.5 7.4 11 5 8.6 1.5 8 5 7.4 7.4 5 8 1.5z"/>', nano: '<path d="M4 12c5 1 8-3 9-8-3 3-6 4-9 4z"/>',
  ui: '<path d="M2 3h12v10H2zM2 6h12M6 6v7"/>', iter: '<circle cx="5" cy="10" r="2.6"/><path d="M10 13.5h4v-4h-4zM8 2l2.4 4.4H5.6z"/>', tag: '<path d="M2 2h6l6 6-6 6-6-6z"/><circle cx="5.2" cy="5.2" r=".8"/>',
};
const WORD = { note: "#3", chat: "SANDFACE2", pic: "gun.png", model: "Opus 5.5", file: "lanes.json", ask: "2 questions", research: "Bicycle", gem: "Gemini", nano: "Nano Banana", ui: "Hotbar", iter: "3 takes", tag: "sandbox" };
const chip = (k, look) => `<span class="pchip" data-chip-kind="${k}" data-look="${look}" style="--c:${CHIP_OF[k].ink}"><i><svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg></i><b><span>${WORD[k]}</span></b></span>`;
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 760, height: 200 }, deviceScaleFactor: 2 });
for (const look of ["h", "j", "k", "l", "m"]) {
  await page.setContent(`<style>${css} body{margin:0;background:#0a0813;font:13px 'Segoe UI',sans-serif} .sheet{display:flex;flex-wrap:wrap;gap:10px 12px;padding:16px;width:728px} .line{color:#d9d0ee;padding:0 16px 14px;width:728px;line-height:2}</style>
    <div class="sheet">${CHIP_KINDS.map((k) => chip(k, look)).join("")}</div>
    <div class="line">Tell ${chip("chat", look)} to fix ${chip("ui", look)} from ${chip("pic", look)}, then ${chip("iter", look)}.</div>`);
  await page.screenshot({ path: `${out}/chips-${look}.png`, clip: { x: 0, y: 0, width: 760, height: 160 } });
}
await b.close();
console.log("pictures in", out);
