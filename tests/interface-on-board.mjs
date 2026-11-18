#!/usr/bin/env node
/**
 * 🧩 ONBOARD: AN INTERFACE BUILD LIVES ON THE REAL BOARD (J, 18 Nov 2026: "this seems like this is just rebuilding
 * what we already have for our boards, can we put our interfaces into a board yet??"; brief
 * handovers/open/interface-on-board-brief.md).
 *
 *   1. pressing an Interface card opens /builder, the build open on the board; what J made on the old
 *      /interface/<id> page is moved over once: each screen a picture part, each section a named part over it,
 *      its code file on the part;
 *   2. a section is selected, moved and renamed with the board's own tools, and undo takes the move back;
 *   3. Mark up works on it: a stroke across a section names that part;
 *   4. the add menu has Add a screen (the Builder's own) and Add a picture; Add a screen lays its parts under the rest;
 *   5. site-only tools are gone (Go live, Look, Motion, Capture);
 *   6. a reload keeps it; /interface/<id> opens the board; a site still opens as before, with its tools.
 *
 *   npx next start -p 3473          (a build of this branch)
 *   node tests/interface-on-board.mjs http://127.0.0.1:3473
 *
 * Covers: src/features/builds/store.ts, src/features/studio/interface/toBoard.ts, src/features/studio/interface/onBoard.ts,
 * src/features/studio/interface/InterfacePage.tsx, src/features/studio/index.ts, src/features/studio/page/side.tsx, src/features/studio/page/toolbar.tsx
 */
import { chromium } from "playwright-core";
import { readFileSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3473").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const shots = JSON.parse(readFileSync(new URL("../public/interface/screens.json", import.meta.url), "utf8"));
const builderShot = shots.screens.find((s) => s.id === "builder");
const tabs = builderShot.sections.find((s) => s.name === "Side tabs");

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));

const page1 = { id: "page_home", name: "Home", path: "/", prompt: "", scroll: "inherit" };
const node = (id) => ({ id, pageId: "page_home", featureId: "prose", label: id, prompt: "", content: id, data: "", x: 40, y: 40, w: 200, h: 40, groupId: null, options: {}, priority: "must", custom: false });
const doc = JSON.stringify({ state: { pages: [page1], activePageId: "page_home", groups: [], selection: [], threads: [], spaces: [], shapes: [], nodes: [node("n1")] }, version: 0 });
const NOW = Date.now();
/* What J made on the old page: the Builder screen, one section renamed. */
const old = {
  screens: [{ id: "scr_old", name: "Builder", from: "builder", mapId: "builder", picture: builderShot.picture, w: builderShot.w, h: builderShot.h,
    sections: builderShot.sections.map((s, i) => ({ id: `sec_${i}`, name: s === tabs ? "Tab buttons" : s.name, box: s.box, files: s.files, sure: s.sure })) }],
  portions: [],
};

