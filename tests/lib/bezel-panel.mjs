/**
 * 🪟 BEZEL: the shared set-up for tests/bezel-*.mjs. A stand-in Helper with one coordinator (C25), two drawn edits
 * kept for the next message (the two pencils on the bottom line), and one picture round whose files are missing,
 * then the saved board solface with the coordinator panel docked at the left.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./board.mjs";

const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C25 = row(25, "Coordinator 25", "work", { kind: "coordinator", lane: "coordinator-25", code: "C25", emoji: "🧭", whole: ["I'll tell you what landed on your next message."] });
const chats = ["DOWNLOAD", "POLISH2", "BUBBLE", "VOID"].map((c, i) => row(30 + i, c, i % 2 ? "work" : "done", { code: c, runBy: C25.id, area: "Builder", note: `Working on ${c.toLowerCase()}.`, steps: 40, budget: 120, contextPct: 15 }));
/** A round whose three pictures were never kept (as on J's laptop copy), and one whose picture is real. */
export const ROUND = {
  id: "void-match", lane: "void", n: 2, title: "The black void under the coordinator panel: which fade?", at: "2026-11-15", pick: "pour", chosen: "", edited: false,
  options: [
    { key: "pour", label: "Pour: the panel's fire pours down", picture: "handovers/open/void/round-2-pour.png" },
    { key: "rim", label: "Rim: the fire stays on the edges", picture: "handovers/open/void/round-2-rim.png" },
    { key: "ember", label: "Ember: a short band and a glowing seam", picture: "handovers/open/void/round-2-ember.png" },
  ],
};
export const REAL = { ...ROUND, id: "real-round", title: "A round whose pictures are there", options: ROUND.options.map((o) => ({ ...o, picture: `handovers/open/real/${o.key}.png` })) };
export const FEED = { decisions: [], merges: [], checks: [], iterations: [ROUND, REAL], coordinators: [{ id: "c", name: "Coordinator", chats: [C25, ...chats] }] };
/** A 3×2 png, red. */
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEklEQVR4nGP4z8AARAwMDAwAAP8B/1Ry0+wAAAAASUVORK5CYII=", "base64");
/** Two drawn edits kept for the next message: the line's two pencils. */
const KEPT = { edits: [
  { id: 1, kind: "stroke", note: "", after: [], shape: "line", points: [{ x: 10, y: 10 }, { x: 60, y: 40 }], elements: [], near: [] },
  { id: 2, kind: "area", note: "", after: [], box: { x: 80, y: 40, w: 90, h: 60 }, elements: [] },
], pics: {}, focus: null, zoom: false, failed: "" };

/** Chats at work now (rows of FEED a test pushes here): each sends a fresh beat, and so glows. */
export const BEATING = [];
const beats = () => BEATING.map((c) => ({ session: c.id, name: c.lane, at: Date.now() }));

export async function openPanel(base, shots, { kept = true, answers = {}, path = "/builder" } = {}) {
  const posts = [];
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(base).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (method === "GET" && answers[u.pathname]) return json(answers[u.pathname]);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); return json({ ok: true, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: beats(), now: Date.now() });
    if (/\/open\/real\/\w+\.png$/.test(u.pathname)) return r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: PNG });
    if (/\.png$/.test(u.pathname)) return r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "not here" });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: beats(), now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  /* The round pictures, wherever the feed's door is (the Helper, or the Builder's own lanes route): the real round's are there, the rest 404. */
  await ctx.route(/\/open\/(void|real)\/[\w-]+\.png(\?.*)?$/, (r) => (/\/open\/real\//.test(r.request().url())
    ? r.fulfill({ status: 200, contentType: "image/png", headers: { "access-control-allow-origin": "*" }, body: PNG })
    : r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "not here" })));
  await ctx.addInitScript((kept) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.markup.kept.v1", JSON.stringify(kept)); } catch {} }, kept ? KEPT : { edits: [], pics: {}, focus: null, zoom: false, failed: "" });
  const page = await ctx.newPage();
  const slow = Number(process.env.SLOW) || 1; /* SLOW=4: every wait four times as long, for a PC with many chats at work */
  page.setDefaultTimeout(30_000 * slow);
  page.setDefaultNavigationTimeout(150_000 * slow); /* a dev server on a busy PC takes over 30 s to hand over the first page */
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, base, "solface", { path });
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 * slow });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-terminal-line]").waitFor({ timeout: 60_000 * slow });
  await page.waitForTimeout(1200);
  const shoot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
  const rectOf = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; }, sel);
  return { browser, page, errors, shoot, rectOf, posts };
}

export function checker() {
  const results = [];
  const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
  const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };
  return { check, done };
}

/** Part 2: open Mark up (the panel stays docked at the left). */
export async function markUp(page) {
  await page.locator("[data-markup-button]").first().click();
  await page.locator("[data-markup-layer]").waitFor();
  await page.waitForTimeout(500);
}
/** Part 2: draw a line across the board from `a` to `b` (screen points). */
export async function draw(page, a, b) {
  await page.mouse.move(a[0], a[1]); await page.mouse.down();
  await page.mouse.move(b[0], b[1], { steps: 12 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(250);
}
