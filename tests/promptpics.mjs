// 🖼 PROMPTPICS: a picture pasted on a prompt box shows a thumbnail with a cross, goes in the words as [pic N], and the send carries it.
// Needs a dev server: URL_BASE=http://localhost:3634 node tests/promptpics.mjs   (Helper stood in: nothing reaches J's real presses)
//   1. no server: the shared part is the one piece every box uses (source check over the call sites).
//   2. in the browser: the Research ask, the Feed's "Anything to add" and the verdict words box, the New coordinator brief.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.URL_BASE ?? "http://localhost:3634";
const { check, done } = checker();
const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");

/* 1. Every box in handovers/open/promptpics.md uses the one shared part, with paste/drop on the box and the thumbnail row. */
const BOXES = {
  "creatures/SceneHead.tsx": ["pp.field", "pp.row", "pp.press("],
  "hub/BehaviourPane.tsx": ["pp.field", "pp.row", "pp.press("],
  "feed/FeedView.tsx": ["pp.field", "pp.row", "pp.press("],
  "verdict/VerdictButtons.tsx": ["pp.field", "pp.row", "pp.press("],
  "models/NewModel.tsx": ["pp.field", "pp.row", "pp.press("],
  "models/float/FloatModels.tsx": ["notePics.field", "notePics.row", "notePics.attach"],
  "agents/AgentsManager.tsx": ["pp.field", "pp.row", "pp.press("],
};
for (const [file, bits] of Object.entries(BOXES)) {
  const s = src(file);
  check(`source: ${file} uses usePromptPictures (${bits.join(", ")})`, s.includes("usePromptPictures") && bits.every((b) => s.includes(b)));
}

/* 2. In the browser. */
const SRC = { id: "pp-round", title: "Picture box check", at: new Date().toISOString(), options: [{ key: "a", label: "Thin legs", why: "thin" }, { key: "b", label: "Thick legs", why: "thick" }] };
const lanes = await fetch(`${base}/api/lanes`).then((r) => r.json()).catch(() => null);
if (lanes?.feed) lanes.feed.iterations = [SRC, ...(lanes.feed.iterations ?? [])];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST" };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const sent = [];
await page.route(/127\.0\.0\.1:47821|localhost:47821/, (r) => {
  const q = r.request(), path = new URL(q.url()).pathname;
  if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
  if (q.method() === "POST") { sent.push({ path, body: q.postDataJSON() }); return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify({ ok: true, at: new Date().toISOString() }) }); }
  if (path === "/lanes" && lanes) return r.fulfill({ status: 200, contentType: "application/json", headers: CORS, body: JSON.stringify(lanes) });
  return r.fulfill({ status: 404, headers: CORS, body: "" });
});
await page.route(/\/api\/lanes$/, (r) => (lanes ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(lanes) }) : r.continue()));

/** Paste a small PNG on the element, as the browser does from the clipboard. */
const paste = (sel) => page.evaluate((s) => {
  const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d").fillRect(5, 5, 20, 20);
  return new Promise((ok) => c.toBlob((b) => {
    const dt = new DataTransfer(); dt.items.add(new File([b], "a.png", { type: "image/png" }));
    document.querySelector(s).dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); ok(true);
  }, "image/png"));
}, sel);
const hasPic = (body) => JSON.stringify(body).includes('"picture":{"mime":"image/') || (Array.isArray(body?.edits) && body.edits.some((e) => e.picture?.data));
const marked = async (sel) => /\[pic \d+\]/.test(await page.inputValue(sel));

