/**
 * 🗂️ SIDEPAGE (J, 26 Nov 2026): the side panel's settings live in a Settings page that wears the coordinator column's
 * frame and glowing boxes, and the old side panel design is gone.
 *
 *   1. the page is there, framed like a docked coordinator column (rim, head band), named "Settings", and is not a
 *      coordinator: no chats, no column of a coordinator's, no line to type on;
 *   2. the old design is gone: no strip of six blue pieces, no void column of its own (the page is see-through, on
 *      the board's one nebula);
 *   3. the six groups are keys in its head, each reaching the panel it always reached (System inside Site);
 *   4. every group's controls are there and one in each works;
 *   5. every group's sections are boxes in the page's colour;
 *   6. one key (the bar's toggle) puts it away and brings it back; its edge still drags.
 *
 * Red on base at 1, 2 and 5 (there is no Settings page there).
 *
 *   node tests/sidepage.mjs [url] [board]
 */
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const BOARD = process.argv[3] ?? "solface";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await openBoard(page, BASE, BOARD);
await page.waitForTimeout(3500);

const pg = page.locator("[data-settings-page]");
const side = page.locator("[data-side-panel]");
const count = (sel, root = side) => root.locator(sel).count();
const seen = (sel) => side.locator(sel).first().isVisible().catch(() => false);
const key = async (id) => { await page.locator(`[data-side-tab="${id}"]`).first().click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(700); };
const attr = (loc, name) => loc.getAttribute(name, { timeout: 3000 }).catch(() => null);

/* 1. The page, in the column's frame, and not a coordinator. */
check("the Settings page stands where the side panel stood", (await pg.count()) === 1 && (await pg.first().isVisible().catch(() => false)));
check("it is the thing the board finds the side panel by", (await pg.evaluate((el) => el.hasAttribute("data-side-panel"), null, { timeout: 3000 }).catch(() => false)) === true);
check("it wears the column's rim and a head band", (await count(".coord-rim", pg)) === 1 && (await count("[data-themed-head]", pg)) === 1);
check("its head says Settings", ((await pg.locator("[data-settings-name]").textContent({ timeout: 3000 }).catch(() => "")) ?? "").trim() === "Settings");
check("it is not a coordinator: no chats, no column, no line to type on",
  (await pg.count()) === 1 && (await count("[data-manager-pane], [data-manager-column], [data-manager-terminal], [data-line-queue]", pg)) === 0 && (await page.locator("[data-agents-left]").count()) === 0);

/* 2. The old design is gone. */
const old = await page.evaluate(() => {
  const el = document.querySelector("[data-side-panel]");
  const strip = document.querySelector("[data-side-tabs]");
  const cs = el ? getComputedStyle(el) : null;
  return { grid: strip ? getComputedStyle(strip).borderTopWidth !== "0px" || getComputedStyle(strip.querySelector("[data-side-tab]")).backgroundColor.includes("oklch(0.74") : false, ground: cs ? cs.backgroundImage : "?", colour: cs ? cs.backgroundColor : "?", border: cs ? cs.borderRightWidth : "?" };
});
check("no strip of six blue pieces", old.grid === false);
check("no void column of its own: it stands on the board's nebula", old.ground === "none" && /rgba\(0, 0, 0, 0\)|transparent/.test(old.colour) && old.border === "0px", JSON.stringify(old));
check("one ground under the page and the board", (await page.locator("[data-workspace-ground]").count()) === 1 && (await page.evaluate(() => {
  const g = document.querySelector("[data-workspace-ground]").getBoundingClientRect(), p = document.querySelector("[data-settings-page]").getBoundingClientRect();
  return g.left <= p.left + 1 && g.right > p.right + 100;
}).catch(() => false)));

/* 3. Six keys, each reaching its panel. */
const words = await page.locator("[data-side-tabs] [role=radio]").evaluateAll((ts) => ts.map((t) => `${t.getAttribute("aria-label")}:${t.querySelector("[data-tab-word]")?.textContent ?? ""}`));
check("six keys, each saying its word", words.join(" ") === "Parts:Parts Look:Look Motion:Motion Pages:Pages Site:Site Draw:Draw", words.join(" "));
const REACH = { inspector: "[data-element-list]", look: "[data-look-panel]", motion: "[data-motion-panel]", pages: '[data-ctx="studio-brief"]', format: "[data-format-panel]", pictures: "[data-render-panel]" };

