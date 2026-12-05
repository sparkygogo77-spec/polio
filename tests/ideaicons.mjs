// 🧩 IDEAICONS: every idea is an icon box; check = green = queued. Dev server: URL_BASE=http://localhost:3432 node --import ../shared/pw-args.mjs tests/ideaicons.mjs
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pressLanes } from "../helper/server/lanes.ts";
import { checker } from "./header-lib.mjs";
import { ICONS, iconFor, ideasOf, pressText } from "../src/features/research/ideas/ideas.ts";
import { readDoc } from "../src/features/research/format.ts";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3432";
const { check, done } = checker();

const doc = readDoc({ id: "x", forUs: [{ text: "Build a leg rig" }], next: [{ question: "Which map?" }], sections: [{ id: "behave", claims: [{ text: "Odd thing" }] }] });
check("one idea per forUs, next and behave line", ideasOf(doc).map((i) => i.icon).join() === "SpiderLeg,Layers,Lightbulb");
check("hand table wins", iconFor("gapmap", "forUs", 3, "x") === "Layers" && Object.keys(ICONS).length === 8);
check("press words", pressText(ideasOf(doc)[0], false) === "Un-queue this idea (report x, For us idea 1): Build a leg rig");

const real = (await (await fetch(`${base}/api/research/spider-gait`, { signal: AbortSignal.timeout(180_000) })).json()).doc;
const ideas = ideasOf(readDoc(real));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(150_000);
const sent = [];
let up = true;
/* The Helper is stood in: nothing reaches J's real presses. */
await page.route(/127\.0\.0\.1:\d+|localhost:(?!3432)\d+/, (r) => {
  const head = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
  if (up && r.request().url().endsWith("/lanes/press")) { if (r.request().method() === "POST") sent.push(r.request().postDataJSON()); return r.fulfill({ status: 200, contentType: "application/json", headers: head, body: "{\"ok\":true}" }); }
  return r.fulfill({ status: 404, headers: head, body: "" });
});
const tile = page.locator('[data-ideas="report"] [data-idea="spider-gait:forUs:0"]');
const green = () => tile.evaluate((e) => getComputedStyle(e).backgroundColor);
try {
  await page.goto(`${base}/research/spider-gait`, { waitUntil: "load", timeout: 180_000 });
  await tile.waitFor({ timeout: 120_000 });
  check("one tile per idea", (await page.locator('[data-ideas="report"] [data-idea]').count()) === ideas.length, `${ideas.length}`);
  check("every tile has a picture and its words", await page.locator('[data-ideas="report"] [data-idea]').evaluateAll((els) => els.every((e) => e.querySelector("svg") && e.getAttribute("aria-label"))));
  await tile.focus();
  check("words show on focus", (await page.locator("[data-idea-words]").first().innerText()) === ideas[0].text);
  await page.keyboard.press("Space");
  await page.waitForFunction(() => !document.querySelector("[data-unsent]"));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(300);
  check("checked box is green", (await tile.getAttribute("aria-checked")) === "true" && (await green()) === "rgb(31, 157, 85)", await green());
  check("one press, right target and words", sent.length === 1 && sent[0].kind === "note" && sent[0].target === "idea-queue" && sent[0].text === pressText(ideas[0], true), JSON.stringify(sent));
  const dir = mkdtempSync(join(tmpdir(), "ideas-"));
  check("the real Helper code takes it", pressLanes(join(dir, "console-presses.json"), sent[0]).ok === true);
  rmSync(dir, { recursive: true, force: true });
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.reload();
  await tile.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-idea="spider-gait:forUs:0"]').getAttribute("aria-checked") === "true");
  check("survives reload, not sent twice", sent.length === 1);
  await tile.click();
  await page.waitForFunction(() => !document.querySelector("[data-unsent]"));
  check("un-check sends the un-queue", (await tile.getAttribute("aria-checked")) === "false" && sent.length === 2 && sent[1].text === pressText(ideas[0], false));
  up = false;
  await tile.click();
  await page.waitForTimeout(500);
  check("Helper off: kept, marked not sent", (await tile.getAttribute("data-unsent")) === "" && (await tile.innerText()).includes("not sent yet"));
  up = true;
  await page.goto(`${base}/research`, { waitUntil: "load", timeout: 180_000 });
  /* The library list is read once with a 3 s limit: a cold dev server can miss it, so load again. */
  for (let i = 0; i < 5 && !(await page.locator('[data-row="spider-gait"]').waitFor({ timeout: 20_000 }).then(() => true, () => false)); i++) await page.reload({ waitUntil: "load" });
  await page.locator('[data-ideas="all"] [data-idea-report="spider-gait"]').waitFor({ timeout: 120_000 });
  await page.waitForFunction(() => !document.querySelector("[data-unsent]"));
  check("it goes next time", sent.length === 3 && sent[2].text === pressText(ideas[0], true));
  check("home: queued report and idea first", (await page.locator('[data-ideas="all"] [data-idea]').first().getAttribute("data-idea")) === "spider-gait:forUs:0");
  if (process.env.SHOT) await page.locator('[data-ideas="all"]').screenshot({ path: process.env.SHOT.replace(".png", "-home.png") });
} catch (e) { check("ran through", false, e.message.slice(0, 600)); console.log(page.url(), JSON.stringify(await page.evaluate(() => ({ ls: Object.keys(localStorage), ideas: [...document.querySelectorAll("[data-ideas]")].map((e) => [e.dataset.ideas, e.checkVisibility(), e.querySelectorAll("[data-idea-report]").length]), tabs: [...document.querySelectorAll("[data-workspace-tab]")].map((e) => e.dataset.workspaceTab), rows: document.querySelectorAll("[data-row]").length, res: performance.getEntriesByType("resource").filter((r) => r.name.includes("research/")).slice(-14).map((r) => [r.name.split("research/")[1], Math.round(r.duration), r.responseStatus]) })))); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
