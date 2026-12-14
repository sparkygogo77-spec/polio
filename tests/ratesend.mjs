#!/usr/bin/env node
/**
 * 🎚 RATESEND (J, 13 Dec 2026): "it never should have gone in the first place without me sending it, remove the pick
 * buttons, lets go to ratings, 10 is a pick"; "hovering over the open in 3d button makes the pane glitch and flicker".
 *
 *   0. pure: the newest 10 wins on a single one, every 10 where several may; a round taken back is open again;
 *   1. the Feed, by mouse: six options rated, nothing sent (13 s, longer than the old timer), no Pick key anywhere;
 *      a reload keeps the six; pointing at "Open in 3D" leaves it where it is;
 *   2. one press on Send sends the six once, the 10 as the pick; Take it back tells the chat and the six are drafts again.
 *
 *   node tests/ratesend.mjs http://localhost:3815     (a dev server; the Helper is a stand-in)
 *
 * Covers: src/features/verdict/draftRules.ts, src/features/verdict/drafts.ts, src/features/verdict/roundSend.ts,
 * src/features/verdict/SendRound.tsx, src/features/verdict/VerdictButtons.tsx, src/features/feed/FeedView.tsx
 */
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3815").replace(/\/$/, "");
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const D = await import("../src/features/verdict/draftRules.ts");
const two = [{ question: "r", option: "a", score: 10, at: 1 }, { question: "r", option: "b", score: 10, at: 2 }, { question: "r", option: "c", score: 7, at: 3 }];
check("several 10s are all picks where several may win", JSON.stringify(D.picksOf(two, true)) === '{"r":["a","b"]}');
check("on a single one the newest 10 is the pick", JSON.stringify(D.picksOf(two, false)) === '{"r":["b"]}');
const A = await import("../helper/server/answered.ts");
const took = A.answersOf([{ kind: "verdict", target: "r", option: "b", level: "pick" }, { kind: "note", target: "r", text: D.takeBackNote("R", "B 10") }]);
check("a round taken back has no answer in the feed", !took.picks.has("r"));
check("and reads open again here", !("chosen" in D.reopen({ iterations: [{ id: "r", chosen: "b" }] }, ["r"]).iterations[0]));