/* 4 and 5. Each group: what it held, and its sections as boxes. */
const HOLDS = {
  look: ["[data-site-colours]", "[data-layer-list]", "[data-randomize-theme]", "[data-saved-palettes]", "[data-place-light]", "[data-light-open]"],
  inspector: ["[data-page-summary]", "[data-parts-list]", '[data-fold="page-prompt"]'],
  motion: ['[data-see-on-shelf="motion"]', "[data-moving-parts]", "[data-move-kind]", "[data-motion-crates]"],
  pages: ["[data-shared-card]", '[data-link-preview="site"]', '[data-ctx="studio-page"]'],
  format: ["[data-site-tabs]", '[data-format-section="whole-site"]', '[data-format-section="brief"]'],
  pictures: ["[data-pictures-for]", "[data-render-image]", '[data-render-row="model"]', "[data-render-inputs]", '[data-render-row="ratio"]'],
};
const boxes = () => page.evaluate(() => {
  const body = document.querySelector("[data-settings-body]");
  if (!body) return 0;
  return [...body.querySelectorAll("*")].filter((el) => { const c = getComputedStyle(el); return c.borderTopWidth === "2px" && c.borderTopColor === "rgb(111, 116, 255)" && c.borderTopLeftRadius === "8px"; }).length;
});
for (const [id, sel] of Object.entries(REACH)) {
  await key(id);
  check(`${id}: its key lights and its panel shows`, (await seen(sel)) && (await attr(page.locator(`[data-side-tab="${id}"]`), "data-state")) === "on");
  const missing = [];
  for (const h of HOLDS[id]) if (!(await count(h))) missing.push(h);
  check(`${id}: what it held is here`, missing.length === 0, missing.join(" "));
  const n = await boxes();
  check(`${id}: its sections are boxes in the page's colour`, n >= 1, `${n} boxes`);
}

/* One control in each group does its work. */
const press = (loc) => loc.click({ timeout: 4000 }).catch(() => {});
await key("look");
await press(side.locator("[data-light-open]").first()); await page.waitForTimeout(500);
check("look: Lamp, shadows and colour opens", (await count("[data-light-group]")) >= 1);
await key("motion");
{
  const kinds = side.locator("[data-move-kind]");
  const tall = () => kinds.first().evaluate((el) => el.getBoundingClientRect().height, null, { timeout: 3000 }).catch(() => 0);
  const was = await tall();
  await press(kinds.first().locator("button").first()); await page.waitForTimeout(500);
  check("motion: a kind of moving part unfolds", was > 0 && (await tall()) > was + 10, `${was} then ${await tall()}`);
}
await key("pages");
{
  await side.locator('[data-ctx="studio-brief"] input').first().fill("Sidepage check", { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(400);
  await key("look"); await key("pages");
  check("pages: the site's name is typed and kept", (await side.locator('[aria-label="Site name"]').inputValue({ timeout: 3000 }).catch(() => "")) === "Sidepage check");
}
await key("format");
{
  const sw = side.locator('[data-format-section="whole-site"] [role=switch]').first();
  const was = await attr(sw, "aria-checked");
  await press(sw); await page.waitForTimeout(400);
  check("site: a whole-site feature switches", was !== null && (await attr(sw, "aria-checked")) !== was);
  await press(side.locator('[data-site-tab="system"]')); await page.waitForTimeout(700);
  check("site: System is one press inside it, its sections glowing boxes", (await seen("[data-system-panel]")) && (await count("[data-part-section]:not([data-inside]):not([data-themed-box])")) === 0 && (await attr(page.locator('[data-side-tab="format"]'), "data-state")) === "on");
}
await key("pictures");
{
  const say = side.locator("[data-render-panel] textarea").first();
  await say.fill("a small green frog", { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(200);
  check("draw: the prompt takes words", (await say.inputValue({ timeout: 3000 }).catch(() => "")) === "a small green frog");
}
await key("inspector");
{
  await press(side.locator("[data-parts-list] [data-part-row], [data-parts-list] [role=button], [data-parts-list] button").first()); await page.waitForTimeout(900);
  const ids = await side.locator("[data-themed-box][data-part-section]").evaluateAll((s) => s.map((x) => x.getAttribute("data-part-section")));
  check("parts: a picked part's sections are glowing boxes", ["content", "place", "look", "more"].every((i) => ids.includes(i)), ids.join(" "));
  const head = side.locator('[data-part-section="place"] > [data-section-head]');
  const was = await attr(head, "aria-expanded");
  await press(head); await page.waitForTimeout(300);
  check("parts: a box folds with one press on its head", was !== null && (await attr(head, "aria-expanded")) !== was);
  await press(head);
}

/* 6. One key, and the edge. */
check("its edge is there to drag", (await count("[data-side-edge]", pg)) === 1);
const toggle = page.locator('[aria-label="Toggle the side panel"]');
await press(toggle); await page.waitForTimeout(400);
const gone = (await page.locator("[data-side-panel]").count()) === 0;
await press(toggle); await page.waitForTimeout(400);
check("the bar's key puts it away and brings it back", gone && (await page.locator("[data-settings-page]").count()) === 1);
check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));

await browser.close();
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);
