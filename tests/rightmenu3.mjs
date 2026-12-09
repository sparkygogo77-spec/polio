#!/usr/bin/env node
/**
 * 🖱 RIGHTMENU3 (J, 9 Dec 2026): the right-click wheel's Looks and Font, as J marked them.
 *
 *   1. The wheel's second level is the first level's blue (no green), and its pop-ups wear the same blue.
 *   2. Font is on every part's Looks; its pop-up (rebuilt) sets the weight on the part and on every part of the same kind.
 *   3. Open, a clear sheet holds the screen: nothing under the wheel takes a hover or a press; a click off it closes it.
 *   4. Looks opens straight onto the colour spectrum (the Hue pop-up), and the Looks piece wears the part's own look.
 *   5. The tray's actions are icon keys in the menu, there without a hover; Ctrl + scroll sends the part forward or back.
 *   6. One part of a pick that just landed is read alone (`readsFor`), a picked pane with everything on it.
 *
 *   npx next dev --webpack -p 3712
 *   node tests/rightmenu3.mjs http://localhost:3712 [shots-dir]
 *
 * Covers: src/features/studio/radial/RadialMenu.tsx, WheelPopup.tsx, IconTray.tsx, partLook.ts, selectionEdit.ts, popupPlace.ts
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { openBoard } from "./lib/board.mjs";

const req = createRequire(import.meta.url);
const { chromium } = req("playwright-core");
const BASE = (process.argv[2] ?? "http://localhost:3712").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fail = 0;
const check = (name, ok, extra = "") => { if (ok !== true) fail++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${extra ? `: ${extra}` : ""}`); };
const shot = async (name, box) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, ...(box ? { clip: box } : {}) }); };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await openBoard(page, BASE, "solface");

/* Two parts of one kind side by side, both small enough to sit in view: the test's own, so the kind is known. */
const pair = await page.evaluate(() => {
    const nodes = window.__studioNodes?.() ?? [];
  const seen = nodes.map((n) => ({ n, r: document.querySelector(`[data-node-id="${CSS.escape(n.id)}"]`)?.getBoundingClientRect() }))
    .filter(({ r }) => r && r.width > 60 && r.height > 24 && r.width < 500 && r.top > 80 && r.bottom < innerHeight - 120 && r.left > 300 && r.right < innerWidth - 300)
    /* The part a right-click at its middle lands on is itself (nothing over it), of one kind with a second part. */
    .filter(({ n, r }) => document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("[data-node-id]")?.getAttribute("data-node-id") === n.id);
  const a = seen.find(({ n }) => nodes.some((m) => m.id !== n.id && m.featureId === n.featureId && m.pageId === n.pageId && m.label !== "frame"));
  const b = a ? nodes.find((m) => m.id !== a.n.id && m.featureId === a.n.featureId && m.pageId === a.n.pageId) : null;
  return { ids: a && b ? [a.n.id, b.id] : [], box: a ? { x: a.r.x, y: a.r.y, w: a.r.width, h: a.r.height } : null };
});
check("the board has a part in view to right-click", !!pair.box, JSON.stringify(pair));
const [aId, bId] = pair.ids;
/* Make the two the same kind ("Said: …"), as two lines of one chat pane are. */
await page.evaluate(([a, b]) => { const act = window.__studioHistory.act; act("updateNode", a, { label: "Said: one" }); act("updateNode", b, { label: "Said: two" }); }, [aId, bId]);
const node = (id) => page.evaluate((i) => (window.__studioNodes?.() ?? []).find((n) => n.id === i) ?? null, id);
const at = [pair.box.x + pair.box.w / 2, pair.box.y + pair.box.h / 2];

/* ---- open ---- */
await page.mouse.click(at[0], at[1], { button: "right" });
await page.locator("[data-radial] [data-shard='look']").waitFor({ timeout: 15_000 });
await page.waitForTimeout(400);
const wheelBox = await page.evaluate(() => { const r = document.querySelector("[data-menu-lock]")?.getBoundingClientRect(); return r ? { x: r.x - 190, y: r.y - 180, width: 400, height: 470 } : null; });
await shot("1-wheel", wheelBox);

/* 3. the sheet: what is under the pointer beside the wheel is the sheet, not the board */
const under = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.hasAttribute("data-radial-catch") ? "sheet" : e?.closest("[data-node-id]") ? "part" : e?.tagName; }, [40, 450]);
check("open, a sheet holds the screen: nothing under the wheel hovers or selects", under === "sheet", under);

/* 5. icon keys, no hover */
const keys = await page.evaluate(() => [...document.querySelectorAll("[data-icon-tray] [data-tray-item]")].map((b) => ({ id: b.getAttribute("data-tray-item"), shown: b.getBoundingClientRect().width > 20, words: (b.textContent ?? "").trim().length })));
check("the tray's actions are icon keys in the menu, shown without a hover", keys.length > 4 && keys.every((k) => k.shown && k.words === 0), keys.map((k) => k.id).join(" "));
const order = () => page.evaluate((i) => (window.__studioNodes?.() ?? []).findIndex((n) => n.id === i), aId);
const was = await order();
await page.keyboard.down("Control");
await page.mouse.move(at[0] + 230, at[1]);
await page.mouse.wheel(0, 120);
await page.keyboard.up("Control");
await page.waitForTimeout(300);
const now = await order();
check("Ctrl + scroll down sends the part back one", was > 0 ? now === was - 1 : now === was, `${was} → ${now}`);
check("the menu stays open after Ctrl + scroll", (await page.locator("[data-radial] [data-shard='look']").count()) === 1);

