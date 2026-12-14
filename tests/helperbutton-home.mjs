/**
 * 🔄 TOPUPDATE (was HELPERBUTTON job 2): the Polio Helper's key in the top bar, with a stand-in Helper (never J's real one).
 *   PW_DEV=3831 node --import ../shared/pw-args.mjs tests/helperbutton-home.mjs http://localhost:3831
 * Every request to the Helper (127.0.0.1:47821) and to /api/version is answered by the test:
 *  A. on the live commit, or behind with nothing new for it: a quiet key with a green dot;
 *  B. something new for it: the key glows; press → POST /helper/update once → updating → restarting → updated;
 *  C. too old for the door: it hands out the setup file;
 *  D. no Helper: Start the Helper, when one was ever seen here;
 *  E, F. a refused or failed update says why in full, under the key, and can be tried again;
 *  G. merged but not live: how many, since when, Vercel's words on its hover;
 *  H. on the Builder's page and on Home, at three window widths: the key is in the bar, whole, over nothing else.
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3679").replace(/\/$/, "");
const LIVE = "b".repeat(40), OLD = "a".repeat(40);
let fails = 0, n = 0;
const ok = (c, what, detail = "") => { n++; if (c) console.log(`  ok   ${what}`); else { fails++; console.log(`  FAIL ${what}${detail ? ` (${detail})` : ""}`); } };

const browser = await chromium.launch();
// The browser's turn in the PC's queue can take minutes; a dev server left idle that long gets stopped, so a runner
// may start the server only now (it waits for this line), and the test waits for the server to answer.
console.log("BROWSER-READY");
for (let i = 0; i < 120; i++) { if (await fetch(`${BASE}/`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 2000)); }
const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
/** The stand-in Helper: what /health says, and what a press does. */
const H = { up: true, commit: LIVE, doors: ["lanes", "helper/update"], presses: 0, downFor: 0, refuse: null, update: null, lag: null };
await page.route("http://127.0.0.1:47821/**", async (r) => {
  const u = new URL(r.request().url());
  const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
  if (u.pathname === "/helper/update" && r.request().method() === "POST") {
    H.presses++;
    if (H.refuse) return r.fulfill({ status: 404, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: false, error: H.refuse }) });
    if (!H.update) H.downFor = 2; // the next two looks find it gone, then it is back on the live commit
    return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, started: true }) });
  }
  if (u.pathname === "/helper/update") return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, ...(H.presses && H.update ? { ...H.update, at: Date.now() } : { state: "idle" }) }) });
  if (u.pathname === "/live/lag") return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ ok: true, ...(H.lag ?? { late: false }) }) });
  if (u.pathname === "/health") {
    if (!H.up) return r.abort("connectionrefused");
    if (H.downFor > 0) { H.downFor--; if (H.downFor === 0) H.commit = LIVE; return r.abort("connectionrefused"); }
    return r.fulfill({ status: 200, headers: cors, contentType: "application/json", body: JSON.stringify({ helper: true, paired: true, commit: H.commit, doors: H.doors }) });
  }
  return r.fulfill({ status: 404, headers: cors, body: "" });
});
await page.route("**/api/version", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ commit: LIVE, short: LIVE.slice(0, 7) }) }));

