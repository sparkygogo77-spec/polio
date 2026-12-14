#!/usr/bin/env node
/**
 * 🏠 HOMEFLOAT (J, 13 Dec 2026): Home is a panel floating over the running sandbox, never over its middle, with panes
 * instead of a scroll; New's choices spread out and settle on the same orbits every time.
 *   node --import ../shared/pw-args.mjs tests/homefloat.mjs http://localhost:3821
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { HOME_FORMS, coversCentre, formRect } from "../src/features/home/floatPlan.ts";
import { NEW_ORBITS, choiceAt } from "../src/features/hub/rings/orbitPlan.ts";
import { NEW_OPTIONS } from "../src/features/hub/hubData.ts";
import { SANDBOX_PANELS, overlaps, panelBoxes } from "./lib/no-overlap.mjs";
const BASE = (process.argv[2] ?? "http://localhost:3821").replace(/\/$/, "");
const CROC = "C:/Users/Josh/Documents/LanternLive/creatures/croc/croc_r1_t1.glb";
let bad = 0;
const check = (n, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${n}${d ? ` — ${d}` : ""}`); };

const ids = NEW_ORBITS.flatMap((o) => o.ids);
check("every choice has exactly one orbit and place", ids.length === NEW_OPTIONS.length && new Set(ids).size === ids.length && NEW_OPTIONS.every((o) => choiceAt(o.id, 9)));
check("no version of the panel covers the middle, at any size", [[700, 500], [1000, 700], [1500, 900], [2200, 1200]].every(([w, h]) => HOME_FORMS.every((f) => !coversCentre(formRect(f, { w, h }, false), { w, h }))));

const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.on("framenavigated", (f) => { if (f === page.mainFrame()) console.log("PAGE", new Date().toISOString().slice(14, 19), f.url()); });
page.on("crash", () => console.log("PAGE crashed"));
page.on("pageerror", (e) => errors.push(e.message));
if (process.env.TALK) { page.on("requestfailed", (q) => console.log("NET", q.url().slice(0, 160), q.failure()?.errorText)); page.on("response", (q) => { if (q.status() >= 400) console.log("NET", q.status(), q.url().slice(0, 160)); }); page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") console.log("SAY", m.text().slice(0, 200)); }); }
/* his real Helper gives the model; nothing is ever sent to it */
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const req = route.request();
  if (req.method() !== "GET") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, contentType: "application/json", body: "{}" });
  /* never his live feeds (/lanes, /drive/next): another chat's round or command would move this page */
  if (!/\/projects\/model\?/.test(req.url())) return route.abort();
  /* the creature itself straight from his disk */
  if (/croc_r1_t1\.glb/.test(req.url())) return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "model/gltf-binary", body: fs.readFileSync(CROC) });
  try { const r = await fetch(req.url(), { headers: { Origin: "https://polio-two.vercel.app" } }); await route.fulfill({ status: r.status, headers: { "access-control-allow-origin": "*", "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) }); } catch { await route.abort(); }
});
await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector("[data-home-layer]", { timeout: 180000 });
await page.waitForFunction(() => { if (window.__floatModels?.sandbox) return true; window.__home?.leave?.(); return false; }, null, { timeout: 180000, polling: 2000 });
const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "croc_r1_t1", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/croc/croc_r1_t1.glb"), ext: "glb" }]));
await page.evaluate(() => window.__home.open());
/* it loads and runs with Home over it */
await page.waitForFunction((i) => !!window.__sandui && !!window.__floatModels.sandboxState(i)?.mainAt, id, { timeout: 150000, polling: 1000 }).catch(() => {});
await page.waitForTimeout(4000);
const spot = { x: 830, y: 300, width: 480, height: 300 };
const one = await page.screenshot({ clip: spot, timeout: 120000 }); await page.waitForTimeout(1500); const two = await page.screenshot({ clip: spot, timeout: 120000 });
check("the world behind Home is drawn and keeps moving", one.length > 20000 && !one.equals(two), one.length + " bytes");
const up = await page.evaluate(() => { const h = document.querySelector("[data-home-layer]"), c = document.querySelector("[data-model-focus-stage] canvas"); return { home: !!h, over: h?.hasAttribute("data-home-over"), world: !!c && getComputedStyle(c).visibility === "visible", sandbox: !!document.querySelector("[data-sandui]") }; });
check("Home floats over a sandbox that is drawn", up.home && up.over && up.world && up.sandbox, JSON.stringify(up));
for (const f of HOME_FORMS) {
  await page.click(`[data-home-form=${f}]`).catch((e) => console.log("CLICK", f, e.message.slice(0, 900)));
  if (f === "H4") { check("H4 folds to one small button", (await page.locator("[data-home-unfold]").count()) === 1); }
  await page.waitForTimeout(700);
  const b = overlaps(await panelBoxes(page, SANDBOX_PANELS)).filter((x) => x.a === "Home" || x.b === "Home");
  check(`${f}: nothing of the sandbox under Home`, !b.length, JSON.stringify(b));
  if (f === "H4") await page.click("[data-home-unfold]");
}
await page.click("[data-home-form=H1]"); await page.waitForTimeout(500);
for (const t of ["open", "start", "pages"]) {
  await page.click(`[data-home-tab=${t}]`); await page.waitForTimeout(250);
  const o = await page.evaluate(() => { const b = document.querySelector("[data-home-body]"); return b.scrollHeight - b.clientHeight; });
  check(`${t} is a pane with no scroll`, o <= 1, `${o}px over`);
}
await page.click("[data-home-tab=projects]");
const settle = async () => {
  await page.click("[data-hub-new]"); const t0 = Date.now();
  const early = await page.evaluate(() => document.querySelector("[data-hub-new-sheet]")?.dataset.settled);
  await page.waitForSelector("[data-hub-new-sheet][data-settled='1']");
  const at = await page.evaluate(() => { const s = document.querySelector("[data-hub-new-sheet]").getBoundingClientRect(); return [...document.querySelectorAll("[data-hub-new-option]")].map((b) => { const r = b.getBoundingClientRect(); return { name: b.dataset.hubNewOption, x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height }; }); });
  await page.click("[data-hub-new]"); await page.waitForTimeout(300);
  return { at, early, ms: Date.now() - t0 };
};
const a = await settle(), b = await settle();
const far = Math.max(...a.at.map((p, i) => Math.hypot(p.x - b.at[i].x, p.y - b.at[i].y)));
check("New: the choices fly out, then settle on the same places twice", a.at.length === NEW_OPTIONS.length && a.early === "0" && far < 12, `${far.toFixed(1)}px apart`);
check("New: no choice lies on another", !overlaps(a.at, 3).length, JSON.stringify(overlaps(a.at, 3)));
check("no page errors", !errors.length, errors.slice(0, 3).join(" | ").slice(0, 400));
if (process.env.SHOT) { await page.click("[data-hub-new]"); await page.waitForTimeout(2200); await page.screenshot({ path: process.env.SHOT }); }
await browser.close();
console.log(bad ? `${bad} FAILED` : "ALL OK");
process.exit(bad ? 1 : 0);
