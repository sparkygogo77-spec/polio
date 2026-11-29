#!/usr/bin/env node
/**
 * 🧭 WORKSPACE3: the stutter probe (not a pass/fail test). Opens the Builder with the stand-in Helper, motion allowed,
 * and for each state (idle board, Library, a picture round, a question) prints: running animations and what they
 * animate, frames over 3 s (rAF gaps: median, p95, worst, >25 ms count), and the style/layout/paint work done.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/workspace3-probe.mjs https://polio-two.vercel.app
 */
import { open } from "./header-lib.mjs";

const BASE = process.argv[2] ?? "https://polio-two.vercel.app";
const { page, close } = await open(BASE, { round: true });
await page.emulateMedia({ reducedMotion: "no-preference" });
/* "patched": this branch's rim rules laid over the live page's, for a before/after on one build. */
if (process.argv[3] === "patched") {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../src/core/ui/molten.css", import.meta.url), "utf8");
  const rim = css.slice(css.indexOf(".coord-rim {"), css.indexOf("/* Reduced motion: the rim stays"));
  await page.addStyleTag({ content: `.coord-rim::after { inset: auto; padding: 0; -webkit-mask: none; mask: none; }
${rim}` });
}
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

async function measure(label) {
  await page.waitForTimeout(1500);
  const anims = await page.evaluate(() => document.getAnimations().map((a) => {
    const t = a.effect?.target; const kf = a.effect?.getKeyframes?.() ?? [];
    const props = [...new Set(kf.flatMap((k) => Object.keys(k).filter((x) => !["offset", "easing", "composite", "computedOffset"].includes(x))))];
    const attrs = t ? [...t.attributes].filter((x) => x.name.startsWith("data-")).map((x) => x.name).slice(0, 3).join(" ") : "";
    return `${a.animationName ?? a.constructor.name}:${props.join("+")}@${t?.tagName?.toLowerCase() ?? "?"}[${attrs}]`;
  }));
  const counts = {}; for (const a of anims) counts[a] = (counts[a] ?? 0) + 1;
  const m0 = await metrics();
  const gaps = await page.evaluate(() => new Promise((res) => {
    const out = []; let last = performance.now(); const end = last + 3000;
    const tick = (t) => { out.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else res(out); };
    requestAnimationFrame(tick);
  }));
  const m1 = await metrics();
  gaps.sort((a, b) => a - b);
  const q = (p) => Math.round(gaps[Math.min(gaps.length - 1, Math.floor(gaps.length * p))]);
  const d = (k) => Math.round((m1[k] - m0[k]) * (k.endsWith("Duration") ? 1000 : 1));
  console.log(JSON.stringify({ label: `${label}${process.argv[3] === "patched" ? " (patched)" : ""}`, frames: gaps.length, median: q(0.5), p95: q(0.95), worst: q(1), over25: gaps.filter((g) => g > 25).length,
    styleMs: d("RecalcStyleDuration"), layoutMs: d("LayoutDuration"), scriptMs: d("ScriptDuration"), taskMs: d("TaskDuration"), layouts: d("LayoutCount"), styles: d("RecalcStyleCount"),
    animations: counts }));
}
try {
  await measure("idle board");
  await page.locator('[data-head-open="library"]').click();
  await measure("library");
  await page.locator('[data-head-open="pictures"]').click();
  await page.waitForSelector('[data-pictures-round="r1"]', { timeout: 10_000 }).catch(() => {});
  await page.locator('[data-pictures-round="r1"]').click().catch(() => {});
  await measure("picture round");
  await page.locator('[data-head-open="questions"]').click().catch(() => {});
  await measure("questions");
} finally { await close(); }
