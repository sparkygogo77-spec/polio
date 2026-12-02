#!/usr/bin/env node
/**
 * ❓ QFIX item 1-4 on the page (J, 2 Dec 01:37: "I cant answer my questions here"):
 *   node --import ../shared/pw-args.mjs tests/qfix-questions.mjs http://localhost:3343
 *   SHOTS=<folder> saves the opened row and the folded list.
 *
 * Opens Lanterns › Questions in Home with two questions of its own put into the real feed (a live chat's, with four
 * options and pictures, and a put-away chat's), then:
 *   1. a press on the row expands it in place: What / Why, four options, the letters, Choose, + line, the typed answer;
 *   2. pointing at every option and picture changes nothing: the address, Home and no model view or files pane;
 *   3. B, then Choose B, posts {id, answer: "b"} to the Helper's /lanes/answer, as the C-Panel's card does;
 *   4. the put-away chat's question reads "its chat ended", not "waiting for you", under the live one.
 * Nothing reaches J's real Helper: /lanes/answer and /lanes/press are answered here.
 * Red on base: the row is not a button ([data-hub-question-toggle] is missing) and the put-away one says "waiting for you".
 */
import fs from "node:fs";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3343").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
let bad = 0;
const check = (name, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  (${got})`}`); if (!ok) bad++; };

const PIC = "open/qfix/pic.png";
const LIVE = { id: "qfix-test-live", about: "QFIXSPIDER", question: "Which bite should your spider use first (QFIX test)?", what: "Four bites for the spider.", why: "The first one ships.", how: "Pick one.", multi: false,
  options: ["a", "b", "c", "d"].map((k, i) => ({ key: k, label: `Bite ${k.toUpperCase()}`, desc: `The ${i + 1}th bite`, picture: PIC })), answer: "", askedAt: "2026-12-02T01:00:00Z" };
