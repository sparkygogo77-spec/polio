#!/usr/bin/env node
/**
 * 🧭 WORKSPACE3: which running animation keeps the main thread restyling every frame (not a pass/fail test).
 * With this branch's rim laid over the live page, each animation group runs alone for 1.5 s; prints style passes and
 * main-thread time for each, and for none.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace3-which.mjs https://polio-two.vercel.app
 */
import { readFileSync } from "node:fs";
import { open } from "./header-lib.mjs";

const BASE = process.argv[2] ?? "https://polio-two.vercel.app";
const { page, close } = await open(BASE, { round: true });
await page.emulateMedia({ reducedMotion: "no-preference" });
const css = readFileSync(new URL("../src/core/ui/molten.css", import.meta.url), "utf8");
const rim = css.slice(css.indexOf(".coord-rim {"), css.indexOf("/* Reduced motion: the rim stays"));
await page.addStyleTag({ content: `.coord-rim::after { inset: auto; padding: 0; -webkit-mask: none; mask: none; }\n${rim}` });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
await page.waitForTimeout(2000);
const groups = await page.evaluate(() => {
  const g = {};
  document.getAnimations().forEach((a, i) => { const k = `${a.animationName ?? a.constructor.name}@${a.effect?.target?.tagName?.toLowerCase()}${a.effect?.pseudoElement ?? ""}`; (g[k] ??= []).push(i); });
  window.__all = document.getAnimations();
  return g;
});
const run = async (label, keep) => {
  await page.evaluate((keep) => window.__all.forEach((a, i) => (keep.includes(i) ? a.play() : a.pause())), keep);
  await page.waitForTimeout(300);
  const m0 = await metrics();
  await page.evaluate(() => new Promise((r) => { const end = performance.now() + 1500; const t = () => (performance.now() < end ? requestAnimationFrame(t) : r()); requestAnimationFrame(t); }));
  const m1 = await metrics();
  console.log(JSON.stringify({ label, styles: m1.RecalcStyleCount - m0.RecalcStyleCount, taskMs: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000) }));
};
try {
  await run("none", []);
  for (const [k, idx] of Object.entries(groups)) await run(`${k} ×${idx.length}`, idx);
  await run("all", Object.values(groups).flat());
} finally { await close(); }
