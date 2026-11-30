#!/usr/bin/env node
/**
 * 🗂 QCARDS (J, 28 Nov 2026; brief Pleo/handovers/open/qcards-brief.md): five new looks for the queue bars, and each
 * question its own box with its model files as the answers.
 *
 *   0. pure: files go to the round that names them (stem in the title, last part a key), the rest by stem, never
 *      mixed; the question in big words is the round's first sentence; a press checks, a second press picks; "fit"
 *      spans a box over as many columns as it has answers; every look reads a stage word;
 *   1. the Builder's queue bars: each look draws one mark per waiting change, a press on the count turns to the next
 *      look and keeps it; the board does not move;
 *   2. the C-Panel's Lanterns: three boxes for three rounds (round 4's three, round 3's three, a stem of its own),
 *      the question is the first tab in big words; one press checks an answer, a right press picks it, Submit
 *      round sends the round's choice and its note (🎛 ROUNDDESK, 30 Nov);
 *      a Mark up send on a model shows its number; the slider sizes the answers; each layout draws.
 *
 *   POLIO_TURBO_ROOT=<Pleo> npx next dev --turbopack -p 3255
 *   node tests/qcards.mjs http://localhost:3255 [shots folder]
 *
 * Covers: src/features/queuebar/look.ts, src/features/queuebar/looks.tsx, src/features/queuebar/QueueBars.tsx, src/features/agents/coordpanel/cycler/qcards.ts, src/features/agents/coordpanel/cycler/QuestionCards.tsx, src/features/agents/coordpanel/cycler/marks.ts, src/features/agents/coordpanel/files/FilesPanel.tsx
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const BASE = (process.argv[2] ?? "http://localhost:3255").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? "";
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------ the rounds and files (webswing, 28 Nov) */
const ROUNDS = [
  { id: "webswing-1", lane: "webswing", n: 1, title: "🕸 WEBSWING: web-swinging, the whole move in one picture (jump, shoot, swing, let go, land), seen from the ring-arm side. Three feels. Play each in the Builder: C-Panel, Lanterns, webswing_r1_a1 / a2 / a3.", options: [{ key: "A1", label: "A1 · Tight and fast", picture: "handovers/open/webswing/round-1/a1_strobe.png" }, { key: "A2", label: "A2 · Long and floaty", picture: "handovers/open/webswing/round-1/a2_strobe.png" }, { key: "A3", label: "A3 · Chained double", picture: "handovers/open/webswing/round-1/a3_strobe.png" }] },
  { id: "webswing-3", lane: "webswing", n: 3, title: "🕸 WEBSWING round 3: the web zip. A hop, the line fires once nothing is in its way. Play: Lanterns, webswing_z_z1 / z2 / z3.", options: [{ key: "Z1", label: "Z1 · High anchor", picture: "handovers/open/webswing/round-3/z1_strobe.png" }, { key: "Z2", label: "Z2 · Level, long", picture: "handovers/open/webswing/round-3/z2_strobe.png" }, { key: "Z3", label: "Z3 · Low wall", picture: "handovers/open/webswing/round-3/z3_strobe.png" }] },
  { id: "webswing-4", lane: "webswing", n: 4, title: "🕸 WEBSWING round 4: the line as a rubber band, and web barriers. Each is a different thing. Play: Lanterns, webswing_b_b1 / b2 / b3.", options: [{ key: "B1", label: "B1 · Web wall", picture: "handovers/open/webswing/round-4/b1_HIGH_43.png", pick: true }, { key: "B2", label: "B2 · Rope barrier", picture: "handovers/open/webswing/round-4/b2_SIDE-R_130.png" }, { key: "B3", label: "B3 · Rubber band", picture: "handovers/open/webswing/round-4/b3_strobe.png" }] },
];
const NOW = Date.now();
const mf = (name, minsAgo, ext = "glb") => ({ name, path: `movement/webswing/${name}.${ext}`, ext, size: 900_000, at: NOW - minsAgo * 60_000 });
const MODELS = [
  mf("webswing_b_b1", 10), mf("webswing_b_b2", 11), mf("webswing_b_b3", 12), mf("webswing_b", 9, "blend"),
  mf("webswing_z_z1", 60), mf("webswing_z_z2", 61), mf("webswing_z_z3", 62), mf("webswing_z", 59, "blend"),
  mf("webswing_r1_a1", 300), mf("webswing_r1_a2", 301), mf("solo_take", 900),
];
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: MODELS.length, groups: [{ name: "movement", models: MODELS }] }] };
const PLEO = new URL("../../", import.meta.url);
const pictureOf = (path) => {
  const name = /([^/]+)\.(glb|blend)$/.exec(path)?.[1] ?? "";
  const r = ROUNDS.find((x) => x.title.includes(name.replace(/_[^_]+$/, "_")));
  const o = r?.options.find((x) => x.key.toLowerCase() === name.split("_").pop());
  const f = o ? new URL(o.picture, PLEO) : null;
  return f && existsSync(f) ? readFileSync(f) : null;
};

