#!/usr/bin/env node
/**
 * WHAT CHANGED SINCE YOU LAST LOOKED (✨ NEWS, J, 18 Nov 2026).
 *
 * "a feature pop up everytime for everything that is added and removed in one
 * single clickable disappearing of those updates that are visually shown".
 *
 * Real presses only (no __studioHistory.act):
 *   1. a browser that has seen nothing opens the Builder: the card names the
 *      newest merges, added parts on screen glow with a "new" tag, a removed
 *      thing beside a part on screen shows as a ghost, the glows sweep in
 *      one after another (about 1 s for all);
 *   2. one press on the card clears all of it with a fade and marks them seen;
 *   3. a reload shows nothing;
 *   4. ⋯ › What's new shows the last few again; Got it clears;
 *   5. with reduced motion: just the card, nothing on the parts.
 *
 * Red on the base branch (no card), green on claude/whats-new.
 *
 *   npx next dev --webpack -p 3181
 *   node tests/merge-news.mjs http://localhost:3181
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = (process.argv[2] ?? "http://localhost:3181").replace(/\/$/, "");
const here = dirname(fileURLToPath(import.meta.url));
const merges = JSON.parse(readFileSync(join(here, "..", "src", "data", "whats-new.json"), "utf8")).merges.map((m) => m.merge).sort((a, b) => a - b);
const top = merges.at(-1);
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const J = (x) => JSON.stringify(x);
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];

const fresh = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, ...opts });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  /* A test browser keeps the news away unless it asks; this one asks, and has seen nothing. */
  await page.evaluate(() => { localStorage.setItem("polio.whatsnew.auto", "on"); localStorage.removeItem("polio.whatsnew.merge"); });
  return { ctx, page };
};
const reload = async (page) => {
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("[data-studio-root]", { timeout: 60000 });
};

{
  const { ctx, page } = await fresh();
  await reload(page);
  const card = await page.waitForSelector("[data-merge-news-card]", { timeout: 45000 }).catch(() => null);
  check("1. the card shows on load", !!card);
  const text = card ? await card.textContent() : "";
  check("1. it names the newest merges", text.includes(String(top)), J(text.slice(0, 80)));
  await page.waitForTimeout(1300);
  const marks = await page.evaluate(() => ({
    glows: [...document.querySelectorAll("[data-merge-news-glow]")].map((g) => {
      const r = g.getBoundingClientRect();
      return { key: g.getAttribute("data-merge-news-glow"), w: Math.round(r.width), h: Math.round(r.height), tag: g.textContent, delay: getComputedStyle(g).animationDelay, events: getComputedStyle(g).pointerEvents };
    }),
    ghosts: [...document.querySelectorAll("[data-merge-news-ghost]")].map((g) => g.getAttribute("data-merge-news-ghost")),
    lines: [...document.querySelectorAll("[data-merge-news-item]")].map((l) => l.getAttribute("data-kind")),
  }));
  check("1. at least one added part glows where it sits, with a 'new' tag", marks.glows.length > 0 && marks.glows.every((g) => g.w > 4 && g.h > 4 && g.tag?.includes("new")), J(marks.glows));
  check("1. the glows take no presses", marks.glows.every((g) => g.events === "none"));
  const delays = marks.glows.map((g) => parseFloat(g.delay.split(",")[0]) * (g.delay.includes("ms") ? 1 : 1000));
  check("1. they sweep in one after another, all within about a second", marks.glows.length < 2 || (delays[1] > delays[0] && Math.max(...delays) <= 1100), J(delays));
  check("1. the card lists what is not on screen and what went", marks.lines.includes("removed"), J(marks.lines));
  console.log(`       (${marks.glows.length} glows, ${marks.ghosts.length} ghosts, ${marks.lines.length} card lines)`);
  await page.screenshot({ path: process.env.SHOT ?? join(here, "..", "merge-news-1.png") }).catch(() => {});

  /* 2. one press on the card */
  await page.locator("[data-merge-news-card] > span").first().click();
  await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 3000 }).catch(() => null);
  const gone = await page.evaluate(() => ({ card: !!document.querySelector("[data-merge-news]"), seen: localStorage.getItem("polio.whatsnew.merge") }));
  check("2. one press clears everything", !gone.card);
  check("2. and marks the newest merge seen", gone.seen === String(top), J(gone.seen));

  /* 3. reload: nothing */
  await reload(page);
  await page.waitForTimeout(3500);
  check("3. a reload shows nothing", (await page.locator("[data-merge-news]").count()) === 0);

  /* 4. ⋯ › What's new */
  await page.locator("[data-toolbar-more]").first().click();
  await page.locator("[data-more-word='whats-new']").click();
  const again = await page.waitForSelector("[data-merge-news-card]", { timeout: 15000 }).catch(() => null);
  check("4. ⋯ What's new shows the last few again", !!again);
  await page.locator("[data-merge-news-got]").click();
  await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 3000 }).catch(() => null);
  check("4. Got it clears it", (await page.locator("[data-merge-news]").count()) === 0);
  await ctx.close();
}

{
  const { ctx, page } = await fresh({ reducedMotion: "reduce" });
  await reload(page);
  const card = await page.waitForSelector("[data-merge-news-card]", { timeout: 45000 }).catch(() => null);
  await page.waitForTimeout(600);
  const n = await page.evaluate(() => document.querySelectorAll("[data-merge-news-glow], [data-merge-news-ghost]").length);
  check("5. reduced motion: just the card", !!card && n === 0, J({ card: !!card, n }));
  await ctx.close();
}

check("no page errors", errors.length === 0, J(errors.slice(0, 3)));
await browser.close();
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} passed`);
process.exit(pass === results.length ? 0 : 1);
