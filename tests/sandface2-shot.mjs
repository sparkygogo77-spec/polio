#!/usr/bin/env node
/**
 * 🪟 SANDFACE2: pictures of the sandbox's bottom console (and the whole window) at J's size, plus the boxes of its parts.
 *   node --import ../shared/pw-args.mjs tests/sandface2-shot.mjs <base> <out dir> [look]
 * `look` sets localStorage "polio.consoleLook" before the page opens, so each look of round sandface2-console-1 gets its picture.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
const [base = "https://polio-two.vercel.app", out = "shots", look = ""] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1828, height: 918 } });
if (look) await ctx.addInitScript((l) => { try { localStorage.setItem("polio.consoleLook", l); } catch {} }, look);
const p = await ctx.newPage();
await p.goto(base + "/builder", { waitUntil: "domcontentloaded", timeout: 300_000 });
await p.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 400_000, polling: 1000 });
await p.evaluate(() => window.__floatModels.view({ name: "rn_deagle_2_C", ext: "glb", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures/arsenal/rn_deagle_2_C.glb" }));
await p.waitForTimeout(15_000);
await p.evaluate(() => document.querySelector("[data-forge-skip]")?.click());
await p.waitForTimeout(3000);
const facts = await p.evaluate(() => {
  const box = (s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
  return { console: box("[data-control-console]"), drawer: box("[data-drawer]"), markup: box("[data-markup-strip]"), hotbar: box("[data-play-hotbar]"), look: document.querySelector("[data-control-console]")?.getAttribute("data-console-look") ?? null };
});
console.log(JSON.stringify(facts));
await p.screenshot({ path: `${out}/window${look ? "-" + look : ""}.png` });
const c = facts.console;
if (c) await p.screenshot({ path: `${out}/console${look ? "-" + look : ""}.png`, clip: { x: 0, y: Math.max(0, Math.min(c.y, facts.drawer?.y ?? c.y, facts.markup?.y ?? c.y) - 8), width: 1828, height: 918 - Math.max(0, Math.min(c.y, facts.drawer?.y ?? c.y, facts.markup?.y ?? c.y) - 8) } });
await b.close();
