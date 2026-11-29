#!/usr/bin/env node
/**
 * 📋 QHUB (J, 29 Nov 01:40: "i cannot switch options"): on the board the swap view's veil made every option's inside
 * visible, so live options (and clips) all showed at once and A/B/C seemed dead. This lays the veil from RoundSwap.tsx
 * over three options (B shown) and checks only B's inside can be seen. No server needed.
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/qhub-swap.mjs
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const req = createRequire(new URL("../package.json", import.meta.url));
const { chromium } = req("playwright-core");
const src = readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
const m = src.match(/<style data-swap-veil="">\{"([^"]+)"\}<\/style>/);
if (!m) { console.error("FAIL: veil style not found"); process.exit(1); }
const opt = (k, on) => `<div data-swap-live="${k}" data-on="${on ? 1 : 0}" style="position:absolute;inset:0;visibility:${on ? "visible" : "hidden"}"><div id="in-${k}">${k}</div></div>`;
const html = `<style>${m[1]}</style><div data-slide-main><p id="grid">grid</p><div data-swap-in-stage="1">${opt("a", 0)}${opt("b", 1)}${opt("c", 0)}</div></div>`;
const b = await chromium.launch(); const p = await b.newPage(); await p.setContent(html);
const vis = await p.evaluate(() => Object.fromEntries(["grid", "in-a", "in-b", "in-c"].map((id) => [id, getComputedStyle(document.getElementById(id)).visibility])));
await b.close();
const want = { grid: "hidden", "in-a": "hidden", "in-b": "visible", "in-c": "hidden" };
let bad = 0;
for (const [k, v] of Object.entries(want)) { const ok = vis[k] === v; if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${k}: ${vis[k]} (want ${v})`); }
process.exit(bad ? 1 : 0);
