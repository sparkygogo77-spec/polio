#!/usr/bin/env node
/**
 * A PROJECT HOLDS EVERY KIND OF BUILD, NOT JUST SITES (J, 17 Nov 2026).
 *
 *   1. builds saved before kinds load as sites, unchanged, and the page
 *      has no projects until one is made;
 *   2. New project makes a project; Move to project puts Sol face in it;
 *      a reload keeps it there; dragging a card in works too; removing the
 *      project leaves its builds in none;
 *   3. New build → Interface makes a card of that kind beside the rest:
 *      no Publish, Go live, "changed since published", Export or Switch,
 *      a plain kind picture, and the open site stays the open site;
 *   4. the "soon" chips make an empty build of their kind; a Model card
 *      goes to the Models page;
 *   5. no page errors.
 *
 *   npx next start -p 3417
 *   node tests/project-kinds.mjs http://127.0.0.1:3417
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3417").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const node = (id) => ({ id, pageId: "page_home", featureId: "prose", label: id, prompt: "", content: id, data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node("n1")] }, version: 0 });
const NOW = Date.now();

/* Three sites saved the way every browser saved them before kinds: no kind, no groups. */
await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate(({ NOW, doc }) => {
  localStorage.clear();
  localStorage.setItem("builder.builds", JSON.stringify({ state: {
    projects: [
      { id: "a", name: "Sol face", updatedAt: NOW, live: { url: "https://solface.vercel.app/", at: NOW - 3600e3 }, published: { at: NOW - 3600e3, repo: "j/solface", branch: "main" }, repo: { owner: "j", name: "solface", branch: "main" } },
      { id: "b", name: "Mochi", updatedAt: NOW - 100e3 },
      { id: "c", name: "Sunkcoin", updatedAt: NOW - 200e3 },
    ],
    activeId: "a",
  }, version: 0 }));
  localStorage.setItem("builder.studio", doc);
  localStorage.setItem("builder.doc:b", doc);
  localStorage.setItem("builder.doc:c", doc);
}, { NOW, doc });
const open = async () => { await page.goto(`${BASE}/builds`, { waitUntil: "networkidle" }); await page.waitForTimeout(800); };
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state ?? {});
const card = (id) => page.locator(`[data-build-id="${id}"]`);
await open();

/* 1. Old builds read as sites. */
{
  const kinds = await page.locator("[data-build-id]").evaluateAll((els) => els.map((e) => e.getAttribute("data-build-kind")));
  check("builds saved before kinds load as sites, all three", kinds.length === 3 && kinds.every((k) => k === "site"), kinds.join(", "));
  check("…with their status, live link and Switch as before", (await card("a").locator("[data-card-live]").count()) === 1 && (await page.locator("[data-site-status]").count()) === 3);
  check("no projects yet: nothing grouped", (await page.locator("[data-project-group]").count()) === 0);
  const st = await saved();
  check("nothing in storage was rewritten with a kind", st.projects.every((p) => p.kind === undefined), JSON.stringify(st.projects.map((p) => p.kind)));
}

/* 2. A project, Sol face moved into it, kept over a reload. */
{
  await page.locator("[data-builds-new-project]").click();
  await page.waitForSelector("[data-project-group]", { timeout: 5000 }).catch(() => {});
  check("New project makes a project on the page", (await page.locator("[data-project-group]").count()) === 1);
  await card("a").locator("[data-card-move]").click();
  await page.waitForSelector('[data-move-menu="a"]', { timeout: 5000 }).catch(() => {});
  await page.locator('[data-move-menu="a"] [data-move-to]').first().click();
  await page.waitForTimeout(300);
  check("Move to project puts Sol face in it", (await page.locator('[data-project-group] [data-build-id="a"]').count()) === 1);
  await open();
  check("after a reload Sol face is still in the project", (await page.locator('[data-project-group] [data-build-id="a"]').count()) === 1);
  const st = await saved();
  check("…kept in storage: one project, Sol face naming it", st.groups?.length === 1 && st.projects.find((p) => p.id === "a")?.group === st.groups[0].id, JSON.stringify(st.groups));
  check("…and the open site is still Sol face", st.activeId === "a");

  /* Rename it. */
  await page.locator("[data-project-name]").dblclick();
  await page.locator("[data-project-name-input]").fill("Coins");
  await page.keyboard.press("Enter");
  check("a project can be renamed", (await page.locator("[data-project-name]").innerText()) === "Coins");

  /* Drag Mochi in. */
  /* DOCK (17 Nov 2026): with the panel on the right the cards stand one to a row at 1440, so the project and Mochi are
   * not both in a 1000-tall window: scroll to where the project's foot and Mochi both show, and drop on the foot. */
  const gBox = await page.evaluate(() => { const r = document.querySelector("[data-project-group]").getBoundingClientRect(); return { bottom: r.bottom + scrollY, h: r.height }; });
  await page.evaluate((y) => window.scrollTo(0, y), Math.max(0, gBox.bottom - 120));
  await card("b").dragTo(page.locator("[data-project-group]"), { targetPosition: { x: 60, y: gBox.h - 40 } });
  await page.waitForTimeout(300);
  check("dragging a card onto a project puts it there", (await page.locator('[data-project-group] [data-build-id="b"]').count()) === 1);
}