/* ---- the stand-in Helper ---- */
const KEYS = ["A", "B", "C", "D", "E", "F"];
const round = { id: "ratesend-test-1", title: "Six lantern takes", about: "TEST", options: KEYS.map((key) => ({ key, label: `Take ${key}`, why: `What ${key} does`, glb: "lanterns/x/take.glb", picture: "open/x.png" })) };
const presses = [];
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const b = await chromium.launch({ headless: true });
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
await ctx.route("http://127.0.0.1:47821/**", async (r) => {
  const u = new URL(r.request().url()), cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-private-network": "true" };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
  if (r.request().method() === "POST") { if (u.pathname.startsWith("/lanes/")) presses.push({ path: u.pathname, ...(r.request().postDataJSON() ?? {}) }); return r.fulfill({ json: { ok: true }, headers: cors }); }
  if (u.pathname === "/health") return r.fulfill({ json: { ok: true }, headers: cors });
  if (u.pathname === "/projects/models") return r.fulfill({ json: { ok: true, blender: false, projects: [{ id: "lanterns", name: "Lanterns", groups: [], count: 1 }] }, headers: cors });
  if (u.pathname === "/lanes") return r.fulfill({ json: { ok: true, feed: { updated: new Date().toISOString(), coordinators: [], lanes: [], decisions: [], iterations: [round] }, beats: [], now: Date.now() }, headers: cors });
  if (/\.png$/.test(u.pathname)) return r.fulfill({ body: PNG, contentType: "image/png", headers: cors });
  return r.fulfill({ status: 404, json: { ok: false, error: "not in the stand-in" }, headers: cors });
});
await ctx.addInitScript(() => localStorage.setItem("polio.helper.seen", "1")); // this browser has met its Helper
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const card = page.locator(`[data-feed-item="${round.id}"]`);
const open = async () => {
  await page.goto(`${BASE}/home`, { waitUntil: "load", timeout: 240_000 });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 120_000 }).catch(() => {});
  if (await page.locator("[data-hub-project='mod:lanterns']").count()) await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForFunction(() => !!window.__hubMod, null, { timeout: 60_000 });
  await page.evaluate(() => window.__hubMod.section("feed"));
  await card.waitFor({ timeout: 150_000 }).catch(async () => { console.log("feed:", await page.evaluate(() => (document.querySelector("[data-feed]")?.innerText ?? document.body.innerText).slice(0, 400))); throw new Error("no card"); });
};
try {
  await open();
  const pip = (k, n) => card.locator(`[data-feed-option="${k}"] [data-rate-pip="${n}"]`);
  const SCORES = { A: 3, B: 10, C: 7, D: 5, E: 8, F: 1 };
  for (const k of KEYS) await pip(k, SCORES[k]).click();
  const n = () => card.locator("[data-send-round]").getAttribute("data-drafts");
  check("six options rated are six drafts", (await n()) === "6", String(await n()));
  check("it says they are not sent yet", /Not sent yet/.test(await card.locator("[data-not-sent]").innerText()));
  check("no Pick key on the round", (await card.getByRole("button", { name: /^(✓ )?Pick(ed)?$/ }).count()) === 0 && (await page.locator("[data-verdict-button='pick']").count()) === 0);
  await page.waitForTimeout(13_000);
  check("nothing goes by itself", presses.length === 0, JSON.stringify(presses).slice(0, 200));
  const b3 = card.locator('[data-feed-3d="C"]');
  await b3.scrollIntoViewIfNeeded();
  await page.mouse.move(2, 2);
  await page.waitForTimeout(200);
  const at = await b3.boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  const seen = new Set();
  for (let i = 0; i < 20; i++) { const x = await b3.boundingBox(); seen.add(`${Math.round(x.x)},${Math.round(x.y)}`); await page.waitForTimeout(50); }
  check("Open in 3D stays put under a still mouse", seen.size === 1 && seen.has(`${Math.round(at.x)},${Math.round(at.y)}`), [...seen].join(" | "));
  const fit = await card.locator("[data-feed-option]").evaluateAll((els) => els.every((e) => e.querySelector('[data-rate-pip="10"]').getBoundingClientRect().right <= e.getBoundingClientRect().right));
  check("the 10 is inside its card", fit);
  await open();
  check("a reload keeps the six drafts", (await n()) === "6", String(await n()));
  check("and still nothing was sent", presses.length === 0);
  await card.locator("[data-send-round-go]").click();
  await page.locator("[data-take-back]").first().waitFor({ timeout: 10_000 });
  const v = presses.filter((p) => p.kind === "verdict");
  check("one Send sends the six, once each", v.length === 6 && new Set(v.map((p) => p.option)).size === 6, JSON.stringify(v.map((p) => [p.option, p.level])));
  check("the 10 is the pick, told the way a pick was", v.filter((p) => p.level === "pick").map((p) => p.option).join() === "B" && presses.filter((p) => p.kind === "choose").map((p) => `${p.target}:${p.option}`).join() === `${round.id}:B`);
  await page.locator("[data-take-back]").first().click();
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("polio.round.drafts") ?? "{}")["ratesend-test-1"] ?? {}).length === 6, null, { timeout: 10_000 });
  check("Take it back tells the chat", presses.some((p) => p.kind === "note" && p.target === round.id && p.text.startsWith("Took back:")));
  await page.waitForTimeout(1500);
  check("and the six are drafts on an open round again", (await n()) === "6" && (await card.getAttribute("data-open")) !== null, `${await n()}`);
  /* ---- 3. What's new: an empty place is opened and said so, never a made-up card ---- */
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 240_000 });
  await page.waitForSelector("[data-agents-button]", { timeout: 120_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("studio:whats-new", { detail: { list: [{ merge: 1, added: [{ words: "A question waiting shows its age", where: "[data-not-there-at-all]", in: "C-Panel → a question", open: ["agents"], demo: "sample" }], removed: [] }] } })));
  await page.locator("[data-merge-news-item]").first().click();
  await page.locator("[data-agents-left]").first().waitFor({ timeout: 60_000 });
  const said = await page.locator("[data-merge-news-near-words], [data-merge-news-where]").filter({ hasText: /right now|C-Panel/ }).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  check("a What's new press opens the C-Panel and says the place is empty", said);
  check("no demo card", (await page.locator("[data-merge-news-demo], [data-merge-news-demo-frame]").count()) === 0);
  check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, String(e).slice(0, 400)); }
await b.close();
const bad = results.filter((x) => !x).length;
console.log(bad ? `${bad} of ${results.length} failed` : `all ${results.length} passed`);
process.exit(bad ? 1 : 0);
