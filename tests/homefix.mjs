#!/usr/bin/env node
/**
 * 🏠 HOMEFIX (J, 2 Dec 2026): Home closes itself when anything else opens; a question opens the question; a Delete
 * with Undo on every question; the Console helper and Helper tray icon open their own pages.
 *   node --import ../shared/pw-args.mjs tests/homefix.mjs http://localhost:3352
 * One check per brief item:
 *   1. Home up over a model, then Usage opened from the left: Home goes and stays gone (base: closing the model to make
 *      room for Usage brought Home back over it). Opening a model with Home up takes Home down too.
 *   2. Home up, a question opened from the coordinator panel: the question shows, Home is down.
 *   3. Lanterns › Questions: the row has a Delete; it goes at once, Undo brings it back, nothing is sent.
 *   4. Helper tray icon and Console helper: their own page in Home (not the model under Home).
 * Feed fixture and Helper stand-in as tests/qfix-questions.mjs; nothing reaches J's real Helper.
 */
import fs from "node:fs";
import { chromium } from "playwright-core";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3352").replace(/\/$/, "");
const SHOTS = process.env.SHOTS ?? "";
let bad = 0;
const check = (name, ok, got = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : `  (${got})`}`); if (!ok) bad++; };

const PIC = "open/qfix/pic.png";
const LIVE = { id: "homefix-q", about: "QFIXSPIDER", question: "Which bite should your spider use first (HOMEFIX test)?", what: "Four bites for the spider.", why: "The first one ships.", how: "Pick one.", multi: false,
  options: ["a", "b", "c", "d"].map((k, i) => ({ key: k, label: `Bite ${k.toUpperCase()}`, desc: `The ${i + 1}th bite`, picture: PIC })), answer: "", askedAt: "2026-12-02T01:00:00Z" };
const GONE = { id: "homefix-gone", about: "QFIXGONE", question: "Which legs for the spider (QFIX test, chat put away)?", options: [{ key: "a", label: "Long" }, { key: "b", label: "Short" }], answer: "" };
const CHATS = [
  { id: "local_qfix_live", code: "QFIXSPIDER", name: "QFIXSPIDER", lane: "qfixspider", kind: "lane", state: "work" },
  { id: "local_qfix_gone", code: "QFIXGONE", name: "QFIXGONE", lane: "qfixgone", kind: "lane", state: "done", hidden: true },
];
/* a 4×3 png */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAADCAIAAAA7ljmRAAAAFklEQVR4nGP8z8DAwMDAxMDAwMAAAAwVAQGpkV6kAAAAAElFTkSuQmCC", "base64");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [], posted = [];
page.on("pageerror", (e) => errors.push(process.env.STACK ? String(e.stack).slice(0, 400) : e.message));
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


const homeOpen = () => page.evaluate(() => window.__home.state().open);
const settle = (ms = 900) => page.waitForTimeout(ms);
try {
  /* The saved board (the model view lives on it), opened without waiting for a quiet network: the feed keeps polling. */
  await page.goto(`${BASE}/api/version`, { waitUntil: "load" });
  await seedBoard(page, readBoard("solface"));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => !!window.__floatModels && !!window.__home, null, { timeout: 90_000 });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await settle(1500);
  await page.evaluate(() => window.__home.open());
  await page.waitForSelector("[data-hub-project='mod:lanterns']", { timeout: 60_000 });

  /* 4. The interfaces open their own page, Home stays. */
  for (const id of ["tray", "console"]) {
    await page.evaluate(() => window.__home.open()); await settle(300);
    await page.click(`[data-hub-project='ui:${id}']`);
    await settle(500);
    const got = await page.evaluate((id) => ({ page: !!document.querySelector(`[data-hub-interface='${id}']`), home: window.__home.state().open, parts: Number(document.querySelector("[data-hub-interface-parts]")?.getAttribute("data-hub-interface-parts") ?? 0) }), id);
    check(`4. ${id}: its own page in Home, not empty`, got.page && got.home && got.parts > 0, JSON.stringify(got));
    if (got.page) await page.click("[data-hub-interface-back]");
  }

  /* 3. Delete with Undo in Lanterns › Questions. */
  await page.evaluate(() => window.__home.open()); await settle(300);
  await page.click("[data-hub-project='mod:lanterns']");
  await page.waitForSelector("[data-hub-section='questions']", { timeout: 20_000 });
  await page.click("[data-hub-section='questions']");
  await page.waitForSelector("[data-hub-question='homefix-q']", { timeout: 30_000 }).catch(() => {});
  const del = page.locator("[data-hub-question='homefix-q'] [data-question-delete='homefix-q']");
  const hasDel = (await del.count()) === 1;
  let gone = false, back = false, undoShown = false;
  if (hasDel) {
    await del.click(); await settle(300);
    gone = (await page.locator("[data-hub-question='homefix-q']").count()) === 0;
    undoShown = (await page.locator("[data-undo-delete-key='homefix-q']").count()) === 1;
    if (undoShown) { await page.click("[data-undo-delete-key='homefix-q']"); await settle(300); }
    back = (await page.locator("[data-hub-question='homefix-q']").count()) === 1;
  }
  const sentDelete = posted.some((p) => p.path === "/lanes/press" && p.body.kind === "delete");
  check("3. a question has Delete: gone at once, Undo brings it back, nothing sent", hasDel && gone && undoShown && back && !sentDelete, JSON.stringify({ hasDel, gone, undoShown, back, sentDelete }));
  await page.click("[data-hub-mod-back]").catch(() => {});

  /* 1. Opening a model takes Home down; Usage opened over the model keeps it down. */
  await page.evaluate(() => window.__floatModels.view({ name: "Homefix model", url: "/homefix-test/m.glb", ext: "glb" }));
  await settle();
  const afterModel = await homeOpen();
  await page.evaluate(() => window.__home.open());
  await settle(300);
  const usage = page.locator("[data-graphs-key]:visible").first();
  const hasUsage = (await usage.count()) === 1;
  if (hasUsage) await usage.click();
  await settle(1200);
  const afterUsage = await page.evaluate(() => ({ home: window.__home.state().open, who: window.__workspace?.who() ?? null }));
  check("1. a model opened with Home up takes Home down", afterModel === false, `home open: ${afterModel}`);
  check("1. Usage opened from the left over Home and a model: Home goes and stays gone", hasUsage && afterUsage.home === false && afterUsage.who === "graphs", JSON.stringify({ hasUsage, ...afterUsage }));
  if (hasUsage) await usage.click().catch(() => {});

  /* 2. A question opened from the coordinator panel with Home up: the question, not Home. */
  await page.evaluate(() => window.__floatModels.view({ name: "Homefix model", url: "/homefix-test/m.glb", ext: "glb" }));
  await settle(500);
  await page.evaluate(() => window.__home.open());
  await settle(300);
  if (process.env.PROBE) console.log(await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => [...e.attributes].some((a) => a.value === "homefix-q")).map((e) => `${e.tagName} ${[...e.attributes].map((a) => a.name).filter((n) => n.startsWith("data-")).join(" ")} vis=${e.getBoundingClientRect().width > 0}`).slice(0, 20).join(String.fromCharCode(10))));
  let used = "";
  for (const sel of ["button[data-manager-pane-question='homefix-q']", "[data-qbox='homefix-q'] [data-qbox-open-cube]", "[data-chat-question='homefix-q'] [data-chat-question-title]", "[data-manager-cube-question-open='homefix-q']"]) {
    const el = page.locator(`${sel}:visible`).first();
    if (await el.count()) { await el.click(); used = sel; break; }
  }
  await settle(1200);
  const q = await page.evaluate(() => ({ home: window.__home.state().open, who: window.__workspace?.who() ?? null, shown: !!document.querySelector("[data-manager-slide='homefix-q'], [data-manager-pane-question='homefix-q'][data-in-place], [data-manager-question='homefix-q'], [data-inbox-question='homefix-q']") }));
  check("2. a question pressed with Home up opens that question and Home goes", !!used && q.home === false && q.shown, JSON.stringify({ used, ...q }));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  const at = await page.evaluate(() => ({ url: location.href, fm: !!window.__floatModels, home: window.__home?.state?.().open, canvas: !!document.querySelector("[data-page-window]") })).catch(() => null);
  check("ran to the end", false, `${String(e).slice(0, 200)} at ${JSON.stringify(at)} errors ${errors.slice(0, 2).join(" | ")}`);
} finally {
  await browser.close();
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
