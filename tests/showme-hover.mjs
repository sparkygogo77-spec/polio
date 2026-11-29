/**
 * 👉 SHOWME (J, 23 Nov): hovering a line on the What's new card outlines its
 * part on screen, dims the rest and shows a small tip with its `explain`;
 * leaving puts everything back; nothing on the page is pressed by a hover.
 *
 * The Builder on the saved solface board with a stand-in Helper (rings-lib),
 * the coordinator panel open; the card is shown by the ⋯ What's new event
 * (the last few merges, which include RINGS' colour keys).
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/showme-hover.mjs http://localhost:3161
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { C25, checker, feedOf, openOrbit, row } from "./rings-lib.mjs";
import { loadMerges } from "./lib/whats-new.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3161").replace(/\/$/, "");
const here = dirname(fileURLToPath(import.meta.url));
const merges = loadMerges();
const { check, done } = checker();
const J = (x) => JSON.stringify(x);

/* A line among the last three merges whose part is on screen with the panel open: RINGS' colour keys. */
/* 📰 WHATSNEW (29 Nov): base moved on, so RINGS' line is no longer among the last three; search them all, newest first. */
const last = [...merges].sort((a, b) => b.merge - a.merge);
let key = null, item = null;
for (const m of last) m.added.forEach((a, i) => { if (!key && a.where === "[data-rings-filter]") { key = `${m.merge}+${i}`; item = a; } });
check("0. a merge has a line for a part on screen (RINGS' colour keys)", !!key, J(key));

const feed = feedOf([row(1, "Kinds", "work", { code: "KINDS", colour: "blue" }), row(2, "Slim", "done", { code: "SLIM", colour: "green" })]);
void C25;
const { browser, page, errors, shown } = await openOrbit(BASE, feed);
check("0. the coordinator panel and its Orbit are open", shown);

/* Count every press that reaches the page outside the card. */
await page.evaluate(() => {
  window.__presses = 0;
  document.addEventListener("click", (e) => { if (!(e.target instanceof Element && e.target.closest("[data-merge-news]"))) window.__presses++; }, true);
});
/* 📰 WHATSNEW: ask for RINGS' merge itself; the plain press shows only the last three. */
await page.evaluate((merge) => window.dispatchEvent(new CustomEvent("studio:whats-new", { detail: { merge } })), Number(key.split(/[+-]/)[0]));
const card = await page.waitForSelector("[data-merge-news-card]", { timeout: 15000 }).catch(() => null);
check("1. ⋯ What's new shows the card", !!card);

const line = page.locator(`[data-merge-news-item="${key}"]`);
await line.hover();
await page.waitForTimeout(500);
const on = await page.evaluate(({ key }) => {
  const spot = document.querySelector("[data-merge-news-spot]");
  const tip = document.querySelector("[data-merge-news-tip]");
  const part = document.querySelector("[data-rings-filter]")?.getBoundingClientRect();
  const s = spot?.getBoundingClientRect();
  return {
    spot: spot?.getAttribute("data-merge-news-spot"),
    around: !!(s && part && s.left <= part.left && s.top <= part.top && s.right >= part.right && s.bottom >= part.bottom),
    dim: spot ? getComputedStyle(spot).boxShadow : "",
    tip: tip?.textContent ?? null,
    tipBeside: (() => { const t = tip?.getBoundingClientRect(); return !!(t && s && (t.left >= s.right || t.right <= s.left || t.top >= s.bottom || t.bottom <= s.top)); })(),
    focus: document.querySelector(`[data-merge-news-item="${key}"]`)?.getAttribute("data-focus"),
  };
}, { key });
check("2. hover outlines the part where it sits", on.spot === key && on.around, J(on));
check("2. and dims everything else", /9999px/.test(on.dim), on.dim.slice(0, 60));
check("2. a small tip beside it says what it does (its explain)", on.tip === (item?.explain ?? item?.words) && on.tipBeside, J(on.tip));
await page.screenshot({ path: process.env.SHOT ?? join(here, "..", "showme-hover.png") }).catch(() => {});

/* Leave: back as it was. */
await page.mouse.move(800, 600);
await page.waitForTimeout(400);
const off = await page.evaluate(() => ({ spot: !!document.querySelector("[data-merge-news-spot]"), tip: !!document.querySelector("[data-merge-news-tip]"), card: !!document.querySelector("[data-merge-news-card]") }));
check("3. leaving the line takes the outline and the tip away", !off.spot && !off.tip, J(off));
check("3. and the card stays", off.card);

/* Keyboard focus does the same. */
await line.focus();
await page.waitForTimeout(300);
check("4. keyboard focus on the line outlines it too", (await page.locator("[data-merge-news-spot]").count()) === 1);
await page.locator("[data-merge-news-got]").focus();
await page.waitForTimeout(300);

/* Every line hovered in turn: nothing outside the card is pressed, the colour keys keep their state. */
const before = await page.evaluate(() => document.querySelector("[data-rings-filter]")?.outerHTML.length);
for (const l of await page.locator("[data-merge-news-item]").all()) { await l.hover(); await page.waitForTimeout(120); }
await page.mouse.move(800, 600);
await page.waitForTimeout(300);
const after = await page.evaluate(() => ({ presses: window.__presses, filter: document.querySelector("[data-rings-filter]")?.outerHTML.length, left: !!document.querySelector("[data-agents-left]") }));
check("5. hovering every line presses nothing on the page", after.presses === 0 && after.filter === before && after.left, J({ ...after, before }));

/* Got it still clears all. */
await page.locator("[data-merge-news-got]").click();
await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 3000 }).catch(() => null);
check("6. Got it clears it as before", (await page.locator("[data-merge-news]").count()) === 0);

check("no page errors", errors.length === 0, J(errors.slice(0, 3)));
await browser.close();
process.exit(done());