await page.goto(`${BASE}/builds`, { waitUntil: "domcontentloaded" });
await page.evaluate(({ NOW, doc, old }) => {
  localStorage.clear();
  localStorage.setItem("builder.builds", JSON.stringify({ state: {
    projects: [
      { id: "a", name: "Sol face", updatedAt: NOW },
      { id: "ui", name: "Builder screens", updatedAt: NOW - 50e3, kind: "interface" },
    ],
    activeId: "a",
  }, version: 0 }));
  localStorage.setItem("builder.studio", doc);
  localStorage.setItem("builder.interface:ui", JSON.stringify(old));
}, { NOW, doc, old });
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state ?? {});
const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
/* Until the board has stopped fitting itself round the pictures as they arrive. */
const settle = async () => {
  await page.waitForSelector("[data-node-id]", { timeout: 30000 }).catch(() => {});
  const read = () => page.evaluate(() => [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`; }).join(";"));
  let was = await read();
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(500); const now = await read(); same = now === was ? same + 1 : 0; was = now; }
};

/* 1. The card opens the board. */
await page.goto(`${BASE}/builds`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator('[data-build-id="ui"] > *').first().click().catch(() => {});
await page.waitForURL(/\/builder(\/|$|\?)/, { timeout: 15000 }).catch(() => {});
check("pressing the Interface card opens the Builder", /^\/builder/.test(new URL(page.url()).pathname), page.url());
await settle();
check("the Interface is the open build", (await saved()).activeId === "ui");
let st = await store();
const shot = st?.nodes?.find((n) => n.featureId === "picture" && n.label === "Builder");
const secs = st?.nodes?.filter((n) => n.featureId === "box") ?? [];
check("its screen is a picture part on the board", !!shot && !!shot.picture?.id, JSON.stringify(st?.nodes?.map((n) => [n.featureId, n.label]).slice(0, 4)));
check("each section is a named part over its picture", secs.length === builderShot.sections.length && secs.every((s) => s.x >= shot.x && s.y >= shot.y && s.x + s.w <= shot.x + shot.w + 1 && s.y + s.h <= shot.y + shot.h + 1));
const tb = secs.find((s) => s.label === "Tab buttons");
check("what J renamed on the old page came over", !!tb);
check("a section keeps its code file on the part", tb?.source?.file === tabs.files[0].file && tb?.hooks?.["data-code"]?.startsWith(tabs.files[0].file) && tb?.hooks?.["data-sure"] === tabs.sure, JSON.stringify({ source: tb?.source?.file, hooks: tb?.hooks }));
const pic = await page.$eval(`[data-node-id="${shot?.id}"] img`, (i) => i.complete && i.naturalWidth > 0).catch(() => false);
check("the screen's picture shows on the board", pic);

/* 2. Select, move, rename, undo: the board's own tools. */
const el = page.locator(`[data-node-id="${tb?.id}"]`);
const box = await el.boundingBox().catch(() => null);
if (box) {
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(300);
  /* Pressed, it is picked; dragged, it moves: both the board's own. */
  const x0 = (await store())?.nodes?.find((n) => n.id === tb.id)?.x;
  await settle(); /* the press opens its panel, and the board fits the room left */
  const at = (await el.boundingBox()) ?? box;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2 + 60, at.y + at.height / 2 + 8, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const x1 = (await store())?.nodes?.find((n) => n.id === tb.id)?.x;
  check("a section can be picked and moved by dragging it", x1 > x0 + 10, `${x0} → ${x1}`);
  await page.evaluate(() => window.__studioHistory?.act?.("undo"));
  await page.waitForTimeout(300);
  const x2 = (await store())?.nodes?.find((n) => n.id === tb.id)?.x;
  check("undo takes the move back", x2 === x0, `${x1} → ${x2}`);
} else check("the renamed section is drawn on the board", false);
await page.evaluate((id) => window.__studioHistory?.act?.("updateNode", id, { label: "Tabs row" }), tb?.id);
await page.waitForTimeout(300);
check("a section can be renamed", (await store())?.nodes?.find((n) => n.id === tb?.id)?.label === "Tabs row");

/* 3. Mark up. */
const mb = page.locator("[data-markup-button]");
if (await mb.count()) {
  await mb.first().click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(600);
  const b = await el.boundingBox().catch(() => null);
  if (b) {
    await page.mouse.move(b.x + 3, b.y + b.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await page.mouse.move(b.x + b.width - 3, b.y + b.height / 2 + 1, { steps: 6 }); await page.mouse.up();
    await page.waitForTimeout(300);
  }
  const ed = await page.evaluate(() => window.__markup?.edits?.() ?? null);
  check("Mark up works on it: a stroke across a section names that part", !!ed?.some((e) => e.elements?.some((x) => x.nodeId === tb?.id)), JSON.stringify(ed?.map((e) => [e.kind, e.elements?.map((x) => x.nodeId)])).slice(0, 160));
  await page.locator("[data-markup-close]").first().click().catch(() => {});
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(400);
} else check("the Mark up button is on the board", false);

/* 4. The add menu. */
const frame = await page.locator("[data-frame]").boundingBox().catch(() => null);
st = await store();
const before = st?.nodes?.length ?? 0;
if (frame) {
  /* The ground beside the page is the board too: its right-click is the add menu, wherever the screens fill the page. */
  const sp = await page.evaluate(() => { const f = document.querySelector("[data-frame]").getBoundingClientRect(); for (const x of [f.left - 24, f.right + 24, f.left - 60]) for (let y = 120; y < innerHeight - 20; y += 40) { if (x < 10 || x > innerWidth - 10) continue; const t = document.elementFromPoint(x, y); if (t && !t.closest("[data-node-id], button, input, [role=menu], aside")) return [x, y]; } return null; });
  if (sp) {
    await page.mouse.click(sp[0], sp[1], { button: "right" });
    await page.waitForTimeout(400);
    const addScreen = page.getByRole("menuitem", { name: /^Add a screen/ });
    const addPicture = page.getByRole("menuitem", { name: /^Add a picture/ });
    check("the add menu offers Add a screen and Add a picture", (await addScreen.count()) === 1 && (await addPicture.count()) === 1);
    if (await addScreen.count()) {
      await addScreen.hover();
      await page.waitForTimeout(400);
      await page.getByRole("menuitem", { name: /^Models/ }).first().click().catch(() => {});
      await page.waitForTimeout(2500);
      const now = await store();
      const models = shots.screens.find((s) => s.id === "models");
      const added = now?.nodes?.slice(before) ?? [];
      const lowest = Math.max(0, ...(st?.nodes ?? []).map((n) => n.y + n.h));
      check("Add a screen puts that screen and its sections on the board, under the rest", added.length === models.sections.length + 1 && added[0]?.featureId === "picture" && added[0]?.y >= lowest && added.slice(1).every((n) => n.y >= added[0].y && n.y + n.h <= added[0].y + added[0].h + 1 && n.x + n.w <= added[0].x + added[0].w + 1), JSON.stringify(added.map((n) => [n.featureId, n.label, n.y])).slice(0, 200));
    }
    await page.keyboard.press("Escape").catch(() => {});
  } else check("a bare spot on the page to right-click", false);
}

/* 5. Site-only tools are gone. */
const gone = await page.evaluate(() => ({
  look: !!document.querySelector('[data-side-tab="look"]'), motion: !!document.querySelector('[data-side-tab="motion"]'),
  parts: !!document.querySelector('[data-side-tab="inspector"]'), capture: !!document.querySelector("[data-capture-site]"),
}));
check("Look and Motion are hidden for an Interface; Parts stays", !gone.look && !gone.motion && gone.parts, JSON.stringify(gone));
check("Capture a site is hidden for an Interface", !gone.capture);
const goLive = await page.getByRole("button", { name: /Go live|Publish|Update live site/i }).count();
check("Publish and Go live are hidden for an Interface", goLive === 0, String(goLive));

/* 6. Reload, the old address, and a site. */
await page.reload({ waitUntil: "networkidle" });
await settle();
st = await store();
check("a reload keeps it: renamed section and added screen", st?.nodes?.some((n) => n.label === "Tabs row") && st.nodes.filter((n) => n.featureId === "picture").length >= 2);
await page.goto(`${BASE}/interface/ui`, { waitUntil: "domcontentloaded" });
await page.waitForURL(/\/builder(\/|$|\?)/, { timeout: 15000 }).catch(() => {});
check("the old /interface/<id> address opens the board", /^\/builder/.test(new URL(page.url()).pathname), page.url());
await settle();
check("…without moving it over twice", ((await store())?.nodes ?? []).filter((n) => n.featureId === "picture" && n.label === "Builder").length === 1);

await page.goto(`${BASE}/builds`, { waitUntil: "networkidle" });
await page.waitForTimeout(800);
await page.locator('[data-build-id="a"] > button').first().click();
await page.waitForTimeout(1000);
check("a site card still switches to that site in place", (await saved()).activeId === "a" && /\/builds/.test(page.url()));
await page.goto(`${BASE}/builder`, { waitUntil: "networkidle" });
await settle();
st = await store();
const site = await page.evaluate(() => ({ look: !!document.querySelector('[data-side-tab="look"]'), motion: !!document.querySelector('[data-side-tab="motion"]') }));
check("the site opens as before, its own part and its Look and Motion tabs there", st?.nodes?.some((n) => n.id === "n1") && !st.nodes.some((n) => n.featureId === "picture") && site.look && site.motion, JSON.stringify(site));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);
