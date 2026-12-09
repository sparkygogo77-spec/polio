#!/usr/bin/env node
/**
 * 🧰 SANDPANELS live (J, 9 Dec): the sandbox's panels as icons at its top left.
 *   1. every panel has its own icon at the top left; with none open the right-hand column is gone;
 *   2. an icon opens its panel (with a head and ×), a second press shuts it; two open panels share the column;
 *   3. the Rage Bull lab and the animation map open over the sandbox's left side; nothing on screen overlaps;
 *   4. a verdict pressed in the sandbox stays lit;
 *   5. a clip pressed in Clips plays on a loop where it stands and is still playing seconds later; Let it live frees it;
 *   6. a slider's drag reaches the page at most once a frame (ten moves in one frame: one goes, the newest follows).
 * With $SHOTS set, one picture per point.
 *
 *   node --import ../shared/pw-args.mjs tests/sandpanels.mjs http://localhost:3713
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3713").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog: 1800 s"); void browser.close(); process.exit(1); }, 1_800_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 1400, height: 820 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { for (const k of ["polio.sandbox.v1", "polio.sandbox.sizes.v1", "polio.sandbox.tabs.v1", "polio.sandbox.folds.v1", "polio.sandbox.rail.v1", "polio.sandbox.panels.v1"]) localStorage.removeItem(k); localStorage.setItem("polio.sandbox.layout.v1", "icons"); });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);
const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [take("spider_clips", "creatures/spider/clips/spider_clips.glb"), take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb")]);
const ok0 = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 1 && s.mainAt; }, id, { timeout: 300_000, polling: 1000 }).then(() => true).catch(() => false);
check("0. The sandbox opens (spider with clips, croc)", ok0);
await page.waitForSelector("[data-sandbox-panels]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(3000);
/* A press, then the page must answer within 2 min (a busy main thread is reported, not waited on forever). */
const tap = async (sel) => { await page.click(sel, { noWaitAfter: true, timeout: 120_000 }); const t0 = Date.now(); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(0)))); const ms = Date.now() - t0; if (ms > 2000) console.log(`   slow after ${sel}: ${ms} ms to the next frame`); };
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png` }); };

/* Boxes of everything J sees over the sandbox; any two that share pixels are an overlap. */
const overlaps = () => page.evaluate(() => {
  const sel = ["[data-sandbox-panels]", "[data-behaviour-pane]", "[data-sandbox-wide]", "[data-minimap]", "[data-float-focus-head]", "[data-model-bar]"];
  const boxes = sel.flatMap((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== "none").map((e) => { const r = e.getBoundingClientRect(); return { s, x: r.x, y: r.y, r: r.right, b: r.bottom }; }));
  const bad = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.s !== b.s && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) bad.push(`${a.s} × ${b.s}`);
  }
  return { n: boxes.length, bad };
});

/* 1 */
const one = await page.evaluate(() => {
  const icons = [...document.querySelectorAll("[data-sandbox-panel-icon]")].map((e) => e.getAttribute("data-sandbox-panel-icon"));
  const col = document.querySelector("[data-sandbox-panels]")?.getBoundingClientRect();
  const host = document.querySelector("[data-behaviour-pane]")?.parentElement?.getBoundingClientRect();
  const pane = document.querySelector("[data-behaviour-pane]");
  return { icons, left: col && host ? Math.round(col.x - host.x) : null, top: col && host ? Math.round(col.y - host.y) : null, paneHidden: !!pane && getComputedStyle(pane).display === "none", opened: document.querySelectorAll("[data-sandbox-panel][data-open]").length };
});
console.log("   icons:", one.icons.join(" "));
check("1. Every panel has an icon at the top left, the two big tools too", one.icons.length >= 7 && ["models", "creature", "take", "bull", "animmap"].every((x) => one.icons.includes(x)) && one.left !== null && one.left < 20 && one.top < 60, JSON.stringify(one));
check("1b. Nothing open: the right-hand column is gone", one.paneHidden && one.opened === 0);
await shot("1-icons");

/* 2 */
await tap('[data-sandbox-panel-icon="creature"]');
await tap('[data-sandbox-panel-icon="take"]');
await page.waitForTimeout(600);
const two = await page.evaluate(() => ({ open: [...document.querySelectorAll("[data-sandbox-panel][data-open]")].map((e) => e.getAttribute("data-sandbox-panel")), pane: getComputedStyle(document.querySelector("[data-behaviour-pane]")).display, slider: !!document.querySelector('[data-behaviour-pane] [data-sandbox-panel="creature"] input[type=range]') }));
check("2. Two presses: This creature and Verdict & words open in the column, each with its head", two.open.join() === "creature,take" && two.pane !== "none" && two.slider, JSON.stringify(two));
await tap('[data-sandbox-panel-icon="take"]');
await page.waitForTimeout(300);
const two2 = await page.evaluate(() => [...document.querySelectorAll("[data-sandbox-panel][data-open]")].map((e) => e.getAttribute("data-sandbox-panel")).join());
check("2b. A second press shuts it", two2 === "creature", two2);
await tap('[data-sandbox-panel-icon="take"]');
await page.waitForTimeout(300);
await shot("2-two-panels");

/* 4: verdict stays lit (pressed in the sandbox's Verdict & words). */
const pick = page.locator('[data-sandbox-panel="take"] [data-verdict-button="pick"]').first();
let four = false;
if (await pick.count()) {
  await pick.click();
  await page.waitForTimeout(1200);
  four = await page.evaluate(() => { const b = document.querySelector('[data-sandbox-panel="take"] [data-verdict-button="pick"]'); return b?.getAttribute("aria-pressed") === "true" || b?.closest("[data-verdict]")?.getAttribute("data-verdict-level") === "pick"; });
}
check("4. A Pick pressed in the sandbox stays lit there", four);
await shot("4-verdict");

/* 3 */
await tap('[data-sandbox-panel-icon="bull"]');
await page.waitForSelector("[data-sandbox-wide] [data-construct-lab]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1500);
const three = await page.evaluate(() => ({ lab: !!document.querySelector("[data-sandbox-wide] [data-construct-lab]"), map: !!document.querySelector("[data-minimap]") }));
const ov3 = await overlaps();
check("3. The Rage Bull lab opens over the sandbox's left side", three.lab, JSON.stringify(three));
check("3b. Nothing overlaps with the lab, the icons and the column open", !ov3.bad.length, ov3.bad.join("; "));
await shot("3-bull");
await tap('[data-sandbox-panel-icon="animmap"]');
await page.waitForSelector('[data-sandbox-wide] [data-animmap-mode="sandbox"]', { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
const map = await page.evaluate(() => ({ map: !!document.querySelector('[data-sandbox-wide] [data-animmap-mode="sandbox"]'), bull: !!document.querySelector("[data-sandbox-wide] [data-construct-lab]") }));
const ov3c = await overlaps();
check("3c. The animation map takes the lab's place (one big tool at a time)", map.map && !map.bull, JSON.stringify(map));
check("3d. Nothing overlaps with the map open", !ov3c.bad.length, ov3c.bad.join("; "));
await shot("3-animmap");
await tap("[data-sandbox-wide-close]");
await page.waitForTimeout(400);

/* 5: Clips plays on a loop where it stands. */
await tap('[data-sandbox-panel-icon="creature"]');
await tap('[data-sandbox-panel-icon="take"]');
const hasClips = await page.locator('[data-sandbox-panel-icon="behaviour"]').count();
let five = { pressed: "", held: "", later: "", running: false, freed: false };
if (hasClips) {
  await tap('[data-sandbox-panel-icon="behaviour"]');
  await page.waitForTimeout(600);
  const btn = page.locator('[data-sandbox-panel="behaviour"] [data-behaviour-clip]').nth(1);
  if (await btn.count()) {
    five.pressed = await btn.getAttribute("data-behaviour-clip");
    await btn.click();
    await page.waitForTimeout(800);
    five.held = await page.evaluate(() => document.querySelector("[data-clip-held]")?.getAttribute("data-clip-held") ?? "");
    await page.waitForTimeout(6000);
    five.later = await page.evaluate(() => document.querySelector("[data-clip-held]")?.getAttribute("data-clip-held") ?? "");
    five.running = await page.evaluate((n) => !!document.querySelector(`[data-behaviour-clip="${CSS.escape(n)}"][aria-pressed="true"]`), five.pressed);
    await shot("5-clip-held");
    await tap("[data-clip-let-live]");
    await page.waitForTimeout(500);
    five.freed = await page.evaluate(() => !document.querySelector("[data-clip-held]"));
  }
}
check("5. A clip pressed in Clips plays on a loop and is still playing 6 s later", !!five.pressed && five.held === five.pressed && five.later === five.pressed && five.running, JSON.stringify(five));
check("5b. Let it live gives it back its own life", five.freed);

/* 6: the slider smoothing (any slider: the creature's size slider here). */
const six = await page.evaluate(async () => {
  const el = document.querySelector('[data-sandbox-panel="creature"] input[type=range]') ?? document.querySelector("input[type=range]");
  if (!el) return null;
  let seen = 0, last = "";
  const on = () => { seen++; last = el.value; };
  document.addEventListener("input", on);
  await new Promise((r) => requestAnimationFrame(() => r(0)));
  const lo = Number(el.min || 0), hi = Number(el.max || 100);
  for (let i = 1; i <= 10; i++) { el.value = String(lo + ((hi - lo) * i) / 20); el.dispatchEvent(new Event("input", { bubbles: true })); }
  const newest = el.value;
  const now = seen;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0))));
  document.removeEventListener("input", on);
  return { inFrame: now, after: seen, last, want: newest };
});
check("6. Ten slider moves in one frame reach the page as one, then the newest", !!six && six.inFrame === 1 && six.after === 2 && six.last === six.want, JSON.stringify(six));

/* 6b: a real drag of the bull lab's first slider: the longest gap between frames while dragging. */
await tap('[data-sandbox-panel-icon="bull"]');
await page.waitForSelector("[data-sandbox-wide] [data-cl-input]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(3000);
const sl = page.locator("[data-sandbox-wide] input[type=range][data-cl-input]").first();
/* This browser draws the 3D sandbox in software on a busy PC, so a drag is compared with the same sandbox left alone
   for as long: the drag must not make its frames slower (90th percentile) than idle, give or take 50 ms. */
const gapsStart = () => page.evaluate(() => { window.__gaps = []; window.__on = true; let t = performance.now(); const f = (n) => { window.__gaps.push(n - t); t = n; if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
const gapsEnd = () => page.evaluate(() => { window.__on = false; const g = window.__gaps.slice(1).sort((a, b) => a - b); return { n: g.length, p90: Math.round(g[Math.floor(g.length * 0.9)] ?? -1), worst: Math.round(g.at(-1) ?? -1) }; });
let idle = null, drag = null, moved = false;
if (await sl.count()) {
  const b = await sl.boundingBox();
  const before = await sl.inputValue();
  const t0 = Date.now();
  await gapsStart();
  await page.mouse.move(b.x + 4, b.y + b.height / 2); await page.mouse.down();
  for (let i = 0; i <= 20; i++) await page.mouse.move(b.x + 4 + (b.width - 8) * (i / 20), b.y + b.height / 2);
  await page.mouse.up();
  drag = await gapsEnd();
  moved = (await sl.inputValue()) !== before;
  await page.waitForTimeout(1500);
  await gapsStart();
  await page.waitForTimeout(Date.now() - t0);
  idle = await gapsEnd();
}
check("6b. Dragging a Rage Bull lab slider moves it and leaves the frames as quick as the sandbox left alone", moved && !!drag && !!idle && drag.p90 <= idle.p90 + 50, `drag ${JSON.stringify(drag)} · idle ${JSON.stringify(idle)}`);
await shot("6-slider");

check("No page errors", !errors.length, errors.slice(0, 3).join(" | "));
clearTimeout(watchdog);
await browser.close();
done();
