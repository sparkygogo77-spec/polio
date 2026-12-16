#!/usr/bin/env node
/**
 * 🏷 ICONS3: round chipsnext-chips-4's pictures, no Builder needed. M (round three's D, J's best) and its four colour
 * versions N, O, P, Q, drawn big (J, 15 Dec: "iterations could be bigger to show the color in the icon lines") with the
 * Builder's own chips.css and the chips' real symbols (copied from glyphs.tsx), one picture per look, the same crop for each.
 *   node --experimental-strip-types --import ../shared/pw-args.mjs tests/icons3-chips.mjs <out dir>
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
const out = process.argv[2] ?? "chips";
fs.mkdirSync(out, { recursive: true });
const css = fs.readFileSync(new URL("../src/features/agents/panel/chips/chips.css", import.meta.url), "utf8");
const { CHIP_KINDS, CHIP_OF } = await import("../src/features/agents/panel/chips/look.ts");
const line = (d) => `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  note: line('<path d="M3 2.5h10v7l-4 4H3z"/><path d="M9 13.5v-4h4"/>'),
  chat: line('<path d="M2.5 3h11v8h-6l-3 2.5V11h-2z"/>'),
  pic: line('<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="m3 12 3.5-4 2.5 2.5 2-2 2.5 3"/>'),
  model: line('<path d="M8 2v12M2.8 5l10.4 6M13.2 5 2.8 11"/>'),
  file: line('<path d="M4 2h5.5L13 5.5V14H4z"/><path d="M6.5 8h4M6.5 11h4"/>'),
  ask: line('<path d="M5.5 6a2.5 2.5 0 1 1 3.6 2.2C8.3 8.7 8 9.2 8 10"/><path d="M8 13v.1"/>'),
  research: '<svg width="14" height="12" viewBox="0 0 14 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="5.5" cy="5" r="3.6"/><path d="M8.2 7.7 L12 11.2"/></svg>',
  gem: '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M6 .6c.5 2.9 2.5 4.9 5.4 5.4C8.5 6.5 6.5 8.5 6 11.4 5.5 8.5 3.5 6.5.6 6 3.5 5.5 5.5 3.5 6 .6z"/></svg>',
  nano: line('<path d="M4 2.5c0 6 3 9.5 9.5 9.5-2 2.5-11.5 2-11-9z"/>'),
  ui: line('<circle cx="8" cy="8" r="4.5"/><path d="M8 1v4M8 11v4M1 8h4M11 8h4"/>'),
  iter: '<svg width="17" height="12" viewBox="0 0 20 14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><circle cx="4.5" cy="9" r="3.6"/><path d="M10 1.6 L13.6 12.4 L6.4 12.4 Z"/><path d="M13.2 5.6 h4.6 v6.8 h-4.6 z M13.2 5.6 l1.4 -1.4 h4.6 l-1.4 1.4 M19.2 4.2 v6.8 l-1.4 1.4"/></svg>',
  tag: line('<path d="M3 6h10M3 10h10M6.5 2.5l-1.5 11M11 2.5l-1.5 11"/>'),
};
const WORD = { note: "#3", chat: "ICONS3", pic: "gun.png", model: "Opus 5.5", file: "lanes.json", ask: "2 questions", research: "Bicycle", gem: "Gemini", nano: "Nano Banana", ui: "Hotbar", iter: "3 takes", tag: "sandbox" };
const chip = (k, look) => `<span class="pchip" data-chip-kind="${k}" data-look="${look}" style="--c:${CHIP_OF[k].ink}"><i>${ICON[k]}</i><b><span>${WORD[k]}</span></b></span>`;
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 900, height: 330 }, deviceScaleFactor: 2 });
for (const look of (process.env.LOOKS ?? "m,n,o,p,q").split(",")) {
  await page.setContent(`<style>${css} body{margin:0;background:#0a0813;font:22px 'Segoe UI',sans-serif} .sheet{display:flex;flex-wrap:wrap;gap:14px 16px;padding:20px;width:860px} .line{color:#d9d0ee;padding:4px 20px 0;width:860px;line-height:2;font-size:15px}</style>
    <div class="sheet">${CHIP_KINDS.map((k) => chip(k, look)).join("")}</div>
    <div class="line">In the prompt line: tell ${chip("chat", look)} to fix ${chip("ui", look)} from ${chip("pic", look)}, then ${chip("iter", look)}.</div>`);
  await page.screenshot({ path: `${out}/chips-${look}.png`, clip: { x: 0, y: 0, width: 900, height: 330 } });
}
await b.close();
console.log("pictures in", out);