const key = () => page.locator("[data-helper-key]");
const stateIs = async (k, ms = 20_000) => { try { await page.waitForSelector(`[data-helper-key][data-state="${k}"]`, { timeout: ms }); return true; } catch { return false; } };
const open = async (path = "/home") => { await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded", timeout: 180_000 }); await page.waitForSelector("[data-helper-key]", { timeout: 120_000 }); };
const DOORS = ["lanes", "helper/update", "live/lag"];
const lagOf = (x) => ({ late: false, merges: 0, since: null, live: LIVE, vercel: null, error: null, ...x });
const press = () => page.locator("[data-helper-update-press]");
const SHOTS = process.env.SHOTS;
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${n}.png`, clip: { x: 0, y: 0, width: page.viewportSize().width, height: 150 } }); };

try {
  console.log("A · nothing new");
  Object.assign(H, { up: true, commit: LIVE, doors: DOORS, presses: 0, refuse: null, lag: lagOf({ helperNew: 0 }) });
  await open();
  ok(await stateIs("current", 60_000) && (await press().count()) === 0, "on the live commit: quiet, nothing to press but another look");
  ok(/up to date \(bbbbbbb\)/.test(await key().locator("button").getAttribute("title")), "its hover says up to date and the version");
  ok((await page.locator("[data-home-layer] [data-helper-key], [data-helper-update]").count()) === 0, "Home has no second one");
  await shot("quiet");
  H.commit = OLD;
  await open();
  ok(await stateIs("current") && /nothing new for it/.test(await key().locator("button").getAttribute("title")), "behind, but nothing of the Helper's changed: still quiet");

  console.log("B · something new → press → updating → back");
  Object.assign(H, { commit: OLD, presses: 0, lag: lagOf({ helperNew: 10 }) });
  await open();
  ok(await stateIs("behind"), "its files changed: the key says so");
  ok(/Update Helper/.test(await press().innerText()) && /10 of its files.*aaaaaaa → bbbbbbb/.test(await press().getAttribute("title")), "it reads Update Helper; the hover says how much and from where to where");
  ok(/helper-key-glow/.test(await press().evaluate((e) => getComputedStyle(e).animationName)), "it glows");
  await shot("update");
  await press().click();
  ok(await stateIs("updating", 5_000), "a press says it is updating");
  ok(await page.waitForFunction(() => /restarting/.test(document.querySelector("[data-helper-key]")?.textContent ?? ""), null, { timeout: 15_000 }).then(() => true, () => false), "while it is gone it says restarting");
  ok(H.presses === 1, "the press reached the Helper once");
  ok(await stateIs("back", 20_000) && /updated/.test(await key().innerText()), "back on the live version: Helper updated");
  ok(await stateIs("current", 20_000), "and then it goes quiet by itself");

  console.log("C · too old for the door");
  Object.assign(H, { commit: OLD, doors: ["lanes"], presses: 0 });
  await open();
  ok(await stateIs("old") && (await page.locator("[data-helper-key] [data-helper-setup]").count()) === 1 && (await press().count()) === 0, "it hands out the setup file instead of the press");

  console.log("D · no Helper");
  H.up = false;
  await open();
  ok(await stateIs("none") && (await page.locator("[data-helper-start]").getAttribute("href")) === "polio-helper://start", "one was seen here before: Start the Helper");

  console.log("E · the press refused");
  Object.assign(H, { up: true, commit: OLD, doors: DOORS, presses: 0, refuse: "update.ps1 is missing from the Helper's folder" });
  await open();
  await stateIs("behind"); await press().click();
  ok(await stateIs("failed", 5_000) && /didn’t finish: update\.ps1 is missing/.test(await page.locator("[data-helper-why]").innerText()) && (await press().count()) === 1, "the whole reason stands under the key, and it can be tried again");
  const wb = await page.locator("[data-helper-why]").boundingBox();
  ok(wb.x >= 0 && wb.x + wb.width <= 1400, "the reason is inside the window");
  await shot("failed");
  await page.locator("[data-helper-why] button").click();
  ok((await page.locator("[data-helper-why]").count()) === 0 && (await press().count()) === 1, "closing it keeps the key");

  console.log("F · the updater fails part way");
  Object.assign(H, { refuse: null, presses: 0, update: { state: "failed", says: "npm ci failed (exit 1)." } });
  await open();
  await stateIs("behind"); await press().click();
  ok(await stateIs("failed", 15_000) && /npm ci failed/.test(await page.locator("[data-helper-why]").innerText()), "its own words, without waiting 5 minutes");

  console.log("G · merged but not live");
  ok((await page.locator("[data-live-lag]").count()) === 0, "nothing waits: no line");
  Object.assign(H, { commit: LIVE, update: null, presses: 0, lag: lagOf({ late: true, merges: 3, since: Date.now() - 3_600_000, vercel: "Deployment rate limited", helperNew: 0 }) });
  await open();
  await page.waitForSelector("[data-live-lag]", { timeout: 20_000 }).catch(() => {});
  ok(/^3\s*not live yet/.test((await page.locator("[data-live-lag]").innerText()).trim()) && /3 changes are merged .* Vercel says: Deployment rate limited/.test(await page.locator("[data-live-lag]").getAttribute("title")), "three wait, since when, and Vercel's words");

  console.log("H · its own room");
  Object.assign(H, { commit: OLD, lag: lagOf({ helperNew: 2 }) });
  for (const path of ["/home", "/builder"]) for (const width of [1828, 1280, 820]) {
    await page.setViewportSize({ width, height: 900 });
    await open(path); await stateIs("behind"); await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const k = document.querySelector("[data-helper-key]"), b = k.getBoundingClientRect(), bar = document.querySelector("[data-app-topbar]").getBoundingClientRect();
      const on = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      const hits = [...document.querySelectorAll("[data-app-topbar] button, [data-app-topbar] a")].filter((e) => !k.contains(e) && !e.closest("[data-topbar-more]")).filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.x < b.right - 1 && b.x < q.right - 1 && q.y < b.bottom - 1 && b.y < q.bottom - 1; }).map((e) => e.getAttribute("aria-label") || e.textContent.trim().slice(0, 30));
      return { x: b.x, right: b.right, inBar: b.y >= bar.y && b.bottom <= bar.bottom + 1, top: k.contains(on), hits, w: innerWidth };
    });
    ok(r.inBar && r.x >= 0 && r.right <= r.w && r.top && !r.hits.length, `${path} at ${width}: in the bar, whole, over nothing`, JSON.stringify(r));
    await shot(`${path.slice(1)}-${width}`);
  }
} finally {
  await browser.close();
}
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