try {
  /* Research ask (had pictures before). */
  await page.goto(`${base}/research`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-ask-text]", { timeout: 120_000 });
  await page.fill("[data-ask-text]", "find out");
  await paste("[data-ask-text]");
  await page.waitForSelector("[data-ask-picture]", { timeout: 10_000 });
  await page.click("[data-ask-send]");
  await page.waitForFunction(() => document.querySelectorAll("[data-asked]").length >= 1, null, { timeout: 20_000 });
  check("Research ask: the send carries the picture", sent.some((s) => hasPic(s.body)), JSON.stringify(sent.at(-1))?.slice(0, 160));

  /* Feed: Anything to add, then the verdict words box, on a round card. */
  sent.length = 0;
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${base}/home`, { waitUntil: "load", timeout: 180_000 });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.click("[data-hub-section='feed']", { timeout: 20_000 });
  await page.waitForSelector("[data-feed-item][data-open] [data-feed-note]", { timeout: 60_000 });
  const id = await page.evaluate(() => document.querySelector("[data-feed-item][data-open] [data-feed-note]").closest("[data-feed-item]").getAttribute("data-feed-item"));
  const card = `[data-feed-item="${id}"]`;
  const key = await page.evaluate((c) => document.querySelector(c + " [data-feed-option]").getAttribute("data-feed-option"), card);
  const opt = `${card} [data-feed-option="${key}"]`;

  /* The verdict words box first (Try again, then "say why"): its send is a note with the picture, then the verdict names it. */
  await page.click(`${opt} [data-verdict-button='again']`);
  await page.click(`${opt} [data-verdict-why]`, { timeout: 15_000 });
  await page.fill(`${opt} [data-verdict-words]`, "thicker");
  await paste(`${opt} [data-verdict-words]`);
  await page.waitForSelector(`${opt} [data-prompt-pic]`, { timeout: 10_000 });
  check("Verdict words: thumbnail with a cross and [pic N] in the words", (await page.locator(`${opt} [data-prompt-pic-remove]`).count()) === 1 && (await marked(`${opt} [data-verdict-words]`)));
  sent.length = 0;
  await page.click(`${opt} [data-verdict-send]`);
  await page.waitForFunction(() => !document.querySelector("[data-verdict-words]"), null, { timeout: 20_000 });
  check("Verdict words: the send carries the picture", sent.some((x) => hasPic(x.body)), JSON.stringify(sent.map((x) => x.path)));

  /* The cross takes a picture off, and its mark out of the words. */
  await page.fill(`${card} [data-feed-note]`, "like this");
  await paste(`${card} [data-feed-note]`);
  await page.waitForSelector(`${card} [data-feed-note] ~ *, ${card} [data-prompt-pic]`, { timeout: 10_000 });
  check("Feed note: thumbnail with a cross and [pic N] in the words", (await page.locator(`${card} [data-prompt-pic-remove]`).count()) === 1 && (await marked(`${card} [data-feed-note]`)));
  await page.click(`${card} [data-prompt-pic-remove]`);
  check("Feed note: the cross takes the picture and its mark off", (await page.locator(`${card} [data-prompt-pic]`).count()) === 0 && !(await marked(`${card} [data-feed-note]`)));
  await paste(`${card} [data-feed-note]`);
  await page.waitForSelector(`${card} [data-prompt-pic]`, { timeout: 10_000 });
  sent.length = 0;
  await page.click(`${opt} [data-feed-pick]`);
  await page.click(`${card} [data-feed-save]`);
  await page.waitForFunction((c) => /Saved/.test(document.querySelector(c + " [data-feed-line]")?.textContent ?? ""), card, { timeout: 20_000 });
  check("Feed note: the send carries the picture (a note press with it, then the answer)", sent.some((x) => x.path === "/lanes/press" && hasPic(x.body)) && sent.some((x) => x.path === "/lanes/press" || x.path === "/lanes/answer"), JSON.stringify(sent.map((x) => x.path)));
} catch (e) { console.log(String(e.message).slice(0, 300)); console.log(await page.evaluate(() => { const o = document.querySelector("[data-feed-item][data-open] [data-feed-option]"); return (o ? o.innerText : "no option").slice(0, 400) + " | feed from=" + document.querySelector("[data-feed]")?.getAttribute("data-from"); }).catch(() => "")); console.log(JSON.stringify(sent.map((x) => x.path))); await page.screenshot({ path: process.env.SHOT ?? "promptpics-fail.png" }).catch(() => {}); check("ran through", false, "see above"); }
await page.evaluate(() => localStorage.clear()).catch(() => {});
await browser.close();
process.exit(done());
