#!/usr/bin/env node
/**
 * 🪟 SANDFACE2, the sweep's four small faults, on any running Builder (live URL by default):
 *   - no failed request (404) on /builder/usage,
 *   - every button on /mob and /models has a name (the add-picture key),
 *   - no words under 10.5 px on /home, /research and /builder,
 *   - nothing on /research runs past the right edge.
 *   node --import ../shared/pw-args.mjs tests/sandface2-sweep.mjs [base] [--list]
 * --list prints what it found (the tiny words with their text, the failed address) instead of only pass/fail.
 */
import { chromium } from "playwright-core";
const base = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "https://polio-two.vercel.app";
const list = process.argv.includes("--list");
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1828, height: 918 } });
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

async function look(path) {
  const p = await ctx.newPage();
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(base)) bad.push(`${r.status()} ${r.url().slice(base.length)}`); });
  await p.goto(base + path, { waitUntil: "load", timeout: 120_000 });
  await p.waitForTimeout(6000);
  const r = await p.evaluate(() => {
    const seen = (e) => { const q = e.getBoundingClientRect(), s = getComputedStyle(e); return q.width > 2 && q.height > 2 && q.bottom > 0 && q.top < innerHeight && s.visibility !== "hidden" && +s.opacity > 0.05; };
    const say = (e) => (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50);
    const tiny = [], mute = [], off = [];
    const where = (e) => { for (let x = e; x; x = x.parentElement) { const d = [...x.attributes].find((a) => a.name.startsWith("data-") && !a.name.startsWith("data-state")); if (d) return d.name; } return "?"; };
    for (const e of document.querySelectorAll("body *")) {
      if (!seen(e) || e.closest("[data-agents-left]")) continue; /* the coordinator panel only stands on J's PC; the live pages are what the sweep read */
      const s = getComputedStyle(e), q = e.getBoundingClientRect();
      const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (own && parseFloat(s.fontSize) < 10.5) tiny.push(`${s.fontSize} "${e.textContent.trim().slice(0, 30)}" <${e.tagName.toLowerCase()}> in ${where(e)}`);
      if (/^(BUTTON|A)$/.test(e.tagName) && !say(e) && !e.title) mute.push(e.outerHTML.slice(0, 90));
      if (q.right > innerWidth + 3 && q.left < innerWidth && !e.closest("[data-radix-scroll-area-viewport]") && getComputedStyle(e.parentElement).overflowX === "visible") off.push(`${say(e)} <${e.tagName.toLowerCase()}> in ${where(e)} right ${Math.round(q.right)}`);
    }
    return { tiny, mute, off };
  });
  await p.close();
  return { ...r, bad };
}

for (const path of ["/builder/usage", "/mob", "/models", "/home", "/research", "/builder"]) {
  const r = await look(path);
  if (list) console.log(path, JSON.stringify(r, null, 1));
  if (path === "/builder/usage") check("/builder/usage asks for nothing that fails", r.bad.length === 0, r.bad.join(", "));
  if (path === "/mob" || path === "/models") check(`${path}: every key has a name`, r.mute.length === 0, r.mute[0]);
  if (path !== "/mob" && path !== "/models" && path !== "/builder/usage") check(`${path}: no words under 10.5 px`, r.tiny.length === 0, r.tiny.slice(0, 3).join(" | "));
  if (path === "/research") check("/research: nothing past the right edge", r.off.length === 0, r.off.slice(0, 3).join(" | "));
}
await b.close();
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
