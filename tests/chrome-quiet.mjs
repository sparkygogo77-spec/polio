#!/usr/bin/env node
/**
 * THE BUILDER STOPS TELLING HIM THINGS HE DID NOT ASK ABOUT (🤫 QUIET, J's Mark up, 18 Nov 2026).
 *
 *   7. "Needs a Vercel token…" beside Go live: "dont tell me this all the
 *      time only when im in the associated settings". Not in the top bar;
 *      the keys panel names the missing token in its own section.
 *   8. "Saved in this browser, 5:59 PM": never the sentence, and the icon
 *      only pops up when changes are made. The words stay in the tooltip.
 *   9. "This site is not on GitHub yet…" across the board: gone from the
 *      board; the repo menu (GitHub button) says "No repo of its own yet".
 *
 * Red on the base branch, green on claude/chrome-quiet.
 *
 *   npx next start -p 3197
 *   node tests/chrome-quiet.mjs http://127.0.0.1:3197
 */
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const BASE = process.argv[2] ?? "http://127.0.0.1:3197";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const J = (x) => JSON.stringify(x);
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const env = (s) => JSON.stringify({ state: s, version: 0 });
const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const words = { id: "n_words", pageId: "page_home", featureId: "prose", label: "", prompt: "", content: "Quiet words", data: "", x: 120, y: 120, w: 300, h: 60, groupId: null, options: {}, priority: "must", custom: false };

/* No keys anywhere: the server says none, GitHub and Vercel answer nothing. */
const open = async (nodes) => {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/https:\/\/api\.(vercel|github)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await page.route(/\/api\/keys\/status/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: J({ set: {} }) }));
  await page.route(/\/api\/studio\/(publish|deploy)(\?|$)/, (r) => r.request().method() === "GET" ? r.fulfill({ status: 200, contentType: "application/json", body: J({ configured: false, github: { configured: false } }) }) : r.continue());
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.evaluate(({ builds, doc }) => { localStorage.clear(); localStorage.setItem("builder.builds", builds); localStorage.setItem("builder.studio", doc); }, {
    builds: env({ projects: [{ id: "q1", name: "Quiet Site", updatedAt: Date.now(), nudged: true }], activeId: "q1" }),
    doc: env({ pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes }),
  });
  await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.__studioHistory, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  return { ctx, page };
};

/* 9. A new site with nothing on it and no repository. */
{
  const { ctx, page } = await open([]);
  check("no GitHub offer across the board of a new site", (await page.locator("[data-new-site-offer]").count()) === 0);
  await page.locator("[data-github-button]").first().click();
  await page.waitForTimeout(800);
  const line = await page.evaluate(() => document.querySelector("[data-repo-line]")?.textContent ?? null);
  check("the repo menu says the site has no repo yet", /No repo of its own yet/.test(line ?? ""), J(line));
  await ctx.close();
}

/* 7 and 8. A site with a part on it. */
{
  const { ctx, page } = await open([words]);
  /* 7: the token line. Wait for the keys check to finish first. */
  for (let i = 0; i < 40 && (await page.locator("header [data-go-live]").first().getAttribute("data-go-live-state")) === "checking"; i++) await page.waitForTimeout(250);
  const state = await page.locator("header [data-go-live]").first().getAttribute("data-go-live-state");
  const topNote = await page.evaluate(() => document.querySelector("header [data-go-live-why]")?.textContent ?? null);
  check("Go live is blocked with no keys, and the top bar says nothing beside it", state === "blocked" && topNote === null, `${state} ${J(topNote)}`);
  await page.locator("body").click({ position: { x: 5, y: 500 } }).catch(() => {});
  await page.keyboard.press("Control+Shift+K");
  await page.waitForTimeout(1200);
  const inKeys = await page.evaluate(() => [...document.querySelectorAll("[data-service] [data-go-live-why]")].map((e) => `${e.getAttribute("data-go-live-why")}: ${e.textContent}`));
  check("the keys panel names the Vercel token Go live needs", inKeys.some((t) => /^vercel: .*needs/.test(t)), J(inKeys));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);

  /* 8: the save line. */
  const line = page.locator("header [data-save-line]");
  const said = async () => line.evaluate((e) => ({ text: e.innerText.trim(), shown: e.getAttribute("data-save-shown"), op: getComputedStyle(e).opacity, label: e.getAttribute("aria-label") }));
  const idle = await said();
  check("the save line never shows the sentence", idle.text === "", J(idle));
  check("…and the icon is out of sight before any change", idle.shown === "0" && Number(idle.op) < 0.1, J(idle));
  await page.evaluate(() => window.__studioHistory.act("updateNode", "n_words", { content: "Quiet words, changed" }));
  await page.waitForTimeout(500);
  const after = await said();
  check("a change makes the icon show", after.shown === "1", J(after));
  check("…its words stay in the tooltip", /Saved in this browser|Saving/.test(after.label ?? ""), J(after.label));
  await page.waitForTimeout(4000);
  const later = await said();
  check("once saved, the icon goes away again", later.shown === "0" && /Saved in this browser/.test(later.label ?? ""), J(later));
  await ctx.close();
}

check("no page error", errors.length === 0, errors.join(" / "));
await browser.close();
const bad = results.filter((x) => !x).length;
console.log(`\n${bad ? `${bad} FAILED` : "all good"} — ${results.length - bad}/${results.length}`);
process.exit(bad ? 1 : 0);