/* ------------------------------------------------------------ 0. pure */
const Q = await import("../src/features/agents/coordpanel/cycler/qcards.ts").catch((e) => { check("qcards.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (Q) {
  const rounds = ROUNDS.map((r) => ({ ...r, chosen: "", sets: [], pick: "" }));
  const boxes = Q.questionBoxes(MODELS, rounds);
  const ids = boxes.map((b) => `${b.id}:${b.files.length}`);
  check("0: files go to the round that names them (its own .blend too), the rest by stem, newest box first", JSON.stringify(ids) === JSON.stringify(["webswing-4:4", "webswing-3:4", "webswing-1:2", "stem:solo:1"]), JSON.stringify(ids));
  const mixed = boxes.some((b) => b.round && b.files.some((f) => !rounds.find((r) => r.id === b.round).title.includes(Q.stemOf(f.name) + "_") && !rounds.find((r) => r.id === b.round).title.includes(f.name + "_")));
  check("0: no box holds another round's file", !mixed);
  check("0: each answer knows its option key", boxes.find((b) => b.id === "webswing-4").keys["movement/webswing/webswing_b_b2.glb"] === "B2");
  check("0: the question in big words is the round's first sentence", Q.questionWords(ROUNDS[2].title) === "The line as a rubber band, and web barriers", Q.questionWords(ROUNDS[2].title));
  /* 🎛 ROUNDDESK (J, 30 Nov): a left press only checks; the right press picks (and again lets go). */
  const a = Q.pressAnswer([], "x"), b = Q.pressAnswer(a, "x"), c = Q.pressAnswer(b, "y");
  check("0: a press checks (a second changes nothing); a right press picks, again lets go", a.join() === "x" && b.join() === "x" && c.join() === "x,y" && Q.rightPress("", "x") === "x" && Q.rightPress("x", "x") === "" && Q.rightPress("x", "y") === "y");
  const f = Q.fitSpans([3, 1, 8], 500, 120);
  check("0: 'fit' spans a box over its answers, at most every column", f.cols === 3 && JSON.stringify(f.spans) === "[3,1,3]", JSON.stringify(f));
}
const L = await import("../src/features/queuebar/look.ts").catch((e) => { check("look.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (L) {
  check("0: five new looks and the old one, the pick first", L.LOOKS.length === 6 && L.LOOKS[0] === L.LOOK_PICK && L.LOOKS.at(-1) === "candy");
  check("0: a chip's words are short", L.stageShort({ stage: 2, fill: 0.6, moving: true, held: false, words: "Building · SKY working, step 3 of 9" }) === "building 3/9" && L.stageShort({ stage: 3, fill: 0.75, moving: false, held: true, words: "Held" }) === "held");
}

/* ------------------------------------------------------------ the stand-in Helper */
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const ch = (k, code, emoji, state, steps, budget) => ({ id: uid(k), name: code, title: code, kind: "lane", state, code, emoji, steps, budget, lastSeen: new Date().toISOString(), turns: 1 });
const C37 = { id: uid(37), name: "Coordinator 37", kind: "coordinator", state: "work", lane: "coordinator-37", code: "ALL", emoji: "🧭", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready." }] };
const VIEWER = ch(1, "VIEWER", "🎞", "work", 40, 120), MARKBOX = ch(2, "MARKBOX", "✏️", "work", 90, 120), QCARDS = ch(3, "QCARDS", "🗂", "work", 70, 130), SWING = ch(4, "WEBSWING", "🕸", "done", 120, 120);
const P = "2026-11-28T17:39:24.976Z";
const g = (id, state, chat, extra = {}) => ({ id, title: `Change ${id}`, state, chat: chat ? { code: chat.code, emoji: chat.emoji, id: chat.id } : null, edits: [{ press: P, n: [1] }], ...extra });
const STATUS = { updated: P, by: "coordinator 37", groups: [g("g1", "live", VIEWER), g("g2", "not-started", null), g("g3", "taken", SWING), g("g4", "building", VIEWER), g("g5", "building", QCARDS), g("g6", "merging", MARKBOX, { merge: 612 }), g("g7", "held", SWING, { why: "waits on J" })] };
const FEED = { decisions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C37, VIEWER, MARKBOX, QCARDS, SWING].map((x) => ({ ...x, runBy: C37.id })) }] };
const posts = [];
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type, x-polio-preview" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/marks") return json({ ok: true, ...STATUS });
    if (u.pathname === "/projects/models") return json(LIST);
    if (u.pathname === "/projects/preview") { const png = pictureOf(u.searchParams.get("path") ?? ""); return png ? r.fulfill({ status: 200, contentType: "image/png", headers: cors, body: png }) : r.fulfill({ status: 404, headers: cors, body: "" }); }
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route(/\/api\/lanes(\/file)?(\?.*)?$/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
}

let browser;
const errors = [];
try {
  if (SHOTS) { mkdirSync(join(SHOTS, "queuebars-1"), { recursive: true }); mkdirSync(join(SHOTS, "qcards-1"), { recursive: true }); }
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.agents.leftWidth.fit", "560"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));

  /* 1. the queue bars, each look */
  let clip = null;
  const marks = {};
  for (const [i, look] of ["ring", "chip", "steps", "beam", "orbs", "candy"].entries()) {
    await page.goto(`${BASE}/builder?qbar=${look}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(`[data-qbar-look-now="${look}"] [data-qbar-bar]`, { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => document.querySelectorAll("[data-agents-key]").length > 0, null, { timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const got = await page.evaluate((l) => ({ bars: document.querySelectorAll("[data-qbar-bar]").length, looks: document.querySelectorAll(l === "candy" ? "[data-qbar-track]" : `[data-qbar-look="${l}"]`).length }), look);
    marks[look] = got;
    if (!clip) clip = await page.evaluate(() => { const k = document.querySelector("[data-agents-key]")?.getBoundingClientRect(), q = document.querySelector("[data-qbar]")?.getBoundingClientRect(); if (!k || !q) return null; const x = Math.max(0, Math.min(k.left, q.left) - 8), y = Math.max(0, Math.min(k.top, q.top) - 8); return { x, y, width: Math.min(innerWidth - x, 720), height: Math.max(k.bottom, q.bottom) + 8 - y }; });
    if (SHOTS && clip) await page.screenshot({ path: join(SHOTS, "queuebars-1", `${String.fromCharCode(97 + i)}-${look}.png`), clip });
  }
  check("1: every look draws one mark per waiting change (6 waiting, 1 live)", Object.values(marks).every((m) => m.bars === 6 && m.looks === 6), JSON.stringify(marks));
  await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-qbar-look-now] [data-qbar-bar]").catch(() => {});
  await page.waitForTimeout(1500);
  const first = await page.getAttribute("[data-qbar]", "data-qbar-look-now");
  await page.click("[data-qbar-count]");
  const second = await page.getAttribute("[data-qbar]", "data-qbar-look-now");
  const kept = await page.evaluate(() => localStorage.getItem("polio.qbar.look"));
  check("1: the pick shows first; a press on the count turns to the next look and keeps it", first === "ring" && second === "chip" && kept === "chip", JSON.stringify({ first, second, kept }));
  await page.evaluate(() => localStorage.removeItem("polio.qbar.look"));

  /* 2. the Lanterns boxes */
  const openLanterns = async (layout) => {
    await page.goto(`${BASE}/builder${layout ? `?qcards=${layout}` : ""}`, { waitUntil: "domcontentloaded" });
    await page.locator("[data-agents-key]").first().waitFor({ timeout: 120_000 });
    await page.waitForTimeout(1200);
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
    await page.locator("[data-head-files]").click({ timeout: 60_000 });
    await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
    await page.waitForSelector("[data-qcards-box]", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(2500);
  };
  for (const [i, layout] of ["fit", "rows", "tabs"].entries()) {
    await openLanterns(layout);
    const drawn = await page.evaluate(() => ({ layout: document.querySelector("[data-qcards]")?.getAttribute("data-qcards"), boxes: document.querySelectorAll("[data-qcards-box]").length, tabs: document.querySelectorAll("[data-qcards-tab]").length }));
    check(`2: layout ${layout} draws`, drawn.layout === layout && (layout === "tabs" ? drawn.boxes === 1 && drawn.tabs === 4 : drawn.boxes === 4), JSON.stringify(drawn));
    if (SHOTS) { const r = await page.evaluate(() => { const e = document.querySelector("[data-cpanel-files]"); const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: Math.min(b.height, 1167 - b.y) }; }); await page.screenshot({ path: join(SHOTS, "qcards-1", `${String.fromCharCode(97 + i)}-${layout}.png`), clip: r }); }
  }
  await openLanterns("fit"); // J picked tabs as the default (29 Nov); the per-round boxes are read in "fit"
  const boxes = await page.evaluate(() => [...document.querySelectorAll("[data-qcards-box]")].map((b) => ({ id: b.getAttribute("data-qcards-box"), q: b.querySelector("[data-qcards-question] h3")?.textContent, size: parseFloat(getComputedStyle(b.querySelector("[data-qcards-question] h3")).fontSize), files: [...b.querySelectorAll("[data-qcards-answer]")].map((a) => a.getAttribute("data-qcards-answer").split("/").pop()) })));
  check("2: one box per round, plus the run no round names", boxes.map((b) => b.id).join() === "webswing-4,webswing-3,webswing-1,stem:solo", JSON.stringify(boxes.map((b) => b.id)));
  check("2: round 4's box holds its .blend and b1, b2, b3 only", JSON.stringify(boxes.find((b) => b.id === "webswing-4")?.files) === JSON.stringify(["webswing_b_b1.glb", "webswing_b_b2.glb", "webswing_b_b3.glb", "webswing_b.blend"]), JSON.stringify(boxes.find((b) => b.id === "webswing-4")));
  check("2: the question is the box's first tab, in big words", boxes.every((b) => b.size >= 16) && boxes.find((b) => b.id === "webswing-4")?.q === "The line as a rubber band, and web barriers");
  const b2 = '[data-qcards-answer="movement/webswing/webswing_b_b2.glb"]';
  await page.click(`${b2} [data-cpanel-files-picbox]`);
  await page.waitForTimeout(400);
  const one = await page.getAttribute(b2, "data-checked");
  await page.click(`${b2} [data-cpanel-files-picbox]`);
  await page.waitForTimeout(600);
  const notYet = await page.getAttribute(b2, "data-pick");
  await page.click(`${b2} [data-cpanel-files-picbox]`, { button: "right" });
  await page.waitForTimeout(400);
  const pick = await page.getAttribute(b2, "data-pick"), menu = await page.locator("[data-cpanel-files-menu]").count();
  const early = posts.filter((p) => p.path === "/lanes/press").length;
  await page.click('[data-qcards-submit="webswing-4"]');
  await page.waitForTimeout(800);
  const sent = posts.find((p) => p.path === "/lanes/press" && p.kind === "choose"), note = posts.find((p) => p.path === "/lanes/press" && p.kind === "note");
  check("2: a press checks an answer, a second never picks; the right press picks; Submit round sends the choice and the note", one === "1" && notYet === "0" && pick === "1" && menu === 0 && early === 0 && sent?.target === "webswing-4" && sent?.option === "B2" && note?.target === "webswing-4" && /Pick: webswing_b_b2 \(option B2\)/.test(note?.text ?? ""), JSON.stringify({ one, notYet, pick, menu, early, sent, note }));
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("polio:markup-model", { detail: { name: "webswing_b_b1" } })));
  await page.waitForTimeout(200);
  const n = await page.getAttribute('[data-qcards-answer="movement/webswing/webswing_b_b1.glb"] [data-qcards-marks]', "data-qcards-marks");
  check("2: a Mark up send on a model shows its number on its answer", n === "1", String(n));
  const w0 = await page.evaluate(() => document.querySelector("[data-qcards-answer]").getBoundingClientRect().width);
  await page.locator("[data-qcards-size-slider]").fill("200");
  await page.waitForTimeout(300);
  const w1 = await page.evaluate(() => document.querySelector("[data-qcards-answer]").getBoundingClientRect().width);
  check("2: the slider sizes the answers up", w1 > w0 + 30, JSON.stringify({ w0, w1 }));
  await page.locator("[data-qcards-size-slider]").fill("95");
  await page.evaluate(() => { localStorage.removeItem("polio.qcards.picks"); localStorage.removeItem("polio.qcards.checked"); localStorage.removeItem("polio.qcards.marks"); });

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
} finally {
  await browser?.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
