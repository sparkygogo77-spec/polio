#!/usr/bin/env node
// PAPERVIEW2 part 3: three picks on one question arrive as three in lanes.json (inbox card and coordinator page).
// node --import ../shared/pw-args.mjs tests/paperview2-multi.mjs http://localhost:3431   (stand-in Helper, as tests/inbox.mjs)
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3131").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- a handovers folder of our own ---- */
const root = mkdtempSync(join(tmpdir(), "inbox-"));
const handovers = join(root, "handovers");
mkdirSync(join(handovers, "open", "markup", "round-1"), { recursive: true });
mkdirSync(join(handovers, "open", "shots"), { recursive: true });
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(22), name: "Coordinator 22", lane: "coordinator-22", code: "C22", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
const SHELF = { id: uid(31), name: "Shelf", lane: "shelf", code: "SHELF", emoji: "📚", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(2), turns: 1, note: "Building the shelf.",
  files: [{ path: "handovers/open/shots/result.png", label: "The shelf, as built", kind: "picture" }] };
const CARDS = { id: uid(32), name: "Cards", lane: "cards", code: "CARDS", emoji: "🃏", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(3), turns: 1, note: "Drawing the cards." };
const Q = (id, order, about, question, extra = {}) => ({ id, order, about, question, what: `What ${id} is about.`, why: `Why ${id} matters.`, how: `How ${id} would go.`, asked: ago(10 + order),
  options: ["a", "b", "c", "d"].map((k) => ({ key: k, label: `${id} way ${k}`, desc: `Gives ${id} ${k}.`, ...(k === "a" ? { pick: true } : {}) })), answer: "", answeredAt: "", ...extra });
const FEED = {
  updated: ago(0),
  decisions: [Q("shelf-order", 1, "shelf", "Which jump comes first on the shelf?"), Q("shelf-size", 2, "shelf", "How tall should the shelf be?"), Q("card-look", 3, "cards", "Which look for the question card?"),
    Q("old-one", 4, "cards", "An old question?", { answer: "a", answeredAt: ago(60) })],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c22", name: "Coordinator 22", chats: [C, SHELF, CARDS] }],
};
const LANES = join(handovers, "lanes.json");
writeFileSync(LANES, JSON.stringify(FEED, null, 1));
const lanesNow = () => JSON.parse(readFileSync(LANES, "utf8"));
const question = (id) => lanesNow().decisions.find((d) => d.id === id);
writeFileSync(join(handovers, "SINCE-LAST-MESSAGE.md"), ["# Since J's last message", "The coordinator opens every message from this file.", "", "## Not yet told", "- (blue) 22 Nov (C22): the shelf is merged and live.", "- (blue) 22 Nov (C22), found: the cards need",
  "  a Helper update before they answer.", "", "## Told (newest first; trim past 20)", "- 21 Nov (C21): the laptop is set up.", ""].join("\r\n"));
const GUIDES = join(handovers, "GUIDES.md");
writeFileSync(GUIDES, ["# Guides for J (newest first)", "Every how-to written for J gets one line here.", "", "- 22 Nov 2026 · **Laptop set-up and sync** · `handovers/LAPTOP-SYNC.md` · one command sends Pleo between PC and laptop · J: make one empty private repo.",
  "- 21 Nov 2026 · **Laptop copy (zip)** · `LAPTOP-README.md` inside `handovers/open/Pleo-laptop.zip` · unzip Pleo onto the laptop · J: unzip it.", "- **Outside** · `../outside.md` · must never be read.", ""].join("\n"));
writeFileSync(join(handovers, "LAPTOP-SYNC.md"), "# Laptop set-up and sync\n\nOne command sends everything.\n\n## Steps\n1. Make the **repo**.\n2. Run `sync.ps1`.\n\n```\npowershell sync.ps1\n```\n\n> Keep the key gh" + "p_" + "A".repeat(30) + " safe.\nLast line of the laptop guide.\n");
writeFileSync(join(root, "outside.md"), "OUTSIDE WORDS");
const PNG = new URL("./fixtures/decisions/a.png", import.meta.url);
const older = join(handovers, "open", "markup", "round-1", "older.png"), newer = join(handovers, "open", "markup", "round-1", "newer.png");
copyFileSync(PNG, older); copyFileSync(PNG, newer); copyFileSync(PNG, join(handovers, "open", "shots", "result.png"));
utimesSync(older, new Date(Date.now() - 3 * 86400_000), new Date(Date.now() - 3 * 86400_000));
utimesSync(newer, new Date(Date.now() + 86400_000), new Date(Date.now() + 86400_000)); /* newer than the chat's own picture, whatever the clock */

let Sv = null, Pairing = null, live = null;
try {
  Sv = await import("../helper/server/server.ts");
  ({ Pairing } = await import("../helper/server/pairing.ts"));
  const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
  live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
} catch (e) { check("the Helper's inbox read and a stand-in Helper", false, String(e?.stack ?? e).slice(0, 400)); }

const call = (port, path, { origin = null, method = "GET", body = null } = {}) => new Promise((resolve, reject) => {
  const headers = { ...(origin ? { origin } : {}), ...(body !== null ? { "content-type": "application/json" } : {}) };
  const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c));
    res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) }));
  });
  req.on("error", reject); if (body !== null) req.write(body); req.end();
});
const posts = [];
/** The page's call forwarded to the stand-in as the page sent it. */
async function forward(route) {
  const r = route.request(), u = new URL(r.url());
  if (!live || !(u.pathname === "/health" || u.pathname.startsWith("/lanes"))) return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  if (r.method() === "POST") posts.push({ path: u.pathname, body: JSON.parse(r.postData() ?? "{}") });
  const res = await call(live.port, u.pathname + u.search, { origin: r.headers()["origin"] ?? null, method: r.method(), body: r.method() === "POST" ? r.postData() ?? "" : null });
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
}

/* ---- the Builder ---- */
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
await ctx.route(`${HELPER}/**`, forward);
/* This PC's own files are not the test's: the Builder's own door says it has none, so it asks the (stand-in) Helper. */
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}); };

await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector("[data-inbox-shelf]", { timeout: 30_000 }).catch(() => {});
await page.waitForFunction(() => document.querySelector('[data-inbox-jump="guides"]')?.getAttribute("data-inbox-count") === "3", null, { timeout: 20_000 }).catch(() => {});

await page.locator('[data-head-open="questions"]').click();
const card = page.locator('[data-inbox-question="shelf-order"]');
await card.waitFor({ timeout: 60_000 });
const pick = async (k) => { await card.locator(`[data-inbox-choose="${k}"]`).click(); };
for (const k of ["a", "c", "d"]) await pick(k).catch((e) => console.log("press", k, e.message.slice(0, 80)));
await page.waitForTimeout(600);
check("picking sends nothing yet", question("shelf-order").answer === "", question("shelf-order").answer);
await card.locator("[data-inbox-send-picks]").click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1200);
check("pick three, read three", question("shelf-order").answer === "a, c, d", JSON.stringify(question("shelf-order").answer));
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
await live?.close?.();
console.log(`${results.filter(Boolean).length}/${results.length}`);
process.exit(results.every(Boolean) ? 0 : 1);
