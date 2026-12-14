#!/usr/bin/env node
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "give me the seend button with the prompts that are floating in the sandbox with enter and
 * make them come into my prompt as notes"): a mouse makes a Select mark on a gun in Play, types, presses Enter; it arrives.
 *
 *   PW_DEV=3814 node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/marknotes.mjs http://localhost:3814
 *
 * A (Node): 1. boxes stand beside what they mark and never on each other; 2. the Helper's refusals are plain words.
 * B (the sandbox in Play; the press is caught and given to this branch's Helper code, never the real one):
 *  3. a click on the gun makes a note with its box, a Send key and no stretch grips;
 *  4. typing in the bar's box never builds the sandbox again (the same canvas, no page error);
 *  5. Select rests while a box has the caret;
 *  6. each note stands in the C-Panel's list as it is typed;
 *  7. shut, it says the notes are kept, not sent, with Send in sight;
 *  8. a send that fails keeps the note and says so plainly; 9. Enter sends, the Helper keeps the words and the pick.
 * Red on base: no Send key, Enter does nothing, the note list throws.
 *
 * Covers: src/features/markup/model/*, src/features/models/select/*, src/features/agents/coordpanel/NoteStack.tsx, src/features/models/float/FloatModels.tsx
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const P = await import(new URL("../src/features/markup/model/placeBoxes.ts", import.meta.url).href);
const N = await import(new URL("../src/features/markup/model/noteWords.ts", import.meta.url).href);
const H = await import(new URL("../helper/server/markup-model.ts", import.meta.url).href);
const spot = (x0, x, y0, y1) => ({ x, y: (y0 + y1) / 2, x0, y0, y1 });
const view = { w: 1000, h: 600 }, size = { w: 232, h: 28 };
const spots = [spot(300, 400, 200, 300), spot(310, 400, 210, 290), spot(700, 900, 200, 300), spot(20, 980, 200, 300)];
const at = P.placeBoxes(spots, view, size);
const over = (a, b) => a.x < b.x + size.w && b.x < a.x + size.w && a.y < b.y + size.h && b.y < a.y + size.h;
const on = (p, s) => p.x < s.x && s.x0 < p.x + size.w && p.y < s.y1 && s.y0 < p.y + size.h;
check("1. boxes stand beside what they mark, inside the view, never on each other", at.every((p, i) => !on(p, spots[i]) && p.x >= 0 && p.x + size.w <= view.w && at.every((q, j) => i === j || !over(p, q))), JSON.stringify(at));
const said = N.plainRefusal(400, "correction 2, stroke 1: a line, loop or arrow with anchors and a camera", [3, 5]);
check("2. a refusal names the note and what to do, with no inside words", /note 5/i.test(said) && /delete/i.test(said) && !/anchor|stroke|correction/.test(said), said);

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("(B skipped: no Builder URL)"); process.exit(done()); }
if (!fs.existsSync("C:/Users/Josh/Documents/LanternLive/creatures/gundepth/gundepth_R.baked.glb")) { console.log("B SKIP: J's guns are not on this PC"); process.exit(done()); }
const { chromium } = await import("playwright-core");
const { FEED } = await import("./lib/bezel-panel.mjs");
const { readBoard, seedBoard } = await import("./lib/board.mjs");
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(120_000); // drawn on the processor it is slow
const errors = [], presses = [], dir = fs.mkdtempSync(path.join(os.tmpdir(), "marknotes-"));
let refuse = true;
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const q = route.request(), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  if (q.method() !== "GET") {
    const b = q.postDataJSON?.() ?? {};
    if (b.kind !== "markup-model") return route.fulfill({ status: 200, headers: cors, json: { ok: true } });
    if (refuse) return route.fulfill({ status: 400, headers: cors, json: { ok: false, error: "correction 1, stroke 1: a line, loop or arrow with anchors and a camera" } });
    const r = H.markupModelRow(dir, b, new Date());
    presses.push({ b, r });
    return route.fulfill({ status: r.ok ? 200 : 400, headers: cors, json: r.ok ? { ok: true } : { ok: false, error: r.error } });
  }
  if (new URL(q.url()).pathname === "/lanes") return route.fulfill({ status: 200, headers: cors, json: { feed: FEED, beats: [], now: Date.now() } });
  try {
    const r = await fetch(q.url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.route("**/api/lanes", (r) => r.fulfill({ status: 200, json: { feed: FEED, beats: [], now: Date.now() } }));
try {
  await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
  await seedBoard(page, readBoard("pst"));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
  await page.waitForFunction(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }, null, { timeout: 300_000, polling: 2000 });
  await page.waitForTimeout(1500);
  const id = await page.evaluate(() => window.__floatModels.sandbox([{ name: "gundepth_R.baked", url: "http://127.0.0.1:47821/projects/model?project=lanterns&path=" + encodeURIComponent("creatures/gundepth/gundepth_R.baked.glb"), ext: "glb" }]));
  await page.waitForFunction((i) => window.__floatModels.ready(i), id, { timeout: 150_000, polling: 1000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => [...document.querySelectorAll("[data-model-game]")].find((b) => b.offsetParent)?.click());
  await page.waitForTimeout(2500);
  await page.evaluate(() => document.querySelector("[data-model-board-markup-open]")?.click());
  await page.waitForTimeout(1500);
  const cv = await page.locator("[data-float-canvas] canvas").first().boundingBox();
  await page.evaluate(() => { window.__sameCanvas = document.querySelector("[data-float-canvas] canvas"); });
  const free = (x, y) => page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === "CANVAS", [x, y]);
  const pick = async (want, skip = null) => {
    const seen = new Set();
    for (let gy = 0.2; gy <= 0.75; gy += 0.015) for (let gx = 0.15; gx <= 0.75; gx += 0.015) {
      const x = cv.x + cv.width * gx, y = cv.y + cv.height * gy;
      if (!(await free(x, y))) continue;
      const r = await page.evaluate(([x, y]) => window.__sandselect?.hover(x, y), [x, y]);
      seen.add(r ? r.at(-1)?.what : "nothing");
      if (r?.length && want(r) && r[0].what !== skip) { await page.mouse.move(x, y); await page.waitForTimeout(200); 
      await page.mouse.click(x, y); await page.waitForTimeout(600);
      return r[0].what; }
    }
    console.log("  seen:", JSON.stringify([...seen].slice(0, 30)));
    return null;
  };
  const gun = await pick((r) => /gundepth/i.test(r.at(-1).what));
  const box = page.locator("[data-mark-words-3d]");
  check("3. a click on the gun in Play makes a note: its box, Send, no stretch grips", !!gun && (await box.count()) === 1 && (await page.locator("[data-mark-words-send]").count()) === 1 && (await page.locator("[data-mark-stretch], [data-mark-words-back]").count()) === 0, `${gun}`);

  check("3b. the mouse is still his after the click, so he can reach the box", await page.evaluate(() => !document.pointerLockElement) && !errors.some((e) => /PointerCapture/.test(e)), errors.join(" / "));

  await page.evaluate(() => document.querySelector("[data-agents-key]")?.click()); // the C-Panel, open beside the sandbox
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ state: "attached" });
  await page.waitForTimeout(1500);
  const lies = () => page.evaluate(() => {
    const r = (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent).map((e) => [s, e.getBoundingClientRect()]);
    const A = [...r("[data-mark-words-3d]"), ...r("[data-model-notes-waiting]"), ...r("[data-play-hotbar]")], B = [...A, ...["[data-behaviour-pane]", "[data-minimap]", "[data-model-board-foot]", "[data-model-board-markup]"].flatMap(r)];
    const out = [];
    for (const [a, p] of A) for (const [b, q] of B) if (a !== b && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(a + " on " + b);
    return out;
  });
  const gap = await page.evaluate(() => { const b = document.querySelector("[data-mark-words-3d]").getBoundingClientRect(), v = document.querySelector("[data-float-canvas]").getBoundingClientRect(); const ks = [...document.querySelector("[data-float-canvas]").parentElement.querySelectorAll("button")].filter((e) => e.offsetParent && !e.closest("[data-mark-words-3d]")).map((e) => e.getBoundingClientRect()); const R = (q) => [q.left, q.top, q.right, q.bottom].map(Math.round).join(); return { b: R(b), v: R(v), inside: b.left >= v.left && b.right <= v.right && b.top >= v.top && b.bottom <= v.bottom, keys: ks.filter((q) => Math.min(b.right, q.right) - Math.max(b.left, q.left) > 1 && Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top) > 1).length }; });
  const near = await page.evaluate(() => { const e = document.querySelector("[data-mark-words-3d]"), [x0, y0, x1, y1] = e.dataset.markWordsSpot.split(",").map(Number), x = parseFloat(e.style.left), y = parseFloat(e.style.top); return Math.round(Math.hypot(Math.max(0, x - x1, x0 - x - e.offsetWidth), Math.max(0, y - y1, y0 - y - e.offsetHeight))); });
  check("3d. the box is beside its mark, inside the view, and covers no key", near < 90 && gap.inside && !gap.keys, `${near} px away ${JSON.stringify(gap)}`);
  const over = await lies();
  check("3c. with the C-Panel open the note box and the hotbar lie on no panel, bar or map", over.length === 0, over.join("; "));
  const bar = page.locator("[data-mark3d-box]").first();
  const press = async (l) => { const b = await l.boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(1500); }; // a real press; the processor draws too few frames for Playwright's own "stable" wait
  await press(bar);
  await page.keyboard.type("the hatch", { delay: 25 });
  await page.waitForTimeout(2500);
  const same = await page.evaluate(() => window.__sameCanvas === document.querySelector("[data-float-canvas] canvas"));
  check("4. typing in the bar's box leaves the sandbox as it is", same && !errors.some((e) => /hook/i.test(e)) && (await bar.inputValue()) === "the hatch", `same canvas ${same} | ${errors.join(" / ")}`);

  const words = page.locator("[data-mark-words-input]").first();
  await press(words);
  await page.keyboard.press("End");
  await page.keyboard.type(" finer");
  for (const [fx, fy] of [[0.3, 0.4], [0.5, 0.5], [0.6, 0.35]]) { await page.mouse.move(cv.x + cv.width * fx, cv.y + cv.height * fy); await page.waitForTimeout(120); }
  const lit = await page.evaluate(() => window.__sandselect?.lit());
  check("5. Select rests while the box has the caret", lit === null && (await words.inputValue()) === "the hatch finer", JSON.stringify(lit));
  /* SHOT=<folder>: the three looks, the same crop of the same view */
  if (process.env.SHOT) for (const look of ["line", "glass", "bare"]) {
    await page.evaluate((l) => { localStorage.setItem("polio.markbox.look", l); window.dispatchEvent(new Event("storage")); }, look);
    await page.waitForTimeout(700);
    const b = await box.first().boundingBox();
    await page.screenshot({ path: `${process.env.SHOT}/box-${look}.png`, clip: { x: Math.max(0, Math.min(b.x - 90, 1280 - 420)), y: Math.max(0, b.y - 120), width: 420, height: 270 } });
  }
  if (process.env.SHOT) await page.evaluate(() => localStorage.removeItem("polio.markbox.look"));
  const fast = " quick brown fingers never lose one of these"; // no pause between letters, with the note list up beside it
  await page.keyboard.type(fast);
  await page.waitForTimeout(1200);
  const typedAll = await words.inputValue();
  check("5b. typed fast, no letter is lost", typedAll === "the hatch finer" + fast, typedAll);
  for (let i = 0; i < fast.length; i++) await page.keyboard.press("Backspace");
  await page.waitForTimeout(1200);
  const stack = await page.locator("[data-stack-note][data-stack-kind='model'] input[data-stack-input]").evaluateAll((l) => l.map((x) => x.value));
  const panel = await page.locator("[data-note-anchor]").count();
  check("6. the note stands in the C-Panel's list as it is typed", panel ? stack.includes("the hatch finer") : false, `panel ${panel} ${JSON.stringify(stack)}`);

  await page.evaluate(() => document.querySelector("[data-model-board-markup-close]")?.click());
  await page.waitForTimeout(1500);
  const wait = await page.locator("[data-model-notes-waiting]").innerText().catch(() => "");
  check("7. shut, it says the note is kept, not sent, and Send is in sight, on nothing", /1 note kept, not sent/.test(wait) && (await lies()).length === 0 && (await page.locator("[data-model-notes-send]").isVisible()), wait);
  await page.evaluate(() => document.querySelector("[data-model-notes-open]")?.click());
  await page.waitForTimeout(500);

  await press(words);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(2500);
  const bad = await page.locator("[data-mark-words-said]").innerText().catch(() => "");
  check("8. a send that fails keeps the note and says why plainly", /Not sent/.test(bad) && /notes are kept/.test(bad) && !/anchor/.test(bad) && (await words.inputValue()) === "the hatch finer", bad);
  refuse = false;
  await press(words);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(3000);
  const p = presses[0], c = p?.r.ok ? JSON.parse(fs.readFileSync(path.join(dir, p.r.extra.data), "utf8")).corrections[0] : null;
  check("9. Enter sends: the Helper keeps his words and the picked part, and the box goes", presses.length === 1 && c?.words === "the hatch finer" && c.strokes[0].picked?.what === gun && c.strokes[0].anchors.length === 14 && (await box.count()) === 0, `${p?.r.error ?? ""} ${JSON.stringify(c?.strokes[0].picked)}`);
  const kept = await page.evaluate(() => localStorage.getItem("polio.sentNotes.v1") ?? "");
  check("10. what was sent stays in the C-Panel's list as a sent note", kept.includes("the hatch finer"));
} finally {
  await browser.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
process.exit(done());
