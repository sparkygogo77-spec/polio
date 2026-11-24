/**
 * 🗂️ HEADER: what tests/header-buttons.mjs and tests/header-folders.mjs share. A stand-in Helper (the real server, on
 * a port of its own, over a handovers folder made here: two lanes under C25, one on the Builder and one on Blender,
 * three open questions, two guides, pictures from two chats) answers the Builder in place of the one at 47821; the
 * saved board solface is open and the coordinator panel docked.
 */
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const HELPER = "http://127.0.0.1:47821";

export function checker() {
  const results = [];
  const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
  const done = () => { const failed = results.filter((r) => !r).length; console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`); return failed ? 1 : 0; };
  return { check, done };
}

/** The stand-in's folder. */
function folder({ old = false, round = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "header-"));
  const handovers = join(root, "handovers");
  mkdirSync(join(handovers, "open", "markup", "round-1"), { recursive: true });
  mkdirSync(join(handovers, "open", "shots"), { recursive: true });
  const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const C = { id: uid(25), name: "Coordinator 25", lane: "coordinator-25", code: "C25", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
  const SHELF = { id: uid(41), name: "Shelf", lane: "shelf", code: "SHELF", emoji: "📚", kind: "lane", state: "need", runBy: C.id, area: "Builder", lastSeen: ago(2), turns: 1, note: "Building the shelf.",
    files: [{ path: "handovers/open/shots/result.png", label: "The shelf, as built", kind: "picture" }], products: [{ code: "shelf", emoji: "📚", title: "The shelf page", at: ago(5), kind: "page", path: "shelf.html" }] };
  const LAMP = { id: uid(42), name: "Lamp", lane: "lamp", code: "LAMP", emoji: "🪔", kind: "lane", state: "work", runBy: C.id, area: "Blender", lastSeen: ago(3), turns: 1, note: "Modelling the lamp." };
  const Q = (id, order, about, question) => ({ id, order, about, question, what: "w", why: "y", how: "h", asked: ago((old ? (about === "lamp" ? 2880 : 1800) : 10) + order),
    options: [{ key: "a", label: "plain", desc: "d", pick: true }, { key: "b", label: "careful", desc: "d" }], answer: "", answeredAt: "" });
  const FEED = { updated: ago(0), decisions: [Q("q1", 1, "shelf", "First?"), Q("q2", 2, "shelf", "Second?"), Q("q3", 3, "lamp", "Third?")], merges: [], checks: [],
    iterations: round ? [{ id: "r1", lane: "SHELF", title: "Shelf look", options: [{ key: "a", label: "A", picture: "handovers/open/shots/result.png" }, { key: "b", label: "B", picture: "handovers/open/markup/round-1/mark.png" }], pick: "a", chosen: "" }] : [],
    coordinators: [{ id: "c25", name: "Coordinator 25", chats: [C, SHELF, LAMP] }] };
  const LANES = join(handovers, "lanes.json");
  writeFileSync(LANES, JSON.stringify(FEED, null, 1));
  writeFileSync(join(handovers, "SINCE-LAST-MESSAGE.md"), "# Since\n\n## Not yet told\n- (blue) 23 Nov (C25): the shelf is live.\n\n## Told (newest first; trim past 20)\n");
  writeFileSync(join(handovers, "GUIDES.md"), "# Guides for J (newest first)\n\n- 23 Nov 2026 · **Laptop sync** · `handovers/SYNC.md` · one command · J: run it.\n- 22 Nov 2026 · **Older guide** · `handovers/OLD.md` · older · J: read it.\n");
  writeFileSync(join(handovers, "SYNC.md"), "# Laptop sync\n\nOne command sends everything.\n");
  writeFileSync(join(handovers, "OLD.md"), "# Older guide\n\nOld words.\n");
  const PNG = new URL("./fixtures/decisions/a.png", import.meta.url);
  const pic = join(handovers, "open", "markup", "round-1", "mark.png");
  copyFileSync(PNG, pic); copyFileSync(PNG, join(handovers, "open", "shots", "result.png"));
  utimesSync(pic, new Date(Date.now() + 86400_000), new Date(Date.now() + 86400_000));
  return { root, LANES };
}

const call = (port, path, { origin = null, method = "GET", body = null } = {}) => new Promise((resolve, reject) => {
  const headers = { ...(origin ? { origin } : {}), ...(body !== null ? { "content-type": "application/json" } : {}) };
  const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => {
    const parts = []; res.on("data", (c) => parts.push(c));
    res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) }));
  });
  req.on("error", reject); if (body !== null) req.write(body); req.end();
});

/** The stand-in Helper, a browser on the Builder with solface open and the panel docked. */
export async function open(BASE, opts = {}) {
  const { root, LANES } = folder(opts);
  const posts = [];
  const Sv = await import("../helper/server/server.ts");
  const { Pairing } = await import("../helper/server/pairing.ts");
  const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
  const live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
  const forward = async (route) => {
    const r = route.request(), u = new URL(r.url());
    if (!(u.pathname === "/health" || u.pathname.startsWith("/lanes"))) return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
    if (r.method() === "POST") posts.push({ path: u.pathname, body: JSON.parse(r.postData() ?? "{}") });
    const res = await call(live.port, u.pathname + u.search, { origin: r.headers()["origin"] ?? null, method: r.method(), body: r.method() === "POST" ? r.postData() ?? "" : null });
    const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
    return route.fulfill({ status: res.status, headers, body: res.buf });
  };
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await ctx.route(`${HELPER}/**`, forward);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForFunction(() => document.querySelector('[data-head-open="questions"]')?.getAttribute("data-count") === "3", null, { timeout: 40_000 }).catch(() => {});
  const close = async () => { await browser.close(); await live.close?.(); };
  return { page, errors, close, posts, handovers: join(root, "handovers") };
}

/** Where a selector stands, or null. */
export const boxOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right }; }, sel);
