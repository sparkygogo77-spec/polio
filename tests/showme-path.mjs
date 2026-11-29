/**
 * 👉 SHOWME (J, 23 Nov): a What's new line whose part sits in a closed panel
 * says where it lives on hover (and presses nothing); a press on the line runs
 * its `path` (here: the Agents key), the panel opens and the part is outlined.
 * The press does not clear the card.
 *
 *   node --import file:///<Pleo>/shared/pw-args.mjs tests/showme-path.mjs http://localhost:3161
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checker, feedOf, openOrbit, row } from "./rings-lib.mjs";
import { loadMerges } from "./lib/whats-new.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3161").replace(/\/$/, "");
const here = dirname(fileURLToPath(import.meta.url));
const merges = loadMerges();
const { check, done } = checker();
const J = (x) => JSON.stringify(x);

/* A line among the last three whose part lives in the Agents panel and that has a path: RINGS' colour keys. */
/* 📰 WHATSNEW (29 Nov): base moved on, so RINGS' line is no longer among the last three; search them all, newest first. */
const last = [...merges].sort((a, b) => b.merge - a.merge);
let key = null, item = null;
for (const m of last) m.added.forEach((a, i) => { if (!key && a.where === "[data-rings-filter]" && a.path?.length) { key = `${m.merge}+${i}`; item = a; } });
check("0. that line has a path and says where it lives", !!key && !!item?.in, J(item));

const feed = feedOf([row(1, "Kinds", "work", { code: "KINDS", colour: "blue" }), row(2, "Slim", "done", { code: "SLIM", colour: "green" })]);
const { browser, page, errors } = await openOrbit(BASE, feed);

/* Shut the panel, so the part is not on screen. */
await page.locator("[data-agents-key]").click();
await page.waitForSelector("[data-agents-left]", { state: "detached", timeout: 10000 }).catch(() => null);
check("1. the Agents panel is shut", (await page.locator("[data-agents-left]").count()) === 0 && (await page.locator("[data-rings-filter]").count()) === 0);

/* 📰 WHATSNEW: ask for RINGS' merge itself; the plain press shows only the last three. */
await page.evaluate((merge) => window.dispatchEvent(new CustomEvent("studio:whats-new", { detail: { merge } })), Number(key.split(/[+-]/)[0]));
await page.waitForSelector("[data-merge-news-card]", { timeout: 15000 });
const line = page.locator(`[data-merge-news-item="${key}"]`);
await line.hover();
await page.waitForTimeout(600);
const hov = await page.evaluate((key) => ({
  where: document.querySelector(`[data-merge-news-where="${key}"]`)?.textContent ?? null,
  spot: !!document.querySelector("[data-merge-news-spot]"),
  left: !!document.querySelector("[data-agents-left]"),
}), key);
check("2. hover says where it lives and that a press goes there", !!hov.where && hov.where.includes(item.in) && /press to go there/.test(hov.where), J(hov.where));
check("2. no outline yet, and hover opened nothing", !hov.spot && !hov.left, J(hov));

await line.click();
await page.waitForSelector("[data-rings-filter]", { timeout: 10000 }).catch(() => null);
await page.waitForTimeout(800);
const went = await page.evaluate((key) => {
  const spot = document.querySelector("[data-merge-news-spot]")?.getBoundingClientRect();
  const part = document.querySelector("[data-rings-filter]")?.getBoundingClientRect();
  return {
    left: !!document.querySelector("[data-agents-left]"),
    spot: document.querySelector("[data-merge-news-spot]")?.getAttribute("data-merge-news-spot") ?? null,
    around: !!(spot && part && spot.left <= part.left && spot.top <= part.top && spot.right >= part.right && spot.bottom >= part.bottom),
    tip: document.querySelector("[data-merge-news-tip]")?.textContent ?? null,
    card: !!document.querySelector("[data-merge-news-card]"),
    seen: localStorage.getItem("polio.whatsnew.merge"),
  };
}, key);
check("3. a press opens the Agents panel", went.left, J(went));
check("3. and outlines the part with its tip", went.spot === key && went.around && went.tip === (item.explain ?? item.words), J(went));
check("3. the card stays up (the press is 'take me there', not 'clear')", went.card);
await page.screenshot({ path: process.env.SHOT ?? join(here, "..", "showme-path.png") }).catch(() => {});

/* A second press with the panel already open presses nothing shut. */
await line.click();
await page.waitForTimeout(800);
check("4. pressing again leaves the panel open", (await page.locator("[data-agents-left]").count()) === 1);

await page.keyboard.press("Escape");
await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 3000 }).catch(() => null);
check("5. Escape clears it as before", (await page.locator("[data-merge-news]").count()) === 0);

check("no page errors", errors.length === 0, J(errors.slice(0, 3)));
await browser.close();
process.exit(done());