/* 4. the Looks piece wears the part's own look */
const worn = await page.evaluate(() => { const w = document.querySelector("[data-worn='look']"); return w ? getComputedStyle(w).backgroundColor || getComputedStyle(w).backgroundImage : null; });
check("the Looks piece wears what was right-clicked", !!worn, String(worn));

/* 1 + 4. Looks: the second level in blue, Hue's spectrum open on its own */
await page.locator("[data-radial] [data-shard='look']").click();
await page.locator("[data-wheel-popup='hue']").waitFor({ timeout: 8000 }).catch(() => {});
check("Looks opens straight onto the colour spectrum", (await page.locator("[data-wheel-popup='hue'] [data-popup-slider='Hue']").count()) === 1);
const fills = await page.evaluate(() => [...document.querySelectorAll("[data-radial-panel] path[data-shard]")].map((p) => p.getAttribute("fill")));
check("the second level is the first level's blue, no green", fills.length >= 4 && fills.every((f) => / 205\)$/.test(f ?? "")), fills.join(" | "));
const frame = await page.evaluate(() => { const t = document.querySelector("[data-wheel-popup='hue'] [data-popup-title]"); return t ? getComputedStyle(t).backgroundColor : null; });
check("the Hue pop-up wears the wheel's blue", !!frame && frame !== "rgba(0, 0, 0, 0)", String(frame));
await shot("4-looks-hue", { x: 0, y: 0, width: 1400, height: 900 });

/* 2. Font on Looks, rebuilt; a weight reaches the part and its kind */
check("Font is on Looks", (await page.locator("[data-radial-panel] [data-shard='font']").count()) === 1);
await page.locator("[data-radial-panel] [data-shard='font']").click();
await page.locator("[data-wheel-popup='font']").waitFor({ timeout: 8000 });
await page.locator("[data-wheel-popup='font'] [data-popup-key='Weight 700']").click();
await page.waitForTimeout(400);
const [na, nb] = [await node(aId), await node(bId)];
check("a weight sets the part's font", na?.font?.weight === 700, JSON.stringify(na?.font));
check("…and every part of the same kind", nb?.font?.weight === 700, JSON.stringify(nb?.font));
await page.locator("[data-wheel-popup='font'] [data-font-family='monospace']").click();
await page.waitForTimeout(300);
check("a family chip sets the family", (await node(aId))?.font?.family === "monospace");
await shot("2-font", { x: 0, y: 0, width: 1400, height: 900 });

/* 3. a click off it closes it */
await page.mouse.click(30, 880);
await page.waitForTimeout(400);
check("a click off the menu closes it", (await page.locator("[data-radial] [data-shard]").count()) === 0);

/* 6. a landing selects all it brought; a right-click on one of its parts reads that part alone */
const reads = await page.evaluate(async ([a, b]) => {
  const act = window.__studioHistory.act;
  /* a (the one in view) is a part of the pick b, which landed with it, both selected */
  act("updateNode", b, { hooks: { "data-pick-key": "pkTEST" } });
  act("updateNode", a, { hooks: { "data-in": "pkTEST" } });
  act("setSelection", [a, b]);
  return true;
}, [aId, bId]);
await page.mouse.click(at[0], at[1], { button: "right" });
await page.waitForTimeout(500);
const sel1 = await page.evaluate(() => [...document.querySelectorAll("[data-node-id][data-picked]")].map((e) => e.getAttribute("data-node-id")).filter((v, i, a) => a.indexOf(v) === i));
check("one part of a pick that just landed is read alone", reads && JSON.stringify(sel1) === JSON.stringify([aId]), JSON.stringify(sel1));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
await page.waitForTimeout(300);
/* now a is the picked piece (a whole pane) and b is on it */
await page.evaluate(([a, b]) => { const act = window.__studioHistory.act; act("updateNode", a, { hooks: { "data-pick-key": "pkTEST2" } }); act("updateNode", b, { hooks: { "data-in": "pkTEST2" } }); act("setSelection", []); }, [aId, bId]);
await page.mouse.click(at[0], at[1], { button: "right" });
await page.waitForTimeout(500);
const sel2 = await page.evaluate(() => [...document.querySelectorAll("[data-node-id][data-picked]")].map((e) => e.getAttribute("data-node-id")).filter((v, i, a) => a.indexOf(v) === i));
check("a picked pane is read with everything on it", JSON.stringify([...(sel2 ?? [])].sort()) === JSON.stringify([aId, bId].sort()), JSON.stringify(sel2));

check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
process.exit(fail ? 1 : 0);