const GONE = { id: "qfix-test-gone", about: "QFIXGONE", question: "Which legs for the spider (QFIX test, chat put away)?", options: [{ key: "a", label: "Long" }, { key: "b", label: "Short" }], answer: "" };
const CHATS = [
  { id: "local_qfix_live", code: "QFIXSPIDER", name: "QFIXSPIDER", lane: "qfixspider", kind: "lane", state: "work" },
  { id: "local_qfix_gone", code: "QFIXGONE", name: "QFIXGONE", lane: "qfixgone", kind: "lane", state: "done", hidden: true },
];
/* a 4×3 png */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAFklEQVR4nGP8z8DAwMDAxMDAwMAAAAwVAQGpkV6kAAAAAElFTkSuQmCC", "base64");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [], posted = [];
page.on("pageerror", (e) => errors.push(e.message));
const withFixture = (raw) => {
  const feed = raw.feed ?? raw;
  feed.decisions = [LIVE, GONE, ...(feed.decisions ?? []).filter((d) => !/^qfix-test/.test(d.id))];
  const c = feed.coordinators?.[0];
  if (c) c.chats = [...CHATS, ...(c.chats ?? [])];
  else feed.coordinators = [{ id: "local_qfix_c", name: "QFIX test", chats: CHATS }];
  return raw;
};
await page.route("**/api/lanes", async (route) => {
  const r = await route.fetch();
  const j = await r.json().catch(() => null);
  if (!j?.feed) return route.fulfill({ response: r });
  await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(withFixture(j)) });
});
await page.route("**/api/lanes/file/**", async (route) => (route.request().url().includes("qfix") ? route.fulfill({ status: 200, contentType: "image/png", body: PNG }) : route.continue()));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  const u = new URL(route.request().url());
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  if (/^\/lanes\/(answer|press|ask)$/.test(u.pathname)) { posted.push({ path: u.pathname, body: JSON.parse(route.request().postData() ?? "{}") }); return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: '{"ok":true}' }); }
  if (u.pathname === "/lanes") { /* the feed through the Helper: same fixture */
    try { const r = await fetch(u, { headers: { Origin: "https://polio-two.vercel.app" } }); const j = await r.json(); return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(withFixture(j)) }); } catch { return route.abort(); }
  }
  if (u.pathname.startsWith("/lanes/file") && u.pathname.includes("qfix")) return route.fulfill({ status: 200, headers: { ...cors, "content-type": "image/png" }, body: PNG });
  try {
    const r = await fetch(u, { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { ...cors, "content-type": r.headers.get("content-type") ?? "application/octet-stream" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});

try {
  await page.goto(`${BASE}/home`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 180_000 });
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-section='questions']", { timeout: 20_000 });
  await page.click("[data-hub-section='questions']");
  await page.waitForSelector("[data-hub-question='qfix-test-live']", { timeout: 30_000 });

  const toggle = page.locator("[data-hub-question-toggle='qfix-test-live']");
  check("1a. the question's row is a press (it was a plain line)", (await toggle.count()) === 1);
  if (await toggle.count()) await toggle.click();
  const body = await page.evaluate(() => {
    const b = document.querySelector("[data-hub-question-body='qfix-test-live']");
    return b ? { options: b.querySelectorAll("[data-hub-option]").length, pics: b.querySelectorAll("[data-hub-option-pic]").length, letters: b.querySelectorAll("[data-hub-letter]").length, choose: !!b.querySelector("[data-hub-choose]"), line: !!b.querySelector("[data-hub-line]"), own: !!b.querySelector("[data-hub-own-words]"), what: /Four bites/.test(b.textContent ?? "") } : null;
  });
  check("1b. it expands in place: What, 4 options with pictures, A-D, Choose, + line, typed answer", !!body && body.options === 4 && body.pics === 4 && body.letters === 4 && body.choose && body.line && body.own && body.what, JSON.stringify(body));
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.locator("[data-hub-question='qfix-test-live']").screenshot({ path: `${SHOTS}/opened-row.png` }); }

  const before = await page.evaluate(() => ({ path: location.pathname, home: !!document.querySelector("[data-hub-mod]"), model: document.querySelectorAll("[data-model-stage],[data-float-model],[data-model-focus-stage]").length, files: document.querySelectorAll("[data-cpanel-files-folder]").length }));
  for (const sel of ["[data-hub-option='a']", "[data-hub-option-pic='b']", "[data-hub-option='c']", "[data-hub-letter='d']", "[data-hub-question-toggle='qfix-test-gone']"]) {
    const el = page.locator(sel).first();
    if (await el.count()) { await el.hover(); await page.waitForTimeout(350); }
  }
  const after = await page.evaluate(() => ({ path: location.pathname, home: !!document.querySelector("[data-hub-mod]"), model: document.querySelectorAll("[data-model-stage],[data-float-model],[data-model-focus-stage]").length, files: document.querySelectorAll("[data-cpanel-files-folder]").length }));
  check("2. pointing at the options and pictures changes nothing (address, Home, no model view, no files pane)", JSON.stringify(before) === JSON.stringify(after) && after.home, `${JSON.stringify(before)} → ${JSON.stringify(after)}`);

  await page.click("[data-hub-question-body='qfix-test-live'] [data-hub-letter='b']").catch(() => {});
  await page.click("[data-hub-question-body='qfix-test-live'] [data-hub-choose]").catch(() => {});
  await page.waitForTimeout(800);
  const ans = posted.find((p) => p.path === "/lanes/answer");
  check("3. B then Choose B posts {id, answer: \"b\"} to /lanes/answer, the C-Panel card's press", !!ans && JSON.stringify(ans.body) === JSON.stringify({ id: "qfix-test-live", answer: "b" }), JSON.stringify(posted));
  const said = await page.locator("[data-hub-question-said]").first().textContent().catch(() => "");
  check("3b. the row says it was sent", /^Sent B/.test(said ?? ""), said ?? "");

  const order = await page.evaluate(() => [...document.querySelectorAll("[data-hub-question]")].map((e) => e.getAttribute("data-hub-question")));
  const gone = await page.evaluate(() => document.querySelector("[data-hub-question='qfix-test-gone']")?.textContent ?? "");
  check("4. the put-away chat's question says its chat ended (not waiting for you), under the live one", /its chat ended/.test(gone) && !/waiting for you/.test(gone) && order.indexOf("qfix-test-gone") > order.indexOf("qfix-test-live"), gone);
  if (SHOTS) await page.locator("[data-hub-questions]").screenshot({ path: `${SHOTS}/questions.png` });
  check("5. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
