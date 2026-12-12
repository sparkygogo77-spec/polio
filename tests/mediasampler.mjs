#!/usr/bin/env node
/**
 * 🖼 MEDIASAMPLER in a browser: Builder → Samples shows one sample of every kind made from one picture. Every kind opens
 * in its own interface with nothing broken, every file behind one is served, the interfaces work, a rating is kept and
 * counted, what could not be made is listed with a reason, and nothing overlaps at 1400, 900 or 700 wide.
 * The Helper is cut off, so a test rating never reaches a real chat. Pictures go to the folder in the second argument.
 *
 *   PW_DEV=3778 node --import ../shared/pw-args.mjs tests/mediasampler.mjs http://localhost:3778 ../handovers/open/mediasampler/round-1
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { describe, overlaps, panelBoxes } from "./lib/no-overlap.mjs";
import { GROUPS, NOT_MADE, QUESTION, SAMPLES } from "../src/features/samples/kinds.ts";

const BASE = process.argv[2] || "http://localhost:3778", SHOTS = process.argv[3] || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fail++; };
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 } });
  await ctx.route(/127\.0\.0\.1:47821|localhost:47821/, (r) => r.abort());
  const page = await ctx.newPage(), errs = [];
  page.on("pageerror", (e) => { if (!/ChunkLoadError[\s\S]*timeout/.test(String(e))) errs.push(String(e)); });
  const shot = async (n) => { if (!SHOTS) return; try { await page.screenshot({ path: join(SHOTS, n), fullPage: true, timeout: 90000 }); } catch (e) { console.log(`     (no picture ${n}: ${String(e).split("\n")[0]})`); } };
  const key = (card, name) => page.locator(`[data-sample="${card}"] button`, { hasText: name }).first().click();
  const group = async (id) => { await page.click(`[data-samples-group="${id}"]`); await page.waitForTimeout(300); };

  const local = SAMPLES.filter((s) => s.file?.startsWith("/")).map((s) => s.file);
  const bad = []; for (const f of local) { const r = await ctx.request.get(BASE + f, { timeout: 120000 }); if (r.status() !== 200 || (await r.body()).length < 100) bad.push(`${f} ${r.status()}`); }
  ok(!bad.length, `${local.length} files are served ${bad.join(", ")}`);

  await page.goto(`${BASE}/builder/samples?full=1`, { waitUntil: "load", timeout: 180000 });
  await page.waitForSelector("[data-samples]", { timeout: 180000 });
  for (const g of GROUPS) {
    await group(g.id);
    const want = SAMPLES.filter((s) => s.group === g.id).map((s) => s.id);
    const got = await page.$$eval("[data-sample]", (e) => e.map((x) => x.getAttribute("data-sample")));
    ok(want.length === got.length && want.every((w) => got.includes(w)), `${g.name}: ${got.length} of ${want.length} kinds`);
    ok(await page.locator("[data-sample-broken]").count() === 0, `${g.name}: nothing broken`);
    ok(await page.locator("[data-sample-rate] [data-rate-pip='8']").count() === want.length, `${g.name}: each one can be rated`);
    if (g.id === "three") { await page.waitForSelector('[data-sample-model="ready"]', { timeout: 90000 }); ok(true, "3D: the model file opened"); }
    await page.waitForFunction(() => [...document.querySelectorAll("[data-samples] img")].every((x) => x.complete && x.naturalWidth), null, { timeout: 45000 }).catch(() => {});
    const lost = await page.$$eval("[data-samples] img", (e) => e.filter((x) => !x.complete || !x.naturalWidth).map((x) => x.src));
    ok(!lost.length, `${g.name}: every picture shows ${lost.join(" ")}`);
    for (const w of [1400, 900, 700]) {
      await page.setViewportSize({ width: w, height: 1000 }); await page.waitForTimeout(250);
      const over = overlaps(await panelBoxes(page, [["list", '[data-samples-panel="from"]'], ...want.map((s) => [s, `[data-sample="${s}"]`])]));
      const spill = await page.$$eval("[data-sample]", (e) => e.filter((x) => x.scrollWidth > x.clientWidth + 2).map((x) => x.getAttribute("data-sample")));
      ok(!over.length && !spill.length, `${g.name}: no overlap at ${w} ${describe(over)} ${spill.join(" ")}`);
    }
    if (SHOTS) { await page.setViewportSize({ width: 1400, height: 2100 }); await page.waitForTimeout(900); await shot(`${g.id}.png`); }
    await page.setViewportSize({ width: 1400, height: 1000 });
  }

  await group("pictures");
  await key("drawing", "Towers");
  ok(await page.locator('[data-layer="towers"]').count() === 0 && await page.locator('[data-layer="cave"]').count() === 1, "Drawing: a part comes off on its own");
  await page.click('[data-sample-rate="drawing"] [data-rate-pip="8"]');
  await page.waitForFunction(() => document.querySelector('[data-samples-group="pictures"]').textContent.includes("1/9"), null, { timeout: 10000 });
  const kept = await page.evaluate((q) => Object.keys(localStorage).some((k) => { const v = localStorage.getItem(k) ?? ""; return v.includes(q) && v.includes("drawing") && /"score":8/.test(v); }), QUESTION);
  ok(kept, "a rating of 8 is kept and counted");

  await group("three");
  const blocks = () => page.getAttribute("[data-sample-world]", "data-sample-world");
  const before = await blocks(); await page.locator('[data-sample="world"] input[type=range]').first().fill("6");
  ok(Number(await blocks()) > Number(before), `World maker: more towers, more blocks (${before} → ${await blocks()})`);

  await group("documents");
  const total = async () => Number(await page.getAttribute("[data-sample-total]", "data-sample-total")), t0 = await total();
  const first = page.locator('[data-sample="sheet"] input').first(); await first.fill(String(Number(await first.inputValue()) + 100));
  ok(await total() === t0 + 100, "Spreadsheet: the total follows");
  await page.locator('[data-sample="artifact"]').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('[data-sample="artifact"] iframe'); await frame.locator("#h").waitFor({ timeout: 60000 });
  ok(await frame.locator("#d").evaluate((e) => e.getBoundingClientRect().bottom < innerHeight), "Artifact: its slider is inside the frame");
  await frame.locator("#d").fill("0"); ok(await frame.locator("#h").textContent() === "Sky", "Artifact: the slider digs");
  await key("deck", "Next"); ok(await page.getAttribute("[data-sample-slide]", "data-sample-slide") === "1", "Slides: next");

  await group("code");
  const tower = () => page.getAttribute('[data-sample="change"] svg', "aria-label");
  const lit = await tower(); await page.locator('[data-sample-hunk="lamps"] button', { hasText: "Drop" }).click();
  ok(lit.includes("windows lit") && (await tower()).includes("windows dark"), "Code change: dropping one puts the windows out");

  await group("interfaces");
  await page.locator('[data-sample-job="roof"] button', { hasText: "Start" }).click();
  ok(await page.getAttribute('[data-sample-job="roof"]', "data-state") === "going", "Task cards: start");
  await key("round", "Winter"); await key("round", "Pick Winter");
  ok(await page.getAttribute("[data-sample-pick]", "data-sample-pick") === "winter", "Picture round: pick");
  await page.locator("[data-sample-pins]").click({ position: { x: 60, y: 60 } });
  ok(await page.getAttribute("[data-sample-pins]", "data-sample-pins") === "3", "Pins: a press leaves one");
  await page.locator("[data-sample-game]").focus();
  for (const k of "LLLLLUUURUUU") await page.keyboard.press({ L: "ArrowLeft", R: "ArrowRight", U: "ArrowUp" }[k]);
  ok(await page.getAttribute("[data-sample-game]", "data-sample-game") === "won" && (await page.textContent('[data-sample="game"]')).includes("the fewest"), "Little game: won in the fewest steps");

  await group("not");
  ok(await page.locator("[data-samples-not] > div").count() === NOT_MADE.length && NOT_MADE.every((n) => n.why && n.instead), `${NOT_MADE.length} kinds listed as not made, each with why`);
  await shot("not-made.png");
  ok(!errs.length, `no page errors ${errs.slice(0, 2).join(" | ")}`);
} finally { await browser.close(); }
console.log(fail ? `\n${fail} failed` : "\nall passed");
process.exit(fail ? 1 : 0);
