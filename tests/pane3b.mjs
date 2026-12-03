#!/usr/bin/env node
/**
 * 🗂 PANE3b live (J, 3 Dec 01:45 and 01:58 markups):
 *   1. the action buttons (Dying, Hurt, Fall, Fight, Chase, Flee, Eat, Sleep) are one line and one height ("my buttons are
 *      messed up here": they wrapped to two lines at uneven heights in four fixed columns);
 *   2-5. Add a model: Ctrl-click chooses several, Shift-click a run, Ctrl-click again leaves one out, Add N puts them all into
 *      this sandbox ("I should be able to control select multiple and add them all"); a plain click still adds one.
 * With $SHOTS set, the looks round: the pane with the picker open in each of four looks (glass, craft, soft, flat).
 *
 *   node --import ../shared/pw-args.mjs tests/pane3b.mjs http://localhost:3376
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3376").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 900 s"); void browser.close(); process.exit(1); }, 900_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { for (const k of ["polio.sandbox.v1", "polio.sandbox.sizes.v1", "polio.sandbox.layout.v1", "polio.sandbox.tabs.v1", "polio.sandbox.folds.v1", "polio.sandbox.rail.v1"]) localStorage.removeItem(k); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const MAMMOTH = take("mammoth_r3_t2", "creatures/mammoth/mammoth_r3_t2.glb");
const ORB = take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb");
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [MAMMOTH, ORB]);
const st0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue()).catch(() => null);
check("0. The mammoth's sandbox opens with the spider", !!st0);
if (!st0) { clearTimeout(watchdog); await browser.close(); done(); process.exit(1); }
await page.waitForSelector("[data-pane-layout] [data-world-size]", { timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.evaluate(() => { localStorage.setItem("polio.sandbox.layout.v1", "tabs3"); localStorage.removeItem("polio.sandbox.tabs.v1"); window.dispatchEvent(new Event("polio:pane-layout")); });
await page.waitForSelector('[data-pane-layout="tabs3"]', { timeout: 20_000 }).catch(() => {});
await page.waitForTimeout(800);

/* 2 (fix): the action buttons (Dying, Hurt, Fall, Fight, …) all one line and one height */
await page.click('[data-fold-toggle="mind"], [data-pane-fold-toggle="mind"]').catch(() => {});
await page.waitForTimeout(500);
const acts = await page.evaluate(() => [...document.querySelectorAll("[data-pane-section] [data-scene]")].filter((b) => b.getClientRects().length).map((b) => ({ k: b.getAttribute("data-scene"), h: Math.round(b.getBoundingClientRect().height), one: b.scrollHeight <= b.clientHeight + 1 })));
check("1. The action buttons are one line and one height (they wrapped to two lines at uneven heights)", acts.length >= 6 && new Set(acts.map((a) => a.h)).size === 1 && acts.every((a) => a.one), JSON.stringify(acts));

/* 1: Add a model, Ctrl-click two colours, Add 2 */
const before = await page.evaluate(() => Number(document.querySelector("[data-sandbox-strip]")?.getAttribute("data-sandbox-strip") ?? 0));
await page.click("[data-sandbox-add]");
await page.waitForSelector("[data-mob-colour]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1500);
/* a species with at least three colours */
const sp = await page.evaluate(async () => {
  for (const b of document.querySelectorAll("[data-mob-species]")) {
    b.click(); await new Promise((r) => setTimeout(r, 300));
    if (document.querySelectorAll("[data-mob-colour]").length >= 3) return b.getAttribute("data-mob-species");
  }
  return null;
});
const tiles = page.locator("[data-mob-colour]");
await tiles.nth(0).click({ modifiers: ["Control"] });
await tiles.nth(2).click({ modifiers: ["Shift"] });
await page.waitForTimeout(300);
const chosen = await page.evaluate(() => ({ n: document.querySelectorAll("[data-mob-chosen]").length, add: document.querySelector("[data-mob-add-many]")?.getAttribute("data-mob-add-many"), open: !!document.querySelector("[data-sim-swap-list]") }));
check("2. Ctrl-click then Shift-click chooses the run of three, the picker stays open, Add 3 is offered", chosen.n === 3 && chosen.add === "3" && chosen.open, JSON.stringify({ sp, ...chosen }));
await tiles.nth(1).click({ modifiers: ["Control"] });
await page.waitForTimeout(200);
const two = await page.evaluate(() => document.querySelectorAll("[data-mob-chosen]").length);
check("3. Ctrl-click on a chosen one leaves it out", two === 2, `${two} chosen`);
if (SHOTS) {
  /* The looks round: the pane with the picker open and two chosen, the same crop each time. */
  for (const [k, l] of [["a", "glass"], ["b", "craft"], ["c", "soft"], ["d", "flat"]]) {
    await page.evaluate((v) => { localStorage.setItem("polio.sandbox.look.v1", v); window.dispatchEvent(new Event("polio:pane-layout")); }, l);
    await page.waitForTimeout(700);
    const box = await page.evaluate(() => { const r = document.querySelector("[data-sim-swap-list]").getBoundingClientRect(); return { x: Math.max(0, r.left - 12), y: Math.max(0, r.top - 8) }; });
    await page.screenshot({ path: `${SHOTS}/${k}-${l}.png`, clip: { x: box.x, y: box.y, width: 1280 - box.x, height: 760 - box.y }, timeout: 90_000, animations: "disabled", caret: "initial" }).catch((e) => console.log("picture not taken:", e.message.split("\n")[0]));
  }
  await page.evaluate(() => { localStorage.removeItem("polio.sandbox.look.v1"); window.dispatchEvent(new Event("polio:pane-layout")); });
}
await page.click("[data-mob-add-many]");
const after = await page.waitForFunction((b) => { const n = Number(document.querySelector("[data-sandbox-strip]")?.getAttribute("data-sandbox-strip") ?? 0); return n >= b + 2 ? n : null; }, before, { timeout: 120_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("4. Add 2 puts both into this sandbox (no new sandbox), and the picker closes", after === before + 2 && !(await page.$("[data-sim-swap-list]")), JSON.stringify({ before, after }));

/* a plain click still adds one and closes, as before */
await page.click("[data-sandbox-add]");
await page.waitForSelector("[data-mob-colour]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(800);
await page.locator("[data-mob-colour]").nth(0).click();
const one = await page.waitForFunction((b) => { const n = Number(document.querySelector("[data-sandbox-strip]")?.getAttribute("data-sandbox-strip") ?? 0); return n >= b ? n : null; }, before + 3, { timeout: 120_000, polling: 500 }).then((h) => h.jsonValue()).catch(() => null);
check("5. A plain click still adds just that one", one === before + 3, JSON.stringify({ one }));

const own = errors.filter((e) => !/Loading chunk .* failed/.test(e));
check("6. No page errors", !own.length, own.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
