#!/usr/bin/env node
/**
 * 📺 TESTBOX (J, 6 Dec): the box that plays a game test: list, play, pause, step, scrub, mark up, resize, full screen.
 *   node --import ../shared/pw-args.mjs tests/testbox.mjs http://localhost:3649
 *
 *  0. (no browser) The replay plays TESTVIEW's three sample tests to a pass, the slide reaches the bottom, the cow is thrown.
 *  1. The box lists the sample tests with their last result, and says the picture is simulated.
 *  2. Step, play, pause and the timeline change the shown tick.
 *  3. Mark up on a frozen tick sends a press that names the test and the tick.
 *  4. The corner resizes it, the button makes it full screen and back, and it opens clear of every panel on the page.
 *  5. A new test from the Helper shows up without a reload.
 * The Helper is stood in for by the page's routes (nothing reaches J's real Helper).
 *
 * Covers: src/features/testbox/sim.ts, src/features/testbox/TestBox.tsx, src/features/testbox/store.ts, src/features/testbox/place.ts, src/features/testbox/Mount.tsx
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { simulate } from "../src/features/testbox/sim.ts";
import { freeSpot } from "../src/features/testbox/place.ts";
import { SAMPLE_TESTS as SAMPLE_TESTS_FOR_NODE } from "../src/features/testbox/samples.ts";

const BASE = (process.argv[2] ?? "http://localhost:3649").replace(/\/$/, "");
const { check, done } = checker();

/* 0. The replay, no browser. */
for (const t of SAMPLE_TESTS_FOR_NODE) {
  const run = simulate(t.script);
  check(`replay: ${t.name} passes its own checks`, run.result === "pass", run.checks.filter((c) => !c.ok).map((c) => `${c.why}: ${c.saw}`).join("; "));
  check(`replay: ${t.name} has a frame per tick`, run.frames.length === t.script.ticks + 1, `${run.frames.length}`);
}
{
  const slide = simulate(SAMPLE_TESTS_FOR_NODE.find((t) => t.name === "slide_stairs").script);
  const end = slide.frames.at(-1);
  check("replay: the slide ends at the bottom of the steps", end.p[0] >= 6.9 && end.p[1] === 1, JSON.stringify(end.p));
  const spot = freeSpot({ w: 1400, h: 800 }, [{ x: 0, y: 0, w: 300, h: 800 }, { x: 1100, y: 0, w: 300, h: 800 }]);
  check("place: a free spot misses both side panels", !!spot && spot.x >= 300 && spot.x + spot.w <= 1100, JSON.stringify(spot));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
let tests = null, stamp = "";
const presses = [];
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const url = new URL(route.request().url());
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  if (url.pathname === "/testview/tests") return tests ? route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ stamp, tests }) }) : route.fulfill({ status: 404, headers: cors, body: "{}" });
  if (url.pathname === "/lanes/press" && route.request().method() === "POST") { presses.push(JSON.parse(route.request().postData() ?? "{}")); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ok: true }) }); }
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { ...cors, "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST" } });
  return route.fulfill({ status: 404, headers: cors, body: "{}" });
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await page.evaluate(() => { try { localStorage.clear(); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder?testbox=slide_stairs`, { waitUntil: "load", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForSelector("[data-testbox]", { timeout: 180_000 });
await page.waitForSelector("[data-testbox-canvas]", { timeout: 60_000 });

/* 1. */
const items = await page.$$eval("[data-testbox-item]", (els) => els.map((e) => [e.getAttribute("data-testbox-item"), e.getAttribute("data-testbox-last")]));
check("list: the three sample tests with their last result", items.length === 3 && items.every(([, r]) => r === "pass"), JSON.stringify(items));
check("list: the picked test is the one the address named", (await page.getAttribute("[data-testbox-player]", "data-testbox-player")) === "slide_stairs");
check("source: the picture says it is simulated", (await page.getAttribute("[data-testbox-source]", "data-testbox-source")) === "simulated"
  && /Simulated in the Builder/.test(await page.textContent("[data-testbox-source]")));

/* 2. */
const tick = async () => Number(await page.getAttribute("[data-testbox-tick]", "data-testbox-tick"));
check("tick: starts at 0", (await tick()) === 0);
await page.click("[data-testbox-step]"); await page.click("[data-testbox-step]");
check("step: two steps show tick 2", (await tick()) === 2);
await page.click("[data-testbox-back]");
check("back: one back shows tick 1", (await tick()) === 1);
await page.click("[data-testbox-play]");
await page.waitForTimeout(700);
await page.click("[data-testbox-play]");
const paused = await tick();
await page.waitForTimeout(400);
check("play: the tick moves while playing", paused > 3, `${paused}`);
check("pause: the tick stays when paused", (await tick()) === paused, `${paused} -> ${await tick()}`);
const bar = await page.locator("[data-testbox-scrub]").boundingBox();
await page.mouse.click(bar.x + bar.width * 0.5, bar.y + bar.height / 2);
check("scrub: the middle of the timeline is tick 20 of 40", Math.abs((await tick()) - 20) <= 1, `${await tick()}`);

/* 3. */
await page.click("[data-testbox-mark]");
const stage = await page.locator("[data-testbox-stage]").boundingBox();
await page.mouse.move(stage.x + 60, stage.y + 60); await page.mouse.down();
for (let i = 1; i <= 8; i++) await page.mouse.move(stage.x + 60 + i * 12, stage.y + 60 + i * 6);
await page.mouse.up();
const markTick = await tick();
await page.click("[data-testbox-send]");
await page.waitForFunction(() => /Sent/.test(document.querySelector("[data-testbox-said]")?.textContent ?? ""), null, { timeout: 15_000 }).catch(() => {});
const p = presses.at(-1);
check("mark: one press went to the coordinator", presses.length === 1 && p?.kind === "markup" && p?.target === "coordinator", JSON.stringify(p && { kind: p.kind, target: p.target }));
check("mark: it names the test and the tick", p?.test?.name === "slide_stairs" && p?.test?.tick === markTick && p?.note?.startsWith(`Test slide_stairs, tick ${markTick} of 40`), JSON.stringify(p && { test: p.test?.name, tick: p.test?.tick, note: p.note }));
check("mark: it carries the line and a picture", p?.strokes?.length === 1 && p.strokes[0].points.length >= 2 && typeof p?.picture?.data === "string" && p.picture.data.length > 100);

/* 4. */
const r0 = await page.locator("[data-testbox]").boundingBox();
const overlapping = await page.evaluate(() => {
  const box = document.querySelector("[data-testbox]").getBoundingClientRect();
  const sels = ["[data-behaviour-pane]", "[data-charge-pane]", "[data-play-hotbar]", "[data-model-board-foot]", "[data-model-board-markup]", "[data-float-focus-head]", "[data-model-bg-picker]", "[data-minimap]", "[data-sim-swap-list]", "[data-model-play-menu]", "aside"];
  const bad = [];
  for (const s of sels) document.querySelectorAll(s).forEach((el) => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.width < 4 || r.height < 4 || cs.display === "none" || cs.visibility === "hidden") return;
    const w = Math.min(box.right, r.right) - Math.max(box.left, r.left), h = Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top);
    if (w > 2 && h > 2) bad.push(s);
  });
  return bad;
});
check("place: the box opens clear of every panel", overlapping.length === 0, overlapping.join(", "));
const c = await page.locator("[data-testbox-resize]").boundingBox();
await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await page.mouse.down();
await page.mouse.move(c.x - 80, c.y - 60, { steps: 5 }); await page.mouse.up();
const r1 = await page.locator("[data-testbox]").boundingBox();
check("resize: the corner makes it smaller", r1.width < r0.width - 60 && r1.height < r0.height - 40, `${Math.round(r0.width)}x${Math.round(r0.height)} -> ${Math.round(r1.width)}x${Math.round(r1.height)}`);
await page.click("[data-testbox-full]");
const rf = await page.locator("[data-testbox]").boundingBox();
check("full screen: it fills the window", rf.width >= 1495 && rf.height >= 895, `${rf.width}x${rf.height}`);
await page.click("[data-testbox-full]");
const rb = await page.locator("[data-testbox]").boundingBox();
check("full screen: the button gives the box back at its size", Math.abs(rb.width - r1.width) < 2, `${rb.width}`);

/* 5. */
const extra = { name: "jump_gap", script: { title: "Jump a one-block gap", ticks: 30, scene: [{ from: [0, 0, 0], to: [2, 0, 2], block: "minecraft:stone" }, { from: [4, 0, 0], to: [6, 0, 2], block: "minecraft:stone" }], standin: { at: [0.5, 1, 1.5], yaw: -90 }, steps: [{ from: 1, to: 20, do: "walk" }, { at: 6, do: "jump" }], checks: [] }, last: null };
tests = [...SAMPLE_TESTS_FOR_NODE, extra];
stamp = "s1";
await page.waitForSelector("[data-testbox-item=jump_gap]", { timeout: 12_000 }).catch(() => {});
check("live: a new test from the Helper shows up without a reload", (await page.$("[data-testbox-item=jump_gap]")) !== null);
check("live: the box says the list is from his PC", (await page.getAttribute("[data-testbox-from]", "data-testbox-from")) === "helper");

/* 6. A recording made in his game plays its frames and says so. */
tests = tests.map((t) => (t.name === "slide_stairs" ? { ...t, recorded: Array.from({ length: 41 }, (_, i) => i), recordedIn: "game" } : t));
stamp = "s2";
await page.waitForSelector("[data-testbox-source=recording]", { timeout: 12_000 }).catch(() => {});
check("recording: the box plays it and says it is from his game", (await page.getAttribute("[data-testbox-source]", "data-testbox-source")) === "recording"
  && /your game: your shaders/.test(await page.textContent("[data-testbox-source]")));
await page.click("[data-testbox-step]");
const src = await page.getAttribute("[data-testbox-frame]", "src");
check("recording: the frame follows the tick", /\/lanes\/file\/open\/testview\/rec\/slide_stairs\/t0021\.jpg$/.test(src ?? ""), src);
await page.click("[data-testbox-switch]");
check("recording: Show simulated goes back to the replay", (await page.getAttribute("[data-testbox-source]", "data-testbox-source")) === "simulated");
if (process.env.TESTBOX_SHOT) await page.screenshot({ path: process.env.TESTBOX_SHOT });

await browser.close();
done();