/* 3. New build → Interface. */
{
  const before = (await saved()).projects.length;
  await page.locator('[data-start-row] [data-start="interface"]').click();
  await page.waitForTimeout(500);
  const st = await saved();
  const made = st.projects.find((p) => p.kind === "interface");
  check("Interface makes a build of that kind", st.projects.length === before + 1 && !!made, `${st.projects.length} builds`);
  check("…and the open site stays the open site", st.activeId === "a");
  const c = made ? card(made.id) : page.locator("nothing");
  check("its card is on the page, as an Interface", (await c.count()) === 1 && (await c.getAttribute("data-build-kind")) === "interface");
  check("…with no Go live, no changed-since-published, no status or Export line", (await c.locator("[data-card-live], [data-card-changes], [data-site-status], [data-status-export]").count()) === 0);
  check("…no Switch, Open, backup or Preview", (await c.getByRole("button", { name: /^(Switch|Open)$/ }).count()) === 0 && (await c.locator("[data-card-backup], [data-card-preview], [data-card-compare]").count()) === 0);
  check("…a plain kind picture, not a site thumbnail", (await c.locator('[data-kind-thumb="interface"]').count()) === 1);
  /* 🔎 BOARDCHECK (22 Nov): the card said "Screens and sections come next" after they had come, and its picture did not look pressable. */
  const says = (await c.locator("[data-card-kind-says]").textContent().catch(() => "")) ?? "";
  check("…its words say what it is now and how to open it (nothing \"comes next\")", !/come next/i.test(says) && /press the picture/i.test(says), says);
  check("…and its picture reads as a door (a pointer over it)", (await c.locator('[data-card-kind-door="interface"]').evaluate((e) => getComputedStyle(e).cursor).catch(() => "")) === "pointer");
  check("…and it can go in a project too", (await c.locator("[data-card-move]").count()) === 1);
  check("the Repos column lists sites only", (await page.locator("[data-repo-row]").count()) === 3);
}

/* 4. The "soon" chips. */
{
  for (const k of ["files", "button", "model"]) await page.locator(`[data-start-soon="${k}"]`).click();
  await page.waitForTimeout(400);
  const st = await saved();
  check("Files, Button and Model each make an empty build of their kind", ["files", "button", "model"].every((k) => st.projects.some((p) => p.kind === k)), st.projects.map((p) => p.kind ?? "site").join(", "));
  const model = st.projects.find((p) => p.kind === "model");
  check("a Model card goes to the Models page", (await card(model.id).locator('a[href="/models"]').count()) >= 1);
  await open();
  check("after a reload every kind is still its kind", (await page.locator('[data-build-kind="interface"], [data-build-kind="files"], [data-build-kind="button"], [data-build-kind="model"]').count()) === 4);
}

/* Removing a project keeps its builds. */
{
  await page.locator("[data-project-remove]").click();
  await page.waitForTimeout(300);
  const st = await saved();
  check("removing a project leaves its builds, in no project", st.groups.length === 0 && st.projects.length === 7 && st.projects.every((p) => !p.group) && (await page.locator('[data-builds-list] [data-build-id="a"]').count()) === 1);
}

check("no page errors on the Builds page", errors.length === 0, errors.join(" | ").slice(0, 200));

await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
