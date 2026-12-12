/**
 * 🔄 HELPERBUTTON job 2: the Update Polio Helper strip on Home, with a stand-in Helper (never J's real one).
 *   node --import ../shared/pw-args.mjs tests/helperbutton-home.mjs [url]   (a dev server: npx next dev --webpack -p 3679)
 * Every request to the Helper (127.0.0.1:47821) and to /api/version is answered by the test:
 *  A. Helper on the live commit: green, "up to date", nothing to press;
 *  B. Helper behind, with the door: the Update button glows; press → POST /helper/update once → "Updating…",
 *     the Helper goes away ("restarting"), comes back on the live commit → "back and up to date";
 *  C. Helper behind and too old for the door: it says to run the shortcut once, and there is no button;
 *  D. no Helper: no strip at all;
 *  E. the press refused: "Update didn't finish" with the Helper's reason, and the button stays to try again.
 * And the strip has its own pixels: it overlaps neither the close key nor My projects.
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

const strip = () => page.locator("[data-helper-update]");
const stateIs = async (k, ms = 20_000) => { try { await page.waitForSelector(`[data-helper-update][data-state="${k}"]`, { timeout: ms }); return true; } catch { return false; } };
const open = async () => { await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded", timeout: 180_000 }); await page.waitForSelector("[data-home-layer]", { timeout: 120_000 }); };

try {
  console.log("A · current");
  Object.assign(H, { up: true, commit: LIVE, doors: ["lanes", "helper/update"], presses: 0, refuse: null });
  await open();
  ok(await stateIs("current", 60_000), "Helper on the live commit shows current");
  ok(/up to date · bbbbbbb/.test(await strip().innerText()) && (await page.locator("[data-helper-update-press]").count()) === 0, "it says up to date, with nothing to press");
  const box = await strip().boundingBox();
  const close = await page.locator("[data-home-close]").boundingBox().catch(() => null);
  const proj = await page.locator("[data-helper-update] + *").boundingBox().catch(() => null);
  const hit = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const chip = await strip().locator("span").first().boundingBox();
  ok(!hit(chip, close) && !(proj && hit(box, proj)), "the strip overlaps neither the close key nor what comes under it");

  console.log("B · behind → press → updating → back");
  Object.assign(H, { commit: OLD, presses: 0 });
  await open();
  ok(await stateIs("behind"), "Helper behind shows the Update button");
  const btn = page.locator("[data-helper-update-press]");
  ok(/aaaaaaa → bbbbbbb/.test(await btn.innerText()), "the button says its version and the live one");
  ok(/helper-update-glow/.test(await btn.evaluate((e) => getComputedStyle(e).animationName)), "the button glows");
  await btn.click();
  ok(await stateIs("updating", 5_000), "a press says Updating…");
  ok(H.presses === 1, "the press reached the Helper once");
  ok(await page.waitForFunction(() => /restarting/.test(document.querySelector("[data-helper-update]")?.textContent ?? ""), null, { timeout: 15_000 }).then(() => true, () => false), "while it is gone it says the Helper is restarting");
  ok(await stateIs("back", 20_000), "when it answers on the live commit it says back");
  ok(/back and up to date · bbbbbbb/.test(await strip().innerText()), "back and up to date, on the live version");

  console.log("C · too old for the door");
  Object.assign(H, { commit: OLD, doors: ["lanes"], presses: 0 });
  await open();
  ok(await stateIs("old"), "a Helper without the door shows old");
  ok((await page.locator("[data-helper-setup]").count()) === 1 && (await page.locator("[data-helper-update-press]").count()) === 0, "it hands out the setup file instead of the press");

  console.log("D · no Helper");
  Object.assign(H, { up: false });
  await open();
  await page.waitForTimeout(4_000);
  ok(/not answering/.test(await strip().innerText()) && (await page.locator("[data-helper-setup]").count()) === 1, "no Helper: it says so and offers the setup");

  console.log("E · the press refused");
  Object.assign(H, { up: true, commit: OLD, doors: ["lanes", "helper/update"], presses: 0, refuse: "update.ps1 is missing from the Helper's folder" });
  await open();
  ok(await stateIs("behind"), "behind again");
  await page.locator("[data-helper-update-press]").click();
  ok(await stateIs("failed", 5_000), "a refused press shows failed");
  ok(/didn’t finish: update\.ps1 is missing/.test(await strip().innerText()) && (await page.locator("[data-helper-update-press]").count()) === 1, "it gives the Helper's reason and keeps the button to try again");

  console.log("F · 🧰 the updater fails part way: its own words, at once");
  Object.assign(H, { refuse: null, presses: 0, update: { state: "failed", says: "npm ci failed (exit 1)." } });
  await open();
  ok(await stateIs("behind"), "behind again");
  await page.locator("[data-helper-update-press]").click();
  ok(await stateIs("failed", 15_000) && /npm ci failed/.test(await strip().innerText()), "Home says why, without waiting 5 minutes");

  console.log("G · 🧰 merged but not live");
  ok((await page.locator("[data-live-lag]").count()) === 0, "nothing waits: no line");
  Object.assign(H, { commit: LIVE, update: null, presses: 0, doors: ["helper/update", "live/lag"], lag: { late: true, merges: 3, since: Date.now() - 3_600_000, vercel: "Deployment rate limited" } });
  await open();
  await page.waitForSelector("[data-live-lag]", { timeout: 20_000 }).catch(() => {});
  const lagLine = page.locator("[data-live-lag]");
  ok(/3 changes are merged but not on the site yet, since .*Vercel says: Deployment rate limited/.test(await lagLine.innerText().catch(() => "")), "three changes wait, since when, and Vercel's words");
  const lb = await lagLine.boundingBox(), cb = await page.locator("[data-home-close]").boundingBox().catch(() => null), nb = await page.locator("[data-helper-update] + *").boundingBox().catch(() => null);
  ok(lb && !hit(lb, cb) && !hit(lb, nb), "the line overlaps neither the close key nor what comes under it");
} finally {
  await browser.close();
}
console.log(`\n${n - fails}/${n} passed`);
process.exit(fails ? 1 : 0);
